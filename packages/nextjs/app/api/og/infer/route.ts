import { fail, readJson } from "~~/app/api/_lib/respond";
import { hederaConfigured } from "~~/services/hedera/config";
import { appendEvent } from "~~/services/hedera/hcs";
import type { OgAnchor, OgEvidence, OgInferFailureBody, OgInferSuccessBody } from "~~/services/og/apiTypes";
import { ogConfig } from "~~/services/og/config";
import { artifactHashFor, modelHashFor } from "~~/services/og/hashes";
import { type OgInferenceFailure, runInference } from "~~/services/og/inference";
import { type OgModel, findModel, isAttested } from "~~/services/og/models";

// The Hedera SDK resolves a different gRPC-web build on the edge runtime without throwing,
// and node:crypto backs the hashes, so this handler pins Node explicitly.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PROMPT_CHARS = 8000;

type Body = { prompt?: unknown; model?: unknown; agentEntityId?: unknown; maxTokens?: unknown };

const HTTP_STATUS: Record<OgInferFailureBody["error"]["code"], number> = {
  invalid_body: 400,
  not_configured: 503,
  model_not_attested: 409,
  catalogue_unreachable: 502,
  insufficient_balance: 402,
  unauthorized: 401,
  http_error: 502,
};

const refuse = (
  code: OgInferFailureBody["error"]["code"],
  message: string,
  evidence: OgEvidence | null,
  topUpUrl?: string,
): Response => {
  const body: OgInferFailureBody = {
    ok: false,
    // Nothing was produced, so nothing may read as a completed run.
    simulated: true,
    state: "failed",
    error: { code, message },
    evidence,
    ...(topUpUrl ? { topUpUrl } : {}),
  };
  return Response.json(body, { status: HTTP_STATUS[code] });
};

const buildEvidence = (params: {
  modelRef: string;
  model: OgModel | null;
  prompt: string;
  output: string | null;
  requestId: string | null;
  rateLimit: OgEvidence["rateLimit"];
  durationMs: number;
}): OgEvidence => ({
  modelRef: params.modelRef,
  model: params.model,
  modelHash: modelHashFor(params.modelRef),
  artifactHash: artifactHashFor({ model: params.modelRef, prompt: params.prompt, output: params.output }),
  requestId: params.requestId,
  rateLimit: params.rateLimit,
  durationMs: params.durationMs,
});

/**
 * The artifact hash is the evidence reference; the transcript itself never leaves this
 * process. An anchor failure degrades the record to "unanchored" — it never fails the run,
 * because the inference genuinely happened and pretending otherwise is its own lie.
 */
const anchorArtifact = async (
  artifactHash: string,
  agentEntityId: string | null,
): Promise<{ anchor: OgAnchor | null; anchorError: string | null }> => {
  if (!hederaConfigured()) return { anchor: null, anchorError: "Hedera is not configured; the run was not anchored." };

  try {
    const result = await appendEvent({
      eventId: `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
      eventType: "session.completed",
      occurredAt: new Date().toISOString(),
      actorId: agentEntityId ?? undefined,
      result: "completed",
      evidenceRefs: [artifactHash],
    });
    return {
      anchor: {
        topicId: result.topicId,
        sequenceNumber: result.sequenceNumber,
        transactionId: result.transactionId,
        hashscanUrl: result.hashscanUrl,
      },
      anchorError: null,
    };
  } catch (error) {
    return { anchor: null, anchorError: error instanceof Error ? error.message : "HCS append failed" };
  }
};

const failureEvidence = (modelRef: string, model: OgModel | null, prompt: string, result: OgInferenceFailure) =>
  buildEvidence({
    modelRef,
    model,
    prompt,
    output: null,
    requestId: result.requestId,
    rateLimit: result.rateLimit,
    durationMs: result.durationMs,
  });

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return refuse("invalid_body", "prompt is required", null);
  if (prompt.length > MAX_PROMPT_CHARS) {
    return refuse("invalid_body", `prompt exceeds ${MAX_PROMPT_CHARS} characters`, null);
  }

  const modelRef = typeof body?.model === "string" && body.model ? body.model : ogConfig.modelRef;
  const agentEntityId = typeof body?.agentEntityId === "string" && body.agentEntityId ? body.agentEntityId : null;
  const maxTokens = typeof body?.maxTokens === "number" ? body.maxTokens : undefined;

  let model: OgModel | null;
  try {
    model = await findModel(modelRef);
  } catch (error) {
    const message = error instanceof Error ? error.message : "0G model catalogue unreachable";
    // Without the catalogue the attestation claim cannot be checked, so the run is refused
    // rather than served under an unproven "verified inference" banner.
    return refuse("catalogue_unreachable", message, null);
  }

  if (!isAttested(model)) {
    const reason = model
      ? `Model ${modelRef} reports verifiability ${model.verifiability ?? "null"} and carries no 0G TEE attestation.`
      : `Model ${modelRef} is not listed in the 0G catalogue.`;
    return refuse("model_not_attested", reason, null);
  }

  const result = await runInference({ prompt, model: modelRef, maxTokens });

  if (!result.ok) {
    return refuse(result.code, result.message, failureEvidence(modelRef, model, prompt, result), result.topUpUrl);
  }

  const evidence = buildEvidence({
    modelRef,
    model,
    prompt,
    output: result.text,
    requestId: result.requestId,
    rateLimit: result.rateLimit,
    durationMs: result.durationMs,
  });
  const { anchor, anchorError } = await anchorArtifact(evidence.artifactHash, agentEntityId);

  const success: OgInferSuccessBody = {
    ok: true,
    simulated: false,
    state: "completed",
    text: result.text,
    servedModel: result.model,
    teeVerified: result.teeVerified,
    teeVerifiedPath: result.teeVerifiedPath,
    usage: result.usage,
    evidence,
    anchor,
    anchorError,
  };
  return Response.json(success);
}

export async function GET() {
  return fail("method_not_allowed", "Use POST", 405);
}
