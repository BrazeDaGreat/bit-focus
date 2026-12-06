/**
 * Canvas page: freely placed cards (text, page links, images, shapes) joined
 * by edges. The viewport (pan and zoom) is per device and never stored here;
 * keep it in localStorage under `canvasViewportKey(noteUid)` so panning does
 * not autosave, sync, or fill page history.
 *
 * @fileoverview Canvas data schema. Owned by the canvas follow-up; changes
 * must stay backward compatible (add optional fields, or bump `v` and migrate
 * in `normalize`).
 * @since v0.25.4
 */

import {
  compact, doc, docBlocks, heading, isRecord, noteImageNode, noteLinkNode, paragraph, readColor, readId,
  readNumber, readOptionalString, readRichDoc, readString,
  type PageColor, type PageEnvelope, type PageSchema, type RichDoc,
} from "./shared";

/** Edge anchor side on a node. */
export type CanvasSide = "top" | "right" | "bottom" | "left";

interface CanvasNodeBase {
  id: string;
  /** Canvas-space position of the top-left corner and size, in CSS pixels at zoom 1. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Stacking order; higher draws on top. */
  z: number;
  color?: PageColor;
}

/** A card holding a full rich-text body. */
export interface CanvasTextNode extends CanvasNodeBase { type: "text"; body: RichDoc }
/** A live link to another page in the notes tree. `title` is a snapshot for deleted targets. */
export interface CanvasPageNode extends CanvasNodeBase { type: "page"; noteUid: string; title?: string }
/** An image stored in `noteAssets`, referenced by asset uid. */
export interface CanvasImageNode extends CanvasNodeBase { type: "image"; asset: string; alt?: string }
export interface CanvasShapeNode extends CanvasNodeBase { type: "shape"; shape: "rect" | "ellipse" | "diamond"; label?: string }
/** A titled region other nodes sit inside, for grouping. */
export interface CanvasGroupNode extends CanvasNodeBase { type: "group"; label?: string }

export type CanvasNode = CanvasTextNode | CanvasPageNode | CanvasImageNode | CanvasShapeNode | CanvasGroupNode;

export interface CanvasEdge {
  id: string;
  /** Node ids. Edges to missing nodes are removed on normalize. */
  from: string;
  to: string;
  fromSide?: CanvasSide;
  toSide?: CanvasSide;
  label?: string;
  arrow: "none" | "end" | "both";
  color?: PageColor;
}

export interface CanvasData extends PageEnvelope<"canvas"> {
  v: 1;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export interface CanvasViewport { x: number; y: number; zoom: number }

/** Device-local viewport storage key. */
export const canvasViewportKey = (noteUid: string) => `bitfocus.notes.canvasViewport.${noteUid}`;

const SIDES: readonly CanvasSide[] = ["top", "right", "bottom", "left"];
const SHAPES = ["rect", "ellipse", "diamond"] as const;
const readSide = (value: unknown) => SIDES.includes(value as CanvasSide) ? value as CanvasSide : undefined;

function readNode(raw: unknown, index: number): CanvasNode | null {
  if (!isRecord(raw)) return null;
  const base: CanvasNodeBase = compact({
    id: readId(raw.id),
    x: readNumber(raw.x, 0),
    y: readNumber(raw.y, 0),
    w: Math.max(24, readNumber(raw.w, 240)),
    h: Math.max(24, readNumber(raw.h, 120)),
    z: readNumber(raw.z, index),
    color: readColor(raw.color),
  });
  switch (raw.type) {
    case "page": {
      const noteUid = readOptionalString(raw.noteUid);
      return noteUid ? compact({ ...base, type: "page" as const, noteUid, title: readOptionalString(raw.title) }) : null;
    }
    case "image": {
      const asset = readOptionalString(raw.asset);
      return asset ? compact({ ...base, type: "image" as const, asset, alt: readOptionalString(raw.alt) }) : null;
    }
    case "shape":
      return compact({ ...base, type: "shape" as const, shape: SHAPES.includes(raw.shape as never) ? raw.shape as CanvasShapeNode["shape"] : "rect", label: readOptionalString(raw.label) });
    case "group":
      return compact({ ...base, type: "group" as const, label: readOptionalString(raw.label) });
    default:
      // Unknown node types keep their text as a text card rather than vanish.
      return { ...base, type: "text", body: readRichDoc(raw.body ?? raw.label ?? raw.text) };
  }
}

/** Reading order for flattening: top to bottom, then left to right. */
export function canvasReadingOrder(nodes: readonly CanvasNode[]): CanvasNode[] {
  return [...nodes].sort((a, b) => a.y - b.y || a.x - b.x);
}

export const canvasSchema: PageSchema<"canvas", CanvasData> = {
  kind: "canvas",
  version: 1,
  empty: () => ({ kind: "canvas", v: 1, nodes: [], edges: [] }),
  normalize(raw) {
    const record = isRecord(raw) ? raw : {};
    const ids = new Set<string>();
    const nodes = (Array.isArray(record.nodes) ? record.nodes : []).flatMap((item, index) => {
      const node = readNode(item, index);
      if (!node) return [];
      if (ids.has(node.id)) node.id = crypto.randomUUID();
      ids.add(node.id);
      return [node];
    });
    const edgeIds = new Set<string>();
    const edges = (Array.isArray(record.edges) ? record.edges : []).flatMap((edge): CanvasEdge[] => {
      if (!isRecord(edge)) return [];
      const from = readString(edge.from), to = readString(edge.to);
      if (!ids.has(from) || !ids.has(to)) return [];
      let id = readId(edge.id);
      if (edgeIds.has(id)) id = crypto.randomUUID();
      edgeIds.add(id);
      return [compact({
        id, from, to, fromSide: readSide(edge.fromSide), toSide: readSide(edge.toSide),
        label: readOptionalString(edge.label),
        arrow: edge.arrow === "none" || edge.arrow === "both" ? edge.arrow : "end",
        color: readColor(edge.color),
      })];
    });
    return { kind: "canvas", v: 1, nodes, edges };
  },
  toDoc: (data) => doc(canvasReadingOrder(data.nodes).flatMap((node) => {
    switch (node.type) {
      case "text": return docBlocks(node.body);
      case "page": return [{ type: "paragraph", content: [noteLinkNode(node.noteUid, node.title)] }];
      case "image": return [noteImageNode(node.asset, node.alt)];
      case "shape": return node.label ? [paragraph(node.label)] : [];
      case "group": return node.label ? [heading(3, node.label)] : [];
    }
  })),
};
