/**
 * Content addressing for an inference run.
 *
 * These digests are the reproducibility evidence and they are computed for real whether
 * or not the gateway answered: a failed run still pins which model was asked and what it
 * was asked, so the record stays disputable. The output itself is never authority — the
 * hashes are what a later argument is made from.
 *
 * Both are lowercase hex SHA-256, unprefixed, over an exact byte string:
 *   modelHash    = sha256("0g://" + modelRef)
 *   artifactHash = sha256(JSON.stringify({ model, prompt, output }))
 *
 * Key order in the artifact preimage is fixed by the literal below. Anyone re-deriving it
 * must serialise model, then prompt, then output, in that order.
 */
import { createHash } from "node:crypto";

export const sha256Hex = (input: string): string => createHash("sha256").update(input, "utf8").digest("hex");

export const modelHashFor = (modelRef: string): string => sha256Hex(`0g://${modelRef}`);

/** `output` is null when the run never produced one; the digest is still deterministic. */
export const artifactHashFor = (input: { model: string; prompt: string; output: string | null }): string =>
  sha256Hex(JSON.stringify({ model: input.model, prompt: input.prompt, output: input.output }));

/** The exact preimage, so the UI can show what must be re-serialised to reproduce a hash. */
export const artifactPreimage = (input: { model: string; prompt: string; output: string | null }): string =>
  JSON.stringify({ model: input.model, prompt: input.prompt, output: input.output });
