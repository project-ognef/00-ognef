import { failFromError, ok } from "~~/app/api/_lib/respond";
import { hederaConfigured } from "~~/services/hedera/config";
import { ensureTopic } from "~~/services/hedera/hcs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  if (!hederaConfigured()) {
    return ok({ configured: false, simulated: true, message: "Hedera is not configured; no topic was created." });
  }
  try {
    return ok({ configured: true, simulated: false, ...(await ensureTopic()) });
  } catch (error) {
    return failFromError(error, "topic_create_failed", 502);
  }
}
