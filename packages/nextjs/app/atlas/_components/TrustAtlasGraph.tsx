"use client";

import { useEffect, useRef } from "react";
import {
  type DrawOptions,
  type NodeIndex,
  PHYSICS,
  type Palette,
  type SimNode,
  drawEdges,
  drawNodes,
  hitTest,
  readPalette,
  stepSimulation,
  syncNodes,
} from "./atlasSim";
import { ArrowsPointingOutIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from "@heroicons/react/24/outline";
import type { Edge, Entity } from "~~/types/ognef";

export type TrustAtlasGraphProps = {
  entities: Entity[];
  edges: Edge[];
  selectedId: string | null;
  matchedIds: Set<string> | null;
  showNodeLabels: boolean;
  showLinkLabels: boolean;
  onSelect: (id: string | null) => void;
};

const PAN_ID = "__pan__";

type Drag = { id: string; dx: number; dy: number; moved: boolean };

type Runtime = {
  canvas: HTMLCanvasElement;
  size: { width: number; height: number };
  view: { x: number; y: number; k: number };
  state: { hover: string | null; drag: Drag | null };
  nodes: () => SimNode[];
  index: () => NodeIndex;
  select: (id: string | null) => void;
};

const toWorld = (rt: Runtime, evt: PointerEvent) => {
  const rect = rt.canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left - rt.size.width / 2 - rt.view.x) / rt.view.k,
    y: (evt.clientY - rect.top - rt.size.height / 2 - rt.view.y) / rt.view.k,
  };
};

const onPointerDown = (rt: Runtime, evt: PointerEvent) => {
  const { x, y } = toWorld(rt, evt);
  const hit = hitTest(rt.nodes(), x, y);
  rt.state.drag = hit
    ? { id: hit.id, dx: hit.x - x, dy: hit.y - y, moved: false }
    : { id: PAN_ID, dx: evt.clientX, dy: evt.clientY, moved: false };
  rt.canvas.setPointerCapture(evt.pointerId);
};

const onPointerMove = (rt: Runtime, evt: PointerEvent) => {
  const { x, y } = toWorld(rt, evt);
  rt.state.hover = hitTest(rt.nodes(), x, y)?.id ?? null;
  rt.canvas.style.cursor = rt.state.hover ? "pointer" : rt.state.drag ? "grabbing" : "grab";

  const drag = rt.state.drag;
  if (!drag) return;
  drag.moved = true;

  if (drag.id === PAN_ID) {
    rt.view.x += evt.clientX - drag.dx;
    rt.view.y += evt.clientY - drag.dy;
    drag.dx = evt.clientX;
    drag.dy = evt.clientY;
    return;
  }

  const node = rt.nodes().find(candidate => candidate.id === drag.id);
  if (!node) return;
  node.x = x + drag.dx;
  node.y = y + drag.dy;
  node.vx = 0;
  node.vy = 0;
};

const onPointerUp = (rt: Runtime, evt: PointerEvent) => {
  const drag = rt.state.drag;
  rt.state.drag = null;
  if (!drag) return;

  const { x, y } = toWorld(rt, evt);
  const hit = hitTest(rt.nodes(), x, y);
  if (drag.id !== PAN_ID) {
    rt.select(hit ? hit.id : drag.id);
    return;
  }
  // A pan that never moved is a click on empty space: clear the selection.
  if (!drag.moved) rt.select(null);
};

const onWheel = (rt: Runtime, evt: WheelEvent) => {
  evt.preventDefault();
  const factor = evt.deltaY < 0 ? 1.1 : 1 / 1.1;
  rt.view.k = Math.max(PHYSICS.minZoom, Math.min(PHYSICS.maxZoom, rt.view.k * factor));
};

const attachPointerHandlers = (rt: Runtime) => {
  const down = (evt: PointerEvent) => onPointerDown(rt, evt);
  const move = (evt: PointerEvent) => onPointerMove(rt, evt);
  const up = (evt: PointerEvent) => onPointerUp(rt, evt);
  const wheel = (evt: WheelEvent) => onWheel(rt, evt);

  rt.canvas.addEventListener("pointerdown", down);
  rt.canvas.addEventListener("pointermove", move);
  rt.canvas.addEventListener("pointerup", up);
  rt.canvas.addEventListener("wheel", wheel, { passive: false });

  return () => {
    rt.canvas.removeEventListener("pointerdown", down);
    rt.canvas.removeEventListener("pointermove", move);
    rt.canvas.removeEventListener("pointerup", up);
    rt.canvas.removeEventListener("wheel", wheel);
  };
};

const renderFrame = (ctx: CanvasRenderingContext2D, rt: Runtime, props: TrustAtlasGraphProps, palette: Palette) => {
  const nodes = rt.nodes();
  const byId = rt.index();
  const drag = rt.state.drag;
  stepSimulation(nodes, props.edges, byId, drag && drag.id !== PAN_ID ? drag.id : null);

  ctx.clearRect(0, 0, rt.size.width, rt.size.height);
  ctx.save();
  ctx.translate(rt.size.width / 2 + rt.view.x, rt.size.height / 2 + rt.view.y);
  ctx.scale(rt.view.k, rt.view.k);

  const options: DrawOptions = {
    palette,
    selectedId: props.selectedId,
    hoverId: rt.state.hover,
    matchedIds: props.matchedIds,
    showNodeLabels: props.showNodeLabels,
    showLinkLabels: props.showLinkLabels,
  };
  drawEdges(ctx, props.edges, byId, options);
  drawNodes(ctx, nodes, options);
  ctx.restore();
};

export const TrustAtlasGraph = (props: TrustAtlasGraphProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const nodesRef = useRef<SimNode[]>([]);
  const indexRef = useRef<NodeIndex>(new Map());
  const paletteRef = useRef<Palette | null>(null);
  const viewRef = useRef({ x: 0, y: 0, k: 1 });
  const stateRef = useRef<{ hover: string | null; drag: Drag | null }>({ hover: null, drag: null });

  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const { nodes, byId } = syncNodes(nodesRef.current, props.entities);
    nodesRef.current = nodes;
    indexRef.current = byId;
  }, [props.entities]);

  useEffect(() => {
    const refresh = () => {
      paletteRef.current = readPalette();
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const size = { width: 0, height: 0 };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      size.width = rect.width;
      size.height = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const runtime: Runtime = {
      canvas,
      size,
      view: viewRef.current,
      state: stateRef.current,
      nodes: () => nodesRef.current,
      index: () => indexRef.current,
      select: id => propsRef.current.onSelect(id),
    };

    let frame = 0;
    const tick = () => {
      renderFrame(ctx, runtime, propsRef.current, paletteRef.current ?? readPalette());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const detach = attachPointerHandlers(runtime);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      detach();
    };
  }, []);

  const zoomBy = (factor: number) => {
    const view = viewRef.current;
    view.k = Math.max(PHYSICS.minZoom, Math.min(PHYSICS.maxZoom, view.k * factor));
  };

  const resetView = () => {
    viewRef.current.x = 0;
    viewRef.current.y = 0;
    viewRef.current.k = 1;
  };

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Trust atlas force graph with ${props.entities.length} nodes and ${props.edges.length} links`}
        className="absolute inset-0 h-full w-full touch-none"
      />

      <div className="absolute right-3 bottom-3 flex gap-1">
        <button className="btn btn-xs btn-ghost" onClick={() => zoomBy(1.2)} aria-label="Zoom in">
          <MagnifyingGlassPlusIcon className="h-4 w-4" />
        </button>
        <button className="btn btn-xs btn-ghost" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out">
          <MagnifyingGlassMinusIcon className="h-4 w-4" />
        </button>
        <button className="btn btn-xs btn-ghost" onClick={resetView} aria-label="Reset view">
          <ArrowsPointingOutIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 font-mono text-xs text-muted-foreground">
        drag to pan · scroll to zoom · click a node
      </div>

      {props.entities.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="panel px-4 py-3 text-sm text-muted-foreground">No entities match the current filters.</div>
        </div>
      )}
    </div>
  );
};
