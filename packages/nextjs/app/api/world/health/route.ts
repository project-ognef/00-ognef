import { fail, ok } from "~~/app/api/_lib/respond";
import { WORLD_ACTIONS, worldConfigured, worldServerConfig } from "~~/services/world/config";
import { nullifierStats } from "~~/services/world/nullifiers";
import { readRpStatus } from "~~/services/world/verify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RpStatus = { production_status?: string; staging_status?: string };

/**
 * Liveness for the World integration. `registration` is read from the real RP status
 * endpoint rather than asserted from config, so a deployment that *thinks* it is
 * registered but is not shows up as unregistered here instead of failing at proof time.
 */
export async function GET() {
  const { appId, rpId, statusEndpoint } = worldServerConfig();
  const configured = worldConfigured();

  if (!configured) {
    return ok({ configured: false, appId: appId || null, rpId: rpId || null, registration: null, simulated: true });
  }

  const status = await readRpStatus();
  const body = (status.ok ? (status.body as RpStatus | null) : null) ?? null;

  return ok({
    configured: true,
    appId,
    rpId,
    actions: WORLD_ACTIONS,
    registration: {
      reachable: status.ok,
      httpStatus: status.status,
      endpoint: statusEndpoint,
      production: body?.production_status ?? null,
      staging: body?.staging_status ?? null,
      raw: status.ok ? status.body : null,
    },
    replayGuard: nullifierStats(),
    simulated: !status.ok,
  });
}

export async function POST() {
  return fail("method_not_allowed", "Use GET", 405);
}
