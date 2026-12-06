/** Structured page kinds: schemas, flattening for readers, creation, copies, and sync. */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import db from "../lib/db";
import { useNotes } from "../hooks/useNotes";
import {
  assetUidsIn, createBacklinkIndex, noteIcon, noteKind, parseNoteContent, plainText, type Note,
} from "../lib/notes";
import {
  detectPageEnvelope, emptyPageContent, NOTE_PAGE_KINDS, PAGE_KIND_META, PAGE_SCHEMAS, readPageContent,
  serializePage, type StructuredPageKind,
} from "../lib/note-pages/registry";
import { newKanbanCard, type KanbanData } from "../lib/note-pages/kanban";
import { noteSearchText } from "../lib/note-search";
import { prepareNoteCopy } from "../lib/note-copy";
import { COLLECTION_BY_KEY } from "../lib/sync/registry";
import { IdCache, fromWire, toWire } from "../lib/sync/codec";

const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    get length() { return storage.size; },
    key: (i: number) => [...storage.keys()][i] ?? null,
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
    removeItem: (key: string) => { storage.delete(key); },
    clear: () => storage.clear(),
  },
});
const at = new Date("2026-10-10T10:00:00Z");
const text = (value: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: value }] }] });

beforeEach(async () => { await db.open(); });
afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 30));
  await db.delete();
  storage.clear();
  useNotes.setState({ notes: [], loaded: false });
});

test("every structured kind round-trips its empty body and has metadata", () => {
  for (const kind of NOTE_PAGE_KINDS) assert.ok(PAGE_KIND_META[kind].label && PAGE_KIND_META[kind].icon);
  for (const kind of Object.keys(PAGE_SCHEMAS) as StructuredPageKind[]) {
    const content = emptyPageContent(kind);
    assert.equal(detectPageEnvelope(content)?.kind, kind);
    const read = readPageContent(kind, content);
    assert.equal(read.status, "ok");
    assert.deepEqual(JSON.parse(serializePage(read.data)), JSON.parse(content));
    assert.equal(typeof parseNoteContent(content), "object");
  }
  assert.equal(emptyPageContent("note"), "");
});

test("reading refuses other kinds, Tiptap docs, and newer schema versions", () => {
  assert.equal(readPageContent("kanban", emptyPageContent("journal")).status, "invalid");
  assert.equal(readPageContent("kanban", JSON.stringify(text("hi"))).status, "invalid");
  assert.equal(readPageContent("kanban", JSON.stringify({ kind: "kanban", v: 99, columns: [] })).status, "invalid");
  assert.equal(readPageContent("kanban", "").status, "empty");
  assert.equal(detectPageEnvelope(JSON.stringify(text("hi"))), null);
});

test("kanban normalize keeps every card in exactly one column", () => {
  const a = newKanbanCard("A"), b = newKanbanCard("B"), c = newKanbanCard("C");
  const data = PAGE_SCHEMAS.kanban.normalize({
    kind: "kanban", v: 1,
    cards: { [a.id]: a, [b.id]: b, [c.id]: c, junk: 4 },
    columns: [{ id: "x", title: "X", cardIds: [a.id, "missing", a.id] }, { id: "x", title: "Y", cardIds: [a.id, b.id] }],
  }) as KanbanData;
  assert.deepEqual(data.columns.map((column) => column.cardIds), [[a.id, c.id], [b.id]]);
  assert.notEqual(data.columns[0].id, data.columns[1].id);
  assert.equal(Object.keys(data.cards).length, 3);
});

test("structured bodies flatten for search, backlinks, assets, and icons", () => {
  const card = { ...newKanbanCard("Ship it"), cover: "asset-1", labels: ["urgent"],
    body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "noteLink", attrs: { uid: "target", title: "Target" } }] }] } };
  const board: KanbanData = { kind: "kanban", v: 1, cards: { [card.id]: card }, columns: [{ id: "c", title: "Doing", cardIds: [card.id] }] };
  const content = serializePage(board);
  const doc = parseNoteContent(content);
  assert.ok(typeof doc === "object");
  assert.match(plainText(doc), /Doing[\s\S]*Ship it[\s\S]*urgent/);
  assert.deepEqual([...assetUidsIn(doc)], ["asset-1"]);
  assert.match(noteSearchText(content), /Ship it/);
  const source: Note = { id: 1, uid: "board", kind: "kanban", title: "Board", type: "document", content, createdAt: at, updatedAt: at };
  assert.equal(createBacklinkIndex()([source]).get("target")?.[0].uid, "board");
  assert.equal(noteIcon(source), PAGE_KIND_META.kanban.icon);
  assert.equal(noteIcon({ ...source, icon: "Star" }), "Star");
  assert.equal(noteKind({}), "note");
  assert.equal(noteKind({ kind: "mindmap" as never }), null);
});

test("createNote stores the kind and a starter body; copies keep kind and remap assets", async () => {
  const store = useNotes.getState();
  const plain = await store.createNote({ title: "Plain" });
  assert.equal(plain.kind, undefined);
  assert.equal(plain.content, "");
  const board = await store.createNote({ title: "Board", kind: "kanban" });
  assert.equal((await db.notes.get(board.id!))?.kind, "kanban");
  assert.equal(readPageContent("kanban", board.content).status, "ok");

  const card = { ...newKanbanCard("With image"), cover: "11111111-1111-4111-8111-111111111111" };
  const data: KanbanData = { kind: "kanban", v: 1, cards: { [card.id]: card }, columns: [{ id: "c", title: "", cardIds: [card.id] }] };
  await db.noteAssets.add({ uid: card.cover, noteUid: board.uid!, name: "a", type: "image/webp", dataUrl: "data:,", width: 1, height: 1, size: 1, createdAt: at, updatedAt: at });
  const copy = await prepareNoteCopy(serializePage(data), "copy");
  assert.equal(copy.assets.length, 1);
  const copied = readPageContent("kanban", copy.content).data;
  assert.equal(copied.cards[card.id].cover, copy.assets[0].uid);
  assert.notEqual(copy.assets[0].uid, card.cover);

  await store.saveContent(board.id!, serializePage(data));
  const duplicate = await store.createNote({ copyFrom: useNotes.getState().notes.find((note) => note.id === board.id)! });
  assert.equal(duplicate.kind, "kanban");
  await assert.rejects(store.createNote({ copyFrom: duplicate, kind: "journal" }));
});

test("the kind travels through sync unchanged", async () => {
  const notes = COLLECTION_BY_KEY.get("notes")!;
  const row = { id: 1, uid: "page-a", title: "J", type: "document", kind: "journal", content: emptyPageContent("journal"), parentId: null, createdAt: at, updatedAt: at };
  const wire = await toWire(notes, row as unknown as Record<string, unknown>, new IdCache());
  assert.equal(wire.kind, "journal");
  const decoded = await fromWire(notes, wire, "page-a", new IdCache());
  assert.equal(decoded.row.kind, "journal");
  assert.equal(decoded.row.content, row.content);
});
