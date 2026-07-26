// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19 <0.9.0;

import { AxelarExecutable } from "./abstract/AxelarExecutable.sol";
import { MandateHeartbeat, OgnefMandateCodec } from "./libraries/OgnefMandateCodec.sol";

/**
 * @title OgnefMandateReceiver
 * @notice Destination-chain sink for mandate heartbeats produced by OgnefMandateCron on Hedera.
 *
 * @dev TRUST ANCHOR. `_execute` is *only* reachable from `AxelarExecutable.execute`, and that
 *      function calls `gateway.validateContractCall(commandId, sourceChain, sourceAddress,
 *      keccak256(payload))` first, reverting with NotApprovedByGateway if it returns false.
 *      `validateContractCall` returns true exactly once, and only for a (source chain, source
 *      address, payload hash) triple that the Axelar verifier set actually approved. So by the
 *      time execution reaches this contract's logic, the Axelar validator set has already
 *      attested that this precise payload was emitted by that precise contract on Hedera, and
 *      the approval has been burned so it cannot be replayed. Nothing here has to trust
 *      msg.sender, and nothing here needs an owner to vouch for the data.
 *
 * @dev The sourceChain / sourceAddress assertions below are defence in depth on top of that:
 *      the gateway proves the message is authentic, these checks prove it is the message we
 *      wanted (Hedera, from our own cron), not an authentic message from somewhere else.
 */
contract OgnefMandateReceiver is AxelarExecutable {
    /// @notice Axelar chain name for Hedera testnet (chainId 296). Exact string, lowercase.
    string public constant EXPECTED_SOURCE_CHAIN = "hedera";

    /// @notice Lowercased hex string of the OgnefMandateCron contract on Hedera.
    string public trustedSourceAddress;

    /// @notice Owner may bind/rebind the trusted source once the Hedera-side address is known.
    address public immutable owner;

    /// @notice Latest heartbeat observed per mandate.
    mapping(bytes32 mandateId => MandateHeartbeat heartbeat) public latestHeartbeat;
    /// @notice Highest tick index observed per mandate; also doubles as a liveness counter.
    mapping(bytes32 mandateId => uint256 tickIndex) public highestTickIndex;
    /// @notice Total heartbeats recorded across all mandates.
    uint256 public totalHeartbeats;

    event MandateHeartbeatReceived(
        bytes32 indexed mandateId,
        uint256 indexed tickIndex,
        bytes32 indexed commandId,
        address originator,
        uint256 observedAt,
        uint256 intervalSeconds
    );
    event StaleHeartbeatIgnored(bytes32 indexed mandateId, uint256 tickIndex, uint256 highestTickIndex);
    event TrustedSourceUpdated(string previousSourceAddress, string newSourceAddress);

    error NotOwner(address caller);
    error UnexpectedSourceChain(string sourceChain);
    error UnexpectedSourceAddress(string sourceAddress);

    constructor(address gateway_, address owner_, string memory trustedSourceAddress_) AxelarExecutable(gateway_) {
        if (owner_ == address(0)) {
            revert InvalidAddress();
        }
        owner = owner_;
        trustedSourceAddress = _toLower(trustedSourceAddress_);
    }

    /**
     * @notice Binds the receiver to the Hedera cron address.
     * @dev Deployment is necessarily two-phase (the cron lives on another chain), so the trusted
     *      source starts empty and is set once the Hedera deployment address is known. While it is
     *      empty, source-address filtering is off and only the gateway proof plus the chain name
     *      assertion apply.
     */
    function setTrustedSource(string calldata sourceAddress) external {
        if (msg.sender != owner) {
            revert NotOwner(msg.sender);
        }
        string memory previous = trustedSourceAddress;
        trustedSourceAddress = _toLower(sourceAddress);
        emit TrustedSourceUpdated(previous, trustedSourceAddress);
    }

    /// @notice Convenience view for dashboards: has this mandate ever reported?
    function isMandateLive(bytes32 mandateId) external view returns (bool) {
        return highestTickIndex[mandateId] != 0;
    }

    /**
     * @notice Records an authenticated mandate heartbeat.
     * @dev Reached only after gateway.validateContractCall succeeded. See the contract-level note.
     */
    function _execute(
        bytes32 commandId,
        string calldata sourceChain,
        string calldata sourceAddress,
        bytes calldata payload
    ) internal override {
        if (keccak256(bytes(sourceChain)) != keccak256(bytes(EXPECTED_SOURCE_CHAIN))) {
            revert UnexpectedSourceChain(sourceChain);
        }
        bytes memory expectedSource = bytes(trustedSourceAddress);
        if (expectedSource.length != 0 && keccak256(bytes(_toLower(sourceAddress))) != keccak256(expectedSource)) {
            revert UnexpectedSourceAddress(sourceAddress);
        }

        MandateHeartbeat memory heartbeat = OgnefMandateCodec.decode(payload);

        uint256 highest = highestTickIndex[heartbeat.mandateId];
        if (heartbeat.tickIndex <= highest) {
            // Axelar guarantees delivery, not ordering. An out-of-order arrival is recorded and
            // dropped rather than allowed to rewind the mandate's liveness state.
            emit StaleHeartbeatIgnored(heartbeat.mandateId, heartbeat.tickIndex, highest);
            return;
        }

        highestTickIndex[heartbeat.mandateId] = heartbeat.tickIndex;
        latestHeartbeat[heartbeat.mandateId] = heartbeat;
        totalHeartbeats += 1;

        emit MandateHeartbeatReceived(
            heartbeat.mandateId,
            heartbeat.tickIndex,
            commandId,
            heartbeat.originator,
            heartbeat.observedAt,
            heartbeat.intervalSeconds
        );
    }

    /// @dev Axelar does not normalise address casing across chains, so compare case-insensitively.
    function _toLower(string memory input) internal pure returns (string memory) {
        bytes memory raw = bytes(input);
        bytes memory lowered = new bytes(raw.length);
        for (uint256 i = 0; i < raw.length; ++i) {
            uint8 char = uint8(raw[i]);
            lowered[i] = (char >= 0x41 && char <= 0x5A) ? bytes1(char + 32) : raw[i];
        }
        return string(lowered);
    }
}
