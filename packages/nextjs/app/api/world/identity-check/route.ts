import { type WorldCheckBody, resolveAction, respondOutcome } from "../_lib/respondOutcome";
import { fail, failFromError, readJson } from "~~/app/api/_lib/respond";
import {
  ATTRIBUTE_META,
  MIN_REASON_LENGTH,
  type MinimizedAttribute,
  disclosureSentence,
  isMinimizedAttribute,
  toWorldIdentityAttribute,
} from "~~/services/world/attributes";
import { runWorldCheck } from "~~/services/world/flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * One minimized attribute, one written reason.
 *
 * The route refuses more than one attribute and refuses a thin justification, because the
 * cheapest way to overcollect is to ask for a bundle "just in case". What is persisted is
 * the predicate answer, the single attribute name, and the reason — never the document.
 */
type Body = WorldCheckBody & { attribute?: string; reason?: string; country?: string };

type Parsed =
  | { ok: false; response: Response }
  | { ok: true; attribute: MinimizedAttribute; reason: string; country?: string };

const validate = (body: Body | null): Parsed => {
  if (!isMinimizedAttribute(body?.attribute)) {
    const message = "Request exactly one of: age_over_18, age_over_21, nationality, residency.";
    return { ok: false, response: fail("invalid_attribute", message) };
  }
  const reason = body?.reason?.trim() ?? "";
  if (reason.length < MIN_REASON_LENGTH) {
    const message = `Give a reason of at least ${MIN_REASON_LENGTH} characters.`;
    return { ok: false, response: fail("reason_required", message) };
  }
  const attribute: MinimizedAttribute = body.attribute;
  const country = body?.country?.trim().toUpperCase();
  if (ATTRIBUTE_META[attribute].needsCountry && !toWorldIdentityAttribute(attribute, country)) {
    const message = "This predicate needs an ISO 3166-1 alpha-3 country code to test against.";
    return { ok: false, response: fail("country_required", message) };
  }
  return { ok: true, attribute, reason, country };
};

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  const parsed = validate(body);
  if (!parsed.ok) return parsed.response;

  const { attribute, reason, country } = parsed;
  const action = resolveAction("identityAttribute", body?.action);
  if (!action) return fail("unknown_action", "That action is not registered for this relying party.");

  try {
    const outcome = await runWorldCheck({
      action,
      entityId: body?.entityId,
      signal: body?.signal,
      envelope: body?.envelope ?? null,
      minimizedDisclosure: [attribute],
      disclosureReason: reason,
      attributes: { requested: attribute, ...(country ? { country } : {}) },
      kindOverride: "identity_check",
    });

    return respondOutcome(outcome, {
      action,
      attribute,
      country: country ?? null,
      requestedFilter: toWorldIdentityAttribute(attribute, country),
      disclosureSentence: disclosureSentence(attribute, reason, country),
    });
  } catch (error) {
    return failFromError(error, "world_identity_check_failed", 502);
  }
}

export async function GET() {
  return fail("method_not_allowed", "Use POST", 405);
}
