import { fail, failFromError, ok } from "~~/app/api/_lib/respond";
import type { OgModelsResponse } from "~~/services/og/apiTypes";
import { defaultModelRef, fetchModels, isAttested } from "~~/services/og/models";

// Node runtime for parity with the other 0G handlers; the catalogue itself needs no key.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const force = new URL(request.url).searchParams.get("refresh") === "1";

  try {
    const catalogue = await fetchModels(force);
    const body: OgModelsResponse = {
      models: catalogue.models,
      attestedModelIds: catalogue.models.filter(isAttested).map(model => model.id),
      defaultModelRef: defaultModelRef(),
      fetchedAt: catalogue.fetchedAt,
      cached: catalogue.cached,
    };
    return ok(body);
  } catch (error) {
    return failFromError(error, "catalogue_unreachable", 502);
  }
}

export async function POST() {
  return fail("method_not_allowed", "Use GET", 405);
}
