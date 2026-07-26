"use client";

import { ArrowTopRightOnSquareIcon, CreditCardIcon } from "@heroicons/react/24/outline";
import { OG_CREDITS_URL } from "~~/services/og/constants";

/**
 * HTTP 402 from the Private Computer gateway. It authenticated, it recognised the account,
 * and it declined for one specific, fixable reason. Rendering that as "inference failed"
 * would hide the only actionable fact in the response.
 */
export const CreditsBanner = ({ message, topUpUrl }: { message: string; topUpUrl?: string | null }) => (
  <section className="panel border-warning/50 bg-warning/5 p-5">
    <div className="flex items-start gap-3">
      <CreditCardIcon className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
      <div className="min-w-0 space-y-2">
        <h2 className="text-sm font-semibold">0G Private Computer needs credits</h2>
        <p className="text-sm text-muted-foreground">
          The gateway accepted the API key and refused the run with HTTP 402{" "}
          <span className="font-mono text-xs">insufficient_balance</span>. No inference was performed and nothing below
          is a model output. Add credits to the account, then run again.
        </p>
        <p className="font-mono text-xs break-words text-muted-foreground">gateway said: {message}</p>
        <a
          href={topUpUrl ?? OG_CREDITS_URL}
          target="_blank"
          rel="noreferrer"
          className="btn btn-warning btn-outline btn-sm"
        >
          Add credits at pc.0g.ai
          <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden />
        </a>
      </div>
    </div>
  </section>
);
