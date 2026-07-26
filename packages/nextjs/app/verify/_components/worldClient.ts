import type { WorldRpContext } from "~~/services/world/rpContext";
import type { WorldProofEnvelope, WorldResponseItem } from "~~/services/world/verify";
import type { Verification } from "~~/types/ognef";

/**
 * The browser's side of the World integration.
 *
 * Nothing here decides anything. The proof is produced by the World App, checked by our
 * server against the v4 relying-party endpoint, and only then turned into evidence. When
 * the server says `simulated`, that flag rides all the way into the projection so a demo
 * can never imply a proof was checked when it was not.
 */

export type VerificationDraft = Omit<Verification, "id" | "verifiedAt" | "entityId">;

export type WorldRoute = "verify" | "selfie-check" | "identity-check";

export type WorldAnchorSummary = { sequenceNumber: number | null; transactionId: string; hashscanUrl: string } | null;

export type WorldCheckPayload = {
  verified: boolean;
  simulated: boolean;
  verification: VerificationDraft;
  action?: string;
  reason?: string;
  nullifierHash?: string;
  anchor?: WorldAnchorSummary;
  expiresAt?: string;
  disclosureSentence?: string;
  requestShape?: Record<string, unknown>;
};

export type WorldCallResult = { ok: true; data: WorldCheckPayload } | { ok: false; code: string; message: string };

/** Every flow takes the same three things: a subject, a gate, and somewhere to put evidence. */
export type FlowProps = {
  disabled: boolean;
  entityId?: string;
  onComplete: (draft: VerificationDraft, payload: WorldCheckPayload) => void;
};

const readError = async (response: Response, fallback: string) => {
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string } };
    return { code: body.error?.code ?? "request_failed", message: body.error?.message ?? fallback };
  } catch {
    return { code: "request_failed", message: fallback };
  }
};

export const postWorldCheck = async (route: WorldRoute, body: Record<string, unknown>): Promise<WorldCallResult> => {
  let response: Response;
  try {
    response = await fetch(`/api/world/${route}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: "network_error", message: "The check could not be sent. Is the app still running?" };
  }

  if (!response.ok) {
    const { code, message } = await readError(response, `The check failed with HTTP ${response.status}.`);
    return { ok: false, code, message };
  }

  return { ok: true, data: (await response.json()) as WorldCheckPayload };
};

export const fetchRpContext = async (action: string): Promise<WorldRpContext | null> => {
  const response = await fetch("/api/world/rp-context", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action }),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { rpContext?: WorldRpContext | null };
  return body.rpContext ?? null;
};

export type WorldHealth = {
  configured: boolean;
  appId: string | null;
  rpId: string | null;
  registration: { reachable: boolean; production: string | null; staging: string | null } | null;
  replayGuard?: { tracked: number; actions: string[] };
};

export const fetchWorldHealth = async (): Promise<WorldHealth | null> => {
  try {
    const response = await fetch("/api/world/health", { cache: "no-store" });
    return response.ok ? ((await response.json()) as WorldHealth) : null;
  } catch {
    return null;
  }
};

/**
 * An IDKit result is already the envelope the v4 endpoint wants, minus the action, which
 * the server asserts itself. A session proof carries no action and therefore no per-action
 * nullifier scope, so it is not usable as a uniqueness proof here.
 */
type IdKitLike = {
  protocol_version: "3.0" | "4.0";
  nonce: string;
  action?: string;
  environment?: string;
  user_presence_completed?: boolean;
  identity_attested?: boolean;
  responses: WorldResponseItem[];
};

export const toEnvelope = (result: unknown): WorldProofEnvelope | null => {
  const candidate = result as IdKitLike | null;
  if (!candidate?.responses?.length || !candidate.nonce || !candidate.action) return null;
  return {
    protocol_version: candidate.protocol_version,
    nonce: candidate.nonce,
    action: candidate.action,
    environment: candidate.environment,
    user_presence_completed: candidate.user_presence_completed,
    identity_attested: candidate.identity_attested,
    responses: candidate.responses,
  };
};

/** Codes that mean "this credential is not available to us", not "the user said no". */
const UNAVAILABLE_CODES = new Set([
  "credential_unavailable",
  "world_id_4_not_available",
  "world_id_3_not_available",
  "identity_attributes_not_matched",
]);

export const isCredentialUnavailable = (code: string) => UNAVAILABLE_CODES.has(code);

export const WORLD_ID_DISCLOSURE = {
  discloses: "A nullifier hash bound to this one action.",
  withholds: "Name, document, biometric template, wallet history, and any link to other actions.",
  reason:
    "Sybil resistance: the action must be bound to one unique person. Personhood is the only fact needed, so it is the only fact requested.",
};

export const AGENT_DISCLOSURE = {
  discloses: "A nullifier hash bound to the authorize-agent action, plus the id of the agent it authorizes.",
  withholds: "Name, document, biometric template, and any link to the human's other actions.",
  reason:
    "The agent has no authority of its own. Its mandate is minted by this human proof, so the proof must be unique, live and scoped to this one delegation.",
};

export const SELFIE_DISCLOSURE = {
  discloses: "A fresh-presence signal, valid for ten minutes.",
  withholds: "The captured image, any stored face template, and identity attributes.",
  reason:
    "Fresh liveness is required immediately before a physical action; a 90-day World ID face credential proves enrolment, not that the human is here now.",
};
