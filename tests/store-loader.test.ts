import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import Dexie from "dexie";
import db from "../lib/db";
import { createStoreLoader } from "../lib/store-loader";

const unexpected = (error: unknown) => { throw error; };

async function openTable(name: string) {
  const db = new Dexie(name);
  db.version(1).stores({ rows: "++id", other: "++id" });
  await db.open();
  return db;
}

test("ensure reads once, then again only after one of its tables changes", async () => {
  const db = await openTable("loader-once");
  let reads = 0;
  let held: unknown[] = [];
  const loader = createStoreLoader(["rows"], () => { reads++; return db.table("rows").toArray(); },
    (rows) => { held = rows; }, unexpected);
  await Promise.all([loader.ensure(), loader.ensure()]);
  await loader.ensure();
  assert.equal(reads, 1);
  await db.table("other").add({});
  await loader.ensure();
  assert.equal(reads, 1);
  await db.table("rows").add({ title: "new" });
  await loader.ensure();
  assert.equal(reads, 2);
  assert.equal(held.length, 1);
  db.close();
});

test("a write landing mid-read is read again before the store is touched", async () => {
  const db = await openTable("loader-race");
  let reads = 0;
  const applied: number[] = [];
  const loader = createStoreLoader(["rows"], async () => {
    const rows = await db.table("rows").toArray();
    if (++reads === 1) await db.table("rows").add({});
    return rows;
  }, (rows) => applied.push(rows.length), unexpected);
  await loader.load();
  assert.deepEqual(applied, [1]);
  db.close();
});

test("a failed read keeps the held rows, reports, and is tried again", async () => {
  let broken = true;
  const errors: unknown[] = [];
  let applied = 0;
  const loader = createStoreLoader(["missing"], async () => { if (broken) throw new Error("closed"); },
    () => applied++, (error) => errors.push(error));
  await loader.ensure();
  assert.equal(errors.length, 1);
  assert.equal(applied, 0);
  broken = false;
  await loader.ensure();
  assert.equal(applied, 1);
});

test("a slower earlier load never replaces a newer one", async () => {
  const releases: ((value: string) => void)[] = [];
  const applied: string[] = [];
  const loader = createStoreLoader(["slow"], () => new Promise<string>((resolve) => releases.push(resolve)),
    (value) => applied.push(value), unexpected);
  const first = loader.load();
  let firstSettled = false;
  void first.then(() => { firstSettled = true; });
  const second = loader.load();
  while (releases.length < 2) await new Promise((resolve) => setTimeout(resolve));
  releases[0]("old");
  await new Promise((resolve) => setTimeout(resolve));
  // Whoever awaited the first load must not go on with an empty store.
  assert.equal(firstSettled, false);
  releases[1]("new");
  await Promise.all([first, second]);
  assert.deepEqual(applied, ["new"]);
});

test("a load after a failed open opens the database again", async (t) => {
  db.close();
  const open = indexedDB.open;
  t.after(() => { indexedDB.open = open; db.close(); });
  indexedDB.open = () => { throw new Error("blocked"); };
  const errors: unknown[] = [];
  let rows: unknown[] | null = null;
  const loader = createStoreLoader(["focus"], () => db.focus.toArray(),
    (read) => { rows = read; }, (error) => errors.push(error));
  await loader.load();
  assert.equal(errors.length, 1);
  assert.equal(rows, null);
  indexedDB.open = open;
  await loader.load();
  assert.deepEqual(rows, []);
});
