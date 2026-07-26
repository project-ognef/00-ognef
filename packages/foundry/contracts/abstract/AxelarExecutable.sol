// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

import { IAxelarGateway } from "../interfaces/IAxelarGateway.sol";

/**
 * @title AxelarExecutable
 * @notice Minimal local implementation of the Axelar executable base contract.
 * @dev Mirrors `axelar-gmp-sdk-solidity`'s AxelarExecutable (commandId-carrying variant) without
 *      pulling in the whole library as a git submodule.
 *
 *      THE TRUST ANCHOR: `_execute` is unreachable unless `gateway.validateContractCall` returned
 *      true. That call only returns true when the Axelar verifier set has approved this exact
 *      (commandId, sourceChain, sourceAddress, keccak256(payload)) tuple, and it consumes the
 *      approval, so a command can never be replayed. Everything downstream inherits that guarantee.
 */
abstract contract AxelarExecutable {
    error InvalidAddress();
    error NotApprovedByGateway();

    IAxelarGateway public immutable gateway;

    constructor(address gateway_) {
        if (gateway_ == address(0)) {
            revert InvalidAddress();
        }
        gateway = IAxelarGateway(gateway_);
    }

    /**
     * @notice Entry point called by the Axelar relayer once a message has been approved.
     * @dev Permissionless by design: authorisation comes from the gateway, not from msg.sender.
     */
    function execute(
        bytes32 commandId,
        string calldata sourceChain,
        string calldata sourceAddress,
        bytes calldata payload
    ) external {
        bytes32 payloadHash = keccak256(payload);
        if (!gateway.validateContractCall(commandId, sourceChain, sourceAddress, payloadHash)) {
            revert NotApprovedByGateway();
        }
        _execute(commandId, sourceChain, sourceAddress, payload);
    }

    function _execute(
        bytes32 commandId,
        string calldata sourceChain,
        string calldata sourceAddress,
        bytes calldata payload
    ) internal virtual;
}
