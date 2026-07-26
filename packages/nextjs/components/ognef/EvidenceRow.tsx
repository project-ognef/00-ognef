import type { ReactNode } from "react";

/** Label/value row used across the evidence drawers and detail panels. */
export const EvidenceRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1 border-b border-border/60 py-2 last:border-0 sm:flex-row sm:items-baseline sm:gap-4">
    <div className="w-44 shrink-0 font-mono text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className="min-w-0 break-words text-sm">{children}</div>
  </div>
);

/**
 * Marks a value that did not come from a live network call. The prototype hid
 * this; surfacing it is deliberate, so a demo never implies real settlement.
 */
export const SimulatedTag = () => (
  <span className="badge badge-sm badge-warning badge-outline ml-2 font-mono text-xs">simulated</span>
);
