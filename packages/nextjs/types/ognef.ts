/**
 * Ognef domain model — the Authority & Provenance Graph, user-facing name
 * "Trust Atlas".
 *
 * The governing progression is `observed -> verified -> authorized`, and the
 * three are separate axes rather than a ladder that advances on its own:
 * verification never grants authority, and authority never substitutes for
 * verification. `revoked` denies capability regardless of prior position.
 *
 * The invariant every surface preserves: no voice utterance, model output,
 * network message, credential, or payment request is authority by itself.
 */

export const ENTITY_KINDS = ["human", "agent", "robot", "device", "sensor", "org", "network", "service"] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

export const TRUST_STATUSES = ["observed", "verified", "authorized", "revoked"] as const;
export type TrustStatus = (typeof TRUST_STATUSES)[number];

export const EDGE_KINDS = [
  "owns",
  "trusts",
  "controls",
  "communicates",
  "delegates",
  "issued",
  "pays",
  "verifies",
] as const;
export type EdgeKind = (typeof EDGE_KINDS)[number];

export const VERIFICATION_KINDS = [
  "world_id_orb",
  "world_id_device",
  "selfie_check",
  "identity_check",
  "custom",
] as const;
export type VerificationKind = (typeof VERIFICATION_KINDS)[number];

export const SESSION_STATES = ["pending", "running", "completed", "failed"] as const;
export type SessionState = (typeof SESSION_STATES)[number];

export const PERSONA_MODES = ["b2c", "b2b"] as const;
export type PersonaMode = (typeof PERSONA_MODES)[number];

/** A node in the trust graph: a person, agent, robot, device, network or service. */
export type Entity = {
  id: string;
  kind: EntityKind;
  name: string;
  handle?: string | null;
  description?: string | null;
  tags: string[];
  trust: TrustStatus;
  parentId?: string | null;
  metadata: Record<string, unknown>;
  isRoot: boolean;
  createdAt: string;
  updatedAt: string;
};

/** A directed relationship between two entities. */
export type Edge = {
  id: string;
  srcId: string;
  dstId: string;
  kind: EdgeKind;
  weight: number;
  label?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

/**
 * A travel document for a robot or agent. Robots crossing jurisdictions need a
 * human or organization owner accountable for them; the passport binds the
 * machine to that owner and to the scopes it may travel under.
 */
export type Passport = {
  id: string;
  entityId: string;
  passportNumber: string;
  issuer: string;
  humanOwnerId?: string | null;
  jurisdictions: string[];
  travelScopes: string[];
  worldIdNullifier?: string | null;
  hederaTokenId?: string | null;
  status: string;
  issuedAt: string;
  expiresAt?: string | null;
  metadata: Record<string, unknown>;
};

/**
 * Evidence supporting a claim about an entity. `minimizedDisclosure` records
 * exactly which attributes were requested and `disclosureReason` why each was
 * necessary — data minimisation is a product requirement, not a nicety.
 */
export type Verification = {
  id: string;
  entityId: string;
  kind: VerificationKind;
  nullifierHash?: string | null;
  merkleRoot?: string | null;
  proof?: Record<string, unknown> | null;
  attributes: Record<string, unknown>;
  minimizedDisclosure: string[];
  disclosureReason?: string | null;
  verifiedAt: string;
  expiresAt?: string | null;
  rawResponse?: Record<string, unknown> | null;
  simulated?: boolean;
};

/**
 * A mandate: the authority-bearing edge made concrete. Scope, spend cap,
 * allowlists and expiry are all enforced deterministically before execution,
 * outside of any model.
 */
export type CapabilityToken = {
  id: string;
  agentEntityId: string;
  humanEntityId?: string | null;
  hederaTokenId?: string | null;
  hederaTxId?: string | null;
  hashscanUrl?: string | null;
  scope: string;
  spendCapTinybar: number;
  spentTinybar: number;
  allowlistAddresses: string[];
  networkAllowlist: string[];
  expiresAt: string;
  replayNonce?: string | null;
  revokedAt?: string | null;
  createdAt: string;
};

/** A recorded inference run, with the hashes that make it reproducible. */
export type Session = {
  id: string;
  agentEntityId?: string | null;
  prompt: string;
  response?: string | null;
  state: SessionState;
  modelRef?: string | null;
  modelHash?: string | null;
  artifactHash?: string | null;
  storageRoot?: string | null;
  attestation?: Record<string, unknown> | null;
  hcsTopicId?: string | null;
  hcsSeqNo?: number | null;
  hcsTxId?: string | null;
  hashscanUrl?: string | null;
  durationMs?: number | null;
  createdAt: string;
  completedAt?: string | null;
  simulated?: boolean;
};

/** A requested or settled economic operation, bounded by a capability token. */
export type PaymentEvent = {
  id: string;
  capabilityTokenId?: string | null;
  sessionId?: string | null;
  fromAccount?: string | null;
  toAccount?: string | null;
  amountTinybar: number;
  memo?: string | null;
  hederaTxId?: string | null;
  hashscanUrl?: string | null;
  x402Challenge?: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  simulated?: boolean;
};

/** One device observed during a discovery sweep. Everything here is untrusted. */
export type DiscoveredDevice = {
  name: string;
  kind: EntityKind;
  address: string;
  vendor?: string;
  detail?: string;
};

/** A time-bounded discovery sweep over one authorized network segment. */
export type NetworkScan = {
  id: string;
  networkEntityId?: string | null;
  ssid?: string | null;
  scannedAt: string;
  discovered: DiscoveredDevice[];
  summary: Record<string, unknown>;
};

export type Profile = {
  id: string;
  displayName?: string | null;
  persona: PersonaMode;
  orgName?: string | null;
};

/** Presentation metadata for an entity kind — label plus its graph color token. */
export const ENTITY_KIND_META: Record<EntityKind, { label: string; colorVar: string }> = {
  human: { label: "Human", colorVar: "--color-node-human" },
  agent: { label: "Agent", colorVar: "--color-node-agent" },
  robot: { label: "Robot", colorVar: "--color-node-robot" },
  device: { label: "Device", colorVar: "--color-node-device" },
  sensor: { label: "Sensor", colorVar: "--color-node-sensor" },
  org: { label: "Organization", colorVar: "--color-node-org" },
  network: { label: "Network", colorVar: "--color-node-network" },
  service: { label: "Service", colorVar: "--color-node-service" },
};

/**
 * What each trust state permits. The `permits` copy is rendered next to the
 * badge so the state is never conveyed by color alone.
 */
export const TRUST_META: Record<TrustStatus, { label: string; colorVar: string; permits: string }> = {
  observed: {
    label: "Observed",
    colorVar: "--color-trust-observed",
    permits: "Visible on the network. No permissions.",
  },
  verified: {
    label: "Verified",
    colorVar: "--color-trust-verified",
    permits: "Identity challenged. No active mandate.",
  },
  authorized: {
    label: "Authorized",
    colorVar: "--color-trust-authorized",
    permits: "Acting inside a current, unrevoked mandate.",
  },
  revoked: {
    label: "Revoked",
    colorVar: "--color-trust-revoked",
    permits: "Authority withdrawn. Nothing is permitted.",
  },
};

export const TINYBAR_PER_HBAR = 100_000_000;

export const formatHbar = (tinybar: number) => `${(tinybar / TINYBAR_PER_HBAR).toFixed(4)} ℏ`;
