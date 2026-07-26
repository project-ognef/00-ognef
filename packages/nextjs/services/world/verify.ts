import { WORLD_USER_AGENT, worldConfigured, worldJsonHeaders, worldServerConfig } from "./config";

/**
 * Proof verification against the World ID 4.0 relying-party endpoint.
 *
 * The endpoint is `POST https://developer.world.org/api/v4/verify/{rp_id}` and it does NOT
 * take the flat v2 cloud shape (`proof` + `merkle_root` + `nullifier_hash` +
 * `verification_level`). Live probing returned, in order:
 *   {} -> "action is required for uniqueness proofs"
 *   {action} -> "responses array is required"
 *   {action, responses:[...]} -> "Unknown protocol_version"
 * so the body it wants is the whole IDKit result envelope. We forward it verbatim and add
 * the action, which is the one field the server — not the client — gets to assert.
 */

export type WorldResponseItem = {
  identifier: string;
  signal_hash?: string;
  /** v4 returns a 5-element array (compressed Groth16 + Merkle root); v3 returns a hex string. */
  proof: string[] | string;
  nullifier: string;
  merkle_root?: string;
  issuer_schema_id?: number;
  expires_at_min?: number;
};

export type WorldProofEnvelope = {
  protocol_version: "3.0" | "4.0";
  nonce: string;
  action?: string;
  action_description?: string;
  environment?: string;
  user_presence_completed?: boolean;
  identity_attested?: boolean;
  responses: WorldResponseItem[];
};

/** Coarse credential class, derived from the identifier the World App actually returned. */
export type WorldVerificationLevel = "orb" | "device" | "selfie" | "document" | "unknown";

const LEVEL_BY_IDENTIFIER: Record<string, WorldVerificationLevel> = {
  proof_of_human: "orb",
  orb: "orb",
  device: "device",
  selfie: "selfie",
  face: "selfie",
  passport: "document",
  document: "document",
  secure_document: "document",
  mnc: "document",
};

export const verificationLevelFor = (identifier: string): WorldVerificationLevel =>
  LEVEL_BY_IDENTIFIER[identifier] ?? "unknown";

export type WorldVerifyInput = {
  action: string;
  signal?: string;
  envelope: WorldProofEnvelope;
};

export type WorldVerifyResult =
  | {
      ok: true;
      nullifierHash: string;
      verificationLevel: WorldVerificationLevel;
      identifier: string;
      environment: string;
      userPresenceCompleted: boolean;
      identityAttested: boolean;
      credentialExpiresAt: string | null;
      raw: unknown;
    }
  | { ok: false; code: string; detail: string; raw?: unknown };

type WorldErrorBody = {
  code?: string;
  detail?: string;
  attribute?: string;
  success?: boolean;
  results?: { identifier?: string; success?: boolean; code?: string; detail?: string }[];
};

const describeFailure = (status: number, body: WorldErrorBody | null, text: string) => {
  const nested = body?.results?.find(entry => entry.code)?.detail;
  return {
    code: body?.code ?? `world_http_${status}`,
    detail: [body?.detail, nested, body?.attribute && `(field: ${body.attribute})`].filter(Boolean).join(" ") || text,
  };
};

/**
 * We send exactly one response item, so a per-item failure is a failure of the whole
 * check. Reading only the top-level `success` would let a 200 with a rejected item through.
 */
const anyItemFailed = (body: WorldErrorBody | null) => Boolean(body?.results?.some(entry => entry.success === false));

export const verifyWorldProof = async (input: WorldVerifyInput): Promise<WorldVerifyResult> => {
  if (!worldConfigured()) {
    return { ok: false, code: "not_configured", detail: "World ID credentials are absent; no proof was checked." };
  }

  const item = input.envelope.responses?.[0];
  if (!item?.nullifier) {
    return { ok: false, code: "invalid_proof", detail: "The envelope carries no response item with a nullifier." };
  }

  const { verifyEndpoint } = worldServerConfig();
  const body = { ...input.envelope, action: input.action };

  let response: Response;
  try {
    response = await fetch(verifyEndpoint, {
      method: "POST",
      headers: worldJsonHeaders(),
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch (error) {
    return { ok: false, code: "world_unreachable", detail: error instanceof Error ? error.message : "Network error" };
  }

  const text = await response.text();
  let parsed: WorldErrorBody | null = null;
  try {
    parsed = JSON.parse(text) as WorldErrorBody;
  } catch {
    parsed = null;
  }

  if (!response.ok || parsed?.success === false || anyItemFailed(parsed)) {
    return { ok: false, ...describeFailure(response.status, parsed, text), raw: parsed ?? text };
  }

  return {
    ok: true,
    nullifierHash: item.nullifier,
    verificationLevel: verificationLevelFor(item.identifier),
    identifier: item.identifier,
    environment: input.envelope.environment ?? "production",
    userPresenceCompleted: Boolean(input.envelope.user_presence_completed),
    identityAttested: Boolean(input.envelope.identity_attested),
    credentialExpiresAt: item.expires_at_min ? new Date(item.expires_at_min * 1000).toISOString() : null,
    raw: parsed ?? text,
  };
};

/** Reads the on-chain registration state of our RP. Never throws; the caller renders it. */
export const readRpStatus = async (): Promise<{ ok: boolean; status: number; body: unknown }> => {
  const { statusEndpoint } = worldServerConfig();
  if (!statusEndpoint) return { ok: false, status: 0, body: null };

  try {
    const response = await fetch(statusEndpoint, {
      headers: { "User-Agent": WORLD_USER_AGENT, accept: "application/json" },
      cache: "no-store",
    });
    const text = await response.text();
    try {
      return { ok: response.ok, status: response.status, body: JSON.parse(text) as unknown };
    } catch {
      return { ok: response.ok, status: response.status, body: text };
    }
  } catch (error) {
    return { ok: false, status: 0, body: error instanceof Error ? error.message : "Network error" };
  }
};
