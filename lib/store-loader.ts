/**
 * Store Loader - Read Tables Once, Re-read Only After They Change
 *
 * Every domain store mirrors a few database tables. Pages used to re-read
 * them on each visit, which cost a full table scan and flashed skeletons over
 * data that was already on screen. A loader remembers which version of its
 * tables the store holds, so a visit costs nothing until something writes.
 *
 * Dexie announces each committed write, including writes from other tabs, so
 * nobody has to remember to invalidate anything.
 *
 * @fileoverview Change-aware loading shared by the domain stores
 */

import Dexie from "dexie";
import { ensureOpen } from "@/lib/db";

/** Commits seen per table, by table name. */
const commits = new Map<string, number>();

/** Rounds of re-reading when writes keep landing mid-read. */
const MAX_READS = 3;

Dexie.on("storagemutated", (parts) => {
  const tables = new Set<string>();
  for (const key of Object.keys(parts)) {
    // `idb://<database>/<table>/<index>`
    const table = key.split("/")[3];
    if (table) tables.add(table);
  }
  for (const table of tables) commits.set(table, (commits.get(table) ?? 0) + 1);
});

/** Grows with every commit to any of these tables, from this tab or another. */
export function tablesVersion(tables: string[]): number {
  return tables.reduce((sum, table) => sum + (commits.get(table) ?? 0), 0);
}

export interface StoreLoader {
  /** Read now, whatever the store holds. */
  load(): Promise<void>;
  /** Read only when never loaded, or when a table changed since. */
  ensure(): Promise<void>;
}

/**
 * @param tables - Database table names the store mirrors.
 * @param read - Fetch the rows. A throw goes to `fail` and leaves the store as it was.
 * @param apply - Put the rows in the store.
 * @param fail - Record the failure in the store.
 */
export function createStoreLoader<T>(
  tables: string[],
  read: () => Promise<T>,
  apply: (rows: T) => void,
  fail: (error: unknown) => void
): StoreLoader {
  const version = () => tablesVersion(tables);
  let held = -1;
  let latest = 0;
  let newest: Promise<void> | undefined;
  let ensuring: Promise<void> | null = null;

  const attempt = async (run: number): Promise<void> => {
    try {
      for (let round = 1; ; round++) {
        await ensureOpen();
        const at = version();
        const rows = await read();
        // A newer load owns the store now. Wait for it, so whoever asked for
        // this one still finds the store filled.
        if (run !== latest) return newest;
        // A write landed mid-read: these rows could undo it on screen.
        if (at !== version() && round < MAX_READS) continue;
        apply(rows);
        held = at;
        return;
      }
    } catch (error) {
      if (run !== latest) return newest;
      fail(error);
    }
  };
  const load = () => (newest = attempt(++latest));

  return {
    load,
    ensure: () => {
      if (held === version()) return Promise.resolve();
      ensuring ??= load().finally(() => {
        ensuring = null;
      });
      return ensuring;
    },
  };
}

/** Message to keep in a store's `loadError`. */
export function loadErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "The browser database did not answer.";
}
