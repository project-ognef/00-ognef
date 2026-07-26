import type { PaymentAuthorization, RuleCheck } from "../_lib/authorizePayment";
import { CheckCircleIcon, MinusCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";
import { formatHbar } from "~~/types/ognef";

export type PaymentDecision = {
  authorization: PaymentAuthorization;
  toAccount: string;
  amountTinybar: number;
  scope: string;
  decidedAt: string;
};

const STATUS_ICON = {
  passed: <CheckCircleIcon className="h-4 w-4 shrink-0 text-success" />,
  failed: <XCircleIcon className="h-4 w-4 shrink-0 text-error" />,
  skipped: <MinusCircleIcon className="h-4 w-4 shrink-0 text-muted-foreground" />,
};

const RuleRow = ({ check, index }: { check: RuleCheck; index: number }) => (
  <li className="flex items-start gap-2 py-1">
    {STATUS_ICON[check.status]}
    <span className="font-mono text-xs text-muted-foreground">{index + 1}.</span>
    <span className={`text-sm ${check.status === "failed" ? "text-error" : "text-foreground"}`}>{check.name}</span>
    {check.status === "failed" && <span className="font-mono text-xs text-error">— {check.message}</span>}
    {check.status === "skipped" && <span className="font-mono text-xs text-muted-foreground">not evaluated</span>}
  </li>
);

/**
 * The refusal is the product. A denied payment names the rule that stopped it
 * and stays on screen, because "computer says no" is what this whole model
 * exists to replace.
 */
export const AuthorizationDecision = ({ decision }: { decision: PaymentDecision }) => {
  const { authorization, amountTinybar, toAccount, scope, decidedAt } = decision;
  const denial = authorization.denial;

  return (
    <div
      className={`mt-4 rounded-box border p-4 ${denial ? "border-error/60 bg-error/10" : "border-success/60 bg-success/10"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className={`font-display text-lg font-semibold ${denial ? "text-error" : "text-success"}`}>
          {denial ? "Denied" : "Allowed"}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{new Date(decidedAt).toLocaleTimeString()}</span>
      </div>

      <p className="mt-1 font-mono text-xs text-muted-foreground">
        {formatHbar(amountTinybar)} → {toAccount} · mandate {scope}
      </p>

      {denial && (
        <p className="mt-2 text-sm">
          Stopped by rule <span className="font-semibold text-error">{denial.name}</span>:{" "}
          <span className="font-mono text-error">{denial.message}</span>
        </p>
      )}

      <ul className="mt-3 border-t border-border/60 pt-2">
        {authorization.checks.map((check, index) => (
          <RuleRow key={check.id} check={check} index={index} />
        ))}
      </ul>
    </div>
  );
};
