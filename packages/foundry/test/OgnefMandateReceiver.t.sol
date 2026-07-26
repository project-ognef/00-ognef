// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19 <0.9.0;

import { Test } from "forge-std/Test.sol";
import { AxelarExecutable } from "../contracts/abstract/AxelarExecutable.sol";
import { OgnefMandateReceiver } from "../contracts/OgnefMandateReceiver.sol";
import { MandateHeartbeat, OgnefMandateCodec } from "../contracts/libraries/OgnefMandateCodec.sol";
import { MockAxelarGateway } from "./mocks/MockAxelar.sol";

contract OgnefMandateReceiverTest is Test {
    MockAxelarGateway internal gateway;
    OgnefMandateReceiver internal receiver;

    address internal owner = makeAddr("owner");
    address internal relayer = makeAddr("relayer");
    address internal cronOnHedera = makeAddr("cronOnHedera");
    bytes32 internal mandateId = keccak256("ognef.mandate.test");

    event MandateHeartbeatReceived(
        bytes32 indexed mandateId,
        uint256 indexed tickIndex,
        bytes32 indexed commandId,
        address originator,
        uint256 observedAt,
        uint256 intervalSeconds
    );
    event StaleHeartbeatIgnored(bytes32 indexed mandateId, uint256 tickIndex, uint256 highestTickIndex);

    function setUp() public {
        vm.warp(1_800_000_000);
        gateway = new MockAxelarGateway();
        receiver = new OgnefMandateReceiver(address(gateway), owner, vm.toString(cronOnHedera));
    }

    function _payload(uint256 tickIndex) internal view returns (bytes memory) {
        MandateHeartbeat memory heartbeat = MandateHeartbeat({
            mandateId: mandateId,
            tickIndex: tickIndex,
            observedAt: block.timestamp,
            originator: cronOnHedera,
            intervalSeconds: 300
        });
        return OgnefMandateCodec.encode(heartbeat);
    }

    function _execute(string memory sourceChain, string memory sourceAddress, bytes memory payload) internal {
        vm.prank(relayer);
        receiver.execute(keccak256(payload), sourceChain, sourceAddress, payload);
    }

    function test_Execute_RecordsHeartbeatFromHedera() public {
        bytes memory payload = _payload(1);

        vm.expectEmit(true, true, true, true, address(receiver));
        emit MandateHeartbeatReceived(mandateId, 1, keccak256(payload), cronOnHedera, block.timestamp, 300);

        _execute("hedera", vm.toString(cronOnHedera), payload);

        assertEq(receiver.highestTickIndex(mandateId), 1, "tick recorded");
        assertEq(receiver.totalHeartbeats(), 1, "counter incremented");
        assertTrue(receiver.isMandateLive(mandateId), "mandate live");

        (bytes32 storedMandateId, uint256 tickIndex, uint256 observedAt, address originator, uint256 interval) =
            receiver.latestHeartbeat(mandateId);
        assertEq(storedMandateId, mandateId, "mandate id stored");
        assertEq(tickIndex, 1, "tick index stored");
        assertEq(observedAt, block.timestamp, "observed at stored");
        assertEq(originator, cronOnHedera, "originator stored");
        assertEq(interval, 300, "interval stored");
    }

    /// @dev The gateway proof is the ONLY authorisation. Without it nothing is recorded.
    function test_Execute_RevertsWhenGatewayDoesNotApprove() public {
        gateway.setValidationResult(false);
        bytes memory payload = _payload(1);

        vm.expectRevert(AxelarExecutable.NotApprovedByGateway.selector);
        _execute("hedera", vm.toString(cronOnHedera), payload);
    }

    function test_Execute_RevertsForUnexpectedSourceChain() public {
        bytes memory payload = _payload(1);
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateReceiver.UnexpectedSourceChain.selector, "ethereum-sepolia"));
        _execute("ethereum-sepolia", vm.toString(cronOnHedera), payload);
    }

    function test_Execute_RevertsForUnexpectedSourceAddress() public {
        bytes memory payload = _payload(1);
        string memory impostor = vm.toString(makeAddr("impostor"));
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateReceiver.UnexpectedSourceAddress.selector, impostor));
        _execute("hedera", impostor, payload);
    }

    /// @dev Axelar does not normalise address casing across chains.
    function test_Execute_AcceptsSourceAddressRegardlessOfCase() public {
        bytes memory payload = _payload(1);
        _execute("hedera", _toUpperHex(vm.toString(cronOnHedera)), payload);
        assertEq(receiver.highestTickIndex(mandateId), 1, "case-insensitive match accepted");
    }

    function test_Execute_IgnoresOutOfOrderHeartbeat() public {
        _execute("hedera", vm.toString(cronOnHedera), _payload(4));

        bytes memory stale = _payload(2);
        vm.expectEmit(true, false, false, true, address(receiver));
        emit StaleHeartbeatIgnored(mandateId, 2, 4);
        _execute("hedera", vm.toString(cronOnHedera), stale);

        assertEq(receiver.highestTickIndex(mandateId), 4, "highest tick not rewound");
        assertEq(receiver.totalHeartbeats(), 1, "stale heartbeat not counted");
    }

    function test_Execute_RevertsOnUnsupportedPayloadVersion() public {
        MandateHeartbeat memory heartbeat = MandateHeartbeat(mandateId, 1, block.timestamp, cronOnHedera, 300);
        bytes memory payload = abi.encode(uint8(99), heartbeat);
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCodec.UnsupportedPayloadVersion.selector, uint8(99)));
        _execute("hedera", vm.toString(cronOnHedera), payload);
    }

    function test_SetTrustedSource_OnlyOwner() public {
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateReceiver.NotOwner.selector, relayer));
        vm.prank(relayer);
        receiver.setTrustedSource("0xdead");
    }

    function test_UnboundReceiverAcceptsAnySourceAddressButStillRequiresHedera() public {
        OgnefMandateReceiver unbound = new OgnefMandateReceiver(address(gateway), owner, "");
        bytes memory payload = _payload(1);

        vm.prank(relayer);
        unbound.execute(keccak256(payload), "hedera", vm.toString(makeAddr("anyone")), payload);
        assertEq(unbound.highestTickIndex(mandateId), 1, "recorded while unbound");

        vm.expectRevert(abi.encodeWithSelector(OgnefMandateReceiver.UnexpectedSourceChain.selector, "base-sepolia"));
        vm.prank(relayer);
        unbound.execute(keccak256(payload), "base-sepolia", vm.toString(cronOnHedera), payload);
    }

    function _toUpperHex(string memory input) internal pure returns (string memory) {
        bytes memory raw = bytes(input);
        for (uint256 i = 0; i < raw.length; ++i) {
            uint8 char = uint8(raw[i]);
            if (char >= 0x61 && char <= 0x7A) {
                raw[i] = bytes1(char - 32);
            }
        }
        return string(raw);
    }
}
