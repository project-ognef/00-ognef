"use client";

import type { ReactNode } from "react";
import { MAX_DEPTH } from "./atlasFilters";
import { ArrowPathIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import {
  ENTITY_KINDS,
  ENTITY_KIND_META,
  type EntityKind,
  TRUST_META,
  TRUST_STATUSES,
  type TrustStatus,
} from "~~/types/ognef";

export type AtlasControlsProps = {
  query: string;
  onQueryChange: (query: string) => void;
  kinds: EntityKind[];
  onToggleKind: (kind: EntityKind) => void;
  trusts: TrustStatus[];
  onToggleTrust: (trust: TrustStatus) => void;
  depth: number;
  onDepthChange: (depth: number) => void;
  showNodeLabels: boolean;
  onToggleNodeLabels: () => void;
  showLinkLabels: boolean;
  onToggleLinkLabels: () => void;
  visibleCount: number;
  totalCount: number;
  matchCount: number | null;
  onResetFilters: () => void;
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="border-t border-border/60 pt-4 first:border-0 first:pt-0">
    <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{title}</div>
    <div className="mt-2">{children}</div>
  </div>
);

const FilterChip = ({
  label,
  colorVar,
  active,
  onClick,
}: {
  label: string;
  colorVar: string;
  active: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs lowercase transition ${
      active ? "border-transparent bg-surface-2 text-foreground" : "border-border text-muted-foreground opacity-60"
    }`}
  >
    <span
      className="inline-block h-2 w-2 rounded-full border"
      style={{
        borderColor: `var(${colorVar})`,
        backgroundColor: active ? `var(${colorVar})` : "transparent",
      }}
    />
    {label}
  </button>
);

const depthLabel = (depth: number) => (depth >= MAX_DEPTH ? "all hops" : `${depth} hop${depth === 1 ? "" : "s"}`);

export const AtlasControls = (props: AtlasControlsProps) => {
  const truncated = props.visibleCount !== props.totalCount;

  return (
    <aside className="panel flex flex-col gap-4 p-4">
      <Section title="Search">
        <label className="input input-bordered input-sm flex items-center gap-2">
          <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            value={props.query}
            onChange={event => props.onQueryChange(event.target.value)}
            placeholder="name, tag, kind…"
            className="grow bg-transparent outline-none"
          />
        </label>
        <p className="my-2 text-xs text-muted-foreground">
          Showing {props.visibleCount} of {props.totalCount} entities
          {truncated ? " — filters are hiding the rest." : "."}
          {props.matchCount !== null && ` ${props.matchCount} match the search; the rest are dimmed, not removed.`}
        </p>
      </Section>

      <Section title="Entity kind">
        <div className="flex flex-wrap gap-1.5">
          {ENTITY_KINDS.map(kind => (
            <FilterChip
              key={kind}
              label={kind}
              colorVar={ENTITY_KIND_META[kind].colorVar}
              active={props.kinds.includes(kind)}
              onClick={() => props.onToggleKind(kind)}
            />
          ))}
        </div>
      </Section>

      <Section title="Trust state">
        <div className="flex flex-wrap gap-1.5">
          {TRUST_STATUSES.map(trust => (
            <FilterChip
              key={trust}
              label={trust}
              colorVar={TRUST_META[trust].colorVar}
              active={props.trusts.includes(trust)}
              onClick={() => props.onToggleTrust(trust)}
            />
          ))}
        </div>
      </Section>

      <Section title="Depth from root">
        <input
          type="range"
          min={1}
          max={MAX_DEPTH}
          step={1}
          value={props.depth}
          aria-label="Hops from the root identity"
          onChange={event => props.onDepthChange(Number(event.target.value))}
          className="range range-xs range-primary"
        />
        <div className="mt-1 font-mono text-xs text-muted-foreground">{depthLabel(props.depth)}</div>
      </Section>

      <Section title="Labels">
        <div className="flex flex-col gap-2">
          <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
            <span>Node labels</span>
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={props.showNodeLabels}
              onChange={props.onToggleNodeLabels}
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
            <span>Link labels</span>
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={props.showLinkLabels}
              onChange={props.onToggleLinkLabels}
            />
          </label>
        </div>
      </Section>

      <button type="button" className="btn btn-sm btn-outline btn-block gap-2" onClick={props.onResetFilters}>
        <ArrowPathIcon className="h-4 w-4" />
        Reset filters
      </button>
    </aside>
  );
};
