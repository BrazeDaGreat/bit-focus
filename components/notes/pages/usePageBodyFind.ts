import { useEffect, useRef, useState } from "react";
import { findStructuredBody } from "@/lib/note-find";
import type { RichDoc } from "@/lib/note-pages/shared";
import type { NoteFindRequest } from "../editor/search-highlight";

/** Run each request once so edits and closing a detail pane don't reopen it. */
export function usePageBodyFind<T extends { id: string; body?: RichDoc }>(
  find: NoteFindRequest | undefined, items: Iterable<T>, reveal: (item: T) => boolean | void,
) {
  const latest = useRef({ items, reveal });
  latest.current = { items, reveal };
  const [target, setTarget] = useState<{ id: string; find: NoteFindRequest }>();
  useEffect(() => {
    if (!find) return;
    const item = findStructuredBody(latest.current.items, find.query);
    if (item && latest.current.reveal(item) !== false) setTarget({ id: item.id, find });
  }, [find]);
  return target?.find === find ? target : undefined;
}
