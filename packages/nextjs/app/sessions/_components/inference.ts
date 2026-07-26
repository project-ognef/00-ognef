/**
 * 0G Compute inference, stubbed.
 *
 * The broker call (OG_BROKER_URL + OG_PRIVATE_KEY) is not wired in this build,
 * and no third-party AI gateway stands in for it: an unmarked substitute would
 * let a demo imply private inference that never happened. What stays real is
 * the content addressing — both hashes are computed with WebCrypto over the
 * exact model reference, prompt and output shown in the UI, so a session
 * remains reproducible and disputable even while the model is a placeholder.
 */

export const OG_MODEL_REF = "llama-3.1-8b-instant";

export type InferenceResult = {
  response: string;
  modelHash: string;
  artifactHash: string;
  attestation: Record<string, unknown>;
};

/** Lowercase hex SHA-256 digest, `0x`-prefixed to match the anchored format. */
export const sha256Hex = async (input: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return "0x" + [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
};

const placeholderOutput = (prompt: string) =>
  [
    "[placeholder output — no inference was performed]",
    "",
    `Received ${prompt.length} characters. 0G Compute is not configured in this build (OG_BROKER_URL and`,
    "OG_PRIVATE_KEY are unset), and no substitute model was called in its place.",
    "",
    "The model and artifact hashes below are computed for real over this exact text, so the record",
    "stays reproducible: re-running the same model reference, prompt and output reproduces both digests.",
  ].join("\n");

export const runSimulatedInference = async (prompt: string): Promise<InferenceResult> => {
  const response = placeholderOutput(prompt);
  const modelHash = await sha256Hex(`0g://${OG_MODEL_REF}`);
  const artifactHash = await sha256Hex(JSON.stringify({ model: OG_MODEL_REF, prompt, output: response }));

  return {
    response,
    modelHash,
    artifactHash,
    attestation: {
      simulated: true,
      teeAttestation: null,
      note: "No 0G Compute broker configured — output is a placeholder. Hashes are computed deterministically over model ref, prompt and output.",
    },
  };
};

export const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
