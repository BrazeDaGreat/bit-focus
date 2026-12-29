import { memo, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Check, FileText, GripHorizontal, ImageIcon, Pencil, Shapes, SquareDashed, Trash2 } from "lucide-react";
import { liveQuery } from "dexie";
import Image from "next/image";
import { ProjectIcon } from "@/components/tasks/ProjectIcon";
import db from "@/lib/db";
import type { CanvasEdge, CanvasImageNode, CanvasNode, CanvasSide } from "@/lib/note-pages/canvas";
import type { RichDoc } from "@/lib/note-pages/shared";
import { isTrashed, noteHref, noteIcon, noteTitle, type Note } from "@/lib/notes";
import { cn } from "@/lib/utils";
import { PageRichText } from "../PageRichText";
import type { NoteFindRequest } from "../../editor/search-highlight";
import { ARROW_STEP, CANVAS_COLORS, SIDES, connectionGeometry, type Point } from "./geometry";

export interface CanvasPort { cardId: string; side: CanvasSide }

const portPositions: Record<CanvasSide, string> = {
  top: "left-1/2 top-0",
  right: "left-full top-1/2",
  bottom: "left-1/2 top-full",
  left: "left-0 top-1/2",
};

export const nodeKinds = {
  text: { name: "Text card", Icon: FileText },
  page: { name: "Page link", Icon: FileText },
  image: { name: "Image", Icon: ImageIcon },
  shape: { name: "Shape", Icon: Shapes },
  group: { name: "Group", Icon: SquareDashed },
};

export function canvasPageTitle(node: Extract<CanvasNode, { type: "page" }>, target?: Note) {
  return target ? noteTitle(target) : node.title || "Unavailable page";
}

export function CanvasPageLink({ node, target, flush }: {
  node: Extract<CanvasNode, { type: "page" }>;
  target?: Note;
  flush: () => Promise<void>;
}) {
  const title = canvasPageTitle(node, target);
  if (!target || isTrashed(target) || target.isTemplate) {
    return <p className="px-3 py-2 text-sm text-muted-foreground">{title} <span className="text-xs">(unavailable)</span></p>;
  }
  const href = noteHref(target);
  return <a
    href={href}
    className="flex w-fit max-w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
    onClick={async (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      await flush();
      window.history.pushState(null, "", href);
    }}
  >
    <ProjectIcon name={noteIcon(target)} className="size-4 shrink-0" />
    <span className="truncate">{title}</span>
  </a>;
}

export function CanvasImage({ node, className }: { node: CanvasImageNode; className?: string }) {
  const [asset, setAsset] = useState<{ src: string; width: number; height: number } | null>();
  const [failedSource, setFailedSource] = useState<string>();
  useEffect(() => {
    const subscription = liveQuery(() => db.noteAssets.where("uid").equals(node.asset).first()).subscribe({
      next: (row) => setAsset(row ? { src: row.dataUrl, width: row.width || 1, height: row.height || 1 } : null),
      error: () => setAsset(null),
    });
    return () => subscription.unsubscribe();
  }, [node.asset]);

  if (asset === undefined) return <div role="status" className="m-2 flex-1 rounded-lg bg-muted/60"><span className="sr-only">Loading image</span></div>;
  if (!asset || asset.src === failedSource) return <p className="px-3 py-2 text-xs text-muted-foreground">{asset ? "Could not load image" : "Image unavailable on this device"}</p>;
  return <Image
    src={asset.src} width={asset.width} height={asset.height} unoptimized draggable={false}
    alt={node.alt ?? "Canvas image"} onError={() => setFailedSource(asset.src)}
    className={cn("min-h-0 w-full object-contain", className)}
  />;
}

interface CanvasCardProps {
  node: CanvasNode;
  label: string;
  preview?: string;
  target?: Note;
  selected: boolean;
  readOnly: boolean;
  editing: boolean;
  find?: NoteFindRequest;
  noteUid?: string;
  showPorts: boolean;
  activePort?: CanvasSide;
  flush: () => Promise<void>;
  onSelect: (node: CanvasNode) => void;
  onReveal: (node: CanvasNode) => void;
  onOpen: (node: CanvasNode, element: HTMLElement) => void;
  onDragStart: (event: PointerEvent<HTMLButtonElement>, node: CanvasNode) => void;
  onNudge: (node: CanvasNode, offset: Point) => void;
  onTextChange: (id: string, body: RichDoc) => void;
  onEndEdit: () => void;
  onPortStart: (event: PointerEvent<HTMLButtonElement>, port: CanvasPort) => void;
  onPortActivate: (port: CanvasPort) => void;
}

export const CanvasCard = memo(function CanvasCard({
  node, label, preview, target, selected, readOnly, editing, find, noteUid, showPorts, activePort, flush,
  onSelect, onReveal, onOpen, onDragStart, onNudge, onTextChange, onEndEdit, onPortStart, onPortActivate,
}: CanvasCardProps) {
  const { name, Icon } = nodeKinds[node.type];
  const header = useRef<HTMLButtonElement>(null);
  const group = node.type === "group";
  const textCard = node.type === "text";
  const openLabel = textCard && !readOnly ? "Edit text" : "Open card";

  function endEdit() {
    onEndEdit();
    header.current?.focus({ preventScroll: true });
  }
  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(node, event.currentTarget);
      return;
    }
    const direction = ARROW_STEP[event.key];
    if (!readOnly && direction && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const step = event.shiftKey ? 32 : 8;
      onSelect(node);
      onNudge(node, { x: direction.x * step, y: direction.y * step });
    }
  }

  return <article
    data-canvas-control
    aria-label={label}
    className={cn(
      "group/card absolute flex flex-col border text-card-foreground",
      group ? "rounded-2xl border-dashed border-border bg-muted/40" : "rounded-xl border-border bg-card shadow-xs",
      node.type === "shape" && node.shape === "ellipse" && "rounded-[50%]",
      selected && "border-primary ring-2 ring-primary/35",
      (selected || editing) && "z-10",
    )}
    style={{ left: node.x, top: node.y, width: node.w, height: node.h }}
    onFocus={(event) => { if (event.target.matches(":focus-visible")) onReveal(node); }}
    onClick={() => { if (!editing) onSelect(node); }}
    onKeyDown={(event) => {
      if (!editing || event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      endEdit();
    }}
  >
    <button
      ref={header}
      type="button"
      className={cn(
        "flex h-10 shrink-0 items-center gap-2 rounded-t-[inherit] px-3 text-left text-xs font-medium text-muted-foreground hover:bg-muted/75 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>*]:pointer-events-none",
        !readOnly && "cursor-grab touch-none active:cursor-grabbing",
        selected ? "bg-primary/12 text-primary" : "bg-muted/40",
      )}
      aria-label={`${label}. ${openLabel}`}
      aria-pressed={selected}
      aria-keyshortcuts={readOnly ? "Enter" : "Enter ArrowLeft ArrowRight ArrowUp ArrowDown"}
      title={readOnly ? "Open card" : textCard ? "Drag to move, double-click to edit" : "Drag to move, double-click to open"}
      onPointerDown={(event) => onDragStart(event, node)}
      onKeyDown={handleKey}
      onClick={(event) => {
        if (event.detail === 0) onOpen(node, event.currentTarget);
      }}
      onDoubleClick={(event) => onOpen(node, event.currentTarget)}
    >
      <Icon className="size-4 shrink-0" style={node.color && node.color !== "default" ? { color: CANVAS_COLORS[node.color] } : undefined} />
      <span className="min-w-0 flex-1 truncate">{group ? node.label || name : name}</span>
      {!readOnly && <GripHorizontal className="size-4 shrink-0 opacity-65" />}
    </button>
    {textCard && editing && <PageRichText value={node.body} noteUid={noteUid} readOnly={readOnly}
      autoFocus={!readOnly && !find} label="Text card content" placeholder="Write an idea…" find={find}
      className="min-h-0 flex-1 rounded-b-[inherit] [&>div:has(>.tiptap)]:h-full"
      editorClassName="h-full overflow-y-auto overscroll-contain px-3 py-2 text-sm"
      onEscape={endEdit} onChange={(body) => onTextChange(node.id, body)} />}
    {textCard && !editing && <div className="min-h-0 flex-1 overflow-hidden"
      onDoubleClick={() => { if (header.current) onOpen(node, header.current); }}>
      <p className={cn("whitespace-pre-line wrap-anywhere px-3 py-2 text-sm", !preview && "text-muted-foreground")}>
        {preview || "Empty text card"}
      </p>
    </div>}
    {textCard && (editing || selected) && (
      <button type="button" aria-label={editing ? "Finish editing text" : openLabel}
        title={editing ? "Done" : openLabel}
        className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-md bg-card text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        onClick={(event) => {
          event.stopPropagation();
          if (editing) endEdit();
          else if (header.current) onOpen(node, header.current);
        }}>{editing ? <Check aria-hidden="true" className="size-4" /> : <Pencil aria-hidden="true" className="size-3.5" />}</button>
    )}
    {node.type === "page" && <CanvasPageLink node={node} target={target} flush={flush} />}
    {node.type === "image" && <CanvasImage key={node.asset} node={node} className="flex-1 p-1" />}
    {node.type === "shape" && <div className="relative grid min-h-0 flex-1 place-items-center px-3 py-2 text-center text-sm">
      {node.shape === "diamond" && <span aria-hidden className="absolute inset-y-1 aspect-square max-w-full rotate-45 rounded bg-muted/60" />}
      <span className="relative">{node.label || "Shape"}</span>
    </div>}
    {!readOnly && !editing && SIDES.map((side) => {
      const port = { cardId: node.id, side };
      return <button key={side} type="button" data-canvas-port={side} data-card-id={node.id}
        aria-label={`Connect from ${label}, ${side}`} aria-pressed={activePort === side}
        className={cn("absolute z-20 grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-crosshair touch-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-ring",
          portPositions[side], !selected && !showPorts && "opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100")}
        onPointerDown={(event) => onPortStart(event, port)}
        onClick={(event) => { event.stopPropagation(); if (event.detail === 0) onPortActivate(port); }}>
        <span className={cn("pointer-events-none size-2.5 rounded-full border-2 border-primary bg-card shadow-xs",
          activePort === side && "bg-primary")} />
      </button>;
    })}
  </article>;
});

export const CanvasConnections = memo(function CanvasConnections({ nodes, edges, selected, draftPath, zoom, onSelect, onRemove }: {
  nodes: ReadonlyMap<string, CanvasNode>;
  edges: CanvasEdge[];
  selected?: string;
  draftPath?: string;
  zoom: number;
  onSelect: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const markerId = useId();
  const [hovered, setHovered] = useState<string>();
  const links = edges.flatMap((edge) => {
    const from = nodes.get(edge.from), to = nodes.get(edge.to);
    return from && to ? [{ edge, ...connectionGeometry(from, to, edge.fromSide, edge.toSide) }] : [];
  });

  return <>
    <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">
    {links.map(({ edge, path, label }, index) => {
      const active = selected === edge.id;
      const marker = `${markerId}-${index}`;
      const color = active ? "var(--primary)" : CANVAS_COLORS[edge.color ?? "default"];
      return <g key={edge.id}>
        {edge.arrow !== "none" && <defs>
          <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 L 3 5 Z" fill={color} />
          </marker>
        </defs>}
        <path d={path} stroke={color} fill="none" strokeWidth={active ? 2.5 : 1.5}
          markerStart={edge.arrow === "both" ? `url(#${marker})` : undefined}
          markerEnd={edge.arrow === "none" ? undefined : `url(#${marker})`} />
        <path data-canvas-control d={path} fill="none" stroke="transparent" strokeWidth="18" vectorEffect="non-scaling-stroke"
          className="pointer-events-auto cursor-pointer [pointer-events:stroke]" onClick={() => onSelect(edge.id)}
          onPointerEnter={() => setHovered(edge.id)} onPointerLeave={() => setHovered(undefined)} />
        {edge.label && <text x={label.x} y={label.y - 8} textAnchor="middle"
          className="fill-foreground stroke-background text-xs [paint-order:stroke] [stroke-linejoin:round]"
          strokeWidth="5">{edge.label}</text>}
      </g>;
    })}
    {draftPath && <path d={draftPath} stroke="var(--primary)" fill="none" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />}
    </svg>
    {onRemove && links.map(({ edge, label }) => <button key={edge.id} type="button" data-canvas-control
      aria-label={edge.label ? `Delete connection: ${edge.label}` : "Delete connection"} title="Delete connection"
      style={{ left: label.x, top: label.y, scale: Math.min(2, 1 / zoom) }}
      className={cn("absolute z-10 grid size-8 -translate-x-1/2 -translate-y-1/2 touch-manipulation place-items-center rounded-full border bg-popover text-muted-foreground shadow-xs hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring",
        selected !== edge.id && hovered !== edge.id && "pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100")}
      onPointerEnter={() => setHovered(edge.id)} onPointerLeave={() => setHovered(undefined)}
      onPointerUp={(event) => {
        if (event.pointerType !== "touch" || !event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
        onRemove(edge.id);
      }}
      onClick={() => onRemove(edge.id)}><Trash2 aria-hidden="true" className="size-3.5" /></button>)}
  </>;
});
