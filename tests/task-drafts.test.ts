import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/task-drafts/route";
import { draftBatchFor, draftFields, groupDrafts, MAX_DUMP_LENGTH } from "../lib/task-drafts";
import { descriptionText } from "../lib/tasks";

const input = {
  baseUrl: "https://example.com/v1/",
  apiKey: "test-key",
  modelId: "test-model",
  text: "Send quote by tomorrow at 3pm and ask for logo files",
  today: "2026-12-31",
};

const draftBatch = draftBatchFor(input.today);

function request(fields = {}) {
  return new Request("https://example.com/api/task-drafts", {
    method: "POST",
    body: JSON.stringify({ ...input, ...fields }),
  });
}

test("project headings group repeated names, handle missing or ambiguous matches, and roll dates forward", () => {
  const { tasks } = draftBatch.parse({ tasks: [
    { title: "Do X", project: "University:", day: "tmr", estimateMinutes: 180 },
    { title: "Do Y", project: " university ", day: "25th" },
    { title: "Do Z", project: "Lumunate", day: "tomorrow", estimateMinutes: 60 },
    { title: "No match", project: "Missing" },
    { title: "Duplicate name", project: "Work" },
    { title: "Archived", project: "Old" },
    { title: "Unassigned" },
  ] });
  const projects = ["University", "Lumunate", "Work", "Work", "Old"].map((title, index) => ({
    title, id: index + 1, status: title === "Old" ? "Closed" as const : "Active" as const,
    createdAt: new Date(), updatedAt: new Date(), quickLinks: [], version: "", notes: "",
  }));
  const groups = groupDrafts(tasks, projects, 2);
  assert.deepEqual(groups.map((group) => group.projectId), [1, 2, undefined, undefined, undefined, 2]);
  assert.deepEqual(groups[0].tasks.map((task) => [task.day, task.estimate]), [["2027-01-01", "3h"], ["2027-01-25", ""]]);
  assert.equal(groups[1].tasks[0].estimate, "1h");
  assert.equal(draftBatchFor("2026-02-01").parse({ tasks: [{ title: "Pay", day: "31st" }] }).tasks[0].day, "2026-03-31");
});

test("draft fields preserve literal notes and local deadlines", () => {
  const { tasks } = draftBatch.parse({ tasks: [
    { title: "  Send   quote", notes: "<img src=x> & prices\nCheck VAT", day: "2027-01-01", time: "15:00" },
    { title: "Call", day: "2028-02-29" },
    { title: "Read" },
  ] });
  const [timed, dateOnly, undated] = tasks.map(draftFields);
  assert.equal(timed.title, "Send quote");
  assert.equal(timed.dueDay, "2027-01-01");
  assert.equal(timed.dueTime, true);
  assert.deepEqual(timed.dueDate, new Date(2027, 0, 1, 15));
  assert.equal(timed.description.includes("<img"), false);
  assert.equal(descriptionText(timed.description), tasks[0].notes);
  assert.equal(dateOnly.dueTime, false);
  assert.deepEqual(dateOnly.dueDate, new Date(2028, 1, 29));
  assert.equal(undated.dueDate, null);
  assert.equal(undated.description, "");
});

test("rejects invalid drafts as a batch and malformed requests before generation", async () => {
  for (const invalid of [{ title: " " }, { day: "2027-02-29" }, { time: "12:00" }, { day: "2026-01-01", time: "25:00" }]) {
    assert.equal(draftBatch.safeParse({ tasks: [{ title: "Good" }, { title: "Bad", ...invalid }] }).success, false);
  }
  for (const invalid of [{ text: " " }, { text: "x".repeat(MAX_DUMP_LENGTH + 1) }, { today: "tomorrow" }, { modelId: "" }]) {
    assert.equal((await POST(request(invalid))).status, 400);
  }
});

test("route uses the configured model and returns only validated draft fields", async (t) => {
  let responseText = '```json\n{"tasks":[{"title":"Send quote","projectId":77,"completedAt":"today","notes":"VAT"}]}\n```';
  const provider = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(String(url), "https://example.com/v1/chat/completions");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-key");
    const body = JSON.parse(String(init.body));
    assert.equal(body.model, input.modelId);
    assert.deepEqual(JSON.parse(body.messages.at(-1).content), { today: input.today, text: input.text });
    assert.equal(body.tools, undefined);
    return Response.json({
      id: "response", created: 1, model: input.modelId,
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: responseText } }],
    });
  });
  const response = await POST(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { tasks: [{ title: "Send quote", notes: "VAT", day: "", time: "", project: "", estimateMinutes: 0 }] });
  responseText = "invalid model output";
  assert.equal((await POST(request())).status, 422);
  assert.equal(provider.mock.callCount(), 2);
});
