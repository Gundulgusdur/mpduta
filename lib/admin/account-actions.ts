"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  getAdminSession,
  hashPassword,
  isAdmin,
  verifyPasswordHash,
} from "@/lib/admin/auth";

/**
 * Aksi kelola akun admin (/admin/akun).
 * - Semua aksi wajib sesi admin valid.
 * - Kelola akun lain (tambah / role / aktif / reset password) khusus OWNER.
 * - Ganti password sendiri boleh untuk semua admin; menaikkan sessionVersion
 *   sehingga sesi lain otomatis berakhir.
 */

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
const MIN_PASSWORD_LENGTH = 10;

function back(params: string): never {
  redirect(`/admin/akun?${params}`);
}

function parseUsername(raw: FormDataEntryValue | null): string {
  return String(raw ?? "").trim().toLowerCase();
}

async function countOtherActiveOwners(excludeId: string): Promise<number> {
  return prisma.adminUser.count({
    where: { role: "OWNER", isActive: true, id: { not: excludeId } },
  });
}

// ─── Ganti password sendiri ─────────────────────────────────────────────────

export async function changeOwnPasswordAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!current || !next) back("galat=password-kosong");
  if (next.length < MIN_PASSWORD_LENGTH) back("galat=password-lemah");
  if (next !== confirm) back("galat=password-beda");
  if (next === current) back("galat=password-sama");

  const user = await prisma.adminUser.findUnique({
    where: { id: session.userId },
    select: { id: true, passwordHash: true, sessionVersion: true },
  });
  if (!user) redirect("/admin/login");
  if (!verifyPasswordHash(current, user.passwordHash)) back("galat=password-lama");

  const nextSv = user.sessionVersion + 1;
  await prisma.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: hashPassword(next), sessionVersion: nextSv },
  });

  // Sesi perangkat ini tetap masuk dengan versi baru; perangkat lain logout.
  try {
    const { token, maxAge } = createSessionToken(user.id, nextSv);
    (await cookies()).set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
    });
  } catch {
    redirect("/admin/login");
  }

  revalidatePath("/admin/akun");
  back("pesan=password-sendiri");
}

// ─── Kelola akun (khusus OWNER) ─────────────────────────────────────────────

export async function createAdminAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "OWNER") back("galat=akses");

  const username = parseUsername(formData.get("username"));
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "ADMIN") === "OWNER" ? "OWNER" : "ADMIN";

  if (!USERNAME_RE.test(username)) back("galat=username");
  if (!name) back("galat=nama");
  if (password.length < MIN_PASSWORD_LENGTH) back("galat=password-lemah");

  const existing = await prisma.adminUser.findUnique({
    where: { username },
    select: { id: true },
  });
  if (existing) back("galat=username-pakai");

  await prisma.adminUser.create({
    data: { username, name, passwordHash: hashPassword(password), role },
  });

  revalidatePath("/admin/akun");
  back("pesan=akun-dibuat");
}

export async function updateAdminRoleAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "OWNER") back("galat=akses");

  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "") === "OWNER" ? "OWNER" : "ADMIN";
  if (!id) back("galat=akun");
  if (id === session.userId && role !== "OWNER") back("galat=diri-sendiri");

  const target = await prisma.adminUser.findUnique({
    where: { id },
    select: { id: true, role: true, isActive: true },
  });
  if (!target) back("galat=akun");

  if (target.role === "OWNER" && role === "ADMIN") {
    if (target.isActive && (await countOtherActiveOwners(id)) === 0) {
      back("galat=owner-terakhir");
    }
  }

  await prisma.adminUser.update({ where: { id }, data: { role } });
  revalidatePath("/admin/akun");
  back("pesan=role-diubah");
}

export async function toggleAdminActiveAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "OWNER") back("galat=akses");

  const id = String(formData.get("id") ?? "");
  const nextActive = String(formData.get("active") ?? "") === "1";
  if (!id) back("galat=akun");
  if (id === session.userId && !nextActive) back("galat=diri-sendiri");

  const target = await prisma.adminUser.findUnique({
    where: { id },
    select: { id: true, role: true, isActive: true, sessionVersion: true },
  });
  if (!target) back("galat=akun");

  if (!nextActive && target.role === "OWNER" && target.isActive) {
    if ((await countOtherActiveOwners(id)) === 0) back("galat=owner-terakhir");
  }

  await prisma.adminUser.update({
    where: { id },
    data: {
      isActive: nextActive,
      // Nonaktifkan = cabut semua sesi aktif akun tersebut.
      ...(nextActive ? {} : { sessionVersion: target.sessionVersion + 1 }),
    },
  });
  revalidatePath("/admin/akun");
  back(nextActive ? "pesan=akun-aktif" : "pesan=akun-nonaktif");
}

export async function resetAdminPasswordAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "OWNER") back("galat=akses");

  const id = String(formData.get("id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!id) back("galat=akun");
  if (id === session.userId) back("galat=reset-diri");
  if (password.length < MIN_PASSWORD_LENGTH) back("galat=password-lemah");

  const target = await prisma.adminUser.findUnique({
    where: { id },
    select: { id: true, sessionVersion: true },
  });
  if (!target) back("galat=akun");

  await prisma.adminUser.update({
    where: { id },
    data: {
      passwordHash: hashPassword(password),
      // Cabut semua sesi lama akun tersebut.
      sessionVersion: target.sessionVersion + 1,
    },
  });
  revalidatePath("/admin/akun");
  back("pesan=password-direset");
}

/** Dipakai untuk memastikan guard halaman (tidak diekspor sebagai aksi form). */
export async function ensureAdminStillValid(): Promise<boolean> {
  return isAdmin();
}
