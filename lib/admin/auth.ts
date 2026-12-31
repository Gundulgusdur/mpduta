import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_COOKIE_NAME,
  SESSION_TTL_MS,
  parseSessionToken,
  signSessionToken,
} from "@/lib/admin/session-token";

/**
 * Auth admin berbasis akun (tabel AdminUser) + sesi cookie HMAC 24 jam sliding.
 * - Password di-hash scrypt + salt per-user.
 * - Sesi memuat userId + sessionVersion; dicek ke DB setiap request sehingga
 *   menonaktifkan akun / reset password langsung membatalkan cookie lama.
 * - Rate limit login disimpan di DB (LoginThrottle) agar bekerja lintas
 *   instance serverless (Vercel).
 */

export { ADMIN_COOKIE_NAME } from "@/lib/admin/session-token";

export type AdminRole = "OWNER" | "ADMIN";

export interface AdminSession {
  userId: string;
  username: string;
  name: string;
  role: AdminRole;
  sessionVersion: number;
}

// ─── Password hashing (scrypt) ──────────────────────────────────────────────

const SCRYPT_KEYLEN = 64;
/** Hash tiruan untuk menyamakan waktu respons saat username tidak ditemukan. */
const DUMMY_HASH = `scrypt$${"00".repeat(16)}$${"00".repeat(SCRYPT_KEYLEN)}`;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  try {
    const salt = Buffer.from(parts[1], "hex");
    const expected = Buffer.from(parts[2], "hex");
    if (expected.length === 0) return false;
    const given = scryptSync(password, salt, expected.length);
    return given.length === expected.length && timingSafeEqual(given, expected);
  } catch {
    return false;
  }
}

// ─── Bootstrap akun awal dari env ───────────────────────────────────────────

/**
 * Bila tabel AdminUser masih kosong, buat akun OWNER pertama dari
 * ADMIN_USERNAME (default "admin") + ADMIN_PASSWORD. Password lama tetap
 * berlaku; setelah itu akun dikelola dari /admin/akun.
 */
export async function ensureBootstrapAdmin(): Promise<void> {
  const existing = await prisma.adminUser.count();
  if (existing > 0) return;
  const username = (process.env.ADMIN_USERNAME ?? "admin").trim().toLowerCase() || "admin";
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) {
    throw new Error("ADMIN_PASSWORD belum diisi — tidak bisa membuat akun admin pertama.");
  }
  try {
    await prisma.adminUser.create({
      data: {
        username,
        name: "Pemilik Toko",
        passwordHash: hashPassword(password),
        role: "OWNER",
      },
    });
  } catch {
    // balapan dua request bootstrap — akun sudah dibuat request lain
  }
}

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  name: string;
  role: AdminRole;
  sessionVersion: number;
}

/**
 * Verifikasi username + password. Selalu menjalankan scrypt (termasuk saat
 * user tidak ada / nonaktif) agar waktu respons tidak membocorkan akun.
 */
export async function authenticateAdmin(
  rawUsername: string,
  password: string,
): Promise<AuthenticatedAdmin | null> {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !password) return null;
  let user: {
    id: string;
    username: string;
    name: string;
    role: AdminRole;
    passwordHash: string;
    isActive: boolean;
    sessionVersion: number;
  } | null = null;
  try {
    user = await prisma.adminUser.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        passwordHash: true,
        isActive: true,
        sessionVersion: true,
      },
    });
  } catch {
    user = null;
  }
  const hash = user && user.isActive ? user.passwordHash : DUMMY_HASH;
  const ok = verifyPasswordHash(password, hash);
  if (!user || !user.isActive || !ok) return null;
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
}

// ─── Sesi ───────────────────────────────────────────────────────────────────

export function createSessionToken(userId: string, sessionVersion: number): {
  token: string;
  maxAge: number;
} {
  const exp = Date.now() + SESSION_TTL_MS;
  const token = signSessionToken({ userId, sv: sessionVersion, exp });
  if (!token) {
    throw new Error("ADMIN_SESSION_SECRET belum diisi di .env — sesi admin tidak bisa dibuat.");
  }
  return { token, maxAge: Math.floor(SESSION_TTL_MS / 1000) };
}

/** Sesi admin aktif (diverifikasi ke DB). Null bila belum/tidak valid. */
export async function getAdminSession(): Promise<AdminSession | null> {
  try {
    // Sesi membandingkan waktu sekarang vs kedaluwarsa token — harus dievaluasi
    // per-request, bukan saat prerender (cacheComponents menuntut `await io()`).
    await io();
    const store = await cookies();
    const payload = parseSessionToken(store.get(ADMIN_COOKIE_NAME)?.value);
    if (!payload) return null;
    const user = await prisma.adminUser.findUnique({
      where: { id: payload.userId },
      select: { id: true, username: true, name: true, role: true, isActive: true, sessionVersion: true },
    });
    if (!user || !user.isActive || user.sessionVersion !== payload.sv) return null;
    return {
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      sessionVersion: user.sessionVersion,
    };
  } catch {
    // env/DB belum siap — anggap belum login (fail closed)
    return null;
  }
}

/** Sesi valid? (untuk halaman & API — tanpa redirect) */
export async function isAdmin(): Promise<boolean> {
  return (await getAdminSession()) !== null;
}

/** Guard halaman admin: redirect ke login bila sesi tidak valid. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** Guard halaman khusus OWNER; selain OWNER dialihkan ke dashboard. */
export async function requireOwner(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "OWNER") redirect("/admin");
  return session;
}

// ─── Rate limit login & log audit (DB) ──────────────────────────────────────

const WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 10;
const USER_LIMIT = 5;
const BLOCK_BASE_MS = 15 * 60 * 1000;
const BLOCK_MAX_MS = 24 * 60 * 60 * 1000;

export function getSecretOrFallback(): string {
  return process.env.ADMIN_SESSION_SECRET ?? "";
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "lokal";
}

/** Hash IP dengan HMAC — IP mentah tidak pernah disimpan di DB/log. */
export function hashIp(ip: string): string {
  const secret = getSecretOrFallback();
  if (secret) {
    return createHmac("sha256", secret).update(`dsc-admin-ip:${ip}`).digest("hex").slice(0, 32);
  }
  return createHash("sha256").update(`dsc-admin-ip:${ip}`).digest("hex").slice(0, 32);
}

export interface LoginLogInput {
  username: string;
  ipHash: string;
  result: "SUCCESS" | "FAILED" | "LOCKED";
  userId?: string | null;
}

export async function logAdminLogin(input: LoginLogInput): Promise<void> {
  try {
    const h = await headers();
    const ua = h.get("user-agent")?.slice(0, 300) ?? null;
    await prisma.adminLoginLog.create({
      data: {
        username: input.username.slice(0, 80),
        ipHash: input.ipHash,
        userAgent: ua,
        result: input.result,
        userId: input.userId ?? null,
      },
    });
  } catch {
    // logging tidak boleh menggagalkan login
  }
}

function userThrottleKey(username: string): string {
  return `user:${username.trim().toLowerCase()}`;
}

function ipThrottleKey(ipHash: string): string {
  return `ip:${ipHash}`;
}

/** Cek apakah IP atau username sedang diblokir. */
export async function checkLoginGate(
  username: string,
  ipHash: string,
): Promise<{ blocked: boolean; retryMinutes: number }> {
  const now = new Date();
  try {
    const rows = await prisma.loginThrottle.findMany({
      where: { key: { in: [ipThrottleKey(ipHash), userThrottleKey(username)] } },
      select: { blockedUntil: true },
    });
    let latest = 0;
    for (const r of rows) {
      if (r.blockedUntil && r.blockedUntil.getTime() > latest) latest = r.blockedUntil.getTime();
    }
    if (latest > now.getTime()) {
      return { blocked: true, retryMinutes: Math.max(1, Math.ceil((latest - now.getTime()) / 60000)) };
    }
  } catch {
    // DB error — jangan blokir, tetapi tetap lanjut (kredensial tetap dicek)
  }
  return { blocked: false, retryMinutes: 0 };
}

async function bumpThrottle(
  key: string,
  limit: number,
): Promise<{ blocked: boolean; retryMinutes: number }> {
  const now = new Date();
  try {
    const entry = await prisma.loginThrottle.findUnique({ where: { key } });
    const expired = entry?.blockedUntil ? entry.blockedUntil.getTime() <= now.getTime() : false;
    if (!entry || now.getTime() - entry.windowStart.getTime() > WINDOW_MS || expired) {
      await prisma.loginThrottle.upsert({
        where: { key },
        create: { key, count: 1, windowStart: now },
        update: { count: 1, windowStart: now, blockedUntil: null },
      });
      return { blocked: false, retryMinutes: 0 };
    }
    const count = entry.count + 1;
    if (count >= limit) {
      const blocks = (entry.blocks ?? 0) + 1;
      const duration = Math.min(BLOCK_BASE_MS * 2 ** (blocks - 1), BLOCK_MAX_MS);
      const blockedUntil = new Date(now.getTime() + duration);
      await prisma.loginThrottle.update({
        where: { key },
        data: { count, blocks, blockedUntil },
      });
      return {
        blocked: true,
        retryMinutes: Math.max(1, Math.ceil((blockedUntil.getTime() - now.getTime()) / 60000)),
      };
    }
    await prisma.loginThrottle.update({ where: { key }, data: { count } });
    return { blocked: false, retryMinutes: 0 };
  } catch {
    return { blocked: false, retryMinutes: 0 };
  }
}

/** Catat satu kegagalan login (per akun & per IP). */
export async function recordLoginFailure(
  username: string,
  ipHash: string,
): Promise<{ blocked: boolean; retryMinutes: number }> {
  const results = await Promise.all([
    bumpThrottle(userThrottleKey(username), USER_LIMIT),
    bumpThrottle(ipThrottleKey(ipHash), IP_LIMIT),
  ]);
  const blocked = results.filter((r) => r.blocked).sort((a, b) => b.retryMinutes - a.retryMinutes)[0];
  return blocked ?? { blocked: false, retryMinutes: 0 };
}

/** Login sukses → reset counter akun & IP. */
export async function clearLoginFailures(username: string, ipHash: string): Promise<void> {
  try {
    await prisma.loginThrottle.deleteMany({
      where: { key: { in: [userThrottleKey(username), ipThrottleKey(ipHash)] } },
    });
  } catch {
    // abaikan
  }
}

/** Bersihkan baris throttle & log yang sudah tidak relevan (dipanggil cron). */
export async function cleanupAuthSecurityRows(): Promise<void> {
  const now = new Date();
  const throttleCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const logCutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  await prisma.loginThrottle
    .deleteMany({
      where: {
        windowStart: { lt: throttleCutoff },
        OR: [{ blockedUntil: null }, { blockedUntil: { lt: now } }],
      },
    })
    .catch(() => {});
  await prisma.adminLoginLog.deleteMany({ where: { at: { lt: logCutoff } } }).catch(() => {});
}
