import { hederaConfigured } from "~~/services/hedera/config";
import { appendEvent } from "~~/services/hedera/hcs";

/**
 * Anchors a completed verification to the HCS event log.
 *
 * The nullifier goes on the topic deliberately: it is RP-scoped and action-scoped, so it
 * cannot be correlated across relying parties, and publishing it is what makes the replay
 * check auditable by someone who does not trust our in-memory Map.
 *
 * Anchoring is best-effort by design. Hedera being down is a durability problem for the
 * log, not grounds to tell a human their proof failed, so every failure is swallowed and
 * reported as `anchor: null` rather than propagated.
 */

export type WorldAnchor = {
  topicId: string;
  sequenceNumber: number | null;
  transactionId: string;
  hashscanUrl: string;
};

export const anchorVerification = async (input: {
  action: string;
  subjectId?: string;
  nullifierHash: string;
  verificationLevel: string;
}): Promise<WorldAnchor | null> => {
  if (!hederaConfigured()) return null;

  try {
    const receipt = await appendEvent({
      eventId: `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
      eventType: "identity.verified",
      occurredAt: new Date().toISOString(),
      actorId: "world-id",
      subjectId: input.subjectId,
      result: `${input.verificationLevel}:${input.action}`,
      evidenceRefs: [input.nullifierHash],
    });
    return {
      topicId: receipt.topicId,
      sequenceNumber: receipt.sequenceNumber,
      transactionId: receipt.transactionId,
      hashscanUrl: receipt.hashscanUrl,
    };
  } catch {
    return null;
  }
};
