import type { DiscoveredDevice } from "~~/types/ognef";

/**
 * Fixture data for the simulated sweep. A browser has no LAN visibility — no
 * mDNS, no SSDP, no ARP table — so these rows stand in for what the local
 * Discovery Worker would report. `tags` is not part of the wire shape; it only
 * seeds the atlas entity created for each finding.
 */
export type SweepFixture = DiscoveredDevice & { tags: string[] };

export const SWEEP_STEP_MS = 380;

export const SWEEP_LOG_STEPS = [
  "Sweeping 192.168.1.0/24 …",
  "mDNS query: _services._dns-sd._udp",
  "SSDP probe (M-SEARCH * HTTP/1.1) …",
  "ARP table diff (last 60s) …",
  "TLS SNI fingerprint scan …",
  "Cross-checking passport registry …",
];

export const SWEEP_FIXTURES: SweepFixture[] = [
  {
    name: "printer-hp-8f",
    kind: "device",
    address: "192.168.1.31",
    vendor: "HP Inc.",
    detail: "IPP + raw 9100 open",
    tags: ["printer", "state/unverified", "owner/external"],
  },
  {
    name: "smart-plug-01",
    kind: "device",
    address: "192.168.1.44",
    vendor: "Tuya",
    detail: "mDNS _hap._tcp advertisement",
    tags: ["iot", "state/unverified", "owner/external"],
  },
  {
    name: "unknown-tv-4a",
    kind: "device",
    address: "192.168.1.52",
    vendor: "unknown",
    detail: "SSDP root device, no vendor string",
    tags: ["untrusted", "state/unverified", "risk/new-identity"],
  },
  {
    name: "roomba-77",
    kind: "robot",
    address: "192.168.1.61",
    vendor: "iRobot",
    detail: "TLS SNI does not match ARP vendor",
    tags: ["cleaner", "state/unverified", "risk/new-identity"],
  },
  {
    name: "shadow-agent-r1",
    kind: "agent",
    address: "192.168.1.57",
    vendor: "unknown",
    detail: "Advertises mcp/1.0 on :8931",
    tags: ["untrusted", "ai", "risk/new-identity"],
  },
];

/** No fixture carries a passport — that is the point of the sweep. */
export const SWEEP_SUMMARY = {
  segment: "192.168.1.0/24",
  method: "mDNS + SSDP + ARP diff (simulated)",
  passportsMatched: 0,
  simulated: true,
};
