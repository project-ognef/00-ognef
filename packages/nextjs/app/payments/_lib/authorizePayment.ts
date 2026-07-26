import type { CapabilityToken } from "~~/types/ognef";

/**
 * The mandate ladder.
 *
 * These six rules are the whole authority story for a payment: a model may
 * propose a transfer, but only this function may allow one. It is pure, takes
 * `now` as an argument and lives outside React so it can be exercised
 * directly — the guarantee is that nothing probabilistic sits between the
 * proposal and the money.
 *
 * Order is part of the contract: the first failing rule is the denial, and it
 * is reported by name so a refusal is explainable rather than a generic error.
 */

export const REQUIRED_NETWORK = "hedera-testnet";

/** Hedera account id shape, e.g. 0.0.4567890. */
export const HEDERA_ACCOUNT_ID = /^\d+\.\d+\.\d+$/;

export const isHederaAccountId = (value: string) => HEDERA_ACCOUNT_ID.test(value.trim());

export type AuthorizationRuleId =
  | "mandate_exists"
  | "mandate_not_revoked"
  | "mandate_not_expired"
  | "within_spend_cap"
  | "recipient_allowlisted"
  | "network_allowlisted";

export type RuleStatus = "passed" | "failed" | "skipped";

export type RuleCheck = {
  id: AuthorizationRuleId;
  name: string;
  message: string;
  status: RuleStatus;
};

export type AuthorizePaymentInput = {
  mandate?: CapabilityToken;
  toAccount: string;
  amountTinybar: number;
  now?: number;
};

export type PaymentAuthorization = {
  allowed: boolean;
  checks: RuleCheck[];
  denial?: RuleCheck;
};

type RuleContext = {
  mandate: CapabilityToken;
  toAccount: string;
  amountTinybar: number;
  at: number;
};

type Rule = {
  id: AuthorizationRuleId;
  name: string;
  message: string;
  evaluate: (context: RuleContext) => boolean;
};

const EXISTENCE_RULE = {
  id: "mandate_exists" as const,
  name: "Mandate exists",
  message: "Capability token not found",
};

const RULES: Rule[] = [
  {
    id: "mandate_not_revoked",
    name: "Mandate not revoked",
    message: "Capability token revoked",
    evaluate: ({ mandate }) => !mandate.revokedAt,
  },
  {
    id: "mandate_not_expired",
    name: "Mandate not expired",
    message: "Capability token expired",
    evaluate: ({ mandate, at }) => new Date(mandate.expiresAt).getTime() >= at,
  },
  {
    id: "within_spend_cap",
    name: "Within spend cap",
    message: "Spend cap exceeded",
    evaluate: ({ mandate, amountTinybar }) => mandate.spentTinybar + amountTinybar <= mandate.spendCapTinybar,
  },
  {
    id: "recipient_allowlisted",
    name: "Recipient allowlisted",
    message: "Recipient not in allowlist",
    evaluate: ({ mandate, toAccount }) =>
      mandate.allowlistAddresses.length === 0 || mandate.allowlistAddresses.includes(toAccount),
  },
  {
    id: "network_allowlisted",
    name: "Network allowlisted",
    message: "Network not allowlisted",
    evaluate: ({ mandate }) => mandate.networkAllowlist.includes(REQUIRED_NETWORK),
  },
];

const toCheck = (rule: Rule | typeof EXISTENCE_RULE, status: RuleStatus): RuleCheck => ({
  id: rule.id,
  name: rule.name,
  message: rule.message,
  status,
});

export const authorizePayment = ({
  mandate,
  toAccount,
  amountTinybar,
  now,
}: AuthorizePaymentInput): PaymentAuthorization => {
  const at = now ?? Date.now();

  if (!mandate) {
    const denial = toCheck(EXISTENCE_RULE, "failed");
    return { allowed: false, denial, checks: [denial, ...RULES.map(rule => toCheck(rule, "skipped"))] };
  }

  const checks: RuleCheck[] = [toCheck(EXISTENCE_RULE, "passed")];
  let denial: RuleCheck | undefined;

  for (const rule of RULES) {
    if (denial) {
      checks.push(toCheck(rule, "skipped"));
      continue;
    }
    const check = toCheck(rule, rule.evaluate({ mandate, toAccount, amountTinybar, at }) ? "passed" : "failed");
    checks.push(check);
    if (check.status === "failed") denial = check;
  }

  return { allowed: !denial, checks, denial };
};
