import assert from "node:assert/strict";
import { test } from "node:test";
import { copyNoteShareLink } from "../lib/note-share-clipboard";

const url = "https://focus.test/share#note";

function clipboardFixture(writeText: ((value: string) => Promise<void>) | undefined, legacyCopy: () => boolean) {
  const calls: string[] = [];
  const field = {
    value: "", readOnly: false, style: { cssText: "" },
    focus: () => calls.push("focus field"),
    select: () => calls.push("select field"),
    setSelectionRange: (from: number, to: number) => assert.deepEqual([from, to], [0, url.length]),
    remove: () => calls.push("remove field"),
  };
  const page = {
    defaultView: { navigator: { clipboard: writeText ? { writeText } : undefined } },
    activeElement: { isConnected: true, focus: () => calls.push("restore focus") },
    createElement: () => field,
    body: { append: () => calls.push("append to body") },
    execCommand: (command: string) => {
      assert.equal(command, "copy");
      assert.equal(field.value, url);
      assert.equal(field.readOnly, true);
      return legacyCopy();
    },
  } as unknown as Document;
  const dialog = { isConnected: true, append: () => calls.push("append to dialog") } as unknown as HTMLElement;
  return { page, dialog, calls };
}

test("a successful clipboard write needs no fallback", async () => {
  const { page, calls } = clipboardFixture(async (value) => assert.equal(value, url), () => false);
  assert.equal(await copyNoteShareLink(url, undefined, page), true);
  assert.deepEqual(calls, []);
});

test("a rejected clipboard write can fall back inside the share dialog and restore focus", async () => {
  const { page, dialog, calls } = clipboardFixture(async () => { throw new Error("Clipboard denied"); }, () => true);
  assert.equal(await copyNoteShareLink(url, dialog, page), true);
  assert.deepEqual(calls, ["append to dialog", "focus field", "select field", "remove field", "restore focus"]);
});

test("report failure when neither clipboard method writes", async () => {
  const rejected = clipboardFixture(undefined, () => false);
  assert.equal(await copyNoteShareLink(url, undefined, rejected.page), false);
  const unsupported = clipboardFixture(undefined, () => { throw new Error("Copy unavailable"); });
  assert.equal(await copyNoteShareLink(url, undefined, unsupported.page), false);
  assert.deepEqual(unsupported.calls.slice(-2), ["remove field", "restore focus"]);
});
