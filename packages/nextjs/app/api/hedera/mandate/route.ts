import { fail, failFromError, ok, readJson } from "~~/app/api/_lib/respond";
import { hederaConfigured } from "~~/services/hedera/config";
import { appendEvent } from "~~/services/hedera/hcs";
import { issueMandateToken } from "~~/services/hedera/hts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { scope?: string; spendCapTinybar?: number; agentEntityId?: string };

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  if (!body?.scope || !body.agentEntityId) return fail("invalid_body", "scope and agentEntityId are required");
  if (!Number.isInteger(body.spendCapTinybar) || (body.spendCapTinybar as number) <= 0) {
    return fail("invalid_body", "spendCapTinybar must be a positive integer");
  }

  if (!hederaConfigured()) {
    return ok({ configured: false, simulated: true, message: "Hedera is not configured; no token was minted." });
  }

  try {
    const token = await issueMandateToken({
      scope: body.scope,
      spendCapTinybar: body.spendCapTinybar as number,
      agentEntityId: body.agentEntityId,
    });

    // Anchoring is best-effort: a minted mandate is still valid if the log write fails,
    // and swallowing the token id would be worse than a gap in the log.
    let anchor = null;
    try {
      anchor = await appendEvent({
        eventId: `evt_${token.tokenId}`,
        eventType: "mandate.issued",
        occurredAt: new Date().toISOString(),
        subjectId: body.agentEntityId,
        result: "completed",
        evidenceRefs: [token.transactionId],
      });
    } catch {
      anchor = null;
    }

    return ok({ configured: true, simulated: false, ...token, anchor });
  } catch (error) {
    return failFromError(error, "mandate_mint_failed", 502);
  }
}
