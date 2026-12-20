/**
 * Auth Session Timing - When To Renew The Account Token
 *
 * PocketBase sessions are JWTs with a fixed lifetime set on the server. A
 * token only gets a new lifetime when it is refreshed, so a session that is
 * never refreshed expires on schedule no matter how often the app is used.
 * These helpers decide when a refresh is due; the auth store does the rest.
 *
 * Kept free of the SDK and the DOM so the timing rules can be tested directly.
 *
 * @fileoverview Token expiry decoding and refresh scheduling rules.
 * @author BIT Focus Development Team
 * @since v0.24.4-beta
 * @updated v0.26.1-beta - Only PocketBase itself can end a session.
 */

/**
 * How often an open app renews its session.
 *
 * Far shorter than any sensible token lifetime, so a device that is used at
 * least once per lifetime never sees its session lapse.
 */
export const REFRESH_INTERVAL_MS = 60 * 60 * 1000;

/** How often an open app checks whether a refresh is due. */
export const REFRESH_CHECK_MS = 5 * 60 * 1000;

/**
 * Read a token's expiry time.
 *
 * Decoding only; the signature is the server's business.
 *
 * @param token - Raw JWT, or an empty string when signed out.
 * @returns Expiry in epoch milliseconds, or null when the token has none.
 */
export function tokenExpiresAt(token: string): number | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Whether the session should be refreshed now.
 *
 * Due once an interval has passed since the token was issued, or sooner when
 * the token is close to expiring (a server configured with a very short
 * lifetime still gets renewed in time).
 *
 * @param token - Current raw JWT.
 * @param issuedAt - When this device received the token, in epoch ms.
 * @param now - Current time in epoch ms.
 */
export function isRefreshDue(token: string, issuedAt: number, now: number): boolean {
  if (!token) return false;
  if (now - issuedAt >= REFRESH_INTERVAL_MS) return true;
  const expiresAt = tokenExpiresAt(token);
  if (expiresAt === null) return false;
  // Renew within the last fifth of the remaining window, measured from issue.
  const margin = Math.min(REFRESH_INTERVAL_MS, (expiresAt - issuedAt) / 5);
  return expiresAt - now <= margin;
}

/**
 * Whether a failed refresh means the session is genuinely gone.
 *
 * Only PocketBase answering 401 counts. The backend sits behind Cloudflare,
 * whose challenge, firewall and gateway pages arrive as 403, 404 or 5xx
 * without PocketBase's JSON body; treating those as a dead session signed
 * people out of perfectly valid accounts. Aborts, offline errors and server
 * faults are transient too: throwing away a valid token over a blip is far
 * worse than trusting it a little longer.
 *
 * @param error - Whatever `authRefresh` threw.
 */
export function isSessionRejected(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { status, isAbort, response } = error as {
    status?: number;
    isAbort?: boolean;
    response?: { status?: unknown } | null;
  };
  if (isAbort || status !== 401) return false;
  // PocketBase echoes the status in its JSON error body; a proxy page does not.
  return response?.status === 401;
}
