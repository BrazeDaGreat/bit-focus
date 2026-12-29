import type { Node } from "@tiptap/pm/model";
import type { RichDoc } from "./note-pages/shared";
import { noteSearchText } from "./note-search";

export interface NoteMatch {
  from: number;
  to: number;
}

/** Match a phrase first, then any token. Palette matches can span fields or paragraphs. */
export function noteFindPatterns(query: string): { phrase: RegExp; tokens: RegExp } | undefined {
  const tokens = query.trim().split(/\s+/).filter(Boolean)
    .map((token) => token.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"));
  if (!tokens.length) return;
  return {
    phrase: new RegExp(tokens.join("\\s+"), "iu"),
    tokens: new RegExp(tokens.sort((a, b) => b.length - a.length).join("|"), "iu"),
  };
}

export function findNoteMatch(doc: Node, query: string): NoteMatch | undefined {
  const patterns = noteFindPatterns(query);
  if (!patterns) return;
  let phrase: NoteMatch | undefined;
  let token: NoteMatch | undefined;

  doc.descendants((block, pos) => {
    if (phrase || !block.isTextblock) return !phrase;
    let text = "";
    const segments: { start: number; end: number; pos: number; size: number; isText: boolean }[] = [];
    block.forEach((node, offset) => {
      const value = node.text ?? (node.type.name === "noteLink" ? String(node.attrs.title || "") : " ");
      if (!value) return;
      segments.push({ start: text.length, end: text.length + value.length, pos: pos + 1 + offset, size: node.nodeSize, isText: node.isText });
      text += value;
    });
    const range = (match: RegExpExecArray): NoteMatch | undefined => {
      const end = match.index + match[0].length;
      const startSegment = segments.find((segment) => segment.end > match.index);
      const endSegment = segments.find((segment) => segment.end >= end);
      if (!startSegment || !endSegment) return;
      return {
        from: startSegment.pos + (startSegment.isText ? match.index - startSegment.start : 0),
        to: endSegment.pos + (endSegment.isText ? end - endSegment.start : endSegment.size),
      };
    };
    const fullMatch = patterns.phrase.exec(text);
    if (fullMatch) phrase = range(fullMatch);
    else if (!token) {
      const firstToken = patterns.tokens.exec(text);
      if (firstToken) token = range(firstToken);
    }
    return false;
  });
  return phrase ?? token;
}

/** Locate the editable body behind a structured page's search result. */
export function findStructuredBody<T extends { body?: RichDoc }>(items: Iterable<T>, query: string): T | undefined {
  const patterns = noteFindPatterns(query);
  if (!patterns) return;
  let token: T | undefined;
  for (const item of items) {
    if (!item.body) continue;
    const text = noteSearchText(JSON.stringify(item.body));
    if (patterns.phrase.test(text)) return item;
    if (!token && patterns.tokens.test(text)) token = item;
  }
  return token;
}
