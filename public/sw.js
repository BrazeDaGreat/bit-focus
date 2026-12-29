/**
 * BIT Focus Service Worker
 *
 * Lets the installed app open and move between pages without a connection.
 * All data already lives in IndexedDB and localStorage, so the worker only
 * has to keep the app's own files available:
 *
 * - Pages: network first, falling back to the cached copy (then to Home).
 * - Hashed build assets (/_next/static): cache first — they never change.
 * - Other same-origin files: network first, cached copy when offline.
 * - API routes and other origins: never touched.
 *
 * On install every main page is fetched, plus every build asset listed in
 * `/sw-precache.js` (written by `scripts/generate-sw-precache.mjs` after
 * `next build`). Pages only reference their first-paint chunks, so without
 * that list anything loaded through `next/dynamic` or `import()` is missing
 * offline and the page crashes. Each build gets its own cache.
 *
 * A new worker waits until the page asks it to take over (or every tab has
 * closed), and keeps the previous build's cache so tabs still running that
 * build can load their chunks.
 */

try {
  importScripts("/sw-precache.js");
} catch {
  // No list (e.g. build ran without the script): fall back to scanning pages.
}

const PRECACHE = self.__BITFOCUS_PRECACHE || { version: "dev", assets: [] };
const CACHE = `bitfocus-${PRECACHE.version}`;

/** Records which build's cache was last in use. Not prefixed like a build cache. */
const STATE_CACHE = "bitf-sw-state";
const ACTIVE_BUILD = "/__active-build";

const PAGES = [
  "/",
  "/focus",
  "/focus-table",
  "/calendar",
  "/projects",
  "/notes",
  "/rewards",
  "/changelog",
  "/ai",
  "/settings",
  "/more",
  "/stats",
];

const STATIC_ASSETS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/bit_focus.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

/** Build asset paths referenced by a page's HTML. */
function assetsIn(html) {
  const found = new Set();
  const re = /\/_next\/static\/[^"'\s)\\]+/g;
  let match;
  while ((match = re.exec(html))) found.add(match[0]);
  return [...found];
}

/**
 * Store hashed build assets, a batch at a time. Files kept from an earlier
 * build are copied across instead of downloaded again — their names change
 * whenever their contents do.
 */
async function precacheAssets(cache, urls) {
  const BATCH = 24;
  for (let i = 0; i < urls.length; i += BATCH) {
    await Promise.allSettled(
      urls.slice(i, i + BATCH).map(async (url) => {
        const previous = await caches.match(url);
        if (previous) await cache.put(url, previous);
        else await cache.add(url);
      })
    );
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)));

      const assets = new Set(PRECACHE.assets);
      await Promise.allSettled(
        PAGES.map(async (url) => {
          const response = await fetch(url, { credentials: "same-origin" });
          if (!response.ok) return;
          await cache.put(url, response.clone());
          for (const asset of assetsIn(await response.text())) assets.add(asset);
        })
      );
      await precacheAssets(cache, [...assets]);
    })()
  );
});

/** Sent by the page when the person chooses to reload into this build. */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/** Drop builds nothing runs any more, keeping this one and the one before it. */
async function dropOldCaches() {
  const state = await caches.open(STATE_CACHE);
  const record = await state.match(ACTIVE_BUILD);
  const recorded = record && (await record.text());
  // Creation order, oldest first.
  const keys = (await caches.keys()).filter((k) => k.startsWith("bitfocus-"));
  // With no record, the worker being replaced is the kind that deleted every
  // other cache when it took over, so the one it used is the oldest.
  const previous = recorded && recorded !== CACHE ? recorded : keys.find((k) => k !== CACHE);
  // Caches opened after this one belong to a newer build still on its way.
  const older = keys.slice(0, Math.max(0, keys.indexOf(CACHE)));
  await Promise.all(older.filter((k) => k !== previous).map((k) => caches.delete(k)));
  await state.put(ACTIVE_BUILD, new Response(CACHE));
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await dropOldCaches();
      await self.clients.claim();
    })()
  );
});

/** Cache writes must neither delay a response nor fail it when storage fills. */
async function remember(request, response) {
  try {
    const copy = response.clone();
    const cache = await caches.open(CACHE);
    await cache.put(request, copy);
  } catch {
    // Storage may be unavailable, or the response may not be cacheable.
  }
}

async function cachedPage(request, fallbackUrl) {
  try {
    const cache = await caches.open(CACHE);
    return (await cache.match(request, { ignoreSearch: true })) ||
      (fallbackUrl && await cache.match(fallbackUrl));
  } catch {
    return undefined;
  }
}

/** Network first; store good responses; fall back to the cache. */
async function networkFirst(event, fallbackUrl) {
  const { request } = event;
  try {
    const response = await fetch(request);
    if (fallbackUrl && response.status >= 500) {
      return (await cachedPage(request)) || response;
    }
    if (response.ok && response.type === "basic") {
      event.waitUntil(remember(request, response));
    }
    return response;
  } catch (error) {
    const cached = await cachedPage(request, fallbackUrl);
    if (cached) return cached;
    throw error;
  }
}

/** Cache first for immutable build assets. */
async function cacheFirst(event) {
  const { request } = event;
  try {
    const cache = await caches.open(CACHE);
    // A tab on the other build asks for chunks only that build's cache holds.
    const cached = (await cache.match(request)) || (await caches.match(request));
    if (cached) return cached;
  } catch {
    // A cache failure is a miss. The network can still serve the chunk.
  }
  const response = await fetch(request);
  if (response.ok) event.waitUntil(remember(request, response));
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate" && url.pathname === "/account") {
    event.respondWith(Response.redirect(new URL("/settings#account", self.location.origin), 307));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(event, "/"));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event));
    return;
  }

  // React Server Component payloads for client-side navigation. When they
  // fail offline, Next.js falls back to a full navigation, which is served
  // from the page cache above.
  if (url.searchParams.has("_rsc")) return;

  event.respondWith(networkFirst(event));
});
