"use client";

import { KindBadge } from "~~/components/ognef/KindBadge";
import { TrustBadge } from "~~/components/ognef/TrustBadge";
import type { Entity } from "~~/types/ognef";

/** Picks the node the evidence will be attached to, and states where it stands today. */
export const SubjectPicker = ({
  entities,
  value,
  onChange,
  onSeed,
}: {
  entities: Entity[];
  value: string;
  onChange: (id: string) => void;
  onSeed: () => void;
}) => {
  const subject = entities.find(entity => entity.id === value);

  if (entities.length === 0) {
    return (
      <div className="alert bg-panel border border-border">
        <span className="text-sm">Your Atlas is empty. Seed the demo graph to pick a subject.</span>
        <button type="button" className="btn btn-primary btn-sm" onClick={onSeed}>
          Seed demo graph
        </button>
      </div>
    );
  }

  return (
    <div className="panel rounded-2xl border border-border p-4">
      <label className="block">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Subject</span>
        <select
          className="select select-bordered mt-2 w-full bg-background text-sm"
          value={value}
          onChange={event => onChange(event.target.value)}
        >
          <option value="">Select a node from your Atlas…</option>
          {entities.map(entity => (
            <option key={entity.id} value={entity.id}>
              [{entity.kind}] {entity.name}
            </option>
          ))}
        </select>
      </label>

      {subject ? (
        <div className="mt-3 flex flex-wrap items-start gap-3">
          <KindBadge kind={subject.kind} />
          <TrustBadge trust={subject.trust} withPermits />
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">Evidence is always attached to a node — choose one first.</p>
      )}
    </div>
  );
};
