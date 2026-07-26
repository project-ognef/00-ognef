import { type WorldAnchor, anchorVerification } from "./anchor";
import { worldConfigured } from "./config";
import { claimNullifier } from "./nullifiers";
import { type WorldProofEnvelope, type WorldVerificationLevel, verifyWorldProof } from "./verify";
import type { Verification, VerificationKind } from "~~/types/ognef";

/**
 * The pipeline every World check runs through: verify the proof against the RP endpoint,
 * refuse a replayed nullifier, anchor the evidence, and hand back a projection-ready draft.
 *
 * The three routes differ only in what they ask for and how they justify it, so the order
 * of these steps lives here once. Verification never grants authority — the draft it
 * returns is evidence, and the caller decides what, if anything, that evidence unlocks.
 */

export type WorldVerificationDraft = Omit<Verification, "id" | "verifiedAt" | "entityId">;

export type WorldCheckInput = {
  action: string;
  entityId?: string;
  signal?: string;
  envelope?: WorldProofEnvelope | null;
  minimizedDisclosure: string[];
  disclosureReason: string;
  attributes: Record<string, unknown>;
  /** Evidence lifetime, e.g. the ten-minute presence window. Null means it does not lapse. */
  expiresAt?: string | null;
  kindOverride?: VerificationKind;
};

export type WorldCheckOutcome =
  | { status: "verified"; draft: WorldVerificationDraft; anchor: WorldAnchor | null; nullifierHash: string }
  | { status: "simulated"; draft: WorldVerificationDraft; reason: string; requestShape: Record<string, unknown> }
  | { status: "duplicate"; code: "nullifier_replayed"; detail: string; firstSeenAt: string }
  | { status: "rejected"; code: string; detail: string; raw?: unknown };

const KIND_BY_LEVEL: Record<WorldVerificationLevel, VerificationKind> = {
  orb: "world_id_orb",
  device: "world_id_device",
  selfie: "selfie_check",
  document: "identity_check",
  unknown: "custom",
};

/**
 * Honest degradation. No proof reached us — because the credential is not available to
 * this RP, or because World is unconfigured here — so we emit the request we *would* have
 * sent, tagged `simulated`, and never a verification.
 */
const simulate = (input: WorldCheckInput, reason: string): WorldCheckOutcome => ({
  status: "simulated",
  reason,
  requestShape: {
    endpoint: "POST https://developer.world.org/api/v4/verify/{rp_id}",
    action: input.action,
    signal: input.signal,
    body: { protocol_version: "4.0", nonce: "<32-byte hex>", action: input.action, responses: ["<ResponseItemV4>"] },
  },
  draft: {
    kind: input.kindOverride ?? "custom",
    nullifierHash: null,
    merkleRoot: null,
    proof: null,
    attributes: input.attributes,
    minimizedDisclosure: input.minimizedDisclosure,
    disclosureReason: input.disclosureReason,
    expiresAt: input.expiresAt ?? null,
    rawResponse: { simulated: true, reason },
    simulated: true,
  },
});

export const runWorldCheck = async (input: WorldCheckInput): Promise<WorldCheckOutcome> => {
  if (!worldConfigured()) return simulate(input, "World ID is not configured in this deployment.");
  if (!input.envelope) {
    return simulate(input, "No proof was produced by the World App, so nothing was verified.");
  }

  const verified = await verifyWorldProof({ action: input.action, signal: input.signal, envelope: input.envelope });
  if (!verified.ok) return { status: "rejected", code: verified.code, detail: verified.detail, raw: verified.raw };

  const claim = claimNullifier({
    action: input.action,
    nullifierHash: verified.nullifierHash,
    entityId: input.entityId,
  });
  if (!claim.fresh) {
    return {
      status: "duplicate",
      code: "nullifier_replayed",
      detail: `This person already completed "${input.action}". One human, one proof, per action.`,
      firstSeenAt: claim.duplicateOf,
    };
  }

  const anchor = await anchorVerification({
    action: input.action,
    subjectId: input.entityId,
    nullifierHash: verified.nullifierHash,
    verificationLevel: verified.verificationLevel,
  });

  return {
    status: "verified",
    nullifierHash: verified.nullifierHash,
    anchor,
    draft: {
      kind: input.kindOverride ?? KIND_BY_LEVEL[verified.verificationLevel],
      nullifierHash: verified.nullifierHash,
      merkleRoot: input.envelope.responses[0]?.merkle_root ?? null,
      proof: { identifier: verified.identifier, protocolVersion: input.envelope.protocol_version },
      attributes: {
        ...input.attributes,
        action: input.action,
        verificationLevel: verified.verificationLevel,
        environment: verified.environment,
        userPresenceCompleted: verified.userPresenceCompleted,
        identityAttested: verified.identityAttested,
        ...(anchor ? { hcsSequenceNumber: anchor.sequenceNumber, hashscanUrl: anchor.hashscanUrl } : {}),
      },
      minimizedDisclosure: input.minimizedDisclosure,
      disclosureReason: input.disclosureReason,
      expiresAt: input.expiresAt ?? verified.credentialExpiresAt,
      rawResponse: { world: verified.raw, anchored: Boolean(anchor) },
      simulated: false,
    },
  };
};
