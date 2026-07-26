"use client";

import { EvidenceRow, SimulatedTag } from "~~/components/ognef/EvidenceRow";
import type { Session, SessionState } from "~~/types/ognef";

const STATE_BADGE: Record<SessionState, string> = {
  pending: "badge-ghost",
  running: "badge-info",
  completed: "badge-success",
  failed: "badge-error",
};

const StateBadge = ({ state }: { state: SessionState }) => (
  <span className={`badge badge-sm gap-1.5 font-mono text-xs uppercase tracking-wider ${STATE_BADGE[state]}`}>
    {state === "running" && <span className="loading loading-spinner loading-xs" />}
    {state}
  </span>
);

/** Digests are long and load-bearing: show the head, keep the full value copyable via title. */
const HashValue = ({ value }: { value?: string | null }) =>
  value ? (
    <span className="font-mono text-xs break-all text-foreground/90" title={value}>
      {value.length > 26 ? `${value.slice(0, 26)}…${value.slice(-6)}` : value}
    </span>
  ) : (
    <span className="font-mono text-xs text-muted-foreground">pending</span>
  );

export const SessionCard = ({ session, agentName }: { session: Session; agentName?: string }) => (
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

    {session.response && (
      <pre className="mt-3 overflow-x-auto rounded-box border border-border bg-background/60 p-3 font-sans text-sm whitespace-pre-wrap text-foreground/90">
        {session.response}
      </pre>
    )}

    <div className="mt-3">
      <EvidenceRow label="Model hash">
        <HashValue value={session.modelHash} />
      </EvidenceRow>
      <EvidenceRow label="Artifact hash">
        <HashValue value={session.artifactHash} />
      </EvidenceRow>
      <EvidenceRow label="0G storage root">
        {session.storageRoot ? (
          <HashValue value={session.storageRoot} />
        ) : (
          <span className="text-xs text-muted-foreground">
            transcript not written to 0G Storage
            <SimulatedTag />
          </span>
        )}
      </EvidenceRow>
      <EvidenceRow label="Hedera anchor">
        {session.hashscanUrl && session.hcsTopicId ? (
          <a href={session.hashscanUrl} target="_blank" rel="noreferrer" className="link text-primary">
            <span className="font-mono text-xs">topic {session.hcsTopicId}</span> ↗
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">
            artifact hash not submitted to an HCS topic
            <SimulatedTag />
          </span>
        )}
      </EvidenceRow>
    </div>
  </article>
);
