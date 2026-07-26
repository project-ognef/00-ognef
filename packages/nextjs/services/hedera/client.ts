import { HederaNotConfiguredError, hederaConfig, hederaConfigured } from "./config";
import { AccountId, Client, PrivateKey } from "@hiero-ledger/sdk";

/**
 * Server-only Hedera client.
 *
 * Two things here are load-bearing and were both confirmed against the live network:
 *
 * 1. The operator key MUST be parsed with `fromStringECDSA`. For a 32-byte hex key,
 *    `PrivateKey.fromString()` and `fromStringDer()` silently return a *different*
 *    ED25519 key — they print a warning to stdout and carry on, so every subsequent
 *    signature is rejected by the network with no obvious cause. We assert the derived
 *    public key is a 33-byte compressed secp256k1 point to catch a mis-set env var at
 *    first use rather than at signing time.
 *
 * 2. The SDK patches protobuf globals on import, so the client is a module singleton
 *    rather than per-request.
 */

let cached: Client | undefined;

const parseOperatorKey = (raw: string) => {
  const key = PrivateKey.fromStringECDSA(raw);
  const publicKey = key.publicKey.toStringRaw();
  if (publicKey.length !== 66 || !(publicKey.startsWith("02") || publicKey.startsWith("03"))) {
    throw new Error(
      `HEDERA_OPERATOR_KEY did not parse as ECDSA secp256k1 (derived public key was ${publicKey.length} hex chars). ` +
        "Expected a 0x-prefixed 32-byte hex ECDSA key from portal.hedera.com.",
    );
  }
  return key;
};

export const getHederaClient = () => {
  if (!hederaConfigured()) throw new HederaNotConfiguredError();
  if (cached) return cached;

  const operatorId = AccountId.fromString(hederaConfig.operatorId as string);
  const operatorKey = parseOperatorKey(hederaConfig.operatorKey as string);

  const client =
    hederaConfig.network === "mainnet"
      ? Client.forMainnet()
      : hederaConfig.network === "previewnet"
        ? Client.forPreviewnet()
        : Client.forTestnet();

  cached = client.setOperator(operatorId, operatorKey);
  return cached;
};

export const getOperator = () => {
  if (!hederaConfigured()) throw new HederaNotConfiguredError();
  return {
    accountId: AccountId.fromString(hederaConfig.operatorId as string),
    privateKey: parseOperatorKey(hederaConfig.operatorKey as string),
  };
};
