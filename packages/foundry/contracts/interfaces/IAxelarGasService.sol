// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

/**
 * @title IAxelarGasService
 * @notice Minimal local interface for the Axelar gas service.
 *
 * Live testnet addresses (both chains share the same deployment address):
 *   Hedera testnet : 0xbE406F0189A0B4cf3A05C286473D23791Dd44Cc6
 *   Base Sepolia   : 0xbE406F0189A0B4cf3A05C286473D23791Dd44Cc6
 *
 * @dev The gas payment is made in the SOURCE chain's native token (HBAR here) via `msg.value`,
 *      so it is denominated in weibar (18 decimals) like any EVM value transfer. Axelar applies
 *      gasScalingFactor 10 and caps destination gasLimit at 8,000,000 for Hedera.
 */
interface IAxelarGasService {
    /**
     * @notice Pays for the destination-chain execution of a `callContract` message using native token.
     * @param sender The address that will emit the matching `ContractCall` on the gateway.
     * @param destinationChain Axelar chain name of the destination.
     * @param destinationAddress Destination contract, as a hex string.
     * @param payload The exact payload that will be passed to `callContract`.
     * @param refundAddress Address refunded any excess gas payment.
     */
    function payNativeGasForContractCall(
        address sender,
        string calldata destinationChain,
        string calldata destinationAddress,
        bytes calldata payload,
        address refundAddress
    ) external payable;
}
