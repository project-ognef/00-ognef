import { fail, failFromError, ok, readJson } from "~~/app/api/_lib/respond";
import { authorizePayment } from "~~/app/payments/_lib/authorizePayment";
import { hederaConfigured } from "~~/services/hedera/config";
import { appendEvent } from "~~/services/hedera/hcs";
import { fetchToken } from "~~/services/hedera/mirror";
import { sendHbar } from "~~/services/hedera/transfer";
import type { CapabilityToken } from "~~/types/ognef";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Settle an agent payment.
 *
 * The client already ran the mandate ladder to decide what to render, but that check is a
 * UX affordance and nothing more. Authority is decided here, twice over:
 *
 *   1. The same six ordered rules are re-evaluated server-side, and the first failure is
 *      returned by name so a refusal is explainable.
 *   2. When the mandate carries an HTS token id, the token is re-read from Mirror Node and
 *      the claimed spend cap is checked against the ledger's own total supply. A client
 *      that inflates its cap is caught by chain state, not by trust.
 *
 * Known gap, stated rather than hidden: the mandate record itself still arrives in the
 * request body because the projection is client-side today. Anchoring mandates in the HCS
 * log and replaying them server-side removes that gap; the on-chain supply check above is
 * what makes the current shape defensible in the meantime.
 */

type Body = {
  mandate?: CapabilityToken;
  toAccount?: string;
  amountTinybar?: number;
  sessionId?: string;
};

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  if (!body?.toAccount || typeof body.amountTinybar !== "number") {
    return fail("invalid_body", "toAccount and amountTinybar are required");
  }

  const { mandate, toAccount, amountTinybar } = body;

  // Rule pass one: the deterministic ladder, server-side.
  const authorization = authorizePayment({ mandate, toAccount, amountTinybar });
  if (!authorization.allowed) {
    return Response.json(
      {
        allowed: false,
        denial: authorization.denial,
        checks: authorization.checks,
        error: {
          code: authorization.denial?.id ?? "denied",
          message: authorization.denial?.message ?? "Denied",
        },
      },
      { status: 403 },
    );
  }

  // Rule pass two: does the ledger agree with the claimed budget?
  let onChain: { tokenId: string; totalSupply: number; deleted: boolean } | null = null;
  if (mandate?.hederaTokenId) {
    try {
      const token = await fetchToken(mandate.hederaTokenId);
      if (!token) {
        return fail(
          "mandate_token_missing",
          `Mandate token ${mandate.hederaTokenId} does not exist on the ledger`,
          403,
        );
      }
      if (token.deleted) {
        return fail("mandate_token_deleted", `Mandate token ${mandate.hederaTokenId} was deleted`, 403);
      }
      const totalSupply = Number(token.total_supply);
      if (Number.isFinite(totalSupply) && mandate.spendCapTinybar > totalSupply) {
        return fail(
          "spend_cap_exceeds_supply",
          `Claimed spend cap ${mandate.spendCapTinybar} exceeds the on-chain token supply ${totalSupply}`,
          403,
        );
      }
      onChain = { tokenId: token.token_id, totalSupply, deleted: token.deleted };
    } catch (error) {
      return failFromError(error, "mandate_verification_failed", 502);
    }
  }

  if (!hederaConfigured()) {
    return ok({
      allowed: true,
      configured: false,
      simulated: true,
      checks: authorization.checks,
      message: "Authorized, but Hedera is not configured so no value moved.",
    });
  }

  try {
    const payment = await sendHbar({
      toAccount,
      amountTinybar,
      memo: mandate ? `ognef:${mandate.id}`.slice(0, 100) : "ognef",
    });

    let anchor = null;
    try {
      anchor = await appendEvent({
        eventId: `evt_${payment.transactionId}`,
        eventType: "payment.settled",
        occurredAt: new Date().toISOString(),
        mandateId: mandate?.id,
        subjectId: mandate?.agentEntityId,
        result: payment.status,
        evidenceRefs: [payment.transactionId],
      });
    } catch {
      anchor = null;
    }

    return ok({
      allowed: true,
      configured: true,
      simulated: false,
      checks: authorization.checks,
      payment,
      onChain,
      anchor,
    });
  } catch (error) {
    return failFromError(error, "settlement_failed", 502);
  }
}
