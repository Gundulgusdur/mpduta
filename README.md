# Duta Sablon Cup — Website D2C

Website toko untuk brand **sablon cup plastik & packaging** (D2C, satu brand).
Spesifikasi lengkap: [`prd_toko_brand.md`](./prd_toko_brand.md) (v2.1).

## Stack

| Lapisan | Teknologi |
| :-- | :-- |
| Framework | Next.js 16 (App Router, full-stack) + React 19 + TypeScript |
| UI | Tailwind CSS v4 + komponen shadcn-style (`components/ui`) |
| Database | PostgreSQL (Supabase — project mandiri toko) + Prisma ORM |
| Hosting | Vercel (app + cron) |
| Pembayaran | Midtrans (QRIS / VA / e-wallet) — sprint checkout |
| Ongkir | RajaOngkir / agregator kurir — sprint checkout |

## Prinsip Arsitektur (PRD v2.1)

- **Mandiri dari ERP** — ERP (Vercel + Supabase) tetap master produk & stok, tetapi pertukaran data lewat **berkas**: katalog diimpor CSV/Excel (`/admin/impor`), pesanan diekspor CSV (`/api/export/orders`). Join key = **SKU** + `external_ref`.
- **Tier harga per kuantitas & bundling** = konsep toko (tabel `price_tiers`, `bundles`).
- **Tanpa escrow** — kepercayaan via garansi retur (masa klaim 3×24 jam), ulasan terverifikasi, status pesanan transparan.
- **Komunikasi via WhatsApp** — tombol WA prefill di PDP; desain/logo disepakati pasca-order.

## Menjalankan Lokal

```bash
# 1. Dependensi
npm install

# 2. Environment — salin & isi kredensial (min. DATABASE_URL/DIRECT_URL Supabase)
Copy-Item .env.example .env   # (sudah ada .env default lokal)

# 3. Database (butuh Postgres/Supabase — bisa dipakai langsung tanpa DB untuk lihat UI)
npm run db:push               # buat skema dari prisma/schema.prisma
npm run db:seed               # data demo (produk, varian, tier, bundling, pesanan)

# 4. Dev server
npm run dev                   # http://localhost:3000
```

> Halaman storefront/admin tetap tampil tanpa DB (menampilkan petunjuk), tetapi data
> butuh `db:push` + seed/impor.

## Skrip Penting

| Perintah | Fungsi |
| :-- | :-- |
| `npm run db:push` | Sinkronkan skema Prisma ke database |
| `npm run db:seed` | Isi data demo |
| `npm run db:studio` | Prisma Studio (explorer data) |
| `npm run import:catalog -- imports/katalog.csv [imports/bundles.csv]` | Impor katalog via CLI |
| `npm run build` | Build produksi |

## Impor Katalog dari ERP

Format (contoh: `imports/katalog.example.csv` — juga tersedia untuk unduh di
**/admin/impor** lewat tombol "Unduh Contoh Katalog", salinannya di `public/contoh/`):

```
sku, external_ref, name, category, description, base_price, unit_label,
is_pre_order, lead_time_days, stock, variant_sku, variant_name, variant_stock,
variant_price_override, tier_min_qty, tier_price_per_unit, image_url
```

- Satu baris = satu varian (atau produk tanpa varian); produk dikelompokkan per `sku`.
- Baris dengan `variant_sku` mengisi varian + tier harga; stok produk = rollup varian.
- Bundling terpisah: `imports/bundles.example.csv`.
- Format **.csv maupun .xlsx/.xls** didukung (SheetJS) — via UI **/admin/impor**
  atau CLI `npm run import:catalog -- imports/katalog.csv`.
- Kolom wajib katalog: `sku`, `name`, `base_price`.

## Upload & Duplikat Produk (Panel Admin)

- **/admin/produk/tambah** — satu langkah: info dasar, harga, varian, tier grosir
  (preset 12/24/50/100), dan foto (upload file langsung atau URL).
- **Upload foto & logo langsung** — file dipilih di form produk/logo, dikompres
  otomatis (WebP, maks. 1600 px) dengan `sharp`, lalu disimpan di tabel `Media`
  database dan disajikan lewat `/api/media/<id>`. Tanpa token layanan eksternal;
  berlaku di lokal maupun Vercel. Input URL tetap tersedia sebagai alternatif.
- **Duplikat produk** — tombol di daftar produk & halaman edit: menyalin produk +
  varian + tier + foto; salinan lahir tersembunyi dari toko sampai dilengkapi.

## Foto Produk (alur studio)

- **Gaya**: foto studio **latar putih, rasio 1:1**, pencahayaan merata — semua
  produk seragam; kartu & galeri memakai `aspect-square` sehingga tanpa crop aneh.
- **Penamaan file** ramah SEO: `cup-240ml-putih-sablon.webp` (bukan `IMG_1234.jpg`);
  varian warna berbeda = foto per varian.
- **Upload**: /admin/produk/[id] → *Upload foto* (maks. 6 file @5 MB, otomatis
  dikompres WebP ≤1600 px ke tabel `Media`). Kolom **Foto** di daftar produk
  menampilkan badge jumlah foto / `Belum` sebagai checklist mana yang belum difoto.
- **Placeholder**: produk tanpa foto menampilkan `PhotoPlaceholder`
  (`components/product/photo-placeholder.tsx`) bergaya studio di kartu, PDP,
  keranjang, dan checkout — bukan gambar acak.

## Panel Admin — Primitif Bersama

Standarisasi ala WooCommerce: seluruh halaman `/admin` memakai primitif di
`components/admin/` sebagai **satu sumber kebenaran** — jangan menulis ulang
kelas kartu/input/tombol di dalam halaman:

| Primitif | Fungsi |
| :-- | :-- |
| `AdminCard` | Kartu section — polos atau ber-`header` (`title`/`description`/`actions`); `padded={false}` untuk list flush |
| `AdminPageHeader` · `AdminBanner` · `AdminTabs` · `AdminPagination` | Chrome & navigasi halaman |
| `fieldInputCls` · `fieldSelectCls` · `fieldTextareaCls` · `fieldLabelCls` · `AdminField` | Field form seragam |
| `AdminButtonLink` (`xs`/`sm`/`md`; primary/outline/ghost/danger) · `SubmitButton` | Tombol & link-button |
| `AdminTableShell` · `AdminTable` · `AdminTableHead/Body` · `AdminTh` · `AdminTr` · `AdminTd` | Kit tabel list (prop `minWidth`) |
| `AdminEmptyState` | Empty state seragam (judul + deskripsi + aksi) |
| `toolbarCls` · `AdminSearchInput` · `toolbarSubmitCls` · `toolbarResetCls` | Toolbar filter list |
| `AdminBarChart` · `AdminProgressList` | Grafik dashboard (bar vertikal) & laporan (bar progres) |
| `AdminActionBar` | Bilah aksi sticky di dasar form panjang |
| `StatCard` · `OrderStatusBadge` · `AdminIcon` | Kartu KPI, badge status, ikon |

Konvensi: root halaman `space-y-4`; banner tanpa margin manual; search toolbar
lebar `w-56`; tombol aksi baris tabel `size="xs"`.

## Akun Admin & Keamanan Login

- **Multi-akun** di tabel `AdminUser` (role `OWNER` / `ADMIN`, password hash scrypt).
  Akun OWNER pertama dibuat otomatis dari env `ADMIN_USERNAME` (default `admin`) +
  `ADMIN_PASSWORD` saat tabel masih kosong — setelah itu kelola dari **/admin/akun**
  (tambah akun, ubah role, reset password, aktif/nonaktif — khusus OWNER).
- **Ganti password sendiri** di /admin/akun; menaikkan `sessionVersion` sehingga
  semua sesi lain otomatis berakhir.
- **Sesi** cookie `dsc_admin_session` (HMAC, `httpOnly`, `Secure` di production,
  `SameSite=Lax`) berlaku **24 jam sliding** — `proxy.ts` menyegarkan cookie saat
  sisa umur < 12 jam. Setiap request memverifikasi ulang ke DB (akun aktif +
  `sessionVersion`), jadi menonaktifkan akun langsung mencabut aksesnya.
- **Anti brute-force** (persisten di DB `LoginThrottle`, bekerja lintas instance
  Vercel): maks. 5 gagal / 15 menit per akun → terkunci 15 menit; maks. 10
  percobaan / 15 menit per IP; blokir berulang naik eksponensial (maks. 24 jam).
  Semua percobaan tercatat di `AdminLoginLog` (IP di-hash, tampil di /admin/akun).
- Header keamanan (`next.config.ts`): HSTS, `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`; `/admin/*` & `/api/admin/*` diberi
  `X-Robots-Tag: noindex` + `Cache-Control: no-store`.

## Pembayaran (Menunggu Approval Midtrans)

Selama Midtrans production belum aktif (`MIDTRANS_IS_PRODUCTION` bukan `true`):

- Transfer bank **0%** menjadi jalur pembayaran utama (halaman sukses & Pesanan Saya);
  tombol "Bayar Online" tetap ada untuk uji sandbox.
- **Biaya Penanganan (fee gateway) dinolkan otomatis** — berlaku lagi saat production aktif.
- Checklist aktivasi lengkap: **/admin/pengaturan** → "Checklist Aktivasi Midtrans"
  (ganti production key + `MIDTRANS_IS_PRODUCTION=true` + daftar webhook + redeploy).

## Struktur Proyek

```
app/
  page.tsx                  # Beranda: hero, kategori, grid produk
  produk/[slug]/            # PDP: galeri, varian, tier harga, BuyBox, WA
  keranjang/  checkout/  pesanan/
  admin/                    # layout admin + dashboard, impor, pesanan
  api/import/               # POST impor CSV (dipanggil panel admin)
  api/webhooks/midtrans/    # webhook pembayaran (idempotent)
  api/cron/                 # Vercel Cron: kedaluwarsa bayar 24 jam + auto-selesai klaim
  api/export/orders/        # CSV pesanan untuk ERP
components/                 # ui primitives, site header/footer, buy-box, import-form
lib/                        # prisma client, format (IDR/slug/WA), import CSV
prisma/schema.prisma        # seluruh model (katalog, pesanan, klaim, voucher, ...)
prisma/seed.ts              # data demo
scripts/import-catalog.ts   # CLI impor
imports/*.example.csv       # template file ERP
vercel.json                 # jadwal cron (tiap jam)
```

## Deploy (Vercel)

1. Import repo ke Vercel → deteksi Next.js otomatis.
2. Set env dari `.env.example` (DATABASE_URL, DIRECT_URL, MIDTRANS_*, CRON_SECRET, dst).
3. Cron `/api/cron` terjadwal tiap jam via `vercel.json` — samakan secret dengan `CRON_SECRET`.
4. Jalankan `npm run db:push` (atau `prisma migrate deploy`) terhadap Supabase dari mesin/CI mana pun.

## Roadmap Sprint (PRD §10)

- [x] Fondasi: skema Prisma, utility impor/ekspor CSV, skeleton storefront + admin
- [ ] Sprint 2: katalog & PDP penuh (galeri, filter, pencarian)
- [ ] Sprint 3: keranjang + checkout + Midtrans + RajaOngkir (hitung ongkir, buat pesanan, bayar)
- [ ] Sprint 4: Pesanan Saya (lookup via WA), tracking resi, ekspor pesanan
- [ ] Sprint 5: klaim/refund + ulasan terverifikasi
- [ ] Sprint 6: panel admin lengkap (komplain, voucher, laporan), notifikasi
- [ ] Sprint 7: polish — SEO, LCP < 2,5s, PWA install, autentikasi admin + 2FA
