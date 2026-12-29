"use client";

import { useEffect } from "react";
import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { findNoteMatch } from "@/lib/note-find";

const searchKey = new PluginKey<DecorationSet>("noteSearchHighlight");
const hit = {
  "data-note-find-hit": "",
  class: "rounded-sm !bg-amber-300 !text-black",
};

export const SearchHighlight = Extension.create({
  name: "noteSearchHighlight",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: searchKey,
      state: {
        init: () => DecorationSet.empty,
        apply(transaction, previous) {
          const next = transaction.getMeta(searchKey);
          if (next === "hideHighlight") {
            return previous.remove(previous.find(undefined, undefined, (spec) => spec.highlight === true));
          }
          return next ?? previous.map(transaction.mapping, transaction.doc);
        },
      },
      props: { decorations: (state) => searchKey.getState(state) },
    })];
  },
});

export interface NoteFindRequest {
  query: string;
  onJump?: () => void;
}

export function useSearchHighlight(editor: Editor | null, find?: NoteFindRequest) {
  useEffect(() => {
    if (!editor || editor.isDestroyed || !find) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scrollFrame: number | undefined;
    const setDecorations = (value: DecorationSet | "hideHighlight") => {
      if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(searchKey, value));
    };
    const frame = requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      const { doc } = editor.state;
      const match = findNoteMatch(doc, find.query);
      if (!match) return;
      const { from, to } = match;
      const decorations: Decoration[] = [];
      const start = doc.resolve(from);
      for (let depth = 1; depth < start.depth; depth++) {
        const parent = start.node(depth);
        if (parent.type.name === "toggle" && from >= start.start(depth) + (parent.firstChild?.nodeSize ?? 0)) {
          decorations.push(Decoration.node(start.before(depth), start.after(depth), {}, { searchReveal: find }));
        }
      }
      doc.nodesBetween(from, to, (node, pos) => {
        if (node.isText) {
          decorations.push(Decoration.inline(Math.max(from, pos), Math.min(to, pos + node.nodeSize), hit, { highlight: true }));
        } else if (node.type.name === "noteLink") {
          decorations.push(Decoration.node(pos, pos + node.nodeSize, hit, { highlight: true }));
        }
      });
      setDecorations(DecorationSet.create(doc, decorations));
      timer = setTimeout(() => setDecorations("hideHighlight"), 2400);
      const scrollToHit = (remainingFrames: number) => {
        if (editor.isDestroyed) return;
        const target = editor.view.dom.querySelector("[data-note-find-hit]");
        if (!target?.getClientRects().length) {
          // A React node view may still be revealing a collapsed block.
          if (remainingFrames > 0) scrollFrame = requestAnimationFrame(() => scrollToHit(remainingFrames - 1));
          return;
        }
        find.onJump?.();
        target.scrollIntoView({ block: "center", inline: "nearest" });
      };
      scrollFrame = requestAnimationFrame(() => scrollToHit(4));
    });
    return () => {
      cancelAnimationFrame(frame);
      if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame);
      clearTimeout(timer);
      setDecorations(DecorationSet.empty);
    };
  }, [editor, find]);
}
