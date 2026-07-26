/**
 * Hedera configuration. The only place in the codebase that reads Hedera env vars.
 *
 * Nothing here throws at import time: an unconfigured deployment must still render the
 * app and say so, rather than crashing a route handler on module load.
 */

export type HederaNetwork = "testnet" | "mainnet" | "previewnet";

const MIRROR_BY_NETWORK: Record<HederaNetwork, string> = {
  testnet: "https://testnet.mirrornode.hedera.com/api/v1",
  mainnet: "https://mainnet.mirrornode.hedera.com/api/v1",
  previewnet: "https://previewnet.mirrornode.hedera.com/api/v1",
};

const parseNetwork = (raw: string | undefined): HederaNetwork =>
  raw === "mainnet" || raw === "previewnet" ? raw : "testnet";

export const hederaConfig = {
  network: parseNetwork(process.env.HEDERA_NETWORK),
  operatorId: process.env.HEDERA_OPERATOR_ID,
  operatorKey: process.env.HEDERA_OPERATOR_KEY,
  /** Set after the first ensureTopic() call; persist it to reuse the same event log. */
  topicId: process.env.HEDERA_HCS_TOPIC_ID,
};

export const mirrorBaseUrl = () => MIRROR_BY_NETWORK[hederaConfig.network];

/** True when a real signing operator is available. Callers degrade honestly when false. */
export const hederaConfigured = () => Boolean(hederaConfig.operatorId && hederaConfig.operatorKey);

export class HederaNotConfiguredError extends Error {
  readonly code = "hedera_not_configured";

  constructor() {
    super("Hedera is not configured. Set HEDERA_OPERATOR_ID and HEDERA_OPERATOR_KEY.");
    this.name = "HederaNotConfiguredError";
  }
}
