/**
 * The wire contract between /api/og/* and the client.
 *
 * Kept free of runtime imports (no node:crypto, no SDK) so a client component can `import
 * type` from it without dragging a server module into the browser bundle.
 */
import type { OgRateLimit } from "./gatewayEvidence";
import type { OgInferenceFailureCode, OgUsage } from "./inference";
import type { OgModel } from "./models";

export type { OgModel, OgRateLimit, OgInferenceFailureCode, OgUsage };

/** Where the artifact hash was anchored, when the anchor succeeded. */
export type OgAnchor = {
  topicId: string;
  sequenceNumber: number | null;
  transactionId: string;
  hashscanUrl: string;
};

/**
 * Hashes are always present, on success and on failure alike: they are what makes a run
 * reproducible, and a run that failed still pins which model was asked what.
 */
export type OgEvidence = {
  modelRef: string;
  model: OgModel | null;
  modelHash: string;
  artifactHash: string;
  requestId: string | null;
  rateLimit: OgRateLimit;
  durationMs: number;
};

export type OgInferSuccessBody = {
  ok: true;
  simulated: false;
  state: "completed";
  text: string;
  servedModel: string;
  teeVerified: boolean | "unknown";
  teeVerifiedPath: string | null;
  usage: OgUsage | null;
  evidence: OgEvidence;
  /** null when the Hedera anchor was skipped or failed; the reason says which. */
  anchor: OgAnchor | null;
  anchorError: string | null;
};

export type OgInferFailureBody = {
  ok: false;
  simulated: true;
  state: "failed";
  error: {
    code: OgInferenceFailureCode | "invalid_body" | "model_not_attested" | "catalogue_unreachable";
    message: string;
  };
  /** Only for insufficient_balance. */
  topUpUrl?: string;
  evidence: OgEvidence | null;
};

export type OgInferResponse = OgInferSuccessBody | OgInferFailureBody;

export type OgModelsResponse = {
  models: OgModel[];
  attestedModelIds: string[];
  defaultModelRef: string;
  fetchedAt: string;
  cached: boolean;
};

export type OgHealthResponse = {
  configured: boolean;
  baseUrl: string;
  modelRef: string;
  /** null when the catalogue could not be read; the model claim is then unproven. */
  model: OgModel | null;
  modelAttested: boolean;
  catalogueError: string | null;
  chain: { chainId: number; rpcUrl: string; explorerUrl: string; indexerUrl: string; wallet: string | null };
  agenticIdContract: string;
  creditsUrl: string;
};
