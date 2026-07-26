/**
 * The real 0G Private Computer call.
 *
 * There is no fallback model and no stand-in: `X-0G-Provider-Allow-Fallbacks: false` plus
 * `trust-mode: private` means the gateway either serves the attested provider or it fails,
 * and a failure is returned as a failure. The gateway also fronts unattested models, so
 * the caller must check the catalogue before asking — this module will send whatever model
 * it is given, and the route is where that is gated.
 *
 * `insufficient_balance` (HTTP 402) is a first-class outcome, not an error to be smoothed
 * over. It is the current, verified state of this account, and it is reported as itself.
 */
import { ogAuthHeaders, ogConfig, ogConfigured } from "./config";
import { OG_CREDITS_URL } from "./constants";
import {
  EMPTY_RATE_LIMIT,
  type OgRateLimit,
  findTeeVerified,
  readCompletionText,
  readErrorCode,
  readErrorMessage,
  readRateLimit,
  readRequestId,
  readServedModel,
  readUsage,
} from "./gatewayEvidence";

const REQUEST_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_TOKENS = 512;

export type OgUsage = { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };

export type OgInferenceSuccess = {
  ok: true;
  text: string;
  /** The model the gateway reports having served, falling back to the one requested. */
  model: string;
  requestId: string | null;
  /** "unknown" when the response carried no tee_verified key anywhere — never assumed. */
  teeVerified: boolean | "unknown";
  /** Where tee_verified was found, so the claim is auditable rather than trusted. */
  teeVerifiedPath: string | null;
  rateLimit: OgRateLimit;
  usage: OgUsage | null;
  durationMs: number;
  raw: unknown;
};

export type OgInferenceFailureCode = "insufficient_balance" | "not_configured" | "unauthorized" | "http_error";

export type OgInferenceFailure = {
  ok: false;
  code: OgInferenceFailureCode;
  message: string;
  /** Present when a network round trip happened; null when the call never left the box. */
  status: number | null;
  requestId: string | null;
  rateLimit: OgRateLimit;
  durationMs: number;
  raw: unknown;
  /** Only set for insufficient_balance: where an operator resolves it. */
  topUpUrl?: string;
};

export type OgInferenceResult = OgInferenceSuccess | OgInferenceFailure;

export type OgInferenceInput = {
  prompt: string;
  model?: string;
  maxTokens?: number;
  system?: string;
};

/** Logged once per successful run: the path of tee_verified is undocumented and worth keeping. */
let loggedFirstSuccess = false;

const classify = (status: number, code: string | null): OgInferenceFailureCode => {
  if (status === 402 || code === "insufficient_balance") return "insufficient_balance";
  if (status === 401 || status === 403) return "unauthorized";
  return "http_error";
};

const buildBody = (input: OgInferenceInput, model: string) => ({
  model,
  messages: [
    ...(input.system ? [{ role: "system" as const, content: input.system }] : []),
    { role: "user" as const, content: input.prompt },
  ],
  max_tokens: input.maxTokens ?? DEFAULT_MAX_TOKENS,
  // Asks the gateway to attach TEE verification to the response trace.
  verify_tee: true,
});

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // A gateway or proxy error page is not JSON. Keep it as evidence rather than dropping it.
    return { nonJsonBody: text.slice(0, 2000) };
  }
};

const failure = (
  code: OgInferenceFailureCode,
  message: string,
  extra: Partial<OgInferenceFailure> & { durationMs: number },
): OgInferenceFailure => ({
  ok: false,
  code,
  message,
  status: extra.status ?? null,
  requestId: extra.requestId ?? null,
  rateLimit: extra.rateLimit ?? EMPTY_RATE_LIMIT,
  durationMs: extra.durationMs,
  raw: extra.raw ?? null,
  ...(code === "insufficient_balance" ? { topUpUrl: OG_CREDITS_URL } : {}),
});

const toSuccess = (params: {
  body: unknown;
  response: Response;
  model: string;
  durationMs: number;
}): OgInferenceSuccess => {
  const { body, response, model, durationMs } = params;
  const probe = findTeeVerified(body);

  if (!loggedFirstSuccess) {
    loggedFirstSuccess = true;
    // The tee_verified path is undocumented; the first raw body is the record of where it lives.
    console.info("[og/inference] first successful response", JSON.stringify({ teeProbe: probe, body }));
  }

  return {
    ok: true,
    text: readCompletionText(body),
    model: readServedModel(body) ?? model,
    requestId: readRequestId(response.headers, body),
    teeVerified: probe.value,
    teeVerifiedPath: probe.path,
    rateLimit: readRateLimit(response.headers),
    usage: readUsage(body),
    durationMs,
    raw: body,
  };
};

export const runInference = async (input: OgInferenceInput): Promise<OgInferenceResult> => {
  const startedAt = Date.now();
  const model = input.model ?? ogConfig.modelRef;

  if (!ogConfigured()) {
    return failure("not_configured", "0G Private Computer is not configured. Set OG_PC_API_KEY.", {
      durationMs: Date.now() - startedAt,
    });
  }

  let response: Response;
  try {
    response = await fetch(`${ogConfig.baseUrl}/chat/completions`, {
      method: "POST",
      headers: ogAuthHeaders(),
      body: JSON.stringify(buildBody(input, model)),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "0G gateway unreachable";
    return failure("http_error", message, { durationMs: Date.now() - startedAt });
  }

  const body = await parseBody(response);
  const durationMs = Date.now() - startedAt;

  if (!response.ok) {
    const code = classify(response.status, readErrorCode(body));
    return failure(code, readErrorMessage(body, `0G gateway returned ${response.status}`), {
      status: response.status,
      requestId: readRequestId(response.headers, body),
      rateLimit: readRateLimit(response.headers),
      durationMs,
      raw: body,
    });
  }

  return toSuccess({ body, response, model, durationMs });
};
