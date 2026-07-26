import type { Edge, Entity, EntityKind, TrustStatus } from "~~/types/ognef";

/** Slider maximum. At this value the hop limit is lifted rather than raised again. */
export const MAX_DEPTH = 5;

export type AtlasFilters = {
  query: string;
  kinds: EntityKind[];
  trusts: TrustStatus[];
  depth: number;
};

/**
 * Edges are directed but reachability is not: an agent that is only ever the
 * target of `controls` is still one hop from its principal. Parent links count
 * as adjacency too, since a device inherits its place from the segment it sits on.
 */
const buildAdjacency = (entities: Entity[], edges: Edge[]) => {
  const adjacency = new Map<string, string[]>();
  const connect = (from: string, to: string) => {
    const existing = adjacency.get(from);
    if (existing) existing.push(to);
    else adjacency.set(from, [to]);
  };

  for (const edge of edges) {
    connect(edge.srcId, edge.dstId);
    connect(edge.dstId, edge.srcId);
  }
  for (const entity of entities) {
    if (!entity.parentId) continue;
    connect(entity.id, entity.parentId);
    connect(entity.parentId, entity.id);
  }

  return adjacency;
};

export const entitiesWithinDepth = (entities: Entity[], edges: Edge[], rootId: string | null, depth: number) => {
  const all = new Set(entities.map(entity => entity.id));
  if (!rootId || !all.has(rootId) || depth === Number.POSITIVE_INFINITY) return all;

  const adjacency = buildAdjacency(entities, edges);
  const reached = new Set([rootId]);
  let frontier = [rootId];

  for (let hop = 0; hop < depth && frontier.length > 0; hop++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbour of adjacency.get(id) ?? []) {
        if (!all.has(neighbour) || reached.has(neighbour)) continue;
        reached.add(neighbour);
        next.push(neighbour);
      }
    }
    frontier = next;
  }

  return reached;
};

const matchesQuery = (entity: Entity, query: string) =>
  [entity.name, entity.handle ?? "", entity.description ?? "", entity.kind, entity.trust, ...entity.tags]
    .join(" ")
    .toLowerCase()
    .includes(query);

export const rootIdOf = (entities: Entity[]) => entities.find(entity => entity.isRoot)?.id ?? entities[0]?.id ?? null;

/**
 * Search never hides nodes — it marks them. Hiding would make the atlas lie
 * about what is on the network, so unmatched nodes are dimmed instead.
 */
export const selectVisibleGraph = (entities: Entity[], edges: Edge[], filters: AtlasFilters) => {
  const depth = filters.depth >= MAX_DEPTH ? Number.POSITIVE_INFINITY : filters.depth;
  const withinDepth = entitiesWithinDepth(entities, edges, rootIdOf(entities), depth);

  const visibleEntities = entities.filter(
    entity =>
      withinDepth.has(entity.id) && filters.kinds.includes(entity.kind) && filters.trusts.includes(entity.trust),
  );
  const visibleIds = new Set(visibleEntities.map(entity => entity.id));
  const visibleEdges = edges.filter(edge => visibleIds.has(edge.srcId) && visibleIds.has(edge.dstId));

  const query = filters.query.trim().toLowerCase();
  const matchedIds = query
    ? new Set(visibleEntities.filter(entity => matchesQuery(entity, query)).map(entity => entity.id))
    : null;

  return { visibleEntities, visibleEdges, matchedIds };
};
