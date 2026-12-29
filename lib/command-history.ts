/** Store only predefined action IDs and routes, never search terms or workspace content. */
const KEY = "command-history-v1";

interface History {
  pages: string[];
  uses: Record<string, number>;
}

export function readHistory(): History {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(parsed?.pages) && parsed.uses && typeof parsed.uses === "object") {
      return { pages: parsed.pages.slice(0, 5), uses: parsed.uses };
    }
  } catch { /* Optional convenience if storage is unavailable. */ }
  return { pages: [], uses: {} };
}

function writeHistory(history: History) {
  try { localStorage.setItem(KEY, JSON.stringify(history)); } catch { /* No persistence. */ }
}

export function visitPage(path: string) {
  if (!/^\/[a-z-]*$/.test(path)) return;
  const history = readHistory();
  if (history.pages[0] === path) return;
  history.pages = [path, ...history.pages.filter(page => page !== path)].slice(0, 5);
  writeHistory(history);
}

export function recordCommand(id: string) {
  const history = readHistory();
  history.uses[id] = Math.min(100, (history.uses[id] || 0) + 1);
  writeHistory(history);
}

export function commandWeight(history: History, id: string) {
  const index = history.pages.indexOf(id);
  const recent = index > 0 ? (5 - index) / 4 : 0;
  return Math.log2(1 + (history.uses[id] || 0)) + recent;
}
