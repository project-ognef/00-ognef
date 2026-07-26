/**
 * 0G configuration. The only place in the codebase that reads OG_* env vars.
 *
 * Nothing throws at import time: an unconfigured deployment must still render the app and
 * say so, rather than crashing a route handler on module load. Server-only — the
 * non-secret constants live in ./constants for anything the client needs.
 */
import {
  OG_DEFAULT_BASE_URL,
  OG_DEFAULT_CHAIN_ID,
  OG_DEFAULT_INDEXER_URL,
  OG_DEFAULT_MODEL_REF,
  OG_DEFAULT_RPC_URL,
} from "./constants";

const trimSlash = (value: string) => value.replace(/\/+$/, "");

const parseChainId = (raw: string | undefined) => {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : OG_DEFAULT_CHAIN_ID;
};

export const ogConfig = {
  apiKey: process.env.OG_PC_API_KEY,
  baseUrl: trimSlash(process.env.OG_PC_BASE_URL ?? OG_DEFAULT_BASE_URL),
  modelRef: process.env.OG_MODEL_REF ?? OG_DEFAULT_MODEL_REF,
  rpcUrl: process.env.OG_RPC_URL ?? OG_DEFAULT_RPC_URL,
  chainId: parseChainId(process.env.OG_CHAIN_ID),
  indexerUrl: trimSlash(process.env.OG_INDEXER_URL ?? OG_DEFAULT_INDEXER_URL),
  walletAddress: process.env.OG_WALLET_ADDRESS ?? null,
} as const;

/** True when a real Private Computer key is available. Callers degrade honestly when false. */
export const ogConfigured = () => Boolean(ogConfig.apiKey);

/**
 * Gateway headers. `private` trust mode plus disallowed fallbacks is what makes the
 * attestation claim meaningful: without it the router may silently serve an unattested
 * provider and the TEE evidence would be a fiction.
 */
export const ogAuthHeaders = (): Record<string, string> => ({
  Authorization: `Bearer ${ogConfig.apiKey ?? ""}`,
  "Content-Type": "application/json",
  "X-0G-Provider-Trust-Mode": "private",
  "X-0G-Provider-Allow-Fallbacks": "false",
  "X-Title": "ognef",
});
