import { canvasViewportKey, type CanvasNode, type CanvasSide, type CanvasViewport } from "@/lib/note-pages/canvas";
import { isRecord, type PageColor } from "@/lib/note-pages/shared";

export interface Point { x: number; y: number }
export interface Size { w: number; h: number }
export type Bounds = Point & Size;

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2;
export const START_VIEW: CanvasViewport = { x: 0, y: 0, zoom: 1 };
export const GRID = 24;
export const SIDES: CanvasSide[] = ["top", "right", "bottom", "left"];
export const ARROW_STEP: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};

export const CANVAS_COLORS: Record<PageColor, string> = {
  default: "var(--muted-foreground)", gray: "var(--muted-foreground)",
  red: "var(--destructive)", orange: "var(--color-orange-600)", yellow: "var(--color-yellow-600)",
  green: "var(--color-green-600)", blue: "var(--color-blue-500)", purple: "var(--color-violet-500)", pink: "var(--color-pink-500)",
};

export function readViewport(noteUid: string | undefined): CanvasViewport {
  if (!noteUid) return START_VIEW;
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(canvasViewportKey(noteUid)) ?? "null");
    if (isRecord(stored) && typeof stored.x === "number" && Number.isFinite(stored.x)
      && typeof stored.y === "number" && Number.isFinite(stored.y)
      && typeof stored.zoom === "number" && Number.isFinite(stored.zoom)) {
      return { x: stored.x, y: stored.y, zoom: clampZoom(stored.zoom) };
    }
  } catch { /* Browser storage may be unavailable. */ }
  return START_VIEW;
}

export function saveViewport(noteUid: string | undefined, viewport: CanvasViewport) {
  if (!noteUid) return;
  try {
    localStorage.setItem(canvasViewportKey(noteUid), JSON.stringify(viewport));
  } catch { /* Viewport still works for the current session. */ }
}

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

export function zoomAt(view: CanvasViewport, zoom: number, point: Point): CanvasViewport {
  const nextZoom = clampZoom(zoom);
  const ratio = nextZoom / view.zoom;
  return { x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio, zoom: nextZoom };
}

export function fitBounds(bounds: Bounds, size: Size, maxZoom = 1): CanvasViewport {
  const zoom = clampZoom(Math.min(maxZoom, (size.w - 48) / bounds.w, (size.h - 48) / bounds.h));
  return centerBounds(bounds, size, zoom);
}

export function centerBounds(bounds: Bounds, size: Size, zoom: number): CanvasViewport {
  return {
    x: size.w / 2 - (bounds.x + bounds.w / 2) * zoom,
    y: size.h / 2 - (bounds.y + bounds.h / 2) * zoom,
    zoom,
  };
}

export function canvasBounds(nodes: readonly CanvasNode[]): Bounds | null {
  if (!nodes.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const node of nodes) {
    left = Math.min(left, node.x);
    top = Math.min(top, node.y);
    right = Math.max(right, node.x + node.w);
    bottom = Math.max(bottom, node.y + node.h);
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Look near the viewport center for space before stacking on a crowded board. */
export function cardPosition(view: CanvasViewport, size: Size, card: Size, nodes: readonly CanvasNode[]): Point {
  const x = Math.round((size.w / 2 - view.x) / view.zoom - card.w / 2);
  const y = Math.round((size.h / 2 - view.y) / view.zoom - card.h / 2);
  function fits(left: number, top: number) {
    return left * view.zoom + view.x >= 8 && top * view.zoom + view.y >= 8
      && (left + card.w) * view.zoom + view.x <= size.w - 8
      && (top + card.h) * view.zoom + view.y <= size.h - 8
      && !nodes.some((node) => left < node.x + node.w + 12 && left + card.w + 12 > node.x
        && top < node.y + node.h + 12 && top + card.h + 12 > node.y);
  }
  if (fits(x, y)) return { x, y };
  for (let offset = GRID; offset <= 16 * GRID; offset += GRID) {
    for (const { x: dx, y: dy } of SPREAD_DIRECTIONS) {
      const point = { x: x + dx * offset, y: y + dy * offset };
      if (fits(point.x, point.y)) return point;
    }
  }
  for (let offset = 0; offset < 8 * GRID; offset += GRID) {
    const point = { x: x + offset, y: y + offset };
    if (!nodes.some((node) => Math.abs(node.x - point.x) < GRID / 2 && Math.abs(node.y - point.y) < GRID / 2)) return point;
  }
  return { x, y };
}

const SPREAD_DIRECTIONS = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
  { x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 },
];

const DIRECTION: Record<CanvasSide, Point> = {
  top: { x: 0, y: -1 }, right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 },
};

export function canvasAnchor(node: Bounds, side: CanvasSide): Point {
  const direction = DIRECTION[side];
  return { x: node.x + node.w * (1 + direction.x) / 2, y: node.y + node.h * (1 + direction.y) / 2 };
}

function facing(from: Bounds, to: Bounds): CanvasSide {
  const dx = (to.x + to.w / 2) - (from.x + from.w / 2);
  const dy = (to.y + to.h / 2) - (from.y + from.h / 2);
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "bottom" : "top";
}

export function connectionGeometry(from: CanvasNode, to: CanvasNode, fromSide?: CanvasSide, toSide?: CanvasSide) {
  const isLoop = from.id === to.id;
  const startSide = fromSide ?? (isLoop ? "right" : facing(from, to));
  const endSide = toSide ?? (isLoop ? "top" : facing(to, from));
  const start = canvasAnchor(from, startSide);
  const end = canvasAnchor(to, endSide);
  const reach = isLoop ? 112 : Math.max(36, Math.min(160, Math.hypot(end.x - start.x, end.y - start.y) * 0.45));
  const a = { x: start.x + DIRECTION[startSide].x * reach, y: start.y + DIRECTION[startSide].y * reach };
  const b = { x: end.x + DIRECTION[endSide].x * reach, y: end.y + DIRECTION[endSide].y * reach };
  // A saved loop can use the same anchor at both ends. Give that curve a visible bow.
  if (isLoop && startSide === endSide) {
    a.x += DIRECTION[startSide].y * reach / 2;
    a.y += DIRECTION[startSide].x * reach / 2;
    b.x -= DIRECTION[startSide].y * reach / 2;
    b.y -= DIRECTION[startSide].x * reach / 2;
  }
  return {
    path: `M ${start.x} ${start.y} C ${a.x} ${a.y}, ${b.x} ${b.y}, ${end.x} ${end.y}`,
    label: { x: (start.x + 3 * a.x + 3 * b.x + end.x) / 8, y: (start.y + 3 * a.y + 3 * b.y + end.y) / 8 },
  };
}

export function connectionDraftPath(node: CanvasNode, side: CanvasSide, end: Point) {
  const start = canvasAnchor(node, side);
  const reach = Math.max(24, Math.min(120, Math.hypot(end.x - start.x, end.y - start.y) / 2));
  return `M ${start.x} ${start.y} Q ${start.x + DIRECTION[side].x * reach} ${start.y + DIRECTION[side].y * reach} ${end.x} ${end.y}`;
}
