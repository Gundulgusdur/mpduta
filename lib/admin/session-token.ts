import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Token sesi admin (murni crypto — aman diimpor dari proxy maupun server).
 * Format: `${userId}.${sessionVersion}.${exp}.${hmac}`.
 * HMAC-SHA256 atas `dsc-admin-session:${userId}:${sv}:${exp}` memakai
 * ADMIN_SESSION_SECRET. Perubahan sessionVersion di DB membatalkan token.
 */

export const ADMIN_COOKIE_NAME = "dsc_admin_session";
/** Umur sesi sliding: 24 jam sejak aktivitas terakhir. */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
/** Refresh cookie bila sisa umur < 12 jam (dipicu proxy.ts). */
export const SESSION_REFRESH_THRESHOLD_MS = 12 * 60 * 60 * 1000;

export interface SessionPayload {
  userId: string;
  sv: number;
  exp: number;
}

function secret(): string {
  return process.env.ADMIN_SESSION_SECRET ?? "";
}

function sign(userId: string, sv: number, exp: number, key: string): string {
  return createHmac("sha256", key)
    .update(`dsc-admin-session:${userId}:${sv}:${exp}`)
    .digest("hex");
}

export function signSessionToken(payload: SessionPayload): string | null {
  const key = secret();
  if (!key || !payload.userId) return null;
  const { userId, sv, exp } = payload;
  return `${userId}.${sv}.${exp}.${sign(userId, sv, exp, key)}`;
}

export function parseSessionToken(raw: string | undefined | null): SessionPayload | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [userId, svRaw, expRaw, sig] = parts;
  const sv = Number(svRaw);
  const exp = Number(expRaw);
  if (!userId || !sig || !Number.isFinite(sv) || !Number.isFinite(exp)) return null;
  if (exp < Date.now()) return null;
  const key = secret();
  if (!key) return null;
  const expected = Buffer.from(sign(userId, sv, exp, key));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { userId, sv, exp };
}
