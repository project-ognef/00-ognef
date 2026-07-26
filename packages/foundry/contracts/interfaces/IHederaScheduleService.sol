// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

/**
 * @title IHederaScheduleService
 * @notice Minimal interface for the Hedera Schedule Service (HSS) system contract at 0x16b,
 *         as specified by HIP-1215 ("Contract initiated scheduled transactions").
 *
 * @dev HIP-1215 is what lets a *contract* schedule its own future contract call: no EOA,
 *      no relayer, no keeper bot. The scheduled call executes with `msg.sender` set to the
 *      contract that scheduled it, which is the property `OgnefMandateCron.tick()` relies on.
 *
 * @dev CRITICAL BEHAVIOURAL NOTE: these system contract functions DO NOT revert. They return
 *      an `int64` HAPI response code. `22` is SUCCESS; every other value is a failure that the
 *      caller MUST inspect explicitly. Ignoring the return value silently breaks the cron chain.
 *
 * @dev DECIMALS TRAP: `scheduleCall`'s `value` argument is a uint64 denominated in TINYBAR
 *      (HBAR has 8 decimals), while EVM `msg.value` on Hedera is denominated in WEIBAR
 *      (18 decimals, 1 tinybar == 1e10 weibar). OgnefMandateCron sidesteps the conversion
 *      entirely by always passing `value = 0` and pre-funding the contract instead.
 */
interface IHederaScheduleService {
    /**
     * @notice Schedules a future call to `to` with `callData`, executed at `expirySecond`.
     * @param to The contract that will be called when the schedule executes.
     * @param expirySecond Absolute consensus timestamp (seconds) at which the call executes.
     * @param gasLimit Gas made available to the scheduled call.
     * @param value Tinybar (8 decimals!) to attach to the scheduled call.
     * @param callData ABI-encoded calldata for the scheduled call.
     * @return responseCode HAPI response code. 22 == SUCCESS. Never reverts.
     * @return scheduleAddress Address of the created schedule, or address(0) on failure.
     */
    function scheduleCall(address to, uint256 expirySecond, uint256 gasLimit, uint64 value, bytes memory callData)
        external
        payable
        returns (int64 responseCode, address scheduleAddress);

    /**
     * @notice Deletes a previously created schedule.
     * @param scheduleAddress The schedule to delete.
     * @return responseCode HAPI response code. 22 == SUCCESS. Never reverts.
     */
    function deleteSchedule(address scheduleAddress) external returns (int64 responseCode);

    /**
     * @notice Reports whether the network still has throttle capacity at `expirySecond`.
     * @dev THE #1 LIVE FAILURE MODE: a contended second makes `scheduleCall` return
     *      SCHEDULE_EXPIRY_IS_BUSY and the self-perpetuating chain silently dies. Every
     *      schedule attempt must be gated on this check plus a backoff search.
     */
    function hasScheduleCapacity(uint256 expirySecond, uint256 gasLimit) external view returns (bool hasCapacity);
}

/**
 * @title HederaScheduleService
 * @notice Shared constants for the HSS system contract.
 */
library HederaScheduleService {
    /// @notice Address of the HSS system contract (0x16b == 363).
    address internal constant HSS_ADDRESS = address(0x16b);

    /// @notice HAPI response code for SUCCESS.
    int64 internal constant SUCCESS = 22;

    /// @notice Maximum schedulable expiry offset accepted by the network: 5,356,800s (62 days).
    uint256 internal constant MAX_SCHEDULE_DELAY_SECONDS = 5_356_800;

    /// @notice Convenience accessor for the system contract.
    function hss() internal pure returns (IHederaScheduleService) {
        return IHederaScheduleService(HSS_ADDRESS);
    }
}
