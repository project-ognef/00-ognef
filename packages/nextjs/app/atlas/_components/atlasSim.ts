import {
  ENTITY_KINDS,
  ENTITY_KIND_META,
  type Edge,
  type Entity,
  type EntityKind,
  TRUST_META,
  TRUST_STATUSES,
  type TrustStatus,
} from "~~/types/ognef";

/**
 * Hand-written spring simulation for the Trust Atlas canvas.
 *
 * A graph library would be heavier than the whole projection it draws, and the
 * atlas only ever renders the local neighbourhood of one root. The constants
 * below are tuned for that scale (tens of nodes), not for arbitrary graphs.
 */

export type SimNode = {
  id: string;
  entity: Entity;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

export type NodeIndex = Map<string, SimNode>;

export const PHYSICS = {
  repulsion: 3200,
  springRest: 120,
  springK: 0.02,
  gravity: 0.005,
  damping: 0.82,
  rootRadius: 14,
  nodeRadius: 9,
  hitRadius: 15,
  minZoom: 0.3,
  maxZoom: 3,
  spawnSpread: 300,
} as const;

export type Palette = {
  kind: Record<EntityKind, string>;
  trust: Record<TrustStatus, string>;
  edge: string;
  edgeActive: string;
  label: string;
  labelMuted: string;
};

/**
 * The canvas cannot use Tailwind classes, so the theme tokens are resolved once
 * per theme change and handed to the draw calls. Keeps DOM and canvas in sync.
 */
export const readPalette = (): Palette => {
  const styles = getComputedStyle(document.documentElement);
  const read = (variable: string, fallback: string) => styles.getPropertyValue(variable).trim() || fallback;

  return {
    kind: Object.fromEntries(
      ENTITY_KINDS.map(kind => [kind, read(ENTITY_KIND_META[kind].colorVar, "#8b8fa3")]),
    ) as Record<EntityKind, string>,
    trust: Object.fromEntries(
      TRUST_STATUSES.map(trust => [trust, read(TRUST_META[trust].colorVar, "#555555")]),
    ) as Record<TrustStatus, string>,
    edge: "rgba(140,150,180,0.22)",
    edgeActive: "rgba(140,180,255,0.75)",
    label: "rgba(220,225,240,0.9)",
    labelMuted: "rgba(180,188,210,0.55)",
  };
};

/** Reuses the previous node's position so filtering never re-scatters the graph. */
export const syncNodes = (previous: SimNode[], entities: Entity[]) => {
  const previousById = new Map(previous.map(node => [node.id, node]));
  const spawn = () => (Math.random() - 0.5) * PHYSICS.spawnSpread;

  const nodes = entities.map<SimNode>(entity => {
    const existing = previousById.get(entity.id);
    if (existing) {
      existing.entity = entity;
      return existing;
    }
    return { id: entity.id, entity, x: spawn(), y: spawn(), vx: 0, vy: 0 };
  });

  return { nodes, byId: new Map(nodes.map(node => [node.id, node])) as NodeIndex };
};

const applyRepulsion = (nodes: SimNode[]) => {
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy + 0.01;
      const d = Math.sqrt(d2);
      const force = PHYSICS.repulsion / d2;
      const fx = (dx / d) * force;
      const fy = (dy / d) * force;
      a.vx -= fx;
      a.vy -= fy;
      b.vx += fx;
      b.vy += fy;
    }
  }
};

const applySprings = (edges: Edge[], byId: NodeIndex) => {
  for (const edge of edges) {
    const source = byId.get(edge.srcId);
    const target = byId.get(edge.dstId);
    if (!source || !target) continue;

    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const d = Math.sqrt(dx * dx + dy * dy) + 0.01;
    const force = (d - PHYSICS.springRest) * PHYSICS.springK;
    const fx = (dx / d) * force;
    const fy = (dy / d) * force;
    source.vx += fx;
    source.vy += fy;
    target.vx -= fx;
    target.vy -= fy;
  }
};

const integrate = (nodes: SimNode[], pinnedId: string | null) => {
  for (const node of nodes) {
    node.vx += -node.x * PHYSICS.gravity;
    node.vy += -node.y * PHYSICS.gravity;
    node.vx *= PHYSICS.damping;
    node.vy *= PHYSICS.damping;
    if (node.id === pinnedId) continue;
    node.x += node.vx;
    node.y += node.vy;
  }
};

export const stepSimulation = (nodes: SimNode[], edges: Edge[], byId: NodeIndex, pinnedId: string | null) => {
  applyRepulsion(nodes);
  applySprings(edges, byId);
  integrate(nodes, pinnedId);
};

export type DrawOptions = {
  palette: Palette;
  selectedId: string | null;
  hoverId: string | null;
  /** `null` means "no active search"; otherwise anything outside the set is dimmed. */
  matchedIds: Set<string> | null;
  showNodeLabels: boolean;
  showLinkLabels: boolean;
};

const MAX_LABEL_CHARS = 26;

/** Node names and edge labels are untrusted discovery data — drawn as plain text only. */
const clip = (text: string) => (text.length > MAX_LABEL_CHARS ? `${text.slice(0, MAX_LABEL_CHARS - 1)}…` : text);

const dimFactor = (id: string, matchedIds: Set<string> | null) => (matchedIds && !matchedIds.has(id) ? 0.25 : 1);

export const drawEdges = (ctx: CanvasRenderingContext2D, edges: Edge[], byId: NodeIndex, options: DrawOptions) => {
  ctx.lineWidth = 1;
  ctx.textAlign = "center";

  for (const edge of edges) {
    const source = byId.get(edge.srcId);
    const target = byId.get(edge.dstId);
    if (!source || !target) continue;

    const active = options.selectedId === edge.srcId || options.selectedId === edge.dstId;
    ctx.strokeStyle = active ? options.palette.edgeActive : options.palette.edge;
    ctx.beginPath();
    ctx.moveTo(source.x, source.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();

    if (!options.showLinkLabels) continue;
    ctx.fillStyle = active ? options.palette.label : options.palette.labelMuted;
    ctx.font = "500 9px ui-monospace, monospace";
    ctx.fillText(clip(edge.label ?? edge.kind), (source.x + target.x) / 2, (source.y + target.y) / 2 - 3);
  }
};

const drawNode = (ctx: CanvasRenderingContext2D, node: SimNode, options: DrawOptions) => {
  const { entity } = node;
  const dim = dimFactor(node.id, options.matchedIds);
  const radius = entity.isRoot ? PHYSICS.rootRadius : PHYSICS.nodeRadius;
  const active =
    node.id === options.selectedId || node.id === options.hoverId || Boolean(options.matchedIds?.has(node.id));

  ctx.globalAlpha = (active ? 0.6 : 0.28) * dim;
  ctx.beginPath();
  ctx.arc(node.x, node.y, radius + 3, 0, Math.PI * 2);
  ctx.fillStyle = options.palette.trust[entity.trust];
  ctx.fill();

  ctx.globalAlpha = dim;
  ctx.beginPath();
  ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = options.palette.kind[entity.kind];
  ctx.fill();

  if (active) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  }

  if (!options.showNodeLabels) return;
  ctx.fillStyle = options.palette.label;
  ctx.font = "500 11px ui-sans-serif, system-ui";
  ctx.fillText(clip(entity.name), node.x, node.y + radius + 13);
};

export const drawNodes = (ctx: CanvasRenderingContext2D, nodes: SimNode[], options: DrawOptions) => {
  ctx.textAlign = "center";
  for (const node of nodes) drawNode(ctx, node, options);
  ctx.globalAlpha = 1;
};

export const hitTest = (nodes: SimNode[], x: number, y: number) => {
  for (const node of nodes) {
    const dx = x - node.x;
    const dy = y - node.y;
    if (dx * dx + dy * dy < PHYSICS.hitRadius * PHYSICS.hitRadius) return node;
  }
  return null;
};
