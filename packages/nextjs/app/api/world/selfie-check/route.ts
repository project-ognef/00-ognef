import { type WorldCheckBody, resolveAction, respondOutcome } from "../_lib/respondOutcome";
import { fail, failFromError, readJson } from "~~/app/api/_lib/respond";
import { runWorldCheck } from "~~/services/world/flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Fresh presence, immediately before a physical action by a robot.
 *
 * This is not "is there a face credential on file". A World ID face credential is valid for
 * ninety days; a robot about to move in the physical world needs to know a specific human
 * is present *now*, so the evidence this route writes expires in ten minutes and any
 * decision taken after that must ask again.
 */
const PRESENCE_TTL_MS = 10 * 60 * 1000;

const REASON =
  "A physical action needs presence at the moment of the decision. A 90-day face credential proves enrolment, not that the human is here now, so it cannot gate this.";

type Body = WorldCheckBody & { purpose?: string };

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  const purpose = body?.purpose?.trim();
  if (!purpose) return fail("purpose_required", "State the physical action this presence check is gating.");

  const action = resolveAction("freshPresence", body?.action);
  if (!action) return fail("unknown_action", "That action is not registered for this relying party.");

  const expiresAt = new Date(Date.now() + PRESENCE_TTL_MS).toISOString();

  try {
    const outcome = await runWorldCheck({
      action,
      entityId: body?.entityId,
      signal: body?.signal,
      envelope: body?.envelope ?? null,
      minimizedDisclosure: ["fresh-presence"],
      disclosureReason: REASON,
      attributes: { purpose, presenceWindowMinutes: PRESENCE_TTL_MS / 60000, credential: "selfie" },
      expiresAt,
      kindOverride: "selfie_check",
    });

    return respondOutcome(outcome, { action, purpose, expiresAt, presenceWindowMs: PRESENCE_TTL_MS });
  } catch (error) {
    return failFromError(error, "world_selfie_check_failed", 502);
  }
}

export async function GET() {
  return fail("method_not_allowed", "Use POST", 405);
}
