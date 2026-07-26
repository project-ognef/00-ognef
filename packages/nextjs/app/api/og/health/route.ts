import { fail, ok } from "~~/app/api/_lib/respond";
import type { OgHealthResponse } from "~~/services/og/apiTypes";
import { ogConfig, ogConfigured } from "~~/services/og/config";
import { OG_AGENTIC_ID_CONTRACT, OG_CREDITS_URL, OG_EXPLORER_URL } from "~~/services/og/constants";
import { type OgModel, findModel, isAttested } from "~~/services/og/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reports readiness without spending anything. It deliberately does not call
 * /chat/completions: a health probe that burns credits is a health probe nobody runs, and
 * the balance state is surfaced by the first real inference instead.
 */
export async function GET() {
  let model: OgModel | null = null;
  let catalogueError: string | null = null;

  try {
    model = await findModel(ogConfig.modelRef);
    if (!model) catalogueError = `Model ${ogConfig.modelRef} is not in the 0G catalogue.`;
  } catch (error) {
    catalogueError = error instanceof Error ? error.message : "0G model catalogue unreachable";
  }

  const body: OgHealthResponse = {
    configured: ogConfigured(),
    baseUrl: ogConfig.baseUrl,
    modelRef: ogConfig.modelRef,
    model,
    modelAttested: isAttested(model),
    catalogueError,
    chain: {
      chainId: ogConfig.chainId,
      rpcUrl: ogConfig.rpcUrl,
      explorerUrl: OG_EXPLORER_URL,
      indexerUrl: ogConfig.indexerUrl,
      wallet: ogConfig.walletAddress,
    },
    agenticIdContract: OG_AGENTIC_ID_CONTRACT,
    creditsUrl: OG_CREDITS_URL,
  };

  return ok(body);
}

export async function POST() {
  return fail("method_not_allowed", "Use GET", 405);
}
