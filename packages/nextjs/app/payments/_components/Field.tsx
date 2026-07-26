import type { ReactNode } from "react";

export const CONTROL = "input input-bordered input-sm w-full bg-background font-mono text-sm";
export const SELECT = "select select-bordered select-sm w-full bg-background text-sm";

/** Label + control pair shared by both payment forms. */
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1">
    <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
    {children}
    {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
  </label>
);
