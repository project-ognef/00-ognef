// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

/**
 * @notice The cross-chain mandate heartbeat carried by every GMP message.
 * @dev Emitted by OgnefMandateCron on Hedera, consumed by OgnefMandateReceiver on the
 *      destination chain. Both sides share this codec so the wire format cannot drift.
 */
struct MandateHeartbeat {
    /// @dev Stable identifier of the mandate this cron enforces.
    bytes32 mandateId;
    /// @dev Monotonic tick counter, starting at 1 for the first executed tick.
    uint256 tickIndex;
    /// @dev Hedera consensus timestamp (seconds) at which the tick executed.
    uint256 observedAt;
    /// @dev The cron contract on Hedera that produced this heartbeat.
    address originator;
    /// @dev Nominal seconds between ticks, so the destination can detect a stalled mandate.
    uint256 intervalSeconds;
}

/**
 * @title OgnefMandateCodec
 * @notice Single source of truth for the Hedera -> destination heartbeat wire format.
 */
library OgnefMandateCodec {
    /// @notice Wire format version, bumped on any breaking change to MandateHeartbeat.
    uint8 internal constant VERSION = 1;

    /// @notice Thrown when an inbound payload does not carry a supported version.
    error UnsupportedPayloadVersion(uint8 version);

    function encode(MandateHeartbeat memory heartbeat) internal pure returns (bytes memory) {
        return abi.encode(VERSION, heartbeat);
    }

    function decode(bytes calldata payload) internal pure returns (MandateHeartbeat memory heartbeat) {
        uint8 version;
        (version, heartbeat) = abi.decode(payload, (uint8, MandateHeartbeat));
        if (version != VERSION) {
            revert UnsupportedPayloadVersion(version);
        }
    }
}
