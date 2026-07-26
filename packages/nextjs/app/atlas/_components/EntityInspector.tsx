"use client";

import { useMemo, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, TrashIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { EvidenceRow } from "~~/components/ognef/EvidenceRow";
import { KindBadge } from "~~/components/ognef/KindBadge";
import { TrustBadge } from "~~/components/ognef/TrustBadge";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import { type Edge, type Entity, TRUST_META, TRUST_STATUSES, type TrustStatus } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

export type EntityInspectorProps = {
  entity: Entity;
  entities: Entity[];
  edges: Edge[];
  onClose: () => void;
  onSelect: (id: string) => void;
};

/** Metadata arrives from discovery, so it is stringified and rendered as text, never markup. */
const formatValue = (value: unknown) => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
};

const formatTimestamp = (iso: string) => {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso : parsed.toLocaleString();
};

const TrustActions = ({ entity }: { entity: Entity }) => {
  const setEntityTrust = useOgnefStore(state => state.setEntityTrust);

  const apply = (trust: TrustStatus) => {
    setEntityTrust(entity.id, trust);
    if (trust === "revoked") notification.warning(`Authority revoked for ${entity.name}.`);
    else notification.success(`${entity.name} is now ${TRUST_META[trust].label.toLowerCase()}.`);
  };

  return (
    <div className="grid grid-cols-2 gap-1.5">
      {TRUST_STATUSES.map(trust => (
        <button
          key={trust}
          type="button"
          disabled={entity.trust === trust}
          onClick={() => apply(trust)}
          className="btn btn-xs btn-outline font-mono lowercase"
        >
          {trust}
        </button>
      ))}
    </div>
  );
};

const RemoveAction = ({ entity, onRemoved }: { entity: Entity; onRemoved: () => void }) => {
  const removeEntity = useOgnefStore(state => state.removeEntity);
  const [confirming, setConfirming] = useState(false);

  if (entity.isRoot) {
    return (
      <p className="my-0 text-xs text-muted-foreground">The root identity anchors the atlas and cannot be removed.</p>
    );
  }

  if (!confirming) {
    return (
      <button type="button" className="btn btn-xs btn-ghost gap-1.5 text-error" onClick={() => setConfirming(true)}>
        <TrashIcon className="h-3.5 w-3.5" />
        Remove from atlas
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className="btn btn-xs btn-error gap-1.5"
        onClick={() => {
          removeEntity(entity.id);
          notification.info(`Removed ${entity.name} and its links from the projection.`);
          onRemoved();
        }}
      >
        <TrashIcon className="h-3.5 w-3.5" />
        Confirm remove
      </button>
      <button type="button" className="btn btn-xs btn-ghost" onClick={() => setConfirming(false)}>
        Cancel
      </button>
    </div>
  );
};

const ConnectionRow = ({
  edge,
  entityId,
  nameOf,
  onSelect,
}: {
  edge: Edge;
  entityId: string;
  nameOf: (id: string) => string;
  onSelect: (id: string) => void;
}) => {
  const outgoing = edge.srcId === entityId;
  const otherId = outgoing ? edge.dstId : edge.srcId;
  const Arrow = outgoing ? ArrowRightIcon : ArrowLeftIcon;

  return (
    <li className="flex items-center gap-2 border-b border-border/60 py-1.5 last:border-0">
      <Arrow className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="shrink-0 font-mono text-xs text-muted-foreground">{edge.label ?? edge.kind}</span>
      <button
        type="button"
        className="link link-hover min-w-0 truncate text-left text-sm"
        onClick={() => onSelect(otherId)}
      >
        {nameOf(otherId)}
      </button>
    </li>
  );
};

export const EntityInspector = ({ entity, entities, edges, onClose, onSelect }: EntityInspectorProps) => {
  const connections = useMemo(
    () => edges.filter(edge => edge.srcId === entity.id || edge.dstId === entity.id),
    [edges, entity.id],
  );
  const nameOf = (id: string) => entities.find(candidate => candidate.id === id)?.name ?? id;
  const metadata = Object.entries(entity.metadata);

  return (
    <aside className="panel flex max-h-full w-[22rem] flex-col overflow-hidden shadow-lg">
      <header className="flex items-start justify-between gap-2 border-b border-border/60 p-3">
        <div className="min-w-0">
          <KindBadge kind={entity.kind} />
          <h2 className="mt-1.5 truncate text-lg font-semibold">{entity.name}</h2>
          {entity.handle && <div className="font-mono text-xs text-muted-foreground">{entity.handle}</div>}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-circle"
          onClick={onClose}
          aria-label="Close inspector"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      </header>

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
        <TrustBadge trust={entity.trust} withPermits />
        {entity.description && <p className="my-0 text-sm text-muted-foreground">{entity.description}</p>}

        {entity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {entity.tags.map(tag => (
              <span key={tag} className="badge badge-sm badge-outline font-mono text-xs">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div>
          <EvidenceRow label="Entity ID">
            <span className="font-mono text-xs">{entity.id}</span>
          </EvidenceRow>
          <EvidenceRow label="Parent">{entity.parentId ? nameOf(entity.parentId) : "—"}</EvidenceRow>
          <EvidenceRow label="First seen">{formatTimestamp(entity.createdAt)}</EvidenceRow>
          <EvidenceRow label="Last updated">{formatTimestamp(entity.updatedAt)}</EvidenceRow>
          {metadata.map(([key, value]) => (
            <EvidenceRow key={key} label={key}>
              <span className="font-mono text-xs">{formatValue(value)}</span>
            </EvidenceRow>
          ))}
        </div>

        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Links ({connections.length})
          </div>
          {connections.length === 0 ? (
            <p className="my-1 text-sm text-muted-foreground">Nothing links to this entity yet.</p>
          ) : (
            <ul className="mt-1 list-none p-0">
              {connections.map(edge => (
                <ConnectionRow key={edge.id} edge={edge} entityId={entity.id} nameOf={nameOf} onSelect={onSelect} />
              ))}
            </ul>
          )}
        </div>
      </div>

      <footer className="flex flex-col gap-2 border-t border-border/60 p-3">
        <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Set trust</div>
        <TrustActions entity={entity} />
        <RemoveAction entity={entity} onRemoved={onClose} />
      </footer>
    </aside>
  );
};
