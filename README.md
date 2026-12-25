# Toko Brand Sablon — Website D2C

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

Format (contoh: `imports/katalog.example.csv`):

```
sku, external_ref, name, category, description, base_price, unit_label,
is_pre_order, lead_time_days, stock, variant_sku, variant_name, variant_stock,
variant_price_override, tier_min_qty, tier_price_per_unit, image_url
```

- Satu baris = satu varian (atau produk tanpa varian); produk dikelompokkan per `sku`.
- Baris dengan `variant_sku` mengisi varian + tier harga; stok produk = rollup varian.
- Bundling terpisah: `imports/bundles.example.csv`.
- Via UI: **/admin/impor** (pilih file CSV → Impor).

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
