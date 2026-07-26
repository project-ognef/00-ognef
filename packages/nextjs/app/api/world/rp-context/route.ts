import { resolveAction } from "../_lib/respondOutcome";
import { fail, failFromError, ok, readJson } from "~~/app/api/_lib/respond";
import { worldConfigured, worldPublicConfig } from "~~/services/world/config";
import { createRpContext } from "~~/services/world/rpContext";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mints a signed proof request for the browser.
 *
 * World ID 4.0 will not produce a proof without an `rp_context` signed by the registered
 * RP key, so the widget cannot be driven from the client alone. The key stays here; the
 * browser gets a nonce, a five-minute window and a signature scoped to one action.
 */
type Body = { action?: string };

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  const action = resolveAction("verifyHuman", body?.action);
  if (!action) return fail("unknown_action", "That action is not registered for this relying party.");

  if (!worldConfigured()) {
    return ok({ configured: false, simulated: true, action, rpContext: null, appId: worldPublicConfig.appId || null });
  }

  try {
    return ok({
      configured: true,
      simulated: false,
      action,
      appId: worldPublicConfig.appId,
      rpContext: createRpContext(action),
    });
  } catch (error) {
    return failFromError(error, "rp_context_failed", 500);
  }
}

export async function GET() {
  return fail("method_not_allowed", "Use POST", 405);
}
