import assert from "node:assert/strict";
import { test } from "node:test";
import { useNotepad, useNotepadSaveStatus } from "../hooks/useNotepad";

test("notepad reports local write failures and preserves text until the next save", (context) => {
  let storageValue: string | null = null;
  let full = false;
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      setItem: (key: string, value: string) => {
        assert.equal(key, "notepad-storage");
        assert.equal(useNotepadSaveStatus.getState().status, "saving");
        if (full) throw new Error("Storage full");
        storageValue = value;
      },
    },
  });
  context.after(() => {
    if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  context.mock.method(console, "error", () => {});

  useNotepad.getState().setContent("First line");
  assert.equal(useNotepadSaveStatus.getState().status, "saved");
  assert.equal(JSON.parse(storageValue!).state.content, "First line");

  full = true;
  useNotepad.getState().appendContent("\nKeep this text");
  assert.equal(useNotepadSaveStatus.getState().status, "error");
  assert.equal(useNotepad.getState().content, "First line\nKeep this text");
  assert.equal(JSON.parse(storageValue!).state.content, "First line");

  full = false;
  useNotepad.getState().appendContent("!");
  assert.equal(useNotepadSaveStatus.getState().status, "saved");
  assert.deepEqual(JSON.parse(storageValue!).state, { content: "First line\nKeep this text!", isOpen: false });
});
