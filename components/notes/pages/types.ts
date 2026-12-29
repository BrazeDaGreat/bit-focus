/**
 * Notes - Page Editor Contract
 *
 * Every structured page kind renders through one editor component that
 * receives already-parsed, normalized data and hands back the next value.
 * `PageHost` owns everything else: parsing `Note.content`, debounced autosave
 * through `useNotes.saveContent`, the crash-safe localStorage draft, page
 * history, save status, Ctrl+S, flushing on hide/unmount, and accepting
 * bodies replaced by sync or a history restore.
 *
 * Editors must:
 * - treat `data` as immutable and call `onChange` with a new object (or an
 *   updater, applied to the latest value, safe across batched events);
 * - keep only ephemeral UI state locally (selection, open card, drag state)
 *   and reset any local drafts of stored fields when `revision` changes;
 * - render nothing editable when `readOnly` (Trash, unknown schema);
 * - store images with `addNoteAssets(note.uid, files)` and reference them by
 *   asset uid, so copies, backups, and deletes find them;
 * - edit rich text with `PageRichText`, so cards and entries get the same
 *   blocks, menus, image paste, page links, and math as note pages.
 *
 * @fileoverview Prop types shared by structured page editors.
 * @since v0.25.4
 */

import type { Note } from "@/lib/notes";
import type { PageDataByKind, StructuredPageKind } from "@/lib/note-pages/registry";
import type { NoteFindRequest } from "../editor/search-highlight";

export type PageDataUpdate<D> = D | ((current: D) => D);

export interface PageEditorProps<K extends StructuredPageKind> {
  /** The page row. Use `note.uid` for assets and storage keys; never write the row directly. */
  note: Note;
  /** Latest normalized body. */
  data: PageDataByKind[K];
  /** Replace the body. Autosaves after a short pause; cheap to call per keystroke. */
  onChange: (next: PageDataUpdate<PageDataByKind[K]>) => void;
  readOnly: boolean;
  /** Save now, e.g. before navigating away from an open card. */
  flush: () => Promise<void>;
  /** Increments when the body is replaced from outside (sync, history restore). */
  revision: number;
  /** A jump requested by Notes search. */
  find?: NoteFindRequest;
}

/**
 * `document`: the reading column notes use (max-w-5xl).
 * `wide`: the full pane width, for boards and horizontal time axes.
 */
export type PageLayout = "document" | "wide";
