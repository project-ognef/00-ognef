/**
 * Evidence extracted from a Private Computer response, kept separate from the call itself.
 *
 * Two things here are deliberately defensive:
 *
 * 1. `tee_verified` is not documented and its JSON path is unconfirmed, so it is found by
 *    a bounded deep search over the response body rather than by assuming a shape. When it
 *    is genuinely absent the answer is the string "unknown", never `false` and never a
 *    quiet `true` — an absent attestation is a gap in the record, not a negative result.
 * 2. Rate-limit headers are read individually and default to null, so a header the gateway
 *    stops sending degrades one field instead of the whole evidence block.
 */

export type OgRateLimit = {
  limitRequests: number | null;
  remainingRequests: number | null;
  resetRequests: string | null;
  limitDay: number | null;
  remainingDay: number | null;
};

export const EMPTY_RATE_LIMIT: OgRateLimit = {
  limitRequests: null,
  remainingRequests: null,
  resetRequests: null,
  limitDay: null,
  remainingDay: null,
};

const headerNumber = (headers: Headers, name: string): number | null => {
  const raw = headers.get(name);
  if (raw === null) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

export const readRateLimit = (headers: Headers): OgRateLimit => ({
  limitRequests: headerNumber(headers, "x-ratelimit-limit-requests"),
  remainingRequests: headerNumber(headers, "x-ratelimit-remaining-requests"),
  resetRequests: headers.get("x-ratelimit-reset-requests"),
  limitDay: headerNumber(headers, "x-ratelimit-limit-day"),
  remainingDay: headerNumber(headers, "x-ratelimit-remaining-day"),
});

export const readRequestId = (headers: Headers, body: unknown): string | null => {
  const fromHeader = headers.get("x-request-id");
  if (fromHeader) return fromHeader;
  const fromBody = (body as { request_id?: unknown } | null)?.request_id;
  return typeof fromBody === "string" ? fromBody : null;
};

/** `tee_verified`, `teeVerified`, `TEE-Verified` all normalise to the same probe key. */
const isTeeVerifiedKey = (key: string) => key.toLowerCase().replace(/[-_\s]/g, "") === "teeverified";

const MAX_DEPTH = 8;

export type TeeProbe = { value: boolean | "unknown"; path: string | null };

/**
 * Breadth-first so the shallowest match wins if the gateway ever repeats the key. Depth is
 * capped because the body is untrusted input and a cyclic or pathological structure must
 * not be able to hang a request handler.
 */
export const findTeeVerified = (body: unknown): TeeProbe => {
  const queue: Array<{ node: unknown; path: string; depth: number }> = [{ node: body, path: "$", depth: 0 }];
  const seen = new Set<object>();

  while (queue.length > 0) {
    const current = queue.shift() as { node: unknown; path: string; depth: number };
    const { node, path, depth } = current;
    if (node === null || typeof node !== "object" || depth > MAX_DEPTH) continue;
    if (seen.has(node)) continue;
    seen.add(node);

    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      const childPath = Array.isArray(node) ? `${path}[${key}]` : `${path}.${key}`;
      if (isTeeVerifiedKey(key) && typeof value === "boolean") return { value, path: childPath };
      queue.push({ node: value, path: childPath, depth: depth + 1 });
    }
  }

  return { value: "unknown", path: null };
};

type ChatCompletion = {
  choices?: Array<{ message?: { content?: unknown } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  model?: unknown;
};

export const readCompletionText = (body: unknown): string => {
  const content = (body as ChatCompletion | null)?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
};

export const readUsage = (body: unknown) => (body as ChatCompletion | null)?.usage ?? null;

export const readServedModel = (body: unknown): string | null => {
  const model = (body as ChatCompletion | null)?.model;
  return typeof model === "string" ? model : null;
};

export const readErrorMessage = (body: unknown, fallback: string): string => {
  const error = (body as { error?: { message?: unknown } } | null)?.error;
  return typeof error?.message === "string" ? error.message : fallback;
};

export const readErrorCode = (body: unknown): string | null => {
  const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
  return typeof code === "string" ? code : null;
};
