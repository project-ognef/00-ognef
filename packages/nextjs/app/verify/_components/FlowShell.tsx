import type { ReactNode } from "react";
import { SparklesIcon } from "@heroicons/react/24/outline";
import { SimulatedTag } from "~~/components/ognef/EvidenceRow";

/** Chrome shared by the three verification flows: icon, title, claim badge, body. */
export const FlowShell = ({
  icon,
  title,
  badge,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  badge: string;
  description: string;
  children: ReactNode;
}) => (
  <section className="panel rounded-2xl border border-border p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="rounded-lg bg-primary/10 p-2 text-primary">{icon}</span>
        <h2 className="font-display text-lg font-semibold">
          {title}
          <SimulatedTag />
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
    {pending ? "Checking…" : label}
  </button>
);
