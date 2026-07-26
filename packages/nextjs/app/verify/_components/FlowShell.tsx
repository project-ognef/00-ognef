import type { ReactNode } from "react";
import type { WorldCheckPayload } from "./worldClient";
import { CheckCircleIcon, ExclamationTriangleIcon, SparklesIcon } from "@heroicons/react/24/outline";
import { SimulatedTag } from "~~/components/ognef/EvidenceRow";

/** Chrome shared by the verification flows: icon, title, claim badge, body. */
export const FlowShell = ({
  icon,
  title,
  badge,
  description,
  simulated,
  children,
}: {
  icon: ReactNode;
  title: string;
  badge: string;
  description: string;
  /** Only set once we know a run did not reach World; the tag is never decorative. */
  simulated?: boolean;
  children: ReactNode;
}) => (
  <section className="panel rounded-2xl border border-border p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="rounded-lg bg-primary/10 p-2 text-primary">{icon}</span>
        <h2 className="font-display text-lg font-semibold">
          {title}
          {simulated && <SimulatedTag />}
        </h2>
      </div>
      <span className="badge badge-outline badge-sm font-mono text-xs uppercase tracking-widest text-muted-foreground">
        {badge}
      </span>
    </div>
    <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{description}</p>
    {children}
  </section>
);

export const RunButton = ({
  pending,
  disabled,
  label,
  onClick,
}: {
  pending: boolean;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) => (
  <button type="button" className="btn btn-primary btn-sm mt-4" disabled={disabled || pending} onClick={onClick}>
    {pending ? (
      <span className="loading loading-spinner loading-xs" />
    ) : (
      <SparklesIcon className="h-4 w-4" aria-hidden="true" />
    )}
    {pending ? "Waiting for World App…" : label}
  </button>
);

/**
 * What actually happened on the last run. Three outcomes are kept distinct on purpose:
 * a checked proof, a request that never reached World, and a refusal.
 */
export const FlowOutcome = ({ error, payload }: { error: string | null; payload: WorldCheckPayload | null }) => {
  if (!error && !payload) return null;

  return (
    <div className="mt-4 space-y-2">
      {error && (
        <div className="alert alert-warning alert-soft text-sm">
          <ExclamationTriangleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {payload?.verified && (
        <div className="alert alert-success alert-soft text-sm">
          <CheckCircleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div>Proof checked by World. Recorded as evidence — not as authority.</div>
            <div className="mt-1 break-all font-mono text-xs opacity-80">
              nullifier {payload.nullifierHash?.slice(0, 24)}…
            </div>
            {payload.anchor?.hashscanUrl && (
              <a className="link text-xs" href={payload.anchor.hashscanUrl} target="_blank" rel="noreferrer">
                Anchored on Hedera · seq {payload.anchor.sequenceNumber ?? "?"}
              </a>
            )}
          </div>
        </div>
      )}
      {payload && !payload.verified && payload.simulated && (
        <div className="alert alert-info alert-soft text-sm">
          <span className="min-w-0">
            <strong>Simulated.</strong> {payload.reason} The request was shaped to the documented World contract and
            recorded as such — no proof was checked.
          </span>
        </div>
      )}
    </div>
  );
};
