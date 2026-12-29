import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { isChunkLoadError } from "../lib/chunk-error";
import {
  ACTIVATE_TIMEOUT_MS,
  CHECK_EVERY_MS,
  applyUpdate,
  createUpdateCheck,
  watchForUpdate,
} from "../lib/sw-update";

test("failed lazy loads are told apart from real crashes", () => {
  const named = Object.assign(new Error("boom"), { name: "ChunkLoadError" });
  assert.equal(isChunkLoadError(named), true);
  for (const message of [
    "Loading chunk 812 failed.",
    "Loading CSS chunk app/page failed.",
    "Failed to fetch dynamically imported module: https://x/a.js",
    "error loading dynamically imported module",
    "Importing a module script failed.",
  ]) {
    assert.equal(isChunkLoadError(new Error(message)), true, message);
  }
  assert.equal(isChunkLoadError(new TypeError("Failed to fetch")), false);
  assert.equal(isChunkLoadError(null), false);
});

/** A worker, registration and container that only do what the tests drive. */
function fakeWorker(state: string) {
  const worker = Object.assign(new EventTarget(), {
    state,
    messages: [] as unknown[],
    postMessage(message: unknown) { worker.messages.push(message); },
  });
  return worker;
}

function setup({ controlled = true, waiting = false } = {}) {
  const active = fakeWorker("activated");
  const registration = Object.assign(new EventTarget(), {
    active: controlled ? active : null,
    waiting: waiting ? fakeWorker("installed") : null,
    installing: null as ReturnType<typeof fakeWorker> | null,
  });
  const container = Object.assign(new EventTarget(), { controller: controlled ? active : null });
  return {
    registration,
    container,
    reg: registration as unknown as ServiceWorkerRegistration,
    con: container as unknown as ServiceWorkerContainer,
  };
}

function install(registration: ReturnType<typeof setup>["registration"]) {
  const worker = fakeWorker("installing");
  registration.installing = worker;
  registration.dispatchEvent(new Event("updatefound"));
  worker.state = "installed";
  worker.dispatchEvent(new Event("statechange"));
}

test("a worker already waiting, or installed later, is announced", () => {
  let ready = 0;
  const waiting = setup({ waiting: true });
  watchForUpdate(waiting.reg, waiting.con, () => ready++);
  assert.equal(ready, 1);

  const later = setup();
  watchForUpdate(later.reg, later.con, () => ready++);
  assert.equal(ready, 1);
  install(later.registration);
  assert.equal(ready, 2);
});

test("the first install on a first visit is not an update", () => {
  let ready = 0;
  const first = setup({ controlled: false });
  watchForUpdate(first.reg, first.con, () => ready++);
  install(first.registration);
  assert.equal(ready, 0);
});

test("only a tab that asked reloads, and only once", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { reg, con, container, registration } = setup({ waiting: true });
  let reloads = 0;
  watchForUpdate(reg, con, () => {});
  container.dispatchEvent(new Event("controllerchange"));
  assert.equal(reloads, 0);

  applyUpdate(reg, con, () => reloads++);
  assert.deepEqual(registration.waiting?.messages, [{ type: "SKIP_WAITING" }]);
  container.dispatchEvent(new Event("controllerchange"));
  container.dispatchEvent(new Event("controllerchange"));
  t.mock.timers.tick(ACTIVATE_TIMEOUT_MS);
  assert.equal(reloads, 1);
});

test("with nothing left waiting, asking just reloads", () => {
  const { reg, con } = setup();
  let reloads = 0;
  applyUpdate(reg, con, () => reloads++);
  assert.equal(reloads, 1);
});

test("update checks need a visible, online tab and an hour's gap", () => {
  let time = 0;
  let checks = 0;
  const check = createUpdateCheck({ update: async () => { checks++; return undefined as never; } }, () => time);
  check(true, true);
  time = CHECK_EVERY_MS;
  check(false, true);
  check(true, false);
  assert.equal(checks, 0);
  check(true, true);
  check(true, true);
  assert.equal(checks, 1);
});

/** Runs public/sw.js against in-memory caches that keep creation order. */
function loadWorker(version: string, stores = new Map<string, Map<string, Response>>()) {
  const handlers: Record<string, (event: unknown) => void> = {};
  let skipped = 0;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (url: string) => store.get(url)?.clone(),
      put: async (url: string, response: Response) => void store.set(url, response),
      add: async (url: string) => void store.set(url, new Response(url)),
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (url: string) => [...stores.values()].find((store) => store.has(url))?.get(url)?.clone(),
  };
  const self = {
    __BITFOCUS_PRECACHE: { version, assets: [] },
    addEventListener: (type: string, handler: (event: unknown) => void) => { handlers[type] = handler; },
    skipWaiting: async () => { skipped++; },
    clients: { claim: async () => {} },
    location: { origin: "https://app.test" },
  };
  const network = { fetch: async () => new Response("", { status: 404 }) };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self, caches, Response, URL,
    importScripts: () => {},
    fetch: () => network.fetch(),
  });
  const run = async (type: string, event: Record<string, unknown> = {}) => {
    let response: Promise<Response> | undefined;
    const tasks: Promise<unknown>[] = [];
    handlers[type]({ ...event, waitUntil: (p: Promise<unknown>) => tasks.push(p), respondWith: (p: Promise<Response>) => { response = p; } });
    const result = await response;
    await Promise.all(tasks);
    return result;
  };
  return { run, stores, open, network, caches, skipped: () => skipped };
}

const builds = (stores: Map<string, unknown>) => [...stores.keys()].filter((k) => k.startsWith("bitfocus-"));

test("an unavailable cache never blocks online pages or chunks", async () => {
  const worker = loadWorker("new");
  worker.caches.open = async () => { throw new Error("storage unavailable"); };
  worker.network.fetch = async () => new Response("online");
  for (const [mode, path] of [["navigate", "/focus"], ["cors", "/_next/static/chunk.js"]]) {
    const request = { method: "GET", mode, url: "https://app.test" + path };
    assert.equal(await (await worker.run("fetch", { request }))?.text(), "online");
  }
});

test("a rejected cache write leaves the network response usable", async () => {
  const worker = loadWorker("new");
  const cache = await worker.open("bitfocus-new");
  worker.caches.open = async () => cache;
  cache.put = async () => { throw new Error("quota exceeded"); };
  worker.network.fetch = async () => new Response("chunk");
  const request = { method: "GET", mode: "cors", url: "https://app.test/_next/static/a.js" };
  assert.equal(await (await worker.run("fetch", { request }))?.text(), "chunk");
});

test("tablet Stats is installed offline and a temporary server error can use the cached page", async () => {
  const worker = loadWorker("new");
  worker.network.fetch = async () => new Response("app shell");
  await worker.run("install");
  const cache = await worker.open("bitfocus-new");
  assert.equal(await (await cache.match("/stats"))?.text(), "app shell");
  const request = { method: "GET", mode: "navigate", url: "https://app.test/stats" };
  await cache.put(request as never, new Response("cached stats"));
  worker.network.fetch = async () => new Response("down", { status: 503 });
  assert.equal(await (await worker.run("fetch", { request }))?.text(), "cached stats");
  worker.network.fetch = async () => new Response("missing", { status: 404 });
  assert.equal((await worker.run("fetch", { request }))?.status, 404);
});

test("a new worker waits until the page asks", async () => {
  const worker = loadWorker("b");
  await worker.run("install");
  assert.equal(worker.skipped(), 0);
  await worker.run("message", { data: { type: "other" } });
  assert.equal(worker.skipped(), 0);
  await worker.run("message", { data: { type: "SKIP_WAITING" } });
  assert.equal(worker.skipped(), 1);
});

test("replacing the old kind of worker keeps its cache, not a build that never ran", async () => {
  const first = loadWorker("old");
  await first.open("bitfocus-old");
  await first.open("bitfocus-skipped");
  const next = loadWorker("new", first.stores);
  await next.run("install");
  await next.run("activate");
  assert.deepEqual(builds(next.stores), ["bitfocus-old", "bitfocus-new"]);
});

test("later updates keep the build that was in use and drop older ones", async () => {
  const one = loadWorker("1");
  await one.run("install");
  await one.run("activate");
  const two = loadWorker("2", one.stores);
  await two.run("install");
  await two.run("activate");
  // Installed but replaced before it ever took over.
  await loadWorker("3", one.stores).run("install");
  const four = loadWorker("4", one.stores);
  await four.run("install");
  // A newer build still filling its cache.
  await four.open("bitfocus-5");
  await four.run("activate");
  assert.deepEqual(builds(four.stores), ["bitfocus-2", "bitfocus-4", "bitfocus-5"]);
});

test("assets come from either build, pages only from this one", async () => {
  const worker = loadWorker("new");
  const old = await worker.open("bitfocus-old");
  const asset = { method: "GET", mode: "cors", url: "https://app.test/_next/static/a.js" };
  const page = { method: "GET", mode: "navigate", url: "https://app.test/focus" };
  // The fake cache keys on whatever it is given, here the request itself.
  await old.put(asset as never, new Response("old asset"));
  await old.put(page as never, new Response("old page"));
  const served = (await worker.run("fetch", { request: asset })) as Response;
  assert.equal(await served.text(), "old asset");
  const missing = (await worker.run("fetch", { request: page })) as Response;
  assert.equal(missing.status, 404);
});
