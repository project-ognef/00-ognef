"use client";

import type { Entity } from "~~/types/ognef";

export const EntitySelect = ({
  label,
  hint,
  entities,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  hint?: string;
  entities: Entity[];
  value: string;
  placeholder: string;
  onChange: (id: string) => void;
}) => (
  <label className="block space-y-1">
    <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
    <select
      className="select select-bordered w-full bg-background font-mono text-sm"
      value={value}
      onChange={event => onChange(event.target.value)}
      disabled={entities.length === 0}
    >
      <option value="">{entities.length === 0 ? "None available" : placeholder}</option>
      {entities.map(entity => (
        <option key={entity.id} value={entity.id}>
          [{entity.kind}] {entity.name}
        </option>
      ))}
    </select>
    {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
  </label>
);
