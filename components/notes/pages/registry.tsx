/**
 * Notes - Page Editor Registry
 *
 * One lazily loaded editor per structured kind, plus how the workspace lays it
 * out. Each editor file default-exports a component taking
 * `PageEditorProps<kind>`; see `./types.ts` for the contract.
 *
 * @fileoverview Kind to editor component mapping.
 * @since v0.25.4
 */
"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { StructuredPageKind } from "@/lib/note-pages/registry";
import { NoteEditorSkeleton } from "../NotesSkeleton";
import type { PageEditorProps, PageLayout } from "./types";

export interface PageEditorEntry<K extends StructuredPageKind> {
  Editor: ComponentType<PageEditorProps<K>>;
  layout: PageLayout;
}

const loading = () => <NoteEditorSkeleton />;

export const PAGE_EDITORS: { [K in StructuredPageKind]: PageEditorEntry<K> } = {
  journal: { layout: "document", Editor: dynamic(() => import("./JournalPage"), { ssr: false, loading }) },
  timeline: { layout: "wide", Editor: dynamic(() => import("./TimelinePage"), { ssr: false, loading }) },
  canvas: { layout: "wide", Editor: dynamic(() => import("./CanvasPage"), { ssr: false, loading }) },
  kanban: { layout: "wide", Editor: dynamic(() => import("./KanbanPage"), { ssr: false, loading }) },
};
