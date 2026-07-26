import { TRUST_META, type TrustStatus } from "~~/types/ognef";

/**
 * Trust state badge. Color is never the only cue — the label text carries the
 * state, and `withPermits` spells out what the state actually allows.
 */
export const TrustBadge = ({
  trust,
  withPermits = false,
  className = "",
}: {
  trust: TrustStatus;
  withPermits?: boolean;
  className?: string;
}) => {
  const meta = TRUST_META[trust];

  return (
    <span className={`inline-flex flex-col gap-0.5 ${className}`}>
      <span
        className="badge badge-sm gap-1.5 border-0 font-mono text-xs uppercase tracking-wider"
        style={{ backgroundColor: `color-mix(in oklch, var(${meta.colorVar}) 18%, transparent)` }}
      >
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: `var(${meta.colorVar})` }} />
        <span style={{ color: `var(${meta.colorVar})` }}>{meta.label}</span>
      </span>
      {withPermits && <span className="text-xs text-muted-foreground">{meta.permits}</span>}
    </span>
  );
};
