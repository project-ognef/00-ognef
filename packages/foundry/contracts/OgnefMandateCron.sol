// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19 <0.9.0;

import { HederaScheduleService, IHederaScheduleService } from "./interfaces/IHederaScheduleService.sol";
import { IAxelarGateway } from "./interfaces/IAxelarGateway.sol";
import { IAxelarGasService } from "./interfaces/IAxelarGasService.sol";
import { MandateHeartbeat, OgnefMandateCodec } from "./libraries/OgnefMandateCodec.sol";

/**
 * @title OgnefMandateCron
 * @notice A self-perpetuating, cross-chain mandate heartbeat with NO externally owned account in
 *         the loop after `start()`.
 *
 * The custody chain, entirely on-chain and visible on HashScan:
 *
 *   owner ──start()──> HSS.scheduleCall(this.tick)          <- the only EOA touch, ever
 *                            │
 *                            ▼  (network executes the schedule, msg.sender == address(this))
 *                        tick() ──> gasService.payNativeGasForContractCall
 *                            │  ──> gateway.callContract("base-sepolia", receiver, heartbeat)
 *                            └──> HSS.scheduleCall(this.tick)  ── re-arms itself, forever
 *
 * @dev Two Hedera-specific traps are handled explicitly:
 *
 *      1. HSS functions NEVER revert. They return an int64 HAPI response code and 22 == SUCCESS.
 *         Every return value is checked and surfaced as a custom error.
 *
 *      2. SCHEDULE_EXPIRY_IS_BUSY is the #1 live failure mode. The network throttles how much
 *         capacity a single consensus second may hold (schedulableCapacityFraction 1:10), so a
 *         contended second silently kills the chain. Every schedule is therefore gated on
 *         `hasScheduleCapacity` via `findAvailableSecond`, which walks forward with exponential
 *         backoff until it finds a second the network will actually accept.
 *
 * @dev DECIMALS TRAP, sidestepped: `scheduleCall`'s `value` is uint64 TINYBAR (8 decimals) while
 *      EVM `msg.value` is WEIBAR (18 decimals). This contract always schedules with `value = 0`
 *      and is PRE-FUNDED instead, paying the Axelar gas service straight out of its own balance.
 *      No tinybar/weibar conversion exists anywhere in this file, so it cannot be gotten wrong.
 */
contract OgnefMandateCron {
    using OgnefMandateCodec for MandateHeartbeat;

    /// @notice Immutable + string configuration supplied at construction.
    struct CronConfig {
        address gateway;
        address gasService;
        string destinationChain;
        string destinationAddress;
        bytes32 mandateId;
        uint256 intervalSeconds;
        uint256 tickGasLimit;
        uint256 gasPaymentPerTick;
    }

    /// @notice Number of consensus seconds probed before giving up on finding capacity.
    uint256 public constant CAPACITY_PROBES = 10;

    /// @notice Largest offset `findAvailableSecond` can return (2 ** (CAPACITY_PROBES - 2)).
    uint256 public constant MAX_BACKOFF_OFFSET = 256;

    /// @notice Largest delay accepted by `start`/`tick`, leaving headroom for backoff.
    uint256 public constant MAX_DELAY_SECONDS = HederaScheduleService.MAX_SCHEDULE_DELAY_SECONDS - MAX_BACKOFF_OFFSET;

    IHederaScheduleService public constant HSS = IHederaScheduleService(HederaScheduleService.HSS_ADDRESS);

    IAxelarGateway public immutable gateway;
    IAxelarGasService public immutable gasService;
    address public immutable owner;
    bytes32 public immutable mandateId;
    uint256 public immutable intervalSeconds;
    uint256 public immutable tickGasLimit;
    uint256 public immutable gasPaymentPerTick;

    string public destinationChain;
    string public destinationAddress;

    /// @notice True between `start()` and `stop()`. A failed re-arm reverts the tick, so check `activeSchedule`.
    bool public running;
    /// @notice Number of ticks that have executed.
    uint256 public tickCount;
    /// @notice The schedule address currently armed, or address(0) while none is armed.
    address public activeSchedule;
    /// @notice Consensus second at which `activeSchedule` is due to fire.
    uint256 public nextTickAt;

    event CronStarted(address indexed startedBy, address indexed scheduleAddress, uint256 expirySecond);
    event CronStopped(address indexed stoppedBy, address indexed scheduleAddress, uint256 tickCount);
    event ScheduleArmed(uint256 indexed tickIndex, address indexed scheduleAddress, uint256 expirySecond);
    event ScheduleDeferred(uint256 requestedSecond, uint256 acceptedSecond, uint256 probes);
    event TickStarted(uint256 indexed tickIndex, uint256 observedAt);
    event MandateHeartbeatSent(
        bytes32 indexed mandateId, uint256 indexed tickIndex, bytes32 payloadHash, bytes payload
    );
    event GasPaid(uint256 indexed tickIndex, uint256 amount);
    event GasPaymentSkipped(uint256 indexed tickIndex, uint256 required, uint256 available);
    event TickCompleted(uint256 indexed tickIndex, address indexed nextSchedule, uint256 nextExpirySecond);
    event Funded(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);

    error NotOwner(address caller);
    error NotSelf(address caller);
    error AlreadyRunning();
    error CronNotRunning();
    error InvalidConfiguration();
    error DelayOutOfRange(uint256 delay);
    error NoScheduleCapacity(uint256 fromSecond, uint256 probes);
    error ScheduleCallFailed(int64 responseCode, uint256 expirySecond);
    error ScheduleAddressMissing(uint256 expirySecond);
    error DeleteScheduleFailed(int64 responseCode, address scheduleAddress);
    error WithdrawFailed(address to, uint256 amount);

    modifier onlyOwner() {
        if (msg.sender != owner) {
            revert NotOwner(msg.sender);
        }
        _;
    }

    constructor(address owner_, CronConfig memory config) payable {
        bool invalid = owner_ == address(0) || config.gateway == address(0) || config.gasService == address(0)
            || bytes(config.destinationChain).length == 0 || bytes(config.destinationAddress).length == 0
            || config.mandateId == bytes32(0) || config.intervalSeconds == 0
            || config.intervalSeconds > MAX_DELAY_SECONDS || config.tickGasLimit == 0;
        if (invalid) {
            revert InvalidConfiguration();
        }

        owner = owner_;
        gateway = IAxelarGateway(config.gateway);
        gasService = IAxelarGasService(config.gasService);
        destinationChain = config.destinationChain;
        destinationAddress = config.destinationAddress;
        mandateId = config.mandateId;
        intervalSeconds = config.intervalSeconds;
        tickGasLimit = config.tickGasLimit;
        gasPaymentPerTick = config.gasPaymentPerTick;
    }

    /**
     * @notice Arms the first tick. This is the last time an EOA is involved.
     * @param delaySeconds Seconds from now for the first tick.
     */
    function start(uint256 delaySeconds) external onlyOwner returns (address scheduleAddress, uint256 expirySecond) {
        if (running) {
            revert AlreadyRunning();
        }
        running = true;
        (scheduleAddress, expirySecond) = _armTick(delaySeconds, tickCount + 1);
        emit CronStarted(msg.sender, scheduleAddress, expirySecond);
    }

    /**
     * @notice Cancels the armed schedule and halts the chain.
     * @dev Reverting on a non-SUCCESS delete is intentional: a silent failure would leave a live
     *      schedule that keeps ticking after the owner believes the mandate is stopped.
     */
    function stop() external onlyOwner {
        if (!running) {
            revert CronNotRunning();
        }
        running = false;
        address scheduled = activeSchedule;
        if (scheduled != address(0)) {
            activeSchedule = address(0);
            nextTickAt = 0;
            int64 responseCode = HSS.deleteSchedule(scheduled);
            if (responseCode != HederaScheduleService.SUCCESS) {
                revert DeleteScheduleFailed(responseCode, scheduled);
            }
        }
        emit CronStopped(msg.sender, scheduled, tickCount);
    }

    /**
     * @notice The scheduled call itself: pay Axelar, send the heartbeat, then re-arm.
     * @dev `msg.sender == address(this)` is only achievable through an HSS-executed schedule that
     *      this contract created (HIP-1215). No EOA and no relayer can reach this function.
     */
    function tick() external {
        if (msg.sender != address(this)) {
            revert NotSelf(msg.sender);
        }
        if (!running) {
            revert CronNotRunning();
        }

        uint256 tickIndex = ++tickCount;
        activeSchedule = address(0);
        nextTickAt = 0;
        emit TickStarted(tickIndex, block.timestamp);

        bytes memory payload = _heartbeatPayload(tickIndex);
        _payAxelarGas(payload, tickIndex);
        gateway.callContract(destinationChain, destinationAddress, payload);
        emit MandateHeartbeatSent(mandateId, tickIndex, keccak256(payload), payload);

        (address scheduleAddress, uint256 expirySecond) = _armTick(intervalSeconds, tickIndex + 1);
        emit TickCompleted(tickIndex, scheduleAddress, expirySecond);
    }

    /**
     * @notice Walks forward from `fromSecond` until the network reports schedule capacity.
     * @dev Offsets are 0, 1, 2, 4, 8, ... 256. Backing off rather than retrying the same second is
     *      what keeps a contended second (SCHEDULE_EXPIRY_IS_BUSY) from killing the chain.
     * @return second The first second with capacity; meaningless when `found` is false.
     * @return found False when every probe was refused.
     */
    function findAvailableSecond(uint256 fromSecond) public view returns (uint256 second, bool found) {
        uint256 gasLimit = tickGasLimit;
        for (uint256 i = 0; i < CAPACITY_PROBES; ++i) {
            uint256 candidate = fromSecond + backoffOffset(i);
            if (HSS.hasScheduleCapacity(candidate, gasLimit)) {
                return (candidate, true);
            }
        }
        return (0, false);
    }

    /// @notice Exponential backoff offset for probe `index`: 0, 1, 2, 4, 8, ... 256.
    function backoffOffset(uint256 index) public pure returns (uint256) {
        return index == 0 ? 0 : 2 ** (index - 1);
    }

    /// @notice Heartbeat payload that tick `tickIndex` would send at the current timestamp.
    function previewPayload(uint256 tickIndex) external view returns (bytes memory) {
        return _heartbeatPayload(tickIndex);
    }

    /// @notice Owner escape hatch for the pre-funded balance.
    function withdraw(address payable to, uint256 amount) external onlyOwner {
        (bool success,) = to.call{ value: amount }("");
        if (!success) {
            revert WithdrawFailed(to, amount);
        }
        emit Withdrawn(to, amount);
    }

    /// @notice Pre-funding entry point. The contract pays Axelar out of this balance.
    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }

    function _heartbeatPayload(uint256 tickIndex) internal view returns (bytes memory) {
        MandateHeartbeat memory heartbeat = MandateHeartbeat({
            mandateId: mandateId,
            tickIndex: tickIndex,
            observedAt: block.timestamp,
            originator: address(this),
            intervalSeconds: intervalSeconds
        });
        return heartbeat.encode();
    }

    /**
     * @dev Under-funding must NOT kill the cron: the heartbeat is still emitted on the gateway and
     *      the skip is recorded on-chain, so the gap is auditable rather than invisible. The
     *      message simply waits on Axelar until someone tops up the gas.
     */
    function _payAxelarGas(bytes memory payload, uint256 tickIndex) internal {
        uint256 required = gasPaymentPerTick;
        uint256 available = address(this).balance;
        if (required == 0 || required > available) {
            emit GasPaymentSkipped(tickIndex, required, available);
            return;
        }
        gasService.payNativeGasForContractCall{ value: required }(
            address(this), destinationChain, destinationAddress, payload, owner
        );
        emit GasPaid(tickIndex, required);
    }

    function _armTick(uint256 delaySeconds, uint256 tickIndex)
        internal
        returns (address scheduleAddress, uint256 expirySecond)
    {
        if (delaySeconds == 0 || delaySeconds > MAX_DELAY_SECONDS) {
            revert DelayOutOfRange(delaySeconds);
        }

        uint256 requestedSecond = block.timestamp + delaySeconds;
        bool found;
        (expirySecond, found) = findAvailableSecond(requestedSecond);
        if (!found) {
            revert NoScheduleCapacity(requestedSecond, CAPACITY_PROBES);
        }
        if (expirySecond != requestedSecond) {
            emit ScheduleDeferred(requestedSecond, expirySecond, CAPACITY_PROBES);
        }

        int64 responseCode;
        (responseCode, scheduleAddress) =
            HSS.scheduleCall(address(this), expirySecond, tickGasLimit, 0, abi.encodeCall(this.tick, ()));
        if (responseCode != HederaScheduleService.SUCCESS) {
            revert ScheduleCallFailed(responseCode, expirySecond);
        }
        if (scheduleAddress == address(0)) {
            revert ScheduleAddressMissing(expirySecond);
        }

        activeSchedule = scheduleAddress;
        nextTickAt = expirySecond;
        emit ScheduleArmed(tickIndex, scheduleAddress, expirySecond);
    }
}
