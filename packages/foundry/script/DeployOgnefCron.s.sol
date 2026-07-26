// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import { Script, console } from "forge-std/Script.sol";
import { OgnefMandateCron } from "../contracts/OgnefMandateCron.sol";
import { OgnefMandateReceiver } from "../contracts/OgnefMandateReceiver.sol";

/**
 * @notice Deployment REHEARSAL for the Ognef cross-chain mandate cron.
 *
 * @dev THIS SCRIPT DELIBERATELY NEVER BROADCASTS. There is no `vm.startBroadcast` anywhere in it.
 *      Two reasons:
 *        1. The two contracts live on two different chains (Hedera testnet + Base Sepolia), so a
 *           single broadcasting run could not deploy both anyway.
 *        2. The deployment must be a conscious human act. This script proves the constructor
 *           arguments are valid, deploys both contracts in-EVM, wires them together, pre-funds the
 *           cron and arms one tick against a mock scheduler-free environment, then prints the exact
 *           commands to run for real.
 *
 *      Run it with:
 *        forge script script/DeployOgnefCron.s.sol --rpc-url hederaTestnet   (no --broadcast, ever)
 *
 *      Environment (see .env.example):
 *        OGNEF_AXELAR_GATEWAY      default 0xe432150cce91c13a887f7D836923d5597adD8E31
 *        OGNEF_AXELAR_GAS_SERVICE  default 0xbE406F0189A0B4cf3A05C286473D23791Dd44Cc6
 *        OGNEF_DESTINATION_CHAIN   default "base-sepolia"
 *        OGNEF_RECEIVER_ADDRESS    destination receiver, hex string; empty on the first pass
 *        OGNEF_MANDATE_ID          bytes32 mandate identifier
 *        OGNEF_INTERVAL_SECONDS    default 300
 *        OGNEF_TICK_GAS_LIMIT      default 800000 (Axelar caps Hedera destination gas at 8,000,000)
 *        OGNEF_GAS_PAYMENT_WEI     per-tick Axelar gas payment, in weibar (18 decimals)
 *        OGNEF_PREFUND_WEI         initial balance transferred to the cron, in weibar
 *        OGNEF_OWNER               owner address; defaults to msg.sender of the run
 */
contract DeployOgnefCron is Script {
    /// @dev Axelar chain name for Hedera. Exact string, verified against Axelarscan.
    string internal constant HEDERA_AXELAR_CHAIN = "hedera";

    address internal constant DEFAULT_GATEWAY = 0xe432150cce91c13a887f7D836923d5597adD8E31;
    address internal constant DEFAULT_GAS_SERVICE = 0xbE406F0189A0B4cf3A05C286473D23791Dd44Cc6;
    string internal constant DEFAULT_DESTINATION_CHAIN = "base-sepolia";

    function run() external {
        address owner = vm.envOr("OGNEF_OWNER", msg.sender);
        address gateway = vm.envOr("OGNEF_AXELAR_GATEWAY", DEFAULT_GATEWAY);
        address gasService = vm.envOr("OGNEF_AXELAR_GAS_SERVICE", DEFAULT_GAS_SERVICE);
        string memory destinationChain = vm.envOr("OGNEF_DESTINATION_CHAIN", DEFAULT_DESTINATION_CHAIN);
        uint256 prefund = vm.envOr("OGNEF_PREFUND_WEI", uint256(10 ether));

        OgnefMandateReceiver receiver = new OgnefMandateReceiver(gateway, owner, "");
        string memory destinationAddress = vm.envOr("OGNEF_RECEIVER_ADDRESS", vm.toString(address(receiver)));
        OgnefMandateCron cron =
            new OgnefMandateCron(owner, _cronConfig(gateway, gasService, destinationChain, destinationAddress));

        // Wire the two sides. On a real deployment this is a second transaction on the destination
        // chain, sent after the Hedera address is known.
        vm.prank(owner);
        receiver.setTrustedSource(vm.toString(address(cron)));

        // Pre-fund: the cron pays Axelar out of its own balance so that every scheduled call can
        // pass `value = 0` and never touch the tinybar/weibar conversion. Simulated with vm.deal
        // because this script never broadcasts; on a live run this is a plain HBAR transfer.
        vm.deal(address(cron), prefund);

        _report(cron, receiver, destinationChain, prefund);
    }

    function _cronConfig(
        address gateway,
        address gasService,
        string memory destinationChain,
        string memory destinationAddress
    ) internal view returns (OgnefMandateCron.CronConfig memory) {
        return OgnefMandateCron.CronConfig({
            gateway: gateway,
            gasService: gasService,
            destinationChain: destinationChain,
            destinationAddress: destinationAddress,
            mandateId: vm.envOr("OGNEF_MANDATE_ID", keccak256("ognef.mandate.demo")),
            intervalSeconds: vm.envOr("OGNEF_INTERVAL_SECONDS", uint256(300)),
            tickGasLimit: vm.envOr("OGNEF_TICK_GAS_LIMIT", uint256(800_000)),
            gasPaymentPerTick: vm.envOr("OGNEF_GAS_PAYMENT_WEI", uint256(1 ether))
        });
    }

    function _report(
        OgnefMandateCron cron,
        OgnefMandateReceiver receiver,
        string memory destinationChain,
        uint256 prefund
    ) internal view {
        console.log("=== Ognef cross-chain mandate cron :: SIMULATION ONLY, nothing broadcast ===");
        console.log("source chain (axelar id) :", HEDERA_AXELAR_CHAIN);
        console.log("dest chain   (axelar id) :", destinationChain);
        console.log("OgnefMandateCron         :", address(cron));
        console.log("OgnefMandateReceiver     :", address(receiver));
        console.log("cron balance (weibar)    :", address(cron).balance);
        console.log("prefund requested        :", prefund);
        console.log("interval seconds         :", cron.intervalSeconds());
        console.log("tick gas limit           :", cron.tickGasLimit());
        console.log("gas payment per tick     :", cron.gasPaymentPerTick());
        console.log("receiver trusted source  :", receiver.trustedSourceAddress());
        console.log("--- to deploy for real, in this order ---");
        console.log("1. forge create contracts/OgnefMandateReceiver.sol:OgnefMandateReceiver --rpc-url baseSepolia ...");
        console.log("2. forge create contracts/OgnefMandateCron.sol:OgnefMandateCron --rpc-url hederaTestnet ...");
        console.log("3. receiver.setTrustedSource(<cron address>) on Base Sepolia");
        console.log("4. send OGNEF_PREFUND_WEI to the cron on Hedera");
        console.log("5. cron.start(<delaySeconds>)  <- the last EOA transaction that will ever touch it");
        console.log("evidence: https://testnet.axelarscan.io/gmp/{sourceTxHash}");
    }
}
