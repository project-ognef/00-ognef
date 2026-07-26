// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19 <0.9.0;

/**
 * @title MockHederaScheduleService
 * @notice Test double for the HSS system contract, meant to be `vm.etch`'d at address 0x16b.
 * @dev Faithfully reproduces the two behaviours that break naive integrations:
 *        1. It NEVER reverts. Failures come back as int64 HAPI response codes.
 *        2. `hasScheduleCapacity` can refuse a contended window, mimicking SCHEDULE_EXPIRY_IS_BUSY.
 */
contract MockHederaScheduleService {
    int64 public constant SUCCESS = 22;
    /// @dev Real HAPI code for SCHEDULE_EXPIRY_IS_BUSY-style contention failures.
    int64 public constant SCHEDULE_EXPIRY_IS_BUSY = 373;

    int64 public scheduleResponseCode = SUCCESS;
    int64 public deleteResponseCode = SUCCESS;

    /// @dev Every second in [busyFrom, busyUntil) reports no capacity.
    uint256 public busyFrom;
    uint256 public busyUntil;

    uint256 public scheduleCount;

    address public lastTo;
    uint256 public lastExpirySecond;
    uint256 public lastGasLimit;
    uint64 public lastValue;
    bytes public lastCallData;
    uint256 public lastMsgValue;
    address public lastDeleted;

    function setScheduleResponseCode(int64 responseCode) external {
        scheduleResponseCode = responseCode;
    }

    function setDeleteResponseCode(int64 responseCode) external {
        deleteResponseCode = responseCode;
    }

    /// @notice Marks [from, until) as fully contended.
    function setBusyWindow(uint256 from, uint256 until) external {
        busyFrom = from;
        busyUntil = until;
    }

    function scheduleCall(address to, uint256 expirySecond, uint256 gasLimit, uint64 value, bytes memory callData)
        external
        payable
        returns (int64 responseCode, address scheduleAddress)
    {
        lastTo = to;
        lastExpirySecond = expirySecond;
        lastGasLimit = gasLimit;
        lastValue = value;
        lastCallData = callData;
        lastMsgValue = msg.value;

        responseCode = scheduleResponseCode;
        if (responseCode != SUCCESS) {
            return (responseCode, address(0));
        }
        scheduleCount += 1;
        scheduleAddress = address(uint160(uint256(keccak256(abi.encode(to, expirySecond, scheduleCount)))));
    }

    function deleteSchedule(address scheduleAddress) external returns (int64 responseCode) {
        lastDeleted = scheduleAddress;
        return deleteResponseCode;
    }

    function hasScheduleCapacity(uint256 expirySecond, uint256) external view returns (bool) {
        return expirySecond < busyFrom || expirySecond >= busyUntil;
    }
}
