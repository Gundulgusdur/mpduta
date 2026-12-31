import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/admin/auth";
import {
  changeOwnPasswordAction,
  createAdminAction,
  resetAdminPasswordAction,
  toggleAdminActiveAction,
  updateAdminRoleAction,
} from "@/lib/admin/account-actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminCard } from "@/components/admin/card";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { fieldInputCls, fieldLabelCls, fieldSelectCls } from "@/components/admin/form-fields";
import {
  AdminTableShell,
  AdminTable,
  AdminTableHead,
  AdminTableBody,
  AdminTh,
  AdminTr,
  AdminTd,
} from "@/components/admin/table";

export const metadata: Metadata = { title: "Akun Admin" };

// Halaman kelola akun membaca DB — blocking render.
export const instant = false;

const PESAN: Record<string, string> = {
  "akun-dibuat": "Akun admin baru berhasil dibuat.",
  "role-diubah": "Role akun diperbarui.",
  "akun-aktif": "Akun diaktifkan kembali.",
  "akun-nonaktif": "Akun dinonaktifkan dan semua sesinya dicabut.",
  "password-direset": "Password akun direset dan semua sesinya dicabut.",
  "password-sendiri": "Password Anda berhasil diganti. Perangkat lain otomatis logout.",
};

const GALAT: Record<string, string> = {
  akses: "Hanya OWNER yang dapat mengelola akun admin.",
  username: "Username harus 3–32 karakter: huruf kecil, angka, titik, garis bawah, atau strip.",
  nama: "Nama wajib diisi.",
  "password-lemah": "Password minimal 10 karakter.",
  "username-pakai": "Username sudah dipakai akun lain.",
  "password-kosong": "Isi password lama dan password baru.",
  "password-beda": "Konfirmasi password baru tidak sama.",
  "password-sama": "Password baru harus berbeda dari password lama.",
  "password-lama": "Password lama salah.",
  "diri-sendiri": "Anda tidak bisa menonaktifkan atau menurunkan role akun sendiri.",
  "owner-terakhir": "Minimal harus ada satu akun OWNER yang aktif.",
  "reset-diri": "Gunakan formulir Ganti Password Saya untuk akun sendiri.",
  akun: "Akun tidak ditemukan.",
};

interface Props {
  searchParams: Promise<{ pesan?: string; galat?: string }>;
}

function fmtDate(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

const inputSmCls =
  "h-8 rounded-lg border border-neutral-200 bg-white px-2 text-xs text-neutral-800 outline-none focus:border-shopee";

export default async function AdminAkunPage({ searchParams }: Props) {
  const session = await requireOwner();
  const { pesan, galat } = await searchParams;

  let admins: {
    id: string;
    username: string;
    name: string;
    role: "OWNER" | "ADMIN";
    isActive: boolean;
    lastLoginAt: Date | null;
    createdAt: Date;
  }[] = [];
  let logs: {
    id: string;
    at: Date;
    username: string;
    ipHash: string;
    result: string;
    userAgent: string | null;
  }[] = [];

  try {
    const [users, loginLogs] = await Promise.all([
      prisma.adminUser.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          username: true,
          name: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
      prisma.adminLoginLog.findMany({
        orderBy: { at: "desc" },
        take: 15,
        select: { id: true, at: true, username: true, ipHash: true, result: true, userAgent: true },
      }),
    ]);
    admins = users;
    logs = loginLogs;
  } catch {
    // DB belum siap — tampilkan kosong
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Akun Admin"
        description="Kelola akun yang bisa masuk ke panel admin, ganti password, dan pantau riwayat login."
      />

      {pesan ? <AdminBanner tone="success">{PESAN[pesan] ?? pesan}</AdminBanner> : null}
      {galat ? <AdminBanner tone="error">{GALAT[galat] ?? "Permintaan tidak valid."}</AdminBanner> : null}

      <AdminCard
        padded={false}
        header={{
          title: "Daftar Akun",
          description: "Hanya akun aktif dengan password benar yang dapat masuk. Menonaktifkan akun langsung mencabut sesinya.",
        }}
      >
        <AdminTableShell className="rounded-none border-0 border-t border-neutral-100">
          <AdminTable minWidth={860}>
            <AdminTableHead>
              <AdminTr>
                <AdminTh>Akun</AdminTh>
                <AdminTh>Role</AdminTh>
                <AdminTh>Status</AdminTh>
                <AdminTh>Login terakhir</AdminTh>
                <AdminTh align="right">Aksi</AdminTh>
              </AdminTr>
            </AdminTableHead>
            <AdminTableBody>
              {admins.map((a) => {
                const isSelf = a.id === session.userId;
                return (
                  <AdminTr key={a.id}>
                    <AdminTd>
                      <p className="font-semibold text-neutral-900">
                        {a.name}
                        {isSelf ? (
                          <span className="ml-1.5 text-[11px] font-medium text-shopee">(Anda)</span>
                        ) : null}
                      </p>
                      <p className="font-mono text-[11px] text-neutral-500">@{a.username}</p>
                    </AdminTd>
                    <AdminTd>
                      {isSelf ? (
                        <Badge variant="default">OWNER</Badge>
                      ) : (
                        <form action={updateAdminRoleAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="id" value={a.id} />
                          <select
                            name="role"
                            defaultValue={a.role}
                            aria-label={`Role ${a.username}`}
                            className={inputSmCls}
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="OWNER">OWNER</option>
                          </select>
                          <SubmitButton variant="outline" size="xs" pendingText="…">
                            Ubah
                          </SubmitButton>
                        </form>
                      )}
                    </AdminTd>
                    <AdminTd>
                      {a.isActive ? (
                        <Badge variant="success">Aktif</Badge>
                      ) : (
                        <Badge variant="danger">Nonaktif</Badge>
                      )}
                    </AdminTd>
                    <AdminTd className="text-xs text-neutral-500">{fmtDate(a.lastLoginAt)}</AdminTd>
                    <AdminTd>
                      {isSelf ? (
                        <span className="block text-right text-[11px] text-neutral-400">
                          Kelola lewat formulir di bawah
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <form action={resetAdminPasswordAction} className="flex items-center gap-1">
                            <input type="hidden" name="id" value={a.id} />
                            <input
                              name="password"
                              type="password"
                              minLength={10}
                              required
                              autoComplete="new-password"
                              placeholder="Password baru (min. 10)"
                              aria-label={`Password baru untuk ${a.username}`}
                              className={`${inputSmCls} w-40`}
                            />
                            <SubmitButton
                              variant="outline"
                              size="xs"
                              pendingText="…"
                              confirm={`Reset password akun ${a.username}? Semua sesi akun ini akan logout.`}
                            >
                              Reset
                            </SubmitButton>
                          </form>
                          <form action={toggleAdminActiveAction}>
                            <input type="hidden" name="id" value={a.id} />
                            <input type="hidden" name="active" value={a.isActive ? "0" : "1"} />
                            <SubmitButton
                              variant={a.isActive ? "danger" : "outline"}
                              size="xs"
                              pendingText="…"
                              confirm={
                                a.isActive
                                  ? `Nonaktifkan akun ${a.username}? Sesi yang sedang aktif langsung dicabut.`
                                  : `Aktifkan kembali akun ${a.username}?`
                              }
                            >
                              {a.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </SubmitButton>
                          </form>
                        </div>
                      )}
                    </AdminTd>
                  </AdminTr>
                );
              })}
              {admins.length === 0 ? (
                <AdminTr>
                  <AdminTd colSpan={5} className="py-8 text-center text-xs text-neutral-400">
                    Belum ada akun admin.
                  </AdminTd>
                </AdminTr>
              ) : null}
            </AdminTableBody>
          </AdminTable>
        </AdminTableShell>
      </AdminCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCard
          header={{
            title: "Tambah Akun Admin",
            description: "Akun baru langsung aktif dan bisa login dengan username + password ini.",
          }}
        >
          <form action={createAdminAction} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={fieldLabelCls} htmlFor="new-username">
                  Username
                </label>
                <input
                  id="new-username"
                  name="username"
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[a-z0-9._-]{3,32}"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="mis. staff-toko"
                  className={fieldInputCls}
                />
              </div>
              <div>
                <label className={fieldLabelCls} htmlFor="new-name">
                  Nama
                </label>
                <input
                  id="new-name"
                  name="name"
                  required
                  placeholder="mis. Admin Gudang"
                  className={fieldInputCls}
                />
              </div>
              <div>
                <label className={fieldLabelCls} htmlFor="new-role">
                  Role
                </label>
                <select id="new-role" name="role" defaultValue="ADMIN" className={fieldSelectCls}>
                  <option value="ADMIN">ADMIN — semua menu kecuali kelola akun</option>
                  <option value="OWNER">OWNER — bisa mengelola akun admin</option>
                </select>
              </div>
              <div>
                <label className={fieldLabelCls} htmlFor="new-password">
                  Password
                </label>
                <input
                  id="new-password"
                  name="password"
                  type="password"
                  required
                  minLength={10}
                  autoComplete="new-password"
                  placeholder="Min. 10 karakter"
                  className={fieldInputCls}
                />
              </div>
            </div>
            <SubmitButton pendingText="Membuat akun…" size="sm">
              <AdminIcon name="plus" className="h-3.5 w-3.5" />
              Tambah Akun
            </SubmitButton>
          </form>
        </AdminCard>

        <AdminCard
          header={{
            title: "Ganti Password Saya",
            description: `Masuk sebagai @${session.username}. Setelah diganti, sesi di perangkat lain otomatis berakhir.`,
          }}
        >
          <form action={changeOwnPasswordAction} className="space-y-3">
            <div>
              <label className={fieldLabelCls} htmlFor="current-password">
                Password lama
              </label>
              <input
                id="current-password"
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                className={fieldInputCls}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={fieldLabelCls} htmlFor="new-own-password">
                  Password baru
                </label>
                <input
                  id="new-own-password"
                  name="newPassword"
                  type="password"
                  required
                  minLength={10}
                  autoComplete="new-password"
                  placeholder="Min. 10 karakter"
                  className={fieldInputCls}
                />
              </div>
              <div>
                <label className={fieldLabelCls} htmlFor="confirm-password">
                  Ulangi password baru
                </label>
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={10}
                  autoComplete="new-password"
                  className={fieldInputCls}
                />
              </div>
            </div>
            <SubmitButton pendingText="Menyimpan password…" size="sm">
              Simpan Password Baru
            </SubmitButton>
          </form>
        </AdminCard>
      </div>

      <AdminCard
        padded={false}
        header={{
          title: "Riwayat Login",
          description: "15 percobaan login terakhir. IP disimpan dalam bentuk hash (tidak pernah disimpan mentah).",
        }}
      >
        <AdminTableShell className="rounded-none border-0 border-t border-neutral-100">
          <AdminTable minWidth={640}>
            <AdminTableHead>
              <AdminTr>
                <AdminTh>Waktu</AdminTh>
                <AdminTh>Username</AdminTh>
                <AdminTh>Hasil</AdminTh>
                <AdminTh>IP (hash)</AdminTh>
              </AdminTr>
            </AdminTableHead>
            <AdminTableBody>
              {logs.map((l) => (
                <AdminTr key={l.id}>
                  <AdminTd className="whitespace-nowrap text-xs text-neutral-500">{fmtDate(l.at)}</AdminTd>
                  <AdminTd className="font-mono text-xs text-neutral-700">@{l.username || "—"}</AdminTd>
                  <AdminTd>
                    {l.result === "SUCCESS" ? (
                      <Badge variant="success">Berhasil</Badge>
                    ) : l.result === "LOCKED" ? (
                      <Badge variant="warning">Diblokir</Badge>
                    ) : (
                      <Badge variant="danger">Gagal</Badge>
                    )}
                  </AdminTd>
                  <AdminTd className="font-mono text-[11px] text-neutral-400">{l.ipHash.slice(0, 12)}…</AdminTd>
                </AdminTr>
              ))}
              {logs.length === 0 ? (
                <AdminTr>
                  <AdminTd colSpan={4} className="py-8 text-center text-xs text-neutral-400">
                    Belum ada riwayat login.
                  </AdminTd>
                </AdminTr>
              ) : null}
            </AdminTableBody>
          </AdminTable>
        </AdminTableShell>
      </AdminCard>
    </div>
  );
}
