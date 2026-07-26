"use client";

import { SessionEvidence } from "./SessionEvidence";
import { type SessionAttestation, readAttestation } from "./ogClient";
import { ArrowTopRightOnSquareIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { OG_CREDITS_URL } from "~~/services/og/constants";
import type { Session, SessionState } from "~~/types/ognef";

const STATE_BADGE: Record<SessionState, string> = {
  pending: "badge-ghost",
  running: "badge-info",
  completed: "badge-success",
  failed: "badge-error",
};

const StateBadge = ({ state }: { state: SessionState }) => (
  <span className={`badge badge-sm gap-1.5 font-mono text-xs uppercase tracking-wider ${STATE_BADGE[state]}`}>
    {(state === "running" || state === "pending") && <span className="loading loading-spinner loading-xs" />}
    {state}
  </span>
);

const FAILURE_COPY: Record<string, string> = {
  insufficient_balance:
    "0G accepted the key and refused the run for lack of credits. No inference happened; no output exists.",
  not_configured: "OG_PC_API_KEY is unset, so no call was attempted.",
  unauthorized: "0G rejected the credential. The run never reached a model.",
  model_not_attested: "The requested model carries no 0G TEE attestation, so the run was refused before it was sent.",
  catalogue_unreachable:
    "The 0G model catalogue could not be read, so the attestation claim was uncheckable and the run was refused.",
  http_error: "The 0G gateway did not complete the request.",
};

/** A failure is explained in its own words, with the one action that resolves it. */
const FailureBlock = ({ attestation }: { attestation: SessionAttestation }) => (
  <div className="mt-3 rounded-box border border-error/40 bg-error/5 p-3">
    <div className="flex items-start gap-2">
      <ExclamationTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden />
      <div className="min-w-0 space-y-1">
        <div className="font-mono text-xs uppercase tracking-wider text-error">
          {attestation.failureCode ?? "failed"}
        </div>
        <p className="text-sm text-muted-foreground">
          {FAILURE_COPY[attestation.failureCode ?? ""] ?? "The run did not complete."}
        </p>
        {attestation.failureMessage && (
          <p className="font-mono text-xs break-words text-muted-foreground">
            gateway said: {attestation.failureMessage}
          </p>
        )}
        {attestation.failureCode === "insufficient_balance" && (
          <a
            href={attestation.topUpUrl ?? OG_CREDITS_URL}
            target="_blank"
            rel="noreferrer"
            className="link inline-flex items-center gap-1 text-xs text-warning"
          >
            Add credits at pc.0g.ai
            <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
      </div>
    </div>
  </div>
);

export const SessionCard = ({ session, agentName }: { session: Session; agentName?: string }) => {
  const attestation = readAttestation(session.attestation);

  return (
    <article className="panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            {session.modelRef ?? "unknown model"} · {session.durationMs != null ? `${session.durationMs}ms` : "…"}
            {agentName ? ` · ${agentName}` : ""}
          </div>
          <p className="mt-1 text-sm break-words">{session.prompt}</p>
        </div>
        <StateBadge state={session.state} />
      </div>

      {session.state === "failed" && attestation && <FailureBlock attestation={attestation} />}

      {session.state === "completed" && session.response && (
        <pre className="mt-3 overflow-x-auto rounded-box border border-border bg-background/60 p-3 font-sans text-sm whitespace-pre-wrap text-foreground/90">
          {session.response}
        </pre>
      )}

      <SessionEvidence session={session} attestation={attestation} />
    </article>
  );
};
