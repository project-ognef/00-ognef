// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19 <0.9.0;

import { Test } from "forge-std/Test.sol";
import { OgnefMandateCron } from "../contracts/OgnefMandateCron.sol";
import { HederaScheduleService } from "../contracts/interfaces/IHederaScheduleService.sol";
import { MandateHeartbeat, OgnefMandateCodec } from "../contracts/libraries/OgnefMandateCodec.sol";
import { MockAxelarGasService, MockAxelarGateway } from "./mocks/MockAxelar.sol";
import { MockHederaScheduleService } from "./mocks/MockHederaScheduleService.sol";

contract OgnefMandateCronTest is Test {
    MockHederaScheduleService internal constant HSS = MockHederaScheduleService(HederaScheduleService.HSS_ADDRESS);

    uint256 internal constant INTERVAL = 300;
    uint256 internal constant TICK_GAS_LIMIT = 800_000;
    uint256 internal constant GAS_PAYMENT = 1 ether;
    uint256 internal constant PREFUND = 10 ether;
    string internal constant DEST_CHAIN = "base-sepolia";
    string internal constant DEST_ADDRESS = "0x00000000000000000000000000000000000bEEF1";

    MockAxelarGateway internal gateway;
    MockAxelarGasService internal gasService;
    OgnefMandateCron internal cron;

    address internal owner = makeAddr("owner");
    address internal stranger = makeAddr("stranger");
    bytes32 internal mandateId = keccak256("ognef.mandate.test");

    event CronStarted(address indexed startedBy, address indexed scheduleAddress, uint256 expirySecond);
    event ScheduleArmed(uint256 indexed tickIndex, address indexed scheduleAddress, uint256 expirySecond);
    event ScheduleDeferred(uint256 requestedSecond, uint256 acceptedSecond, uint256 probes);
    event GasPaid(uint256 indexed tickIndex, uint256 amount);
    event GasPaymentSkipped(uint256 indexed tickIndex, uint256 required, uint256 available);
    event TickCompleted(uint256 indexed tickIndex, address indexed nextSchedule, uint256 nextExpirySecond);
    event CronStopped(address indexed stoppedBy, address indexed scheduleAddress, uint256 tickCount);

    function setUp() public {
        vm.warp(1_800_000_000);

        // vm.etch copies runtime code only, so 0x16b starts with EMPTY storage: the response codes
        // must be primed explicitly, exactly like the real system contract's defaults.
        vm.etch(HederaScheduleService.HSS_ADDRESS, address(new MockHederaScheduleService()).code);
        HSS.setScheduleResponseCode(HederaScheduleService.SUCCESS);
        HSS.setDeleteResponseCode(HederaScheduleService.SUCCESS);

        gateway = new MockAxelarGateway();
        gasService = new MockAxelarGasService();
        cron = new OgnefMandateCron(owner, _config());
        vm.deal(address(cron), PREFUND);
    }

    function _config() internal view returns (OgnefMandateCron.CronConfig memory) {
        return OgnefMandateCron.CronConfig({
            gateway: address(gateway),
            gasService: address(gasService),
            destinationChain: DEST_CHAIN,
            destinationAddress: DEST_ADDRESS,
            mandateId: mandateId,
            intervalSeconds: INTERVAL,
            tickGasLimit: TICK_GAS_LIMIT,
            gasPaymentPerTick: GAS_PAYMENT
        });
    }

    function _start(uint256 delay) internal {
        vm.prank(owner);
        cron.start(delay);
    }

    // --------------------------------------------------------------------- start

    function test_Start_ArmsFirstScheduleAgainstHss() public {
        uint256 expected = block.timestamp + INTERVAL;

        vm.expectEmit(true, false, false, true, address(cron));
        emit ScheduleArmed(1, address(0), expected);

        _start(INTERVAL);

        assertTrue(cron.running(), "cron should be running");
        assertEq(HSS.scheduleCount(), 1, "one schedule created");
        assertEq(HSS.lastTo(), address(cron), "schedule targets the cron itself");
        assertEq(HSS.lastExpirySecond(), expected, "expiry is now + interval");
        assertEq(HSS.lastGasLimit(), TICK_GAS_LIMIT, "gas limit forwarded");
        assertEq(HSS.lastValue(), 0, "value must be 0 tinybar - decimals trap avoided");
        assertEq(HSS.lastMsgValue(), 0, "no weibar attached either");
        assertEq(HSS.lastCallData(), abi.encodeCall(OgnefMandateCron.tick, ()), "schedules tick()");
        assertEq(cron.nextTickAt(), expected, "nextTickAt tracked");
        assertTrue(cron.activeSchedule() != address(0), "schedule address stored");
    }

    function test_Start_EmitsCronStarted() public {
        vm.expectEmit(true, false, false, false, address(cron));
        emit CronStarted(owner, address(0), 0);
        _start(INTERVAL);
    }

    function test_Start_RevertsForNonOwner() public {
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.NotOwner.selector, stranger));
        vm.prank(stranger);
        cron.start(INTERVAL);
    }

    function test_Start_RevertsWhenAlreadyRunning() public {
        _start(INTERVAL);
        vm.expectRevert(OgnefMandateCron.AlreadyRunning.selector);
        vm.prank(owner);
        cron.start(INTERVAL);
    }

    function test_Start_RevertsWhenDelayExceedsHederaMaximum() public {
        uint256 tooLong = cron.MAX_DELAY_SECONDS() + 1;
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.DelayOutOfRange.selector, tooLong));
        vm.prank(owner);
        cron.start(tooLong);
    }

    // ---------------------------------------------------------------------- tick

    function test_Tick_RevertsForNonSelfCaller() public {
        _start(INTERVAL);
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.NotSelf.selector, stranger));
        vm.prank(stranger);
        cron.tick();
    }

    function test_Tick_RevertsForOwnerToo() public {
        _start(INTERVAL);
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.NotSelf.selector, owner));
        vm.prank(owner);
        cron.tick();
    }

    function test_Tick_RevertsWhenNotRunning() public {
        vm.expectRevert(OgnefMandateCron.CronNotRunning.selector);
        vm.prank(address(cron));
        cron.tick();
    }

    function test_Tick_PaysGasSendsHeartbeatAndReschedules() public {
        _start(INTERVAL);
        vm.warp(block.timestamp + INTERVAL);
        uint256 nextExpiry = block.timestamp + INTERVAL;

        vm.expectEmit(true, false, false, true, address(cron));
        emit GasPaid(1, GAS_PAYMENT);
        vm.expectEmit(true, false, false, true, address(cron));
        emit TickCompleted(1, address(0), nextExpiry);

        vm.prank(address(cron));
        cron.tick();

        assertEq(cron.tickCount(), 1, "tick counted");

        // Axelar gas paid out of the pre-funded balance, in weibar, from the contract itself.
        assertEq(gasService.paymentCount(), 1, "gas paid once");
        assertEq(gasService.totalPaid(), GAS_PAYMENT, "full gas payment forwarded");
        assertEq(gasService.lastSender(), address(cron), "gas paid on behalf of the cron");
        assertEq(gasService.lastRefundAddress(), owner, "refunds go to the owner");
        assertEq(address(cron).balance, PREFUND - GAS_PAYMENT, "balance debited");

        // GMP message submitted with the exact same payload that was paid for.
        assertEq(gateway.callContractCount(), 1, "one GMP message");
        assertEq(gateway.lastSender(), address(cron), "cron is the GMP sender");
        assertEq(gateway.lastDestinationChain(), DEST_CHAIN, "destination chain");
        assertEq(gateway.lastDestinationAddress(), DEST_ADDRESS, "destination address");
        assertEq(gateway.lastPayload(), gasService.lastPayload(), "paid payload == sent payload");

        MandateHeartbeat memory heartbeat = this.decodePayload(gateway.lastPayload());
        assertEq(heartbeat.mandateId, mandateId, "mandate id");
        assertEq(heartbeat.tickIndex, 1, "tick index");
        assertEq(heartbeat.observedAt, block.timestamp, "observed at consensus second");
        assertEq(heartbeat.originator, address(cron), "originator");
        assertEq(heartbeat.intervalSeconds, INTERVAL, "interval");

        // ...and the chain re-armed itself. No EOA involved.
        assertEq(HSS.scheduleCount(), 2, "re-armed");
        assertEq(HSS.lastExpirySecond(), nextExpiry, "next expiry is now + interval");
        assertEq(cron.nextTickAt(), nextExpiry, "nextTickAt updated");
        assertTrue(cron.running(), "still running");
    }

    function test_Tick_ChainPerpetuatesAcrossManyTicks() public {
        _start(INTERVAL);
        for (uint256 i = 0; i < 5; ++i) {
            vm.warp(block.timestamp + INTERVAL);
            vm.prank(address(cron));
            cron.tick();
        }
        assertEq(cron.tickCount(), 5, "five ticks");
        assertEq(gateway.callContractCount(), 5, "five GMP messages");
        assertEq(HSS.scheduleCount(), 6, "start + one re-arm per tick");
    }

    function test_Tick_SkipsGasPaymentWhenUnderfundedButKeepsChainAlive() public {
        _start(INTERVAL);
        vm.prank(owner);
        cron.withdraw(payable(owner), address(cron).balance);

        vm.expectEmit(true, false, false, true, address(cron));
        emit GasPaymentSkipped(1, GAS_PAYMENT, 0);

        vm.prank(address(cron));
        cron.tick();

        assertEq(gasService.paymentCount(), 0, "no gas paid");
        assertEq(gateway.callContractCount(), 1, "heartbeat still emitted and auditable");
        assertEq(HSS.scheduleCount(), 2, "cron still re-armed itself");
    }

    // ------------------------------------------------------- capacity / backoff

    function test_FindAvailableSecond_BacksOffPastContendedWindow() public {
        uint256 requested = block.timestamp + INTERVAL;
        HSS.setBusyWindow(requested, requested + 8); // offsets 0,1,2,4 refused; 8 accepted

        (uint256 second, bool found) = cron.findAvailableSecond(requested);
        assertTrue(found, "capacity found after backoff");
        assertEq(second, requested + 8, "backoff lands on the first free second");
    }

    function test_Start_DefersToLaterSecondWhenCapacityRefused() public {
        uint256 requested = block.timestamp + INTERVAL;
        HSS.setBusyWindow(requested, requested + 3); // offsets 0,1,2 refused; 4 accepted

        vm.expectEmit(false, false, false, true, address(cron));
        emit ScheduleDeferred(requested, requested + 4, cron.CAPACITY_PROBES());

        _start(INTERVAL);

        assertEq(HSS.lastExpirySecond(), requested + 4, "scheduled on the deferred second");
        assertEq(cron.nextTickAt(), requested + 4, "nextTickAt reflects the deferral");
    }

    function test_Start_RevertsWhenEveryProbedSecondIsBusy() public {
        uint256 requested = block.timestamp + INTERVAL;
        HSS.setBusyWindow(requested, requested + cron.MAX_BACKOFF_OFFSET() + 1);

        vm.expectRevert(
            abi.encodeWithSelector(OgnefMandateCron.NoScheduleCapacity.selector, requested, cron.CAPACITY_PROBES())
        );
        vm.prank(owner);
        cron.start(INTERVAL);
    }

    function test_BackoffOffset_IsExponential() public view {
        uint256[10] memory expected = [uint256(0), 1, 2, 4, 8, 16, 32, 64, 128, 256];
        for (uint256 i = 0; i < expected.length; ++i) {
            assertEq(cron.backoffOffset(i), expected[i], "backoff sequence");
        }
        assertEq(cron.backoffOffset(cron.CAPACITY_PROBES() - 1), cron.MAX_BACKOFF_OFFSET(), "max offset");
    }

    // ------------------------------------------------------- HAPI response codes

    function test_Start_RevertsWhenScheduleCallReturnsNonSuccessCode() public {
        int64 busyCode = HSS.SCHEDULE_EXPIRY_IS_BUSY();
        HSS.setScheduleResponseCode(busyCode);
        uint256 expected = block.timestamp + INTERVAL;

        // The system contract does NOT revert; it returns 373. The contract must turn that into a
        // named failure instead of silently continuing with a dead schedule.
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.ScheduleCallFailed.selector, busyCode, expected));
        vm.prank(owner);
        cron.start(INTERVAL);
    }

    function test_Tick_RevertsWhenRescheduleReturnsNonSuccessCode() public {
        _start(INTERVAL);
        HSS.setScheduleResponseCode(int64(7));
        uint256 expected = block.timestamp + INTERVAL;

        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.ScheduleCallFailed.selector, int64(7), expected));
        vm.prank(address(cron));
        cron.tick();
    }

    // ---------------------------------------------------------------------- stop

    function test_Stop_DeletesActiveSchedule() public {
        _start(INTERVAL);
        address scheduled = cron.activeSchedule();

        vm.expectEmit(true, true, false, true, address(cron));
        emit CronStopped(owner, scheduled, 0);

        vm.prank(owner);
        cron.stop();

        assertFalse(cron.running(), "stopped");
        assertEq(HSS.lastDeleted(), scheduled, "schedule deleted on HSS");
        assertEq(cron.activeSchedule(), address(0), "schedule cleared");
        assertEq(cron.nextTickAt(), 0, "nextTickAt cleared");
    }

    function test_Stop_RevertsWhenDeleteReturnsNonSuccessCode() public {
        _start(INTERVAL);
        address scheduled = cron.activeSchedule();
        HSS.setDeleteResponseCode(int64(15));

        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.DeleteScheduleFailed.selector, int64(15), scheduled));
        vm.prank(owner);
        cron.stop();
    }

    function test_Stop_RevertsWhenNotRunning() public {
        vm.expectRevert(OgnefMandateCron.CronNotRunning.selector);
        vm.prank(owner);
        cron.stop();
    }

    function test_Stop_RevertsForNonOwner() public {
        _start(INTERVAL);
        vm.expectRevert(abi.encodeWithSelector(OgnefMandateCron.NotOwner.selector, stranger));
        vm.prank(stranger);
        cron.stop();
    }

    // -------------------------------------------------------------- construction

    function test_Constructor_RejectsZeroInterval() public {
        OgnefMandateCron.CronConfig memory config = _config();
        config.intervalSeconds = 0;
        vm.expectRevert(OgnefMandateCron.InvalidConfiguration.selector);
        new OgnefMandateCron(owner, config);
    }

    function test_Constructor_RejectsEmptyDestinationChain() public {
        OgnefMandateCron.CronConfig memory config = _config();
        config.destinationChain = "";
        vm.expectRevert(OgnefMandateCron.InvalidConfiguration.selector);
        new OgnefMandateCron(owner, config);
    }

    function test_Constructor_RejectsIntervalBeyondHederaMaximum() public {
        OgnefMandateCron.CronConfig memory config = _config();
        config.intervalSeconds = HederaScheduleService.MAX_SCHEDULE_DELAY_SECONDS;
        vm.expectRevert(OgnefMandateCron.InvalidConfiguration.selector);
        new OgnefMandateCron(owner, config);
    }

    /// @dev External helper so the library's `bytes calldata` decoder can be exercised from a test.
    function decodePayload(bytes calldata payload) external pure returns (MandateHeartbeat memory) {
        return OgnefMandateCodec.decode(payload);
    }
}
