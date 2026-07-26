import { ENTITY_KIND_META, type EntityKind } from "~~/types/ognef";

/** Entity-kind chip, colored with the same token the graph canvas uses. */
export const KindBadge = ({ kind, className = "" }: { kind: EntityKind; className?: string }) => {
  const meta = ENTITY_KIND_META[kind];

  return (
    <span
      className={`badge badge-sm gap-1.5 border-0 font-mono text-xs lowercase ${className}`}
      style={{
        backgroundColor: `color-mix(in oklch, var(${meta.colorVar}) 16%, transparent)`,
        color: `var(${meta.colorVar})`,
      }}
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: `var(${meta.colorVar})` }} />
      {kind}
    </span>
  );
};
