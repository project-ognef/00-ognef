import type { Edge, Entity } from "~~/types/ognef";

/**
 * The demo graph. It mirrors the worked example in the Trust Atlas spec: a
 * human principal at the root, an agent that is human-backed, a robot the
 * agent controls under a mandate, plus the network the whole thing was
 * observed on and a couple of untrusted neighbours.
 *
 * Seeding is explicit — the atlas never silently invents nodes.
 */

const now = () => new Date().toISOString();

type SeedEntity = Omit<Entity, "createdAt" | "updatedAt">;

const SEED_ENTITIES: SeedEntity[] = [
  {
    id: "hum_root",
    kind: "human",
    name: "You",
    handle: "@you",
    description: "Your root identity. Verify with World ID to reach authorized status.",
    tags: ["root", "self", "owner/me"],
    trust: "observed",
    parentId: null,
    metadata: {},
    isRoot: true,
  },
  {
    id: "net_home",
    kind: "network",
    name: "home-wifi",
    handle: null,
    description: "The authorized network segment this sweep covered.",
    tags: ["network/home"],
    trust: "verified",
    parentId: "hum_root",
    metadata: { ssid: "home-wifi", coverage: "partial" },
    isRoot: false,
  },
  {
    id: "dev_laptop",
    kind: "device",
    name: "Operator laptop",
    handle: null,
    description: "The host running the discovery worker.",
    tags: ["owner/me", "enforcement/host"],
    trust: "verified",
    parentId: "net_home",
    metadata: { address: "192.168.1.10" },
    isRoot: false,
  },
  {
    id: "agt_inspection",
    kind: "agent",
    name: "Inspection Agent",
    handle: "@inspection",
    description: "Proposes and performs bounded inspection work.",
    tags: ["type/agent", "owner/me"],
    trust: "verified",
    parentId: null,
    metadata: { runtime: "node-22", version: "0.4.1" },
    isRoot: false,
  },
  {
    id: "dev_robot_01",
    kind: "robot",
    name: "Robot 01",
    handle: null,
    description: "Inspection rover confined to the demo cell.",
    tags: ["type/device", "site/lisbon", "enforcement/gateway"],
    trust: "verified",
    parentId: "net_home",
    metadata: { zone: "demo-cell", firmware: "2.3.0" },
    isRoot: false,
  },
  {
    id: "sen_thermal",
    kind: "sensor",
    name: "Thermal camera",
    handle: null,
    description: "Evidence-producing input mounted on Robot 01.",
    tags: ["type/sensor"],
    trust: "verified",
    parentId: "dev_robot_01",
    metadata: { calibratedAt: "2026-07-01" },
    isRoot: false,
  },
  {
    id: "svc_printer",
    kind: "service",
    name: "hp-printer.local",
    handle: null,
    description: "Observed endpoint. Owner unknown until challenged.",
    tags: ["state/unverified", "owner/external", "enforcement/observe-only"],
    trust: "observed",
    parentId: "net_home",
    metadata: { address: "192.168.1.31", port: 9100 },
    isRoot: false,
  },
  {
    id: "agt_unknown",
    kind: "agent",
    name: "unknown-agent-7f2c",
    handle: null,
    description: "Advertised an agent surface on the network. Untrusted until its owner is proven.",
    tags: ["state/unverified", "risk/new-identity", "owner/external"],
    trust: "observed",
    parentId: "net_home",
    metadata: { address: "192.168.1.57", advertised: "mcp/1.0" },
    isRoot: false,
  },
];

type SeedEdge = Omit<Edge, "createdAt">;

const SEED_EDGES: SeedEdge[] = [
  { id: "e_owns_net", srcId: "hum_root", dstId: "net_home", kind: "owns", weight: 1, label: "owns", metadata: {} },
  { id: "e_owns_laptop", srcId: "hum_root", dstId: "dev_laptop", kind: "owns", weight: 1, label: "owns", metadata: {} },
  {
    id: "e_controls_agent",
    srcId: "hum_root",
    dstId: "agt_inspection",
    kind: "controls",
    weight: 1,
    label: "controls",
    metadata: {},
  },
  {
    id: "e_backs_agent",
    srcId: "agt_inspection",
    dstId: "hum_root",
    kind: "trusts",
    weight: 1,
    label: "human-backed by",
    metadata: { assurance: "presence" },
  },
  {
    id: "e_agent_robot",
    srcId: "agt_inspection",
    dstId: "dev_robot_01",
    kind: "controls",
    weight: 1,
    label: "controls",
    metadata: {},
  },
  {
    id: "e_robot_sensor",
    srcId: "dev_robot_01",
    dstId: "sen_thermal",
    kind: "owns",
    weight: 1,
    label: "hosts",
    metadata: {},
  },
  {
    id: "e_robot_net",
    srcId: "dev_robot_01",
    dstId: "net_home",
    kind: "communicates",
    weight: 0.5,
    label: "connected to",
    metadata: {},
  },
  {
    id: "e_printer_net",
    srcId: "svc_printer",
    dstId: "net_home",
    kind: "communicates",
    weight: 0.4,
    label: "observed on",
    metadata: {},
  },
  {
    id: "e_unknown_net",
    srcId: "agt_unknown",
    dstId: "net_home",
    kind: "communicates",
    weight: 0.4,
    label: "observed on",
    metadata: {},
  },
];

export const buildSeedGraph = () => {
  const timestamp = now();
  const entities: Entity[] = SEED_ENTITIES.map(entity => ({ ...entity, createdAt: timestamp, updatedAt: timestamp }));
  const edges: Edge[] = SEED_EDGES.map(edge => ({ ...edge, createdAt: timestamp }));
  return { entities, edges };
};
