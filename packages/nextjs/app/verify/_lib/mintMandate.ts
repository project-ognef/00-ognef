import type { CapabilityToken } from "~~/types/ognef";

/**
 * The mandate an `authorize-agent` proof mints.
 *
 * Deliberately narrow and short-lived: an agent authorized by one human proof gets a
 * one-hour window, no spend, and the proof's nullifier as its replay nonce — so the
 * mandate is traceable back to the exact proof that created it, and a replayed proof
 * cannot mint a second one.
 */

const MANDATE_TTL_MS = 60 * 60 * 1000;

export const buildAgentMandate = (input: {
  agentEntityId: string;
  humanEntityId: string;
  nullifierHash?: string;
}): Omit<CapabilityToken, "id" | "createdAt"> => ({
  agentEntityId: input.agentEntityId,
  humanEntityId: input.humanEntityId,
  hederaTokenId: null,
  hederaTxId: null,
  hashscanUrl: null,
  scope: "agent.act-on-behalf-of-human",
  // Authority to act is not authority to spend. A spend cap is issued separately, on the
  // Payments surface, against its own decision.
  spendCapTinybar: 0,
  spentTinybar: 0,
  allowlistAddresses: [],
  networkAllowlist: [],
  expiresAt: new Date(Date.now() + MANDATE_TTL_MS).toISOString(),
  replayNonce: input.nullifierHash ?? null,
  revokedAt: null,
});
