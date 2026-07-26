/**
 * Client-side access to the 0G routes.
 *
 * Only `import type` crosses over from services/og, so node:crypto and the Hedera SDK stay
 * on the server. The response is read whatever the status is: a 402 carries the evidence
 * block and the top-up link, and throwing it away would turn an explainable state into a
 * generic red toast.
 */
import type {
  OgInferFailureBody,
  OgInferResponse,
  OgModel,
  OgModelsResponse,
  OgRateLimit,
  OgUsage,
} from "~~/services/og/apiTypes";

export type { OgInferResponse, OgModel, OgRateLimit };

/** What gets stored on Session.attestation, so a reloaded session keeps its evidence. */
export type SessionAttestation = {
  provider: "0g-private-computer";
  servedModel: string | null;
  teeVerified: boolean | "unknown";
  teeVerifiedPath: string | null;
  verifiability: string | null;
  teeType: string | null;
  teeVerifier: string | null;
  requestId: string | null;
  rateLimit: OgRateLimit | null;
  usage: OgUsage | null;
  failureCode: string | null;
  failureMessage: string | null;
  topUpUrl: string | null;
  anchorError: string | null;
};

const PROVIDER = "0g-private-computer";

export const emptyAttestation = (): SessionAttestation => ({
  provider: PROVIDER,
  servedModel: null,
  teeVerified: "unknown",
  teeVerifiedPath: null,
  verifiability: null,
  teeType: null,
  teeVerifier: null,
  requestId: null,
  rateLimit: null,
  usage: null,
  failureCode: null,
  failureMessage: null,
  topUpUrl: null,
  anchorError: null,
});

/** Narrows a persisted `attestation` blob back to its typed shape, or null if foreign. */
export const readAttestation = (value: Record<string, unknown> | null | undefined): SessionAttestation | null =>
  value && value.provider === PROVIDER ? (value as unknown as SessionAttestation) : null;

export const attestationToRecord = (attestation: SessionAttestation): Record<string, unknown> => ({
  ...attestation,
});

const networkFailure = (message: string): OgInferFailureBody => ({
  ok: false,
  simulated: true,
  state: "failed",
  error: { code: "http_error", message },
  evidence: null,
});

export type InferRequest = { prompt: string; model?: string; agentEntityId?: string | null };

export const postInference = async (input: InferRequest): Promise<OgInferResponse> => {
  try {
    const response = await fetch("/api/og/infer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: input.prompt,
        model: input.model,
        agentEntityId: input.agentEntityId ?? undefined,
      }),
    });
    return (await response.json()) as OgInferResponse;
  } catch (error) {
    return networkFailure(error instanceof Error ? error.message : "The 0G route is unreachable.");
  }
};

export const fetchModelCatalogue = async (): Promise<OgModelsResponse | null> => {
  try {
    const response = await fetch("/api/og/models");
    if (!response.ok) return null;
    return (await response.json()) as OgModelsResponse;
  } catch {
    return null;
  }
};
