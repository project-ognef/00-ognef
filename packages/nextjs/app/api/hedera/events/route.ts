import { failFromError, ok } from "~~/app/api/_lib/respond";
import { hederaConfig } from "~~/services/hedera/config";
import { readEvents } from "~~/services/hedera/hcs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limitParam = Number(new URL(request.url).searchParams.get("limit"));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 25;

  if (!hederaConfig.topicId) {
    return ok({ topicId: null, events: [], message: "No HCS topic configured yet." });
  }
  try {
    return ok(await readEvents(limit));
  } catch (error) {
    return failFromError(error, "mirror_unreachable", 502);
  }
}
