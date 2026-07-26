import { fail, failFromError, ok, readJson } from "~~/app/api/_lib/respond";
import { hederaConfigured } from "~~/services/hedera/config";
import { type OgnefEvent, appendEvent } from "~~/services/hedera/hcs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = Partial<OgnefEvent> & { topicId?: string };

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  if (!body?.eventType) return fail("invalid_body", "eventType is required");

  if (!hederaConfigured()) {
    return ok({ configured: false, simulated: true, message: "Hedera is not configured; the event was not anchored." });
  }

  const event: OgnefEvent = {
    eventId: body.eventId ?? `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
    eventType: body.eventType,
    // The server owns the timestamp; a client-supplied one is untrusted input.
    occurredAt: new Date().toISOString(),
    actorId: body.actorId,
    subjectId: body.subjectId,
    mandateId: body.mandateId,
    result: body.result,
    evidenceRefs: body.evidenceRefs,
  };

  try {
    return ok({ configured: true, simulated: false, event, ...(await appendEvent(event, body.topicId)) });
  } catch (error) {
    return failFromError(error, "event_append_failed", 502);
  }
}
