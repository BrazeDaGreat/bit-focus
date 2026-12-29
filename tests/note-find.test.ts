import assert from "node:assert/strict";
import { test } from "node:test";
import { getSchema } from "@tiptap/core";
import { findNoteMatch, findStructuredBody } from "../lib/note-find";
import { noteExtensions } from "../lib/note-extensions";

const schema = getSchema(noteExtensions({ editable: false, headless: true }));
const paragraph = (...content: object[]) => ({ type: "paragraph", content });
const text = (value: string) => ({ type: "text", text: value });
const doc = (...content: object[]) => schema.nodeFromJSON({ type: "doc", content });

test("find jumps to the first literal phrase across formatting and hard breaks", () => {
  const body = doc(
    paragraph(text("C++ appears by itself here")),
    paragraph(text("📝 C"), { ...text("++"), marks: [{ type: "bold" }] }, { type: "hardBreak" }, text("Guide")),
  );
  const match = findNoteMatch(body, " c++   GUIDE ");
  assert.ok(match);
  assert.equal(body.textBetween(match.from, match.to, "", " "), "C++ Guide");
  assert.equal(match.from, body.firstChild!.nodeSize + 4);
});

test("find can use one body token when the query spans the title and body", () => {
  const body = doc(paragraph(text("A body result with the Needle.")));
  const match = findNoteMatch(body, "title needle");
  assert.ok(match);
  assert.equal(body.textBetween(match.from, match.to), "Needle");
  assert.equal(findNoteMatch(body, "different"), undefined);
  assert.equal(findNoteMatch(body, " "), undefined);
});

test("find returns the full atom range for a matching page link label", () => {
  const body = doc(paragraph(text("See "), { type: "noteLink", attrs: { uid: "linked-page", title: "Meeting Notes" } }, text(" today")));
  assert.deepEqual(findNoteMatch(body, "notes"), { from: 5, to: 6 });
});

test("find works with image nodes in the document and ignores attachment attributes", () => {
  const body = doc(
    paragraph(text("Verify the cobalt observatory handoff.")),
    { type: "noteImage", attrs: { asset: "PRIVATE_ATTR_NEEDLE" } },
  );
  const match = findNoteMatch(body, "cobalt observatory");
  assert.ok(match);
  assert.equal(body.textBetween(match.from, match.to), "cobalt observatory");
  assert.equal(findNoteMatch(body, "PRIVATE_ATTR_NEEDLE"), undefined);
});

test("structured page jumps prefer the item with the phrase, then the first matching body", () => {
  const items = [
    { id: "first", body: { type: "doc", content: [paragraph(text("Launch checklist"))] } },
    { id: "second", body: { type: "doc", content: [paragraph(text("Quarterly launch"))] } },
    { id: "empty" },
  ];
  assert.equal(findStructuredBody(items, "quarterly launch")?.id, "second");
  assert.equal(findStructuredBody(items, "title launch")?.id, "first");
  assert.equal(findStructuredBody(items, "missing"), undefined);
});
