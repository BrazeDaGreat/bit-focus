import test from "node:test";
import assert from "node:assert/strict";
import type { UIMessage } from "ai";
import { isInterrupted, markInterrupted, streamInterrupted } from "../lib/ai-recovery";

test("interruption survives serialization and preserves partial text and metadata", () => {
  const messages: UIMessage[] = [{ id: "a", role: "assistant", parts: [{ type: "text", text: "Partial answer" }], metadata: { source: "test" } }];
  const saved = markInterrupted(messages, true);
  assert.equal(isInterrupted(JSON.parse(JSON.stringify(saved))), true);
  assert.deepEqual(saved[0].parts, messages[0].parts);
  assert.deepEqual(markInterrupted(saved, false)[0].metadata, { source: "test" });
  assert.equal(isInterrupted(messages), false);
});

test("errors and incomplete streams require recovery, deliberate stops do not", () => {
  const base = { isAbort: false, isError: false, isDisconnect: false };
  assert.equal(streamInterrupted(base), true);
  assert.equal(streamInterrupted({ ...base, finishReason: "stop" }), false);
  assert.equal(streamInterrupted({ ...base, isError: true }), true);
  assert.equal(streamInterrupted({ ...base, isDisconnect: true }), true);
  assert.equal(streamInterrupted({ ...base, isAbort: true }), false);
});
