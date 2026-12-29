/** Note schema plus the React node views every editable rich-text surface shares. */
import { ReactNodeViewRenderer } from "@tiptap/react";
import { noteExtensions } from "@/lib/note-extensions";
import { CodeBlockView, NoteImageView, ToggleView } from "./NodeViews";
import { MathBlockView, MathInlineView } from "./MathBlockView";
import { NoteLinkView } from "./NoteLinkView";
import { SearchHighlight } from "./search-highlight";

export function editableNoteExtensions(options: { placeholder?: string } = {}) {
  return [...noteExtensions({ editable: true, placeholder: options.placeholder }), SearchHighlight].map((extension) => {
    if (extension.name === "noteImage") return extension.extend({ addNodeView: () => ReactNodeViewRenderer(NoteImageView) });
    if (extension.name === "noteLink") return extension.extend({ addNodeView: () => ReactNodeViewRenderer(NoteLinkView, { as: "span" }) });
    if (extension.name === "codeBlock") return extension.extend({ addNodeView: () => ReactNodeViewRenderer(CodeBlockView, { contentDOMElementTag: "span" }) });
    if (extension.name === "toggle") return extension.extend({ addNodeView: () => ReactNodeViewRenderer(ToggleView) });
    if (extension.name === "mathBlock") return extension.extend({ addNodeView: () => ReactNodeViewRenderer(MathBlockView) });
    if (extension.name === "mathInline") return extension.extend({ addNodeView: () => ReactNodeViewRenderer(MathInlineView, { as: "span" }) });
    return extension;
  });
}
