// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19 <0.9.0;

import { IAxelarGateway } from "../../contracts/interfaces/IAxelarGateway.sol";
import { IAxelarGasService } from "../../contracts/interfaces/IAxelarGasService.sol";

/// @notice Records `callContract` submissions and lets tests drive `validateContractCall`.
contract MockAxelarGateway is IAxelarGateway {
    string public lastDestinationChain;
    string public lastDestinationAddress;
    bytes public lastPayload;
    address public lastSender;
    uint256 public callContractCount;

    bool public validationResult = true;

    function setValidationResult(bool result) external {
        validationResult = result;
    }

    function callContract(
        string calldata destinationChain,
        string calldata destinationContractAddress,
        bytes calldata payload
    ) external override {
        lastSender = msg.sender;
        lastDestinationChain = destinationChain;
        lastDestinationAddress = destinationContractAddress;
        lastPayload = payload;
        callContractCount += 1;
        emit ContractCall(msg.sender, destinationChain, destinationContractAddress, keccak256(payload), payload);
    }

    function validateContractCall(bytes32, string calldata, string calldata, bytes32)
        external
        view
        override
        returns (bool)
    {
        return validationResult;
    }
}

/// @notice Records native gas payments made for a `callContract`.
contract MockAxelarGasService is IAxelarGasService {
    address public lastSender;
    string public lastDestinationChain;
    string public lastDestinationAddress;
    bytes public lastPayload;
    address public lastRefundAddress;
    uint256 public totalPaid;
    uint256 public paymentCount;

    function payNativeGasForContractCall(
        address sender,
        string calldata destinationChain,
        string calldata destinationAddress,
        bytes calldata payload,
        address refundAddress
    ) external payable override {
        lastSender = sender;
        lastDestinationChain = destinationChain;
        lastDestinationAddress = destinationAddress;
        lastPayload = payload;
        lastRefundAddress = refundAddress;
        totalPaid += msg.value;
        paymentCount += 1;
    }
}
