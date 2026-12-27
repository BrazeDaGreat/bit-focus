import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatModelName } from "../lib/ai-models";

test("formats model IDs for display", () => {
  assert.equal(formatModelName("gemini-3.5-flash-lite"), "Gemini 3.5 Flash Lite");
  assert.equal(formatModelName("claude-sonnet-5-6"), "Claude Sonnet 5.6");
  assert.equal(formatModelName("claude-haiku-4.5"), "Claude Haiku 4.5");
  assert.equal(formatModelName("gemma-4-26b-a4b-it"), "Gemma 4 26B A4B It");
  assert.equal(formatModelName("gpt-6.1-terra"), "GPT-6.1 Terra");
  assert.equal(formatModelName("google/gemini-2.0-flash-001"), "Google / Gemini 2.0 Flash 001");
});
