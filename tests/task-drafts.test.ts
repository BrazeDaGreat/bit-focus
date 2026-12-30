import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/task-drafts/route";
import { reviewBrainDump } from "../components/tasks/brain-dump-review";
import { draftBatchFor, draftFields, groupDrafts, MAX_DUMP_LENGTH } from "../lib/task-drafts";
import { descriptionText, type Task } from "../lib/tasks";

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

test("a saved heading tag and shared deadline survive omitted model fields and revalidation", () => {
  const text = "Lumunate (All due today):\n- Task A\n- Task B\n- Task C";
  const schema = draftBatchFor(input.today, ["Lumunate"], text);
  const batch = schema.parse({ tasks: [
    { title: "Task A", project: "lumunate", tags: [] },
    { title: "Task B", project: "Lumunate (All due today):", tags: ["LUMUNATE", "unknown"] },
    { title: "Task C" },
  ] });
  for (const task of batch.tasks) {
    assert.equal(task.project, "Lumunate");
    assert.deepEqual(task.tags, ["Lumunate"]);
    assert.equal(task.day, input.today);
  }
  assert.deepEqual(schema.parse(batch), batch);
});

test("heading defaults respect task overrides, tag ambiguity and section boundaries", () => {
  const text = "Call Sam\nLumunate (all due today):\n- Send quote tomorrow\nOffice (UK):\n- Pay rent\nWork:\n- Review";
  const { tasks } = draftBatchFor(input.today, ["Lumunate", "Finance", "Work", "WORK"], text).parse({ tasks: [
    { title: "Call Sam" },
    { title: "Send quote", project: "Lumunate", tags: ["Finance"], day: "tomorrow" },
    { title: "Pay rent", project: "Office (UK)" },
    { title: "Review", project: "work" },
  ] });
  assert.deepEqual(tasks.map(({ project, tags, day }) => [project, tags, day]), [
    ["", [], ""], ["Lumunate", ["Finance", "Lumunate"], "2027-01-01"],
    ["Office (UK)", [], ""], ["Work", ["Work"], ""],
  ]);
  const ambiguous = draftBatchFor(input.today, ["Work", "WORK"], "work:\n- Read");
  assert.deepEqual(ambiguous.parse({ tasks: [{ title: "Read", project: "work" }] }).tasks[0].tags, []);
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
  assert.deepEqual(tasks[2].tags, []);
});

test("review flags invalid included fields and ignores skipped tasks and destinations", () => {
  const { tasks } = draftBatch.parse({ tasks: [
    { title: "Fix me", project: "Missing" },
    { title: "Skip me", project: "Skipped" },
    { title: "Time without date" },
  ] });
  const groups = groupDrafts(tasks, [], null);
  Object.assign(groups[0].tasks[0], { title: " ", estimate: "some time", day: "2027-02-29" });
  Object.assign(groups[1].tasks[0], { included: false, title: "", estimate: "bad" });
  groups[2].tasks[0].time = "11:00";
  const [invalid, skipped, undated] = reviewBrainDump(groups, new Set(), []);

  assert.equal(invalid.invalidDestination, true);
  assert.equal(invalid.rows[0].titleInvalid, true);
  assert.equal(invalid.rows[0].estimateInvalid, true);
  assert.equal(invalid.rows[0].deadlineInvalid, "day");
  assert.equal(skipped.invalidDestination, false);
  assert.equal(skipped.rows[0].titleInvalid, false);
  assert.equal(skipped.rows[0].estimateInvalid, false);
  assert.equal(undated.rows[0].deadlineInvalid, "day");
});

test("review matches normalized titles, preferring the same project and ignoring trash", () => {
  const { tasks } = draftBatch.parse({ tasks: [
    { title: "Send quote" }, { title: "Check Model" }, { title: "Released" }, { title: "Skipped" },
  ] });
  const groups = groupDrafts(tasks, [], 8);
  groups[0].tasks[3].included = false;
  const existing = (id: number, title: string, fields: Partial<Task> = {}): Task => ({
    id, title, description: "", tags: [], priority: 0, order: 0, estimateMinutes: 0,
    createdAt: new Date(), updatedAt: new Date(), ...fields,
  });
  const rows = reviewBrainDump(groups, new Set([8]), [
    existing(1, "Send Quote", { projectId: 3 }),
    existing(2, " Ｓend   QUOTE ", { projectId: 8, completedAt: new Date() }),
    existing(3, "check model", { projectId: 3 }),
    existing(4, "Released", { deletedAt: new Date() }),
    existing(5, "Skipped"),
  ])[0].rows;
  assert.deepEqual(rows.map(({ duplicate }) => duplicate?.id), [2, 3, undefined, undefined]);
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
  const availableTags = ["Work", "Personal"];
  let responseText = '```json\n{"tasks":[{"title":"Send quote","projectId":77,"completedAt":"today","notes":"VAT","tags":[" work ","Work","Personal","Invented"]}]}\n```';
  const provider = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(String(url), "https://example.com/v1/chat/completions");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-key");
    const body = JSON.parse(String(init.body));
    assert.equal(body.model, input.modelId);
    assert.deepEqual(JSON.parse(body.messages.at(-1).content), { today: input.today, text: input.text, availableTags });
    assert.equal(body.tools, undefined);
    return Response.json({
      id: "response", created: 1, model: input.modelId,
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: responseText } }],
    });
  });
  const response = await POST(request({ availableTags }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { tasks: [{ title: "Send quote", notes: "VAT", tags: ["Work", "Personal"], day: "", time: "", project: "", estimateMinutes: 0 }] });
  responseText = "invalid model output";
  assert.equal((await POST(request({ availableTags }))).status, 422);
  assert.equal(provider.mock.callCount(), 2);
});
