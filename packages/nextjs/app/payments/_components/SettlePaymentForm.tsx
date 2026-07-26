"use client";

import { useState } from "react";
import { authorizePayment, isHederaAccountId } from "../_lib/authorizePayment";
import { SIM_OPERATOR_ACCOUNT, hashscanTxUrl, simulatedTxId } from "../_lib/hedera";
import { AuthorizationDecision } from "./AuthorizationDecision";
import type { PaymentDecision } from "./AuthorizationDecision";
import { CONTROL, Field, SELECT } from "./Field";
import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import { TINYBAR_PER_HBAR, formatHbar } from "~~/types/ognef";
import type { CapabilityToken } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

/**
 * The projection contract exposes no mandate-mutation action and is not ours
 * to change, so spend accounting is written straight through zustand. It has
 * to persist: a spend cap that resets on reload is not a cap.
 */
const applyMandateSpend = (mandateId: string, amountTinybar: number) =>
  useOgnefStore.setState(state => ({
    capabilityTokens: state.capabilityTokens.map(token =>
      token.id === mandateId ? { ...token, spentTinybar: token.spentTinybar + amountTinybar } : token,
    ),
  }));

const optionLabel = (mandate: CapabilityToken) => {
  const remaining = Math.max(0, mandate.spendCapTinybar - mandate.spentTinybar);
  const state = mandate.revokedAt
    ? "revoked"
    : new Date(mandate.expiresAt).getTime() < Date.now()
      ? "expired"
      : "active";
  return `${mandate.scope} · ${formatHbar(remaining)} left · ${state}`;
};

const validateInput = (recipient: string, amountTinybar: number) => {
  if (!isHederaAccountId(recipient)) return "Recipient must be a Hedera account id in 0.0.x form.";
  if (!Number.isFinite(amountTinybar) || amountTinybar < 1) return "Amount must be at least 1 tinybar.";
  return null;
};

export const SettlePaymentForm = ({ mandates }: { mandates: CapabilityToken[] }) => {
  const addPayment = useOgnefStore(state => state.addPayment);

  const [mandateId, setMandateId] = useState("");
  const [toAccount, setToAccount] = useState("0.0.4567890");
  const [amountHbar, setAmountHbar] = useState("0.0100");
  const [memo, setMemo] = useState("compute-invoice-0001");
  const [formError, setFormError] = useState<string | null>(null);
  const [decision, setDecision] = useState<PaymentDecision | null>(null);

  const record = (mandate: CapabilityToken, recipient: string, amountTinybar: number) => {
    const txId = simulatedTxId();
    addPayment({
      capabilityTokenId: mandate.id,
      sessionId: null,
      fromAccount: SIM_OPERATOR_ACCOUNT,
      toAccount: recipient,
      amountTinybar,
      memo: memo.slice(0, 100),
      hederaTxId: txId,
      hashscanUrl: hashscanTxUrl(txId),
      x402Challenge: { scheme: "hedera-hbar", amount: amountTinybar, asset: "HBAR", nonce: mandate.replayNonce },
      status: "submitted",
      simulated: true,
    });
    applyMandateSpend(mandate.id, amountTinybar);
    notification.success(`${formatHbar(amountTinybar)} settled under ${mandate.scope}`);
  };

  const settle = () => {
    const recipient = toAccount.trim();
    const amountTinybar = Math.round(Number(amountHbar) * TINYBAR_PER_HBAR);
    const invalid = validateInput(recipient, amountTinybar);
    setFormError(invalid);
    if (invalid) return;

    const mandate = mandates.find(candidate => candidate.id === mandateId);
    const authorization = authorizePayment({ mandate, toAccount: recipient, amountTinybar });
    setDecision({
      authorization,
      toAccount: recipient,
      amountTinybar,
      scope: mandate?.scope ?? "none selected",
      decidedAt: new Date().toISOString(),
    });

    if (!authorization.allowed || !mandate) {
      notification.error(authorization.denial?.message ?? "Payment denied");
      return;
    }
    record(mandate, recipient, amountTinybar);
  };

  return (
    <section className="panel glow-cyan p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
        <BanknotesIcon className="h-5 w-5 text-secondary" /> Settle x402 challenge
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Six rules are checked in order before a single tinybar moves. The first one that fails is the answer, and it is
        named below.
      </p>

      <div className="grid gap-3">
        <Field label="Mandate">
          <select className={SELECT} value={mandateId} onChange={event => setMandateId(event.target.value)}>
            <option value="">Select capability token…</option>
            {mandates.map(mandate => (
              <option key={mandate.id} value={mandate.id}>
                {optionLabel(mandate)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Recipient" hint="Hedera account id, 0.0.x.">
          <input className={CONTROL} value={toAccount} onChange={event => setToAccount(event.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (ℏ)">
            <input
              className={CONTROL}
              type="number"
              min="0"
              step="0.0001"
              value={amountHbar}
              onChange={event => setAmountHbar(event.target.value)}
            />
          </Field>
          <Field label="Memo">
            <input className={CONTROL} maxLength={100} value={memo} onChange={event => setMemo(event.target.value)} />
          </Field>
        </div>
      </div>

      {formError && (
        <div className="alert alert-error mt-4 py-2 text-sm">
          <span>{formError}</span>
        </div>
      )}

      <button className="btn btn-primary btn-sm mt-4 w-full" onClick={settle}>
        Request payment authorization
      </button>

      {decision && <AuthorizationDecision decision={decision} />}
    </section>
  );
};
