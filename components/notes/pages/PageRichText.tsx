/**
 * Notes - Embedded Rich Text
 *
 * A note-page editor in a box: same schema, node views, floating toolbar,
 * slash menu, `[[` page links, math, and image paste/drop as `NoteEditor`,
 * but bound to a value instead of a page row. Journal entries, kanban cards,
 * timeline details, and canvas text cards all use it so every body stays a
 * real note body (export, search, backlinks, and copies understand it).
 *
 * Uncontrolled after mount: edits flow out through `onChange`; a new `value`
 * from outside (sync, restore) is applied only while the field is not focused.
 *
 * @fileoverview Reusable Tiptap field for structured page kinds.
 * @since v0.25.4
 */
"use client";

import { useEffect, useMemo, useRef, type JSX } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { toast } from "sonner";
import { addNoteAssets } from "@/lib/note-assets";
import { validNoteLink } from "@/lib/note-extensions";
import { emptyRichDoc, type RichDoc } from "@/lib/note-pages/registry";
import { cn } from "@/lib/utils";
import { editableNoteExtensions } from "../editor/extensions";
import { useSearchHighlight, type NoteFindRequest } from "../editor/search-highlight";
import { EditorMenus } from "../editor/EditorMenus";
import { SlashMenu } from "../editor/SlashMenu";
import { NoteLinkMenu } from "../editor/NoteLinkMenu";
import "../note-editor.css";

export interface PageRichTextProps {
  value: RichDoc;
  /** Every edit, with the whole document. The page host debounces saving. */
  onChange: (doc: RichDoc) => void;
  /** Page that owns pasted or dropped images. Without it, images are refused. */
  noteUid?: string;
  readOnly?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  /** Accessible name of the text box, e.g. "Card details". */
  label?: string;
  /** Classes for the outer wrapper. */
  className?: string;
  /** Classes for the editable surface, e.g. `min-h-40`. */
  editorClassName?: string;
  onBlur?: () => void;
  onEscape?: () => void;
  find?: NoteFindRequest;
}

export function PageRichText({
  value, onChange, noteUid, readOnly = false, placeholder, autoFocus = false, label = "Text",
  className, editorClassName, onBlur, onEscape, find,
}: PageRichTextProps): JSX.Element {
  const callbacks = useRef({ onChange, onBlur, onEscape });
  callbacks.current = { onChange, onBlur, onEscape };
  const emitted = useRef<RichDoc>(value);
  const slashKey = useRef<((event: KeyboardEvent) => boolean) | null>(null);
  const pageLinkKey = useRef<((event: KeyboardEvent) => boolean) | null>(null);
  const openLink = useRef<(() => void) | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const attachRef = useRef<(files: File[], position?: number) => Promise<void>>(async () => {});
  const extensions = useMemo(() => editableNoteExtensions({ placeholder }), [placeholder]);

  const editor = useEditor({
    immediatelyRender: false, shouldRerenderOnTransaction: false, editable: !readOnly,
    autofocus: autoFocus ? "end" : false,
    extensions, content: value?.type === "doc" ? value : emptyRichDoc(),
    editorProps: {
      attributes: { class: cn("note-body outline-none", editorClassName), role: "textbox", "aria-label": label, "aria-multiline": "true" },
      handleKeyDown: (_view, event) => {
        if (pageLinkKey.current?.(event)) { event.preventDefault(); return true; }
        if (slashKey.current?.(event)) { event.preventDefault(); return true; }
        if (event.key === "Escape" && callbacks.current.onEscape) {
          event.preventDefault();
          callbacks.current.onEscape();
          return true;
        }
        if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
          event.preventDefault(); openLink.current?.(); return true;
        }
        return false;
      },
      handleClick: (_view, _pos, event) => {
        const link = (event.target as Element)?.closest("a");
        if (!link || !(event.metaKey || event.ctrlKey)) return false;
        const href = link.getAttribute("href");
        if (href && validNoteLink(href)) { event.preventDefault(); window.open(href, "_blank", "noopener,noreferrer"); return true; }
        return false;
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || []).filter((file) => file.type.startsWith("image/"));
        if (!files.length || readOnly) return false;
        event.preventDefault(); void attachRef.current(files); return true;
      },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files || []).filter((file) => file.type.startsWith("image/"));
        if (!files.length || readOnly) return false;
        event.preventDefault();
        void attachRef.current(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      const next = e.getJSON() as RichDoc;
      emitted.current = next;
      callbacks.current.onChange(next);
    },
    onBlur: () => callbacks.current.onBlur?.(),
  });

  useEffect(() => { editor?.setEditable(!readOnly); }, [editor, readOnly]);
  useEffect(() => {
    if (!editor || editor.isDestroyed || value === emitted.current || editor.isFocused) return;
    emitted.current = value;
    editor.commands.setContent(value?.type === "doc" ? value : emptyRichDoc(), false);
  }, [editor, value]);
  useSearchHighlight(editor, find);

  attachRef.current = async (files, position) => {
    if (!editor || readOnly) return;
    if (!noteUid) { toast.error("Images can't be added here"); return; }
    try {
      const assets = await addNoteAssets(noteUid, files);
      if (editor.isDestroyed || !editor.isEditable || !assets.length) return;
      const nodes = assets.map((asset) => ({ type: "noteImage", attrs: { asset: asset.uid, alt: asset.name } }));
      if (position != null) editor.chain().focus().insertContentAt(Math.min(position, editor.state.doc.content.size), nodes).run();
      else editor.chain().focus().insertContent(nodes).run();
    } catch { toast.error("Could not add images"); }
  };

  return <div className={cn("note-prose relative", className)}>
    {editor && <>
      {!readOnly && <EditorMenus editor={editor} openLinkRef={openLink} />}
      <EditorContent editor={editor} />
      {!readOnly && <>
        <SlashMenu editor={editor} noteUid={noteUid} keyHandler={slashKey} onImage={() => input.current?.click()} />
        <NoteLinkMenu editor={editor} keyHandler={pageLinkKey} />
      </>}
    </>}
    <input ref={input} className="hidden" type="file" accept="image/*" multiple aria-label="Choose images" disabled={readOnly || !noteUid} onChange={(event) => {
      void attachRef.current(Array.from(event.target.files || [])); event.target.value = "";
    }} />
  </div>;
}
