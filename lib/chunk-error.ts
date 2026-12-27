/**
 * Missing Chunk Errors
 *
 * A lazy part of the app that cannot be downloaded almost always means a new
 * version replaced the files, or the connection is gone. Each browser and
 * bundler words it differently.
 *
 * @fileoverview Tell a failed lazy load apart from a real crash
 */

const MESSAGES =
  /loading (css )?chunk \S+ failed|failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i;

export function isChunkLoadError(error: unknown): boolean {
  const seen = error as { name?: unknown; message?: unknown } | null;
  return (
    seen?.name === "ChunkLoadError" ||
    (typeof seen?.message === "string" && MESSAGES.test(seen.message))
  );
}
