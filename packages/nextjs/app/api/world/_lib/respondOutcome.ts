import { fail, ok } from "~~/app/api/_lib/respond";
import { WORLD_ACTIONS, WORLD_ACTION_VALUES, type WorldActionKey } from "~~/services/world/config";
import type { WorldCheckOutcome } from "~~/services/world/flow";
import type { WorldProofEnvelope } from "~~/services/world/verify";

/** Fields every World check route accepts, on top of its own flow-specific ones. */
export type WorldCheckBody = {
  action?: string;
  entityId?: string;
  signal?: string;
  envelope?: WorldProofEnvelope | null;
};

/**
 * Only the four actions registered for this RP are addressable. A client-supplied action
 * would otherwise silently change the nullifier scope, which is the whole replay boundary.
 */
export const resolveAction = (fallback: WorldActionKey, requested?: string) => {
  if (!requested) return WORLD_ACTIONS[fallback];
  if (requested in WORLD_ACTIONS) return WORLD_ACTIONS[requested as WorldActionKey];
  return WORLD_ACTION_VALUES.includes(requested) ? requested : null;
};

/**
 * Maps the pipeline outcome onto real HTTP. A replay is 409, not 400: the proof was valid,
 * the request was not. A rejection carries World's own code so the UI can tell "you
 * cancelled" apart from "we are not configured".
 */
export const respondOutcome = (outcome: WorldCheckOutcome, extra: Record<string, unknown> = {}) => {
  switch (outcome.status) {
    case "verified":
      return ok({
        verified: true,
        simulated: false,
        nullifierHash: outcome.nullifierHash,
        anchor: outcome.anchor,
        verification: outcome.draft,
        ...extra,
      });
    case "simulated":
      return ok({
        verified: false,
        simulated: true,
        reason: outcome.reason,
        requestShape: outcome.requestShape,
        verification: outcome.draft,
        ...extra,
      });
    case "duplicate":
      return fail(outcome.code, outcome.detail, 409, { firstSeenAt: outcome.firstSeenAt });
    case "rejected":
      return fail(outcome.code, outcome.detail, 400, outcome.raw);
  }
};
