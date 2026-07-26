import { hederaConfig } from "./config";

/**
 * HashScan and Mirror Node identifier helpers.
 *
 * The SDK prints a transaction id as `0.0.9723898@1784905115.000000042`, but Mirror Node
 * and HashScan both require `0.0.9723898-1784905115-000000042` — the `@` becomes a `-`
 * and the nanosecond part is zero-padded to nine digits. Mirror Node rejects the at-form
 * outright, so everything user-facing goes through here.
 */

export const toUrlTransactionId = (sdkTransactionId: string) =>
  sdkTransactionId.replace("@", "-").replace(/\.(\d+)$/, (_match, nanos: string) => `-${nanos.padStart(9, "0")}`);

const explorerBase = () => `https://hashscan.io/${hederaConfig.network}`;

export const hashscanTransactionUrl = (sdkTransactionId: string) =>
  `${explorerBase()}/transaction/${toUrlTransactionId(sdkTransactionId)}`;

export const hashscanTokenUrl = (tokenId: string) => `${explorerBase()}/token/${tokenId}`;

export const hashscanNftUrl = (tokenId: string, serial: number | string) =>
  `${explorerBase()}/token/${tokenId}/${serial}`;

export const hashscanTopicUrl = (topicId: string) => `${explorerBase()}/topic/${topicId}`;

export const hashscanAccountUrl = (accountId: string) => `${explorerBase()}/account/${accountId}`;

export const hashscanScheduleUrl = (scheduleId: string) => `${explorerBase()}/schedule/${scheduleId}`;
