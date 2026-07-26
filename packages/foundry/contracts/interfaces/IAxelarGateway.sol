// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

/**
 * @title IAxelarGateway
 * @notice Minimal local interface for the Axelar Amplifier gateway.
 * @dev Deliberately NOT vendoring `axelar-gmp-sdk-solidity` as a git submodule: only two
 *      functions are needed and a local interface keeps the dependency graph flat.
 *
 * Live testnet addresses (both chains share the same deployment address):
 *   Hedera testnet (axelarId "hedera", chainId 296) : 0xe432150cce91c13a887f7D836923d5597adD8E31
 *   Base Sepolia   (axelarId "base-sepolia")        : 0xe432150cce91c13a887f7D836923d5597adD8E31
 */
interface IAxelarGateway {
    /// @notice Emitted by the gateway when a GMP message is submitted. Axelarscan indexes this.
    event ContractCall(
        address indexed sender,
        string destinationChain,
        string destinationContractAddress,
        bytes32 indexed payloadHash,
        bytes payload
    );

    /**
     * @notice Submits a general message passing (GMP) call to a contract on another chain.
     * @param destinationChain Axelar chain name, e.g. "base-sepolia".
     * @param destinationContractAddress Destination contract, as a hex string.
     * @param payload ABI-encoded application payload.
     */
    function callContract(
        string calldata destinationChain,
        string calldata destinationContractAddress,
        bytes calldata payload
    ) external;

    /**
     * @notice Validates and consumes an approved incoming contract call.
     * @dev This is THE trust anchor of the destination side: it returns true exactly once per
     *      command, and only if the Axelar verifier set approved this (sourceChain,
     *      sourceAddress, payloadHash) triple. It is not replayable.
     */
    function validateContractCall(
        bytes32 commandId,
        string calldata sourceChain,
        string calldata sourceAddress,
        bytes32 payloadHash
    ) external returns (bool);
}
