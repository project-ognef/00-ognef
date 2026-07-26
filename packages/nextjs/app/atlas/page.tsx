"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AtlasControls } from "./_components/AtlasControls";
import { EntityInspector } from "./_components/EntityInspector";
import { selectVisibleGraph } from "./_components/atlasFilters";
import type { NextPage } from "next";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import { ENTITY_KINDS, type EntityKind, TRUST_STATUSES, type TrustStatus } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

// The canvas simulation reads devicePixelRatio and observes its own element, so
// it can only exist in the browser.
const TrustAtlasGraph = dynamic(() => import("./_components/TrustAtlasGraph").then(mod => mod.TrustAtlasGraph), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" />,
});

const DEFAULT_DEPTH = 1;

const toggleValue = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter(item => item !== value) : [...list, value];

const Atlas: NextPage = () => {
  const entities = useOgnefStore(state => state.entities);
  const edges = useOgnefStore(state => state.edges);
  const seeded = useOgnefStore(state => state.seeded);
  const seed = useOgnefStore(state => state.seed);
  const reset = useOgnefStore(state => state.reset);

  const [mounted, setMounted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [kinds, setKinds] = useState<EntityKind[]>([...ENTITY_KINDS]);
  const [trusts, setTrusts] = useState<TrustStatus[]>([...TRUST_STATUSES]);
  const [depth, setDepth] = useState(DEFAULT_DEPTH);
  const [showNodeLabels, setShowNodeLabels] = useState(true);
  const [showLinkLabels, setShowLinkLabels] = useState(false);

  // The store is persisted, so its data only matches the server render after mount.
  useEffect(() => setMounted(true), []);

  // StrictMode invokes effects twice in development; the ref makes seeding idempotent.
  const seedRequested = useRef(false);
  useEffect(() => {
    if (seedRequested.current || seeded) return;
    seedRequested.current = true;
    seed();
  }, [seed, seeded]);

  const { visibleEntities, visibleEdges, matchedIds } = useMemo(
    () => selectVisibleGraph(entities, edges, { query, kinds, trusts, depth }),
    [entities, edges, query, kinds, trusts, depth],
  );
  const selectedEntity = entities.find(entity => entity.id === selectedId) ?? null;

  const resetFilters = () => {
    setQuery("");
    setKinds([...ENTITY_KINDS]);
    setTrusts([...TRUST_STATUSES]);
    setDepth(DEFAULT_DEPTH);
  };

  const reseed = () => {
    reset();
    setSelectedId(null);
    notification.success("Demo trust graph reseeded.");
  };

  return (
    <div className="mx-auto w-full max-w-[110rem] px-6 py-8">
      <PageHeader
        eyebrow="Authority & provenance"
        title="Trust Atlas"
        description="Every human, agent, robot, device and network you have observed, and the authority that binds them. Observation is not verification, and verification is not authority."
        actions={
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-muted-foreground">
              {mounted
                ? `${visibleEntities.length}/${entities.length} nodes · ${visibleEdges.length}/${edges.length} links`
                : "loading projection…"}
            </span>
            <button type="button" className="btn btn-sm btn-outline gap-2" onClick={reseed}>
              <ArrowPathIcon className="h-4 w-4" />
              Reseed demo graph
            </button>
          </div>
        }
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
        {mounted ? (
          <AtlasControls
            query={query}
            onQueryChange={setQuery}
            kinds={kinds}
            onToggleKind={kind => setKinds(current => toggleValue(current, kind))}
            trusts={trusts}
            onToggleTrust={trust => setTrusts(current => toggleValue(current, trust))}
            depth={depth}
            onDepthChange={setDepth}
            showNodeLabels={showNodeLabels}
            onToggleNodeLabels={() => setShowNodeLabels(current => !current)}
            showLinkLabels={showLinkLabels}
            onToggleLinkLabels={() => setShowLinkLabels(current => !current)}
            visibleCount={visibleEntities.length}
            totalCount={entities.length}
            matchCount={matchedIds ? matchedIds.size : null}
            onResetFilters={resetFilters}
          />
        ) : (
          <div className="skeleton h-[32rem] w-full" />
        )}

        <div className="panel grid-bg relative h-[70vh] min-h-[32rem] overflow-hidden">
          {mounted ? (
            <>
              <TrustAtlasGraph
                entities={visibleEntities}
                edges={visibleEdges}
                selectedId={selectedId}
                matchedIds={matchedIds}
                showNodeLabels={showNodeLabels}
                showLinkLabels={showLinkLabels}
                onSelect={setSelectedId}
              />
              {selectedEntity && (
                <div className="absolute top-3 right-3 bottom-12 flex">
                  <EntityInspector
                    entity={selectedEntity}
                    entities={entities}
                    edges={edges}
                    onClose={() => setSelectedId(null)}
                    onSelect={setSelectedId}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="skeleton h-full w-full" />
          )}
        </div>
      </div>
    </div>
  );
};

export default Atlas;
