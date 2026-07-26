import { AccountBalanceQuery, AccountId } from "@hiero-ledger/sdk";
import { fail, failFromError, ok } from "~~/app/api/_lib/respond";
import { getHederaClient } from "~~/services/hedera/client";
import { hederaConfig, hederaConfigured } from "~~/services/hedera/config";
import { hashscanAccountUrl, hashscanTopicUrl } from "~~/services/hedera/hashscan";

// The Hedera SDK resolves a different gRPC-web browser build on the edge runtime without
// throwing, so every handler that touches it pins Node explicitly.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!hederaConfigured()) {
    return ok({ configured: false, network: hederaConfig.network });
  }

  try {
    const client = getHederaClient();
    const accountId = AccountId.fromString(hederaConfig.operatorId as string);
    const balance = await new AccountBalanceQuery().setAccountId(accountId).execute(client);

    return ok({
      configured: true,
      network: hederaConfig.network,
      operatorId: accountId.toString(),
      operatorUrl: hashscanAccountUrl(accountId.toString()),
      balance: balance.hbars.toString(),
      topicId: hederaConfig.topicId ?? null,
      topicUrl: hederaConfig.topicId ? hashscanTopicUrl(hederaConfig.topicId) : null,
    });
  } catch (error) {
    return failFromError(error, "hedera_unreachable", 502);
  }
}

export async function POST() {
  return fail("method_not_allowed", "Use GET", 405);
}
