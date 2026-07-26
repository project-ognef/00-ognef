import { WorldNotConfiguredError, worldConfigured, worldServerConfig } from "./config";
import { signRequest } from "@worldcoin/idkit/signing";

/**
 * Mints the `rp_context` a World ID 4.0 proof request needs.
 *
 * In 4.0 the World App will not produce a proof for an arbitrary caller: it wants a nonce
 * and timestamp window signed by the registered RP's key. That key is the RP's identity,
 * so this runs server-side only and the browser receives just the resulting signature —
 * short-lived, single-nonce, and scoped to one action.
 *
 * `@worldcoin/idkit/signing` re-exports the pure-JS signer from `@worldcoin/idkit-server`;
 * it pulls in no WASM, which keeps this usable from a Node route handler.
 */

export type WorldRpContext = {
  rp_id: string;
  nonce: string;
  created_at: number;
  expires_at: number;
  signature: string;
};

/** Long enough for a QR scan and a World App confirmation, short enough to be single-use. */
const DEFAULT_TTL_SECONDS = 300;

/**
 * A session proof omits the action; a uniqueness proof must sign it, because the action is
 * what scopes the nullifier. Every Ognef flow is a uniqueness proof, so `action` is required.
 */
export const createRpContext = (action: string, ttlSeconds = DEFAULT_TTL_SECONDS): WorldRpContext => {
  if (!worldConfigured()) throw new WorldNotConfiguredError();

  const { rpId, signingKey } = worldServerConfig();
  const signed = signRequest({ signingKeyHex: signingKey, action, ttl: ttlSeconds });

  return {
    rp_id: rpId,
    nonce: signed.nonce,
    created_at: signed.createdAt,
    expires_at: signed.expiresAt,
    signature: signed.sig,
  };
};
