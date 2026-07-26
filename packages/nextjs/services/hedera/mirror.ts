import { mirrorBaseUrl } from "./config";

/**
 * Read-only Mirror Node lookups.
 *
 * These exist so the server can ground an authority decision in ledger state rather than
 * in whatever the client claimed. Mirror Node is unauthenticated and throttled to roughly
 * 50 requests per second per IP.
 */

export type MirrorToken = {
  token_id: string;
  name: string;
  symbol: string;
  total_supply: string;
  max_supply: string;
  deleted: boolean;
  memo: string;
  treasury_account_id: string;
};

export const fetchToken = async (tokenId: string): Promise<MirrorToken | null> => {
  const response = await fetch(`${mirrorBaseUrl()}/tokens/${encodeURIComponent(tokenId)}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Mirror Node returned ${response.status} for token ${tokenId}`);
  return (await response.json()) as MirrorToken;
};

export const fetchAccountBalanceTinybar = async (accountId: string): Promise<number | null> => {
  const response = await fetch(`${mirrorBaseUrl()}/accounts/${encodeURIComponent(accountId)}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Mirror Node returned ${response.status} for account ${accountId}`);
  const body = (await response.json()) as { balance?: { balance?: number } };
  return body.balance?.balance ?? null;
};
