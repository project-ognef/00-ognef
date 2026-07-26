/**
 * World ID configuration. The only place in the codebase that reads World env vars.
 *
 * Nothing throws at import time: an unconfigured deployment must still render the app and
 * say so, rather than crashing a route handler on module load.
 *
 * We are a World ID 4.0 *relying party*, not a v2 cloud-verify app. The RP id is
 * registered on-chain and the RP signing key is what mints the `rp_context` the World App
 * checks before it will produce a proof. Both the signing key and the team API key are
 * server-only and must never reach the browser — only the `NEXT_PUBLIC_*` values below
 * are safe to inline into client bundles.
 */

/**
 * developer.world.org sits behind a WAF that answers a bare nginx 403 to requests with a
 * default `undici`/`curl` User-Agent. Every server-side fetch to World sets this header.
 * Removing it reintroduces an opaque 403 that looks nothing like an auth failure.
 */
export const WORLD_USER_AGENT = "Ognef/0.1 (+https://ognef.app; World ID relying party)";

/** The four actions registered for this RP. Public: the World App shows them to the user. */
export const WORLD_ACTIONS = {
  verifyHuman: process.env.NEXT_PUBLIC_WORLD_ACTION_VERIFY_HUMAN ?? "verify-human",
  authorizeAgent: process.env.NEXT_PUBLIC_WORLD_ACTION_AUTHORIZE_AGENT ?? "authorize-agent",
  freshPresence: process.env.NEXT_PUBLIC_WORLD_ACTION_FRESH_PRESENCE ?? "fresh-presence",
  identityAttribute: process.env.NEXT_PUBLIC_WORLD_ACTION_IDENTITY_ATTRIBUTE ?? "identity-attribute",
} as const;

export type WorldActionKey = keyof typeof WORLD_ACTIONS;

export const WORLD_ACTION_VALUES = Object.values(WORLD_ACTIONS) as string[];

/** Safe on the client: app id and action names only. */
export const worldPublicConfig = {
  appId: process.env.NEXT_PUBLIC_WORLD_APP_ID ?? "",
  actions: WORLD_ACTIONS,
};

const DEVELOPER_API = "https://developer.world.org/api/v4";

/**
 * Read at call time rather than at module scope so a client bundle that transitively
 * imports this file never captures a server value in a closure.
 */
export const worldServerConfig = () => {
  const rpId = process.env.WORLD_RP_ID ?? "";
  return {
    appId: process.env.WORLD_APP_ID ?? process.env.NEXT_PUBLIC_WORLD_APP_ID ?? "",
    rpId,
    apiKey: process.env.WORLD_API_KEY ?? "",
    signingKey: process.env.WORLD_RP_SIGNING_KEY ?? "",
    verifyEndpoint: process.env.WORLD_RP_VERIFY_ENDPOINT || (rpId ? `${DEVELOPER_API}/verify/${rpId}` : ""),
    statusEndpoint: process.env.WORLD_RP_STATUS_ENDPOINT || (rpId ? `${DEVELOPER_API}/rp-status/${rpId}` : ""),
  };
};

/**
 * True when this deployment can both mint a signed proof request and verify the result.
 * Callers degrade honestly when false — they never fabricate a verification.
 */
export const worldConfigured = () => {
  const { appId, rpId, signingKey, verifyEndpoint } = worldServerConfig();
  return Boolean(appId && rpId && signingKey && verifyEndpoint);
};

export const worldJsonHeaders = () => ({
  "User-Agent": WORLD_USER_AGENT,
  "content-type": "application/json",
  accept: "application/json",
});

export class WorldNotConfiguredError extends Error {
  readonly code = "not_configured";

  constructor() {
    super("World ID is not configured. Set NEXT_PUBLIC_WORLD_APP_ID, WORLD_RP_ID and WORLD_RP_SIGNING_KEY.");
    this.name = "WorldNotConfiguredError";
  }
}
