import { type WorldCheckBody, resolveAction, respondOutcome } from "../_lib/respondOutcome";
import { fail, failFromError, readJson } from "~~/app/api/_lib/respond";
import { WORLD_ACTIONS } from "~~/services/world/config";
import { runWorldCheck } from "~~/services/world/flow";

// The anchoring step reaches the Hedera SDK, which resolves a gRPC-web browser build on
// the edge runtime without throwing. Every World route pins Node explicitly.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = WorldCheckBody & { agentEntityId?: string };

/**
 * Uniqueness proof for one registered action.
 *
 * Two actions land here. `verify-human` establishes that a node is one unique person.
 * `authorize-agent` is the one that matters for agentic systems: the human proves
 * personhood, and *that* proof is what mints the agent's mandate — the agent never holds
 * standalone authority, it holds a delegation whose root is a live human proof. A generic
 * login cannot express that, which is exactly why we do not ship one.
 */
const REASONS: Record<string, string> = {
  [WORLD_ACTIONS.verifyHuman]:
    "Sybil resistance: the node must be bound to one unique person. Personhood is the only fact needed, so it is the only fact requested.",
  [WORLD_ACTIONS.authorizeAgent]:
    "The agent's mandate derives from a live human proof. Without a fresh, unique personhood proof there is no authority for the agent to inherit.",
};

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  const action = resolveAction("verifyHuman", body?.action);
  if (!action) return fail("unknown_action", "That action is not registered for this relying party.");

  try {
    const outcome = await runWorldCheck({
      action,
      entityId: body?.entityId,
      signal: body?.signal,
      envelope: body?.envelope ?? null,
      minimizedDisclosure: ["proof-of-personhood"],
      disclosureReason: REASONS[action] ?? REASONS[WORLD_ACTIONS.verifyHuman],
      attributes: {
        purpose: action === WORLD_ACTIONS.authorizeAgent ? "mint-agent-mandate" : "establish-personhood",
        ...(body?.agentEntityId ? { mandateFor: body.agentEntityId } : {}),
      },
    });

    return respondOutcome(outcome, { action, agentEntityId: body?.agentEntityId ?? null });
  } catch (error) {
    return failFromError(error, "world_verify_failed", 502);
  }
}

export async function GET() {
  return fail("method_not_allowed", "Use POST", 405);
}
