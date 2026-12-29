/** The spatial editor for structured Canvas pages. PageHost saves the board. */
"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent, type PointerEvent } from "react";
import { usePageBodyFind } from "./usePageBodyFind";
import { FilePlus2, ImagePlus, Link2, Minus, Plus, Scan, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotes } from "@/hooks/useNotes";
import { addNoteAssets } from "@/lib/note-assets";
import { canvasReadingOrder, type CanvasData, type CanvasEdge, type CanvasNode, type CanvasViewport } from "@/lib/note-pages/canvas";
import { emptyRichDoc, newPageId, type RichDoc } from "@/lib/note-pages/shared";
import { isTrashed, noteTitle, plainText } from "@/lib/notes";
import { cn } from "@/lib/utils";
import { NoteSelect } from "../editor/NoteSelect";
import type { PageEditorProps } from "./types";
import { AddCanvasPageLink, CanvasCardDetails, CanvasConnectionDetails } from "./canvas/CanvasDetails";
import { CanvasCard, CanvasConnections, canvasPageTitle, nodeKinds, type CanvasPort } from "./canvas/CanvasObjects";
import {
  ARROW_STEP, GRID, MAX_ZOOM, MIN_ZOOM, SIDES, START_VIEW, canvasBounds, cardPosition, centerBounds, connectionDraftPath, connectionGeometry, fitBounds,
  readViewport, saveViewport, zoomAt, type Point, type Size,
} from "./canvas/geometry";

type Selection = { type: "card" | "edge"; id: string };
type Panel =
  | { type: "card" | "editEdge"; id: string }
  | { type: "addPage" };

type Gesture = { pointer: number; start: Point; origin: Point }
  & ({ type: "pan"; zoom: number } | { type: "move"; id: string; zoom: number });
type GesturePreview = { type: "pan"; position: Point } | { type: "move"; id: string; position: Point };
type ConnectionPreview = { source: CanvasPort; target?: CanvasPort; end?: Point };
type NewCard =
  | Pick<Extract<CanvasNode, { type: "text" }>, "type" | "body">
  | Pick<Extract<CanvasNode, { type: "page" }>, "type" | "noteUid" | "title">
  | Pick<Extract<CanvasNode, { type: "image" }>, "type" | "asset" | "alt">;

function useCanvasViewport(noteUid: string | undefined) {
  const [viewport, setViewport] = useState(() => readViewport(noteUid));
  const current = useRef(viewport);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateViewport = useCallback((next: CanvasViewport) => {
    current.current = next;
    setViewport(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveViewport(noteUid, next);
      timer.current = null;
    }, 180);
  }, [noteUid]);

  useEffect(() => {
    function flush() {
      if (!timer.current) return;
      clearTimeout(timer.current);
      timer.current = null;
      saveViewport(noteUid, current.current);
    }
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [noteUid]);

  return { viewport, current, updateViewport };
}

export default function CanvasPage(props: PageEditorProps<"canvas">): JSX.Element {
  return <CanvasViewportOwner key={props.note.uid} {...props} />;
}

function CanvasViewportOwner(props: PageEditorProps<"canvas">) {
  const view = useCanvasViewport(props.note.uid);
  return <CanvasBoard key={`${props.revision}:${props.readOnly}`} {...props} {...view} />;
}

function CanvasBoard({
  data, note, onChange, readOnly, flush, viewport, current, updateViewport, find,
}: PageEditorProps<"canvas"> & ReturnType<typeof useCanvasViewport>) {
  const notes = useNotes((state) => state.notes);
  const [selection, setSelection] = useState<Selection>();
  const [panel, setPanel] = useState<Panel>();
  const [editingId, setEditingId] = useState<string>();
  const [connection, setConnection] = useState<ConnectionPreview>();
  const [preview, setPreview] = useState<GesturePreview>();
  const [uploading, setUploading] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const connectionDrag = useRef<{ pointer: number; source: CanvasPort; start: Point } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const active = useRef(false);
  const panelTrigger = useRef<HTMLElement | null>(null);
  const helpId = useId();

  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const notesByUid = useMemo(() => new Map(notes.map((page) => [page.uid, page])), [notes]);
  const linkTargets = useMemo(() => notes
    .filter((page) => page.uid && page.uid !== note.uid && !isTrashed(page) && !page.isTemplate)
    .sort((a, b) => noteTitle(a).localeCompare(noteTitle(b))), [notes, note.uid]);

  const labels = useMemo(() => {
    const previews = new Map<string, string>();
    const titles = new Map<string, string>();
    const cards = canvasReadingOrder(data.nodes).map((node, index) => {
      const kind = nodeKinds[node.type].name;
      let title = "";
      switch (node.type) {
        case "text": {
          const text = plainText(node.body, notes).trim();
          previews.set(node.id, text);
          title = text;
          break;
        }
        case "page": title = canvasPageTitle(node, notesByUid.get(node.noteUid)); break;
        case "image": title = node.alt || ""; break;
        case "shape":
        case "group": title = node.label || ""; break;
      }
      title = title.replace(/\s+/g, " ").trim();
      titles.set(node.id, title || kind);
      const shortTitle = title.length > 48 ? `${title.slice(0, 48)}…` : title;
      return { value: node.id, label: shortTitle ? `${index + 1}. ${kind} · ${shortTitle}` : `${index + 1}. ${kind}` };
    });
    return { cards, titles, previews };
  }, [data.nodes, notes, notesByUid]);

  const edgesById = useMemo(() => new Map(data.edges.map((edge) => [edge.id, edge])), [data.edges]);
  const nodesById = useMemo(() => new Map(data.nodes.map((node) => [node.id, node])), [data.nodes]);
  const stacked = useMemo(() => [...data.nodes].sort((a, b) => a.z - b.z), [data.nodes]);
  const selectedCard = selection?.type === "card" ? nodesById.get(selection.id) : undefined;
  const selectedEdge = selection?.type === "edge" ? edgesById.get(selection.id) : undefined;
  const detailCard = panel?.type === "card" ? nodesById.get(panel.id) : undefined;
  const detailEdge = panel?.type === "editEdge" ? edgesById.get(panel.id) : undefined;
  const shown = preview?.type === "pan" ? { ...viewport, ...preview.position } : viewport;

  function stageSize(): Size {
    return { w: stage.current?.clientWidth || 320, h: stage.current?.clientHeight || 400 };
  }

  const updateNode = useCallback((id: string, change: (node: CanvasNode) => CanvasNode) => {
    if (readOnly) return;
    onChange((board) => {
      const node = board.nodes.find((item) => item.id === id);
      if (!node) return board;
      const next = change(node);
      return next === node ? board : { ...board, nodes: board.nodes.map((item) => item === node ? next : item) };
    });
  }, [onChange, readOnly]);

  const revealCard = useCallback((node: CanvasNode) => {
    const view = current.current;
    const w = stage.current?.clientWidth ?? 0, h = stage.current?.clientHeight ?? 0;
    if (!w || !h) return;
    const left = node.x * view.zoom + view.x, top = node.y * view.zoom + view.y;
    if (left >= 0 && top >= 0 && left + node.w * view.zoom <= w && top + node.h * view.zoom <= h) return;
    const next = fitBounds(node, { w, h }, view.zoom);
    if (next.x !== view.x || next.y !== view.y || next.zoom !== view.zoom) updateViewport(next);
  }, [current, updateViewport]);

  const searchCards = find ? canvasReadingOrder(data.nodes).filter((node) => node.type === "text") : [];
  const result = usePageBodyFind(find, searchCards, (node) => {
    if (panel || gesture.current) return false;
    revealCard(node);
    setSelection({ type: "card", id: node.id });
    setEditingId(node.id);
  });

  const selectCard = useCallback((node: CanvasNode) => {
    setSelection({ type: "card", id: node.id });
    setEditingId((id) => id === node.id ? id : undefined);
    setPanel((last) => last?.type === "card" && last.id !== node.id ? undefined : last);
  }, []);

  const selectEdge = useCallback((id: string) => {
    setSelection({ type: "edge", id });
    setEditingId(undefined);
    setPanel((last) => last?.type === "editEdge" && last.id === id ? last : undefined);
  }, []);

  const openCard = useCallback((node: CanvasNode, trigger: HTMLElement) => {
    panelTrigger.current = trigger;
    setSelection({ type: "card", id: node.id });
    setConnection(undefined);
    setEditingId(node.type === "text" ? node.id : undefined);
    setPanel(node.type === "text" ? undefined : { type: "card", id: node.id });
  }, []);

  function openPanel(next: Panel, trigger: HTMLElement) {
    panelTrigger.current = trigger;
    setEditingId(undefined);
    setConnection(undefined);
    setPanel(next);
  }

  function closePanel() {
    setPanel(undefined);
    const trigger = panelTrigger.current;
    requestAnimationFrame(() => {
      if (!active.current) return;
      if (trigger?.isConnected && !trigger.matches(":disabled")) trigger.focus();
      else stage.current?.focus();
    });
  }

  function addCard(content: NewCard, size: Size): string {
    const id = newPageId();
    const view = current.current;
    const stageBounds = stageSize();
    if (readOnly) return id;
    onChange((board) => {
      const position = cardPosition(view, stageBounds, size, board.nodes);
      const z = board.nodes.reduce((top, node) => Math.max(top, node.z), 0) + 1;
      const node: CanvasNode = { ...content, ...size, ...position, z, id };
      return { ...board, nodes: [...board.nodes, node] };
    });
    setSelection({ type: "card", id });
    return id;
  }

  async function attachImage(file: File) {
    if (!note.uid || readOnly || uploading) return;
    setUploading(true);
    try {
      const [asset] = await addNoteAssets(note.uid, [file]);
      if (!active.current || !asset) return;
      const width = Math.max(120, Math.min(300, asset.width));
      const height = Math.max(96, Math.min(272, width * asset.height / asset.width));
      addCard({ type: "image", asset: asset.uid, alt: asset.name }, { w: width, h: Math.round(height) + 40 });
      setPanel(undefined);
    } finally {
      if (active.current) setUploading(false);
    }
  }

  function removeCard(id: string) {
    if (readOnly) return;
    onChange((board) => ({ ...board, nodes: board.nodes.filter((node) => node.id !== id),
      edges: board.edges.filter((edge) => edge.from !== id && edge.to !== id) }));
    setSelection(undefined);
    setEditingId(undefined);
    setConnection(undefined);
    closePanel();
  }

  function applyConnection(values: Omit<CanvasEdge, "id">) {
    if (readOnly) return;
    const id = detailEdge?.id ?? newPageId();
    const next = { ...values, id };
    onChange((board: CanvasData) => {
      if (!board.nodes.some((node) => node.id === values.from) || !board.nodes.some((node) => node.id === values.to)) return board;
      return { ...board, edges: detailEdge ? board.edges.map((edge) => edge.id === id ? next : edge) : [...board.edges, next] };
    });
    setSelection({ type: "edge", id });
    closePanel();
  }

  function removeConnection(id: string) {
    if (readOnly) return;
    onChange((board) => ({ ...board, edges: board.edges.filter((edge) => edge.id !== id) }));
    setSelection(undefined);
    setPanel(undefined);
    stage.current?.focus({ preventScroll: true });
  }

  function connectPorts(source: CanvasPort, target: CanvasPort) {
    if (readOnly || source.cardId === target.cardId) return;
    const existing = data.edges.find((edge) => edge.from === source.cardId && edge.to === target.cardId
      && edge.fromSide === source.side && edge.toSide === target.side);
    if (existing) { selectEdge(existing.id); return; }
    const id = newPageId();
    onChange((board) => {
      if (!board.nodes.some((node) => node.id === source.cardId) || !board.nodes.some((node) => node.id === target.cardId)) return board;
      return { ...board, edges: [...board.edges, { id, from: source.cardId, to: target.cardId, fromSide: source.side, toSide: target.side, arrow: "end" }] };
    });
    selectEdge(id);
  }

  function activatePort(port: CanvasPort) {
    if (connection && connection.source.cardId !== port.cardId) {
      connectPorts(connection.source, port);
      setConnection(undefined);
      return;
    }
    const same = connection?.source.cardId === port.cardId && connection.source.side === port.side;
    setEditingId(undefined);
    setPanel(undefined);
    setSelection({ type: "card", id: port.cardId });
    setConnection(same ? undefined : { source: port });
  }

  function startConnection(event: PointerEvent<HTMLButtonElement>, port: CanvasPort) {
    if (readOnly || event.button !== 0 || !event.isPrimary || gesture.current || connectionDrag.current) return;
    const element = stage.current;
    if (!element) return;
    event.stopPropagation();
    connectionDrag.current = { pointer: event.pointerId, source: port, start: { x: event.clientX, y: event.clientY } };
    element.setPointerCapture(event.pointerId);
  }

  function connectionAt(event: PointerEvent<HTMLDivElement>, source: CanvasPort): ConnectionPreview {
    const element = event.currentTarget;
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-canvas-port]");
    const side = SIDES.find((item) => item === hit?.dataset.canvasPort);
    const cardId = hit?.dataset.cardId;
    const target = hit && element.contains(hit) && side && cardId && cardId !== source.cardId ? { cardId, side } : undefined;
    const box = element.getBoundingClientRect();
    const view = current.current;
    return { source, target, end: { x: (event.clientX - box.left - view.x) / view.zoom, y: (event.clientY - box.top - view.y) / view.zoom } };
  }

  function moveConnection(event: PointerEvent<HTMLDivElement>) {
    const drag = connectionDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return false;
    if (Math.hypot(event.clientX - drag.start.x, event.clientY - drag.start.y) >= 4) {
      setEditingId(undefined);
      setConnection(connectionAt(event, drag.source));
    }
    return true;
  }

  function finishConnection(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const drag = connectionDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return false;
    connectionDrag.current = null;
    if (!cancelled && Math.hypot(event.clientX - drag.start.x, event.clientY - drag.start.y) < 4) {
      activatePort(drag.source);
    } else {
      const target = !cancelled && connectionAt(event, drag.source).target;
      if (target) connectPorts(drag.source, target);
      setConnection(undefined);
    }
    return true;
  }

  const updateCardText = useCallback((id: string, body: RichDoc) => {
    updateNode(id, (node) => node.type === "text" ? { ...node, body } : node);
  }, [updateNode]);

  const startCardMove = useCallback((event: PointerEvent<HTMLButtonElement>, node: CanvasNode) => {
    if (readOnly || event.button !== 0 || !event.isPrimary || gesture.current) return;
    // Direct-manipulation pointers already capture their target on pointerdown.
    if (event.pointerType !== "touch") event.currentTarget.setPointerCapture(event.pointerId);
    selectCard(node);
    gesture.current = {
      type: "move", id: node.id, pointer: event.pointerId, zoom: current.current.zoom,
      start: { x: event.clientX, y: event.clientY }, origin: { x: node.x, y: node.y },
    };
  }, [current, readOnly, selectCard]);

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary || gesture.current || connectionDrag.current || (event.target as Element).closest("[data-canvas-control]")) return;
    setEditingId(undefined);
    setConnection(undefined);
    event.currentTarget.focus({ preventScroll: true });
    if (event.pointerType !== "touch") event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      type: "pan", pointer: event.pointerId, zoom: current.current.zoom,
      start: { x: event.clientX, y: event.clientY }, origin: current.current,
    };
  }

  function gestureAt(event: PointerEvent): GesturePreview | undefined {
    const drag = gesture.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    const dx = event.clientX - drag.start.x, dy = event.clientY - drag.start.y;
    if (Math.hypot(dx, dy) < 4) return;
    if (drag.type === "pan") return { type: "pan", position: { x: drag.origin.x + dx, y: drag.origin.y + dy } };
    return { type: "move", id: drag.id, position: {
      x: Math.round(drag.origin.x + dx / drag.zoom), y: Math.round(drag.origin.y + dy / drag.zoom),
    } };
  }

  function finishGesture(event: PointerEvent, cancelled = false) {
    if (gesture.current?.pointer !== event.pointerId) return;
    const next = cancelled ? undefined : gestureAt(event);
    gesture.current = null;
    setPreview(undefined);
    if (next?.type === "pan") updateViewport({ ...current.current, ...next.position });
    if (next?.type === "move") updateNode(next.id, (node) => ({ ...node, ...next.position }));
  }

  const nudgeCard = useCallback((node: CanvasNode, offset: Point) => {
    updateNode(node.id, (latest) => ({ ...latest, x: latest.x + offset.x, y: latest.y + offset.y }));
    revealCard({ ...node, x: node.x + offset.x, y: node.y + offset.y });
  }, [revealCard, updateNode]);

  function stepZoom(factor: number) {
    const { w, h } = stageSize();
    const view = current.current;
    updateViewport(zoomAt(view, view.zoom * factor, { x: w / 2, y: h / 2 }));
  }

  function fitCards(nodes: readonly CanvasNode[]) {
    const bounds = canvasBounds(nodes);
    updateViewport(bounds ? fitBounds(bounds, stageSize()) : START_VIEW);
  }

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    function wheel(event: WheelEvent) {
      if ((!event.ctrlKey && !event.metaKey) || !element || gesture.current || connectionDrag.current) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const view = current.current;
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.height : 1;
      const factor = Math.exp(-event.deltaY * units * 0.004);
      updateViewport(zoomAt(view, view.zoom * factor, { x: event.clientX - box.left, y: event.clientY - box.top }));
    }
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [current, updateViewport]);

  function stageKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = ARROW_STEP[event.key];
    if (direction) {
      event.preventDefault();
      const view = current.current;
      updateViewport({ ...view, x: view.x - direction.x * 48, y: view.y - direction.y * 48 });
    } else if (event.key === "+" || event.key === "=" || event.key === "-") {
      event.preventDefault();
      stepZoom(event.key === "-" ? 1 / 1.25 : 1.25);
    }
  }

  const displayNodes = useMemo(() => {
    if (preview?.type !== "move") return nodesById;
    const node = nodesById.get(preview.id);
    return node ? new Map(nodesById).set(node.id, { ...node, ...preview.position }) : nodesById;
  }, [nodesById, preview]);

  function cardOption(id: string) {
    return labels.titles.get(id) ?? "Card";
  }

  const draftSource = connection && displayNodes.get(connection.source.cardId);
  const draftTarget = connection?.target && displayNodes.get(connection.target.cardId);
  const draftPath = connection && draftSource && connection.end
    ? draftTarget && connection.target
      ? connectionGeometry(draftSource, draftTarget, connection.source.side, connection.target.side).path
      : connectionDraftPath(draftSource, connection.source.side, connection.end)
    : undefined;

  return <section aria-label="Canvas" className="grid min-w-0 gap-3" onKeyDown={(event) => {
    if (event.key !== "Escape" || !connection) return;
    event.preventDefault();
    connectionDrag.current = null;
    setConnection(undefined);
  }}>
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      {!readOnly && <div role="group" aria-label="Add to canvas" className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/60 p-1">
        <Button type="button" className="rounded-lg" onClick={() => {
          const id = addCard({ type: "text", body: emptyRichDoc() }, { w: 232, h: 150 });
          setPanel(undefined);
          setConnection(undefined);
          setEditingId(id);
        }}><FilePlus2 /> Text card</Button>
        <Button type="button" variant="ghost" className="rounded-lg" onClick={(event) => openPanel({ type: "addPage" }, event.currentTarget)}>
          <Link2 /> Page link
        </Button>
        <Button type="button" variant="ghost" className="rounded-lg" disabled={!note.uid || uploading}
          onClick={() => fileInput.current?.click()}><ImagePlus /> {uploading ? "Adding image…" : "Image"}</Button>
        <input ref={fileInput} type="file" accept="image/*" className="hidden" aria-label="Choose image for canvas" onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void attachImage(file);
        }} />
      </div>}
      <div role="group" aria-label="Canvas view" className="ml-auto flex touch-manipulation items-center gap-1 rounded-xl bg-muted/60 p-1">
        <Button type="button" variant="ghost" size="icon" className="rounded-lg" aria-label="Zoom out" title="Zoom out"
          disabled={viewport.zoom <= MIN_ZOOM} onClick={() => stepZoom(1 / 1.25)}><Minus /></Button>
        <span className="w-12 text-center font-mono text-xs tabular-nums" aria-label={`Zoom ${Math.round(viewport.zoom * 100)} percent`}>
          {Math.round(viewport.zoom * 100)}%
        </span>
        <Button type="button" variant="ghost" size="icon" className="rounded-lg" aria-label="Zoom in" title="Zoom in"
          disabled={viewport.zoom >= MAX_ZOOM} onClick={() => stepZoom(1.25)}><Plus /></Button>
        <Button type="button" variant="ghost" size="icon" className="rounded-lg" aria-label="Fit canvas to view" title="Fit to view"
          onClick={() => fitCards(data.nodes)}><Scan /></Button>
      </div>
    </div>

    {!!data.nodes.length && <div className="flex flex-wrap items-center gap-2">
      <NoteSelect label="Find a card" className="h-9 min-w-36 max-w-full flex-1 rounded-lg border bg-background px-2.5 sm:max-w-64"
        value={selectedCard?.id ?? ""} searchable options={[{ value: "", label: "Find a card" }, ...labels.cards]} onChange={(value) => {
          const node = nodesById.get(value);
          if (node) { selectCard(node); revealCard(node); }
          else { setSelection(undefined); setPanel(undefined); setEditingId(undefined); }
        }} />
      {!!data.edges.length && <NoteSelect label="Find a connection" className="h-9 min-w-36 max-w-full flex-1 rounded-lg border bg-background px-2.5 sm:max-w-64"
        value={selectedEdge?.id ?? ""} searchable
        options={[{ value: "", label: "Find a connection" }, ...data.edges.map((edge) => ({
          value: edge.id, label: `${edge.label ? `${edge.label} · ` : ""}${cardOption(edge.from)} → ${cardOption(edge.to)}`,
        }))]} onChange={(value) => {
          const edge = edgesById.get(value);
          if (edge) {
            selectEdge(edge.id);
            const endpoints = [nodesById.get(edge.from), nodesById.get(edge.to)].filter((node): node is CanvasNode => !!node);
            fitCards(endpoints);
          } else { setSelection(undefined); setPanel(undefined); }
        }} />}
      {selectedCard && !readOnly && <Button type="button" variant="ghost" className="rounded-lg"
        onClick={(event) => openPanel({ type: "card", id: selectedCard.id }, event.currentTarget)}><Settings2 /> Card settings</Button>}
      {!readOnly && selectedEdge && <Button type="button" variant="ghost" className="rounded-lg"
        onClick={(event) => openPanel({ type: "editEdge", id: selectedEdge.id }, event.currentTarget)}>Edit connection</Button>}
    </div>}

    <div ref={stage} role="region" aria-label="Canvas board" aria-describedby={helpId} tabIndex={0}
      className={cn(
        "relative isolate h-[clamp(22rem,58dvh,46rem)] overflow-clip rounded-xl bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring",
        !editingId && "touch-none",
        preview?.type === "pan" ? "cursor-grabbing select-none" : "cursor-grab",
      )}
      style={{
        backgroundImage: "radial-gradient(circle, color-mix(in oklab, var(--muted-foreground) 30%, transparent) 1px, transparent 1px)",
        backgroundSize: `${GRID * shown.zoom}px ${GRID * shown.zoom}px`,
        backgroundPosition: `${shown.x}px ${shown.y}px`,
      }}
      onPointerDown={startPan} onPointerMove={(event) => {
        if (!moveConnection(event) && gesture.current?.pointer === event.pointerId) setPreview(gestureAt(event));
      }}
      onPointerUp={(event) => { if (!finishConnection(event)) finishGesture(event); }}
      onPointerCancel={(event) => { if (!finishConnection(event, true)) finishGesture(event, true); }}
      onLostPointerCapture={(event) => { if (!finishConnection(event, true)) finishGesture(event, true); }}
      onKeyDown={stageKeys}
    >
      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${shown.x}px, ${shown.y}px) scale(${shown.zoom})` }}>
        <CanvasConnections nodes={displayNodes} edges={data.edges} selected={selectedEdge?.id} draftPath={draftPath} zoom={shown.zoom}
          onSelect={selectEdge} onRemove={readOnly ? undefined : removeConnection} />
        {stacked.map((original) => {
          const node = displayNodes.get(original.id) ?? original;
          return <CanvasCard key={node.id} node={node} label={cardOption(node.id)} preview={labels.previews.get(node.id)}
            target={node.type === "page" ? notesByUid.get(node.noteUid) : undefined}
            readOnly={readOnly} selected={node.id === selectedCard?.id} editing={node.id === editingId} noteUid={note.uid} flush={flush}
            find={result?.id === node.id ? result.find : undefined}
            showPorts={!!connection}
            activePort={connection?.source.cardId === node.id ? connection.source.side
              : connection?.target?.cardId === node.id ? connection.target.side : undefined}
            onPortStart={startConnection} onPortActivate={activatePort}
            onTextChange={updateCardText} onEndEdit={() => setEditingId(undefined)}
            onSelect={selectCard} onReveal={revealCard} onOpen={openCard} onDragStart={startCardMove} onNudge={nudgeCard} />;
        })}
      </div>
      {!data.nodes.length && <div className="pointer-events-none absolute left-4 top-4 max-w-[calc(100%-2rem)] rounded-xl bg-background/95 p-3 shadow-xs sm:left-6 sm:top-6">
        <p className="text-sm font-medium">No cards yet</p>
        {!readOnly && <p className="mt-1 text-xs text-muted-foreground">Add a text card, page link, or image to start mapping ideas.</p>}
      </div>}
    </div>
    <p id={helpId} aria-live="polite" className="text-xs text-muted-foreground">
      {readOnly ? "Use the card finder to jump to a card."
        : connection && !connection.end ? "Choose a connection point on another card, or press Escape to cancel."
          : "Double-click a text card to edit. Drag its header to move it, or drag between connection points to link cards."}
    </p>
    {detailCard && <CanvasCardDetails key={detailCard.id} node={detailCard} pages={linkTargets}
      target={detailCard.type === "page" ? notesByUid.get(detailCard.noteUid) : undefined} readOnly={readOnly} flush={flush}
      onClose={closePanel}
      onApply={(bounds, color, label, target) => {
        updateNode(detailCard.id, (node) => {
          const next = { ...node, ...bounds, color };
          if (next.type === "page" && target?.uid && target.uid !== next.noteUid) return { ...next, noteUid: target.uid, title: noteTitle(target) };
          if (next.type === "image") return { ...next, alt: label.trim() };
          if (next.type === "group" || next.type === "shape") return { ...next, label: label.trim() || undefined };
          return next;
        });
        if (detailCard.x !== bounds.x || detailCard.y !== bounds.y || detailCard.w !== bounds.w || detailCard.h !== bounds.h) {
          updateViewport(centerBounds(bounds, stageSize(), current.current.zoom));
        }
        closePanel();
      }} onRemove={() => removeCard(detailCard.id)} />}
    {!readOnly && panel?.type === "addPage" && <AddCanvasPageLink pages={linkTargets} onClose={closePanel} onAdd={(target) => {
      if (!target.uid) return;
      addCard({ type: "page", noteUid: target.uid, title: noteTitle(target) }, { w: 232, h: 94 });
      closePanel();
    }} />}
    {!readOnly && detailEdge && <CanvasConnectionDetails
      key={detailEdge.id} edge={detailEdge} cards={labels.cards} onClose={closePanel}
      onApply={applyConnection} onRemove={() => removeConnection(detailEdge.id)} />}
  </section>;
}
