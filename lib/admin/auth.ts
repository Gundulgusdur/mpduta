import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";

/**
 * Auth admin sederhana: satu password (ADMIN_PASSWORD) → cookie sesi bertanda
 * tangan HMAC-SHA256 (ADMIN_SESSION_SECRET), berlaku 7 hari.
 * Semua halaman /admin/* memanggil requireAdmin(); API sensitif memanggil isAdmin().
 */

export const ADMIN_COOKIE_NAME = "dsc_admin_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function secrets(): { password: string; secret: string } {
  const password = process.env.ADMIN_PASSWORD ?? "";
  const secret = process.env.ADMIN_SESSION_SECRET ?? "";
  if (!password || !secret) {
    throw new Error(
      "ADMIN_PASSWORD / ADMIN_SESSION_SECRET belum diisi di .env — panel admin dinonaktifkan.",
    );
  }
  return { password, secret };
}

function sign(exp: number, secret: string): string {
  return createHmac("sha256", secret).update(`dsc-admin-session:${exp}`).digest("hex");
}

export function createSessionToken(): { token: string; maxAge: number } {
  const { secret } = secrets();
  const exp = Date.now() + SESSION_TTL_MS;
  return { token: `${exp}.${sign(exp, secret)}`, maxAge: Math.floor(SESSION_TTL_MS / 1000) };
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const [expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!expRaw || !sig || !Number.isFinite(exp) || exp < Date.now()) return false;
  const { secret } = secrets();
  const expected = Buffer.from(sign(exp, secret));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function verifyAdminPassword(input: string): boolean {
  const { password } = secrets();
  const a = Buffer.from(input);
  const b = Buffer.from(password);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sesi valid? (untuk halaman & API — tanpa redirect) */
export async function isAdmin(): Promise<boolean> {
  try {
    // Sesi membandingkan waktu sekarang vs kedaluwarsa token — harus dievaluasi
    // per-request, bukan saat prerender (cacheComponents menuntut `await io()`).
    await io();
    const store = await cookies();
    return verifySessionToken(store.get(ADMIN_COOKIE_NAME)?.value);
  } catch {
    // env belum siap — anggap belum login
    return false;
  }
}

/** Guard halaman admin: redirect ke login bila sesi tidak valid. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** Rate limit login sederhana (in-memory, per proses): 8 percobaan / 15 menit / IP. */
const attempts = new Map<string, { count: number; resetAt: number }>();

export async function checkLoginRateLimit(): Promise<boolean> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "lokal";
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 8;
}
