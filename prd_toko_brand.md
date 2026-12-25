# Product Requirements Document (PRD): Toko Web Brand Sendiri — Sablon Cup Plastik & Packaging

| Atribut Dokumen | Detail |
| :--- | :--- |
| **Nama Proyek (Placeholder)** | [Nama Brand — ditentukan tim bisnis] |
| **Versi & Status** | v2.1 — Toko Brand Sendiri (D2C); **mandiri dari ERP** (katalog via impor manual, integrasi sync menyusul). Keputusan terkunci 25 Desember 2026. |
| **Tanggal Penyusunan** | 25 Desember 2026 |
| **Platform Target** | Web-based responsif (*mobile-first*) & Progressive Web App, host **Vercel** |
| **Model Bisnis** | D2C satu brand — produk kustom/semi-kustom (sablon cup plastik & packaging); tier harga per kuantitas, bundling, pre-order |
| **Integrasi Existing** | **ERP brand (Vercel + Supabase)** = master produk & stok; toko **mandiri** — katalog disuplai via **impor CSV/Excel berkala**, pesanan dikembalikan via ekspor (§7.2) |
| **Referensi Pola UI/UX** | Pola interaksi & arsitektur informasi ala Shopee (diadaptasi tanpa menyalin identitas merek) |
| **Asumsi Utama** | Pasar Indonesia; produk fisik dengan pengiriman kurir lokal; pembayaran digital via penyedia berizin (Midtrans); komunikasi desain via WhatsApp |

---

## 1. Ringkasan Eksekutif & Pernyataan Masalah

Brand menjual **sablon cup plastik & packaging** (kustom/semi-kustom untuk UMKM, acara/wedding, dan ritel) melalui WhatsApp dan Instagram. Model ini berhasil membangun relasi, namun terkendala:

1. **Tidak ada etalase profesional** — pembeli harus meminta katalog, daftar harga tier, dan ketersediaan satu per satu via chat; *closing* lambat dan rawan salah paham.
2. **Pesanan, desain, dan produksi tersebar** — konfirmasi desain/logo via chat WA tanpa status yang jelas; pembeli jarang follow-up.
3. **Tidak ada jejak kepercayaan** — brand yang belum dikenal sulit membangun keyakinan tanpa ulasan terverifikasi, kebijakan retur yang jelas, dan status pesanan yang transparan.

**Solusi Produk:** Toko web satu brand dengan antarmuka familier ala Shopee (mobile-first, PWA) yang: menampilkan **tier harga per kuantitas** & bundling secara transparan, menyediakan **tautan direct per produk** siap sebar ke WA/IG, memproses checkout (Midtrans: QRIS/VA/e-wallet) dengan ongkir otomatis, melacak resi otomatis, menegaskan **garansi retur + masa klaim**, serta menghubungkan pembeli ke brand lewat **tombol WhatsApp** (desain/logo disepakati pasca-order). Toko dibangun **mandiri dengan database Supabase sendiri**: katalog & stok disuplai dari ERP lewat **impor CSV/Excel berkala**, pesanan diekspor kembali ke ERP untuk fulfillment — integrasi real-time menyusul (§7.2).

> **Catatan v1.0 → v2.0:** PRD sebelumnya merancang *marketplace* multi-penjual dengan lapisan *escrow* (rekening bersama). Karena scope kini **satu brand**, mekanisme escrow, KYC penjual, halaman toko, chat in-app, dan panel sengketa multi-penjual **dugugurkan** — kepercayaan dibangun lewat kebijakan retur/garansi, ulasan *verified purchase*, dan status pesanan transparan. Detail di §12.
>
> **Catatan v2.0 → v2.1:** toko dipisah dari ERP — tidak lagi berbagi database; master produk & stok tetap di ERP namun sampai ke toko lewat **impor manual (CSV/Excel)** dan pesanan dikembalikan lewat **ekspor**. Kontrak pemetaan data didokumentasikan agar sync otomatis bisa menyusul tanpa membongkar skema.

---

## 2. Tujuan Produk & Metrik Keberhasilan (KPI)

Target angka merupakan **estimasi awal** untuk 3 bulan pertama pasca-rilis MVP dan perlu dikalibrasi setelah data pilot terkumpul.

| Kategori | Metrik (KPI) | Definisi | Target Awal |
| :--- | :--- | :--- | :--- |
| **Transaksi** | Konversi *Checkout* | Persentase sesi produk/tautan *direct* yang berhasil dibayar | 4%–8% (katalog) / 15%–25% (tautan *direct*) |
| **Operasional** | Waktu Konfirmasi Desain | Median waktu dari pesanan masuk hingga desain disepakati via WA (item kustom) | ≤ 24 jam |
| **Operasional** | Ketepatan Kirim (*On-Time Shipping*) | Persentase pesanan terkirim dalam lead time yang dijanjikan | ≥ 95% |
| **Kepercayaan** | Tingkat Klaim (*Claim Rate*) | Persentase pesanan terbayar yang mengajukan komplain | < 2% |
| **Kepercayaan** | Waktu Penyelesaian Klaim | Median waktu pengajuan bukti hingga keputusan brand | ≤ 3×24 jam kerja |
| **Retensi** | Pembelian Berulang | Pembeli bertransaksi minimal 2 kali dalam 60 hari | ≥ 25% |
| **Performa Web** | Kecepatan Muat (LCP) | Waktu muat konten utama di perangkat seluler (jaringan 4G) | < 2,5 detik |
| **Kepuasan** | Skor experience (CSAT) | Rating pengalaman transaksi pasca-pesanan selesai | ≥ 4,5 dari 5,0 |

---

## 3. Target Pengguna & Persona

| Persona | Profil & Kebiasaan | Masalah Utama (*Pain Points*) | Kebutuhan di Platform |
| :--- | :--- | :--- | :--- |
| **Pembeli Ritel / UMKM / Penyelenggara Acara** | Berbelanja via tautan IG/WA brand atau pencarian web; memesan cup sablon untuk event, kantor, atau usaha; terbiasa negosiasi via chat. | Bingung harga per kuantitas & minimum order; tidak tahu lead time produksi; ragu transfer duluan ke brand yang belum dikenal; sulit melacak pesanan & komplain. | Katalog + tier harga transparan, badge lead time/stok, garansi retur jelas, status pesanan & resi otomatis, tombol WA untuk negosiasi desain, ulasan terverifikasi. |
| **Pemilik Brand / Admin** | Mengelola produk & stok di **ERP** (Supabase), mengimpor katalog ke toko, memproses pesanan, konfirmasi desain via WA, mencetak label, menangani komplain. | Pesanan masuk tersebar (WA/DM); stok harus disinkron manual dua arah; komplain menumpuk tanpa bukti terstruktur. | Panel admin: **impor katalog CSV/Excel**, daftar pesanan + status desain/produksi + **ekspor pesanan** untuk ERP, bukti klaim (foto/video), voucher, laporan ringkas, indikator tanggal impor stok. |

---

## 4. Prinsip UI/UX: Familiaritas ala Shopee

Memanfaatkan *mental model* yang sudah terbentuk di benak pembeli Indonesia agar waktu belajar mendekati nol. **Secara legal & merek:** adopsi *pola tata letak, alur navigasi, dan konvensi interaksi*, **bukan** logo, nama, maskot, atau palet eksklusif milik Shopee. Identitas visual sendiri: dominasi **biru-teal terpercaya / hijau zamrud** dengan **aksen oranye/koral hangat** hanya pada tombol aksi utama (*Beli Sekarang*, badge diskon) — nuansa aman sekaligus akrab.

| Area Layar | Pola Familier (Referensi Shopee) | Adaptasi untuk Toko Brand Sablon |
| :--- | :--- | :--- |
| **Header & Navigasi Atas** | Kolom pencarian menonjol, ikon keranjang, menu akun. | Bar tipis *"Garansi Retur Jelas · Ongkir Otomatis"* + akses cepat *"Cek Status Pesanan"*. |
| **Beranda (*Homepage*)** | Banner promo, grid ikon kategori (8–10), daftar kartu produk (2 kolom HP / 5 kolom desktop). | Kategori: Cup Sablon, Packaging, Bundling/Paket, Pre-Order. Kartu produk menampilkan harga mulai per pcs (tier terendah) & badge stok/lead time. |
| **Kartu Produk** | Foto 1:1, judul 2 baris, harga tebal, badge diskon, rating, jumlah terjual, kota asal. | Harga tampil sebagai *"mulai RpX/pc"* (tier kuantitas terendah); badge estimasi kirim/produksi (mis. *"Produksi 3–5 hari"*). |
| **Halaman Detail Produk (PDP)** | Galeri geser, pilihan varian, ringkasan toko, tab deskripsi & ulasan; bilah bawah *sticky*: **Chat, Keranjang, Beli Sekarang**. | **Tabel tier harga per kuantitas** (12/24/50/100 pcs…) yang highlight otomatis saat qty berubah; panel ringkas *"Garansi: retur X hari jika rusak/kurang/salah"*; lead time pre-order; sticky bar: **Chat WhatsApp / Masukkan Keranjang / Beli Sekarang**. |
| **Mode Direct Link** | Tautan dari sosmed membuka halaman siap bayar. | *Single-Product Direct Checkout Link* per produk/varian: pra-isi varian & kuantitas, tanpa distraksi kompetitor — inti jualan via WA/IG. |
| **Keranjang & Checkout** | Blok alamat, pilihan kurir & ongkir, baris voucher, metode pembayaran bertingkat (QRIS/VA/E-Wallet), tombol **Buat Pesanan**. | Baris *"Biaya Penanganan"* (biaya payment gateway, ditanggung pembeli) transparan; ringkasan lead time produksi untuk item pre-order/kustom. |
| **Pesanan Saya** | Tab status horizontal: Belum Bayar → Diproses → Dikirim → Selesai → Dibatalkan → Pengembalian. | Tab tambahan **"Menunggu Konfirmasi Desain"** untuk item kustom; *countdown* batas bayar 24 jam & batas klaim 3×24 jam; tombol **Ajukan Komplain** aktif setelah paket diterima. |
| **Kontak & WhatsApp** | — | Tombol WA melayang (widget) di PDP/keranjang dengan *prefill* produk+varian; panduan halus: detail desain/logo dikirim via WA agar tercatat. |

---

## 5. Ruang Lingkup Fitur & Prioritisasi

**P0** (wajib MVP) · **P1** (fase penguatan) · **P2** (jangka panjang).

### 5.1 Katalog, Produk & Direct Link

| ID | Fitur | Deskripsi Singkat | Prioritas |
| :--- | :--- | :--- | :--- |
| F-01 | Katalog, Pencarian & Filter | Pencarian kata kunci (nama produk/SKU), filter kategori/harga, urutkan (Terbaru, Terlaris, Harga). Full-text search PostgreSQL (katalog satu brand — cukup tanpa mesin pencari terpisah). | P0 |
| F-02 | Halaman Produk: Varian, Tier Harga & Lead Time | Varian (ukuran/warna/bahan) dengan **tier harga per kuantitas** yang berhitung ulang otomatis; badge lead time untuk item pre-order/buat-order; foto & deskripsi dari hasil impor katalog ERP. | P0 |
| F-03 | Tautan Checkout Instan (*Quick Direct Link*) | Tautan pendek per produk/varian (pra-isi varian & kuantitas) untuk sebar via WA/IG/DM — membuka halaman siap bayar. | P0 |
| F-04 | Bundling / Paket | Beberapa item dijual sebagai paket harga khusus (mis. cup + packaging set); dihitung sebagai satu *line item* di keranjang. | P0 |
| F-05 | Impor Katalog & Sinkron Stok (CSV/Excel) | Admin mengimpor file katalog dari ERP (kunci: **SKU**); upsert produk/varian/tier/stok; pencatatan `StockImport` (file, tanggal, jumlah baris) sebagai audit; indikator *"stok per [tanggal impor]"* di situs; validasi checkout memakai stok snapshot. | P0 |
| F-06 | Kalkulator Tier Harga Interaktif | Slider/kuantitas di PDP yang menampilkan harga per pcs & total langsung (mendorong volume order). | P1 |

### 5.2 Kepercayaan & Garansi (Pengganti Escrow)

| ID | Fitur | Deskripsi Singkat | Prioritas |
| :--- | :--- | :--- | :--- |
| F-07 | Ulasan Terverifikasi (*Verified Purchase*) | Hanya pesanan berstatus *Selesai* yang bisa memberi rating 1–5 + teks/foto/video. Menumbuhkan kredibilitas brand baru. | P0 |
| F-08 | Garansi Retur & Kebijakan Klaim | Masa klaim default **3×24 jam** setelah paket tercatat diterima (konfigurabel); alasan klaim: rusak/kurang/salah kirim; unggah foto/video; refund penuh/parsial/tukar. Kebijakan ditampilkan di PDP & checkout. | P0 |
| F-09 | CTA WhatsApp dengan Prefill | Tombol WA melayang di PDP/keranjang dengan pesan ter-*prefill* (nama produk, varian, kuantitas) — jalur negosiasi desain & order besar. | P0 |
| F-10 | Info Performa Toko | Ringkasan transparan: rata-rata waktu balas, ketepatan kirim, rating — menggantikan *skor performa marketplace*. | P1 |
| F-11 | Panduan Video Unboxing | Checklist/panduan klaim (video unboxing tanpa jeda) untuk mempercepat evaluasi bukti. | P1 |

### 5.3 Transaksi, Pembayaran & Logistik

| ID | Fitur | Deskripsi Singkat | Prioritas |
| :--- | :--- | :--- | :--- |
| F-12 | Keranjang & Checkout Satu Toko | Keranjang multi-item; batas waktu pembayaran **24 jam** (konfigurabel); validasi stok snapshot (hasil impor terakhir) saat checkout. | P0 |
| F-13 | Pembayaran via Midtrans | QRIS, Virtual Account bank utama, e-wallet; settlement langsung ke brand (**tanpa escrow**); biaya gateway tampil sebagai *"Biaya Penanganan"* ditanggung pembeli; webhook idempotent. | P0 |
| F-14 | Siklus Pesanan & Ekspor ke ERP | Pesanan tercatat di DB toko; admin **mengekspor pesanan (CSV)** untuk diproses ERP (potong stok & fulfillment); pemetaan via SKU/`external_ref` agar sync otomatis menyusul. | P0 |
| F-15 | Integrasi Ekspedisi & Lacak Resi | Hitung ongkir otomatis (RajaOngkir/agregator) berbasis alamat; pemilihan layanan; pembaruan resi via webhook hingga *Terkirim*. | P0 |
| F-16 | Alur Pre-Order & Konfirmasi Desain via WA | Status *"Menunggu Konfirmasi Desain"* + pengingat SLA (≤24 jam); lead time produksi mulai dihitung setelah desain disepakati; template pesan WA. | P0 |
| F-17 | Guest Checkout via Nomor WhatsApp/OTP | Pembeli baru checkout tanpa registrasi panjang. | P1 |
| F-18 | COD Terbatas | Pembayaran di tempat untuk pembeli/nominal tertentu (risiko gagal kirim rendah). | P2 |

### 5.4 Operasional & Admin

| ID | Fitur | Deskripsi Singkat | Prioritas |
| :--- | :--- | :--- | :--- |
| F-19 | Panel Admin Web | **Impor katalog CSV/Excel + ekspor pesanan**; daftar pesanan + filter status (bayar/desain/produksi/kirim/klaim), detail bukti klaim, cetak label massal, voucher toko, laporan ringkas (omzet, produk terlaris, tier terpopuler), indikator tanggal impor stok. Master produk & stok tetap di **ERP**. | P0 |
| F-20 | Pusat Klaim & Refund | Komplain beralasan + foto/video; keputusan brand (refund penuh/parsial/tukar); pencatatan immutable untuk audit. | P0 |
| F-21 | Notifikasi Multi-Kanal | Status bayar, konfirmasi desain, produksi, kirim, klaim — via web push + email (Resend); WhatsApp resmi opsional. | P0 |
| F-22 | Upload Desain saat Checkout | Pembeli unggah file desain/logo langsung di checkout (lead time mulai dari desain lengkap). | P2 |
| F-23 | Program Reseller / Afiliasi | Tautan afiliasi berkomisi untuk mitra pemasar. | P2 |

---

## 6. Alur Transaksi Toko Brand

1. **Penemuan Produk atau Klik Tautan Direct**
   * Pembeli menemukan produk via pencarian web atau membuka tautan direct yang dibagikan brand di WA/IG. PDP menampilkan tier harga, varian, badge lead time/stok, dan ringkasan garansi retur.
2. **Checkout & Pembayaran (tanpa escrow)**
   * *Batas waktu bayar default 24 jam (konfigurabel).* Alamat, kurir & ongkir otomatis, voucher, metode pembayaran (QRIS/VA/e-wallet) via Midtrans. Dana masuk ke settlement brand sesuai jadwal gateway; baris *"Biaya Penanganan"* ditanggung pembeli dan tampil transparan.
3. **Konfirmasi Desain & Produksi (item kustom/pre-order)**
   * Pesanan masuk berstatus **"Menunggu Konfirmasi Desain"**; brand menghubungi pembeli via WA (prefill nomor order) untuk menyepakati desain/logo — SLA internal ≤ 24 jam. Setelah disepakati, produksi sablon berjalan sesuai lead time produk (diproses/dicatat di ERP melalui ekspor pesanan), lalu pengemasan & cetak label.
4. **Pengiriman & Pelacakan Otomatis**
   * Status paket diperbarui otomatis dari webhook agregator kurir hingga tercatat **Terkirim**; pembeli memantau via *Pesanan Saya* + notifikasi.
5. **Masa Klaim & Konfirmasi Penerimaan**
   * *Default 3×24 jam setelah kurir mencatat paket diterima (konfigurabel).* Jika sesuai, pesanan selesai (otomatis bila pembeli diam). Jika bermasalah (rusak/kurang/salah), pembeli menekan **Ajukan Komplain** + bukti foto/video; brand memutuskan refund penuh/parsial/tukar dalam ≤ 3×24 jam kerja.
6. **Penyelesaian & Ulasan Terverifikasi**
   * Pesanan selesai; pembeli memberi ulasan bergambar/video yang otomatis menjadi bukti sosial utama brand. Rekonsiliasi harian settlement Midtrans vs catatan pesanan internal (target selisih Rp0).

---

## 7. Arsitektur, Kebutuhan Non-Fungsional & Kepatuhan

### 7.1 Stack Teknologi (keputusan v2.0 — TypeScript end-to-end)

| Lapisan | Teknologi | Catatan |
| :--- | :--- | :--- |
| Storefront & API | **Next.js (App Router) — full-stack**, host **Vercel** | API routes/Server Actions menggantikan backend terpisah; SSR untuk SEO halaman produk; PWA (manifest + service worker, caching aset). |
| UI | Tailwind CSS + shadcn/ui | Design system "pola Shopee, identitas brand sendiri"; mobile-first 360–430px → desktop 1280–1440px. |
| Database | **Supabase (PostgreSQL)** — *project mandiri milik toko* | Prisma ORM; nama tabel bersih (`products`, `orders`, ...); pemetaan ke tabel ERP didokumentasikan untuk sync nanti (§7.2). |
| Jobs & Timer | **Vercel Cron** | Kadaluarsa pembayaran 24 jam, auto-selesai masa klaim 3×24 jam, pengingat SLA desain, kirim notifikasi terjadwal. |
| Pembayaran | **Midtrans** (berizin BI) | QRIS/VA/e-wallet; sandbox lengkap; webhook → API route idempotent. |
| Ongkir & Resi | RajaOngkir / agregator kurir | Hitung ongkir per kecamatan + webhook tracking. |
| Email | Resend (atau setara) | Notifikasi transaksi & klaim. |
| Pencarian | PostgreSQL full-text search | Katalog satu brand — Meilisearch tidak diperlukan di MVP. |
| Auth | Session/JWT; 2FA TOTP untuk admin | Peran: pembeli (customer) & admin brand. |

> **Yang digugurkan/ditunda:** NestJS terpisah (cukup Next.js full-stack), Meilisearch, Socket.IO (chat in-app), Redis/BullMQ (cukup Vercel Cron), ledger double-entry multi-penjual, dan **integrasi database langsung dengan ERP** — disusul sebagai lapisan sync; v2.1 memakai jalur impor/ekspor manual.

### 7.2 Jalur Integrasi dengan ERP (Manual Dulu, Sync Menyusul)

Toko **mandiri** dengan database Supabase sendiri (v2.1). ERP tetap master produk & stok; pertukaran data lewat berkas sampai integrasi langsung dibangun:

```
ERP ──(export CSV/Excel berkala)──▶ Impor Toko ──▶ products, product_variants,
                                                     price_tiers, stok (snapshot)
Pembeli ──checkout──▶ Pesanan di DB toko ──(export CSV pesanan)──▶ ERP: potong stok & fulfillment
```

* **Kunci pemetaan:** `sku` (unik) + `external_ref` (id ERP) pada `products`/`product_variants` — semua impor & ekspor memakai SKU sebagai join key.
* **Impor katalog:** upsert per SKU (produk/varian/tier/stok); setiap impor dicatat di `stock_imports` (file, tanggal, jumlah baris) sebagai audit & sumber indikator *"stok per [tanggal]"*.
* **Ekspor pesanan:** CSV berisi nomor pesanan, item (SKU + kuantitas + tier), alamat, dan kurir — siap diproses ERP.
* **Tier harga & bundling** murni konsep toko (tabel `price_tiers`/`bundles`); tidak dikirim balik ke ERP di fase ini.
* **Sync otomatis (fase berikutnya):** ganti jalur berkas dengan webhook/polling atau akses DB langsung — skema toko tidak berubah karena pemetaan terdokumentasi (§11 Q1).

### 7.3 Performa, Keamanan & Keandalan

* **Responsivitas & PWA:** tampilan utama setara aplikasi di layar ponsel (360–430px), skalabel ke tablet/desktop; pemasangan ke home screen + caching aset statis.
* **Keandalan Transaksi:** webhook pembayaran/logistik **idempotent** (kunci `order_id` + jenis event); cron kedaluwarsa/auto-complete berbasis status; **rekonsiliasi harian Midtrans vs `store_payments` selisih Rp0**.
* **Keamanan Data:** HTTPS/TLS penuh; RBAC (pembeli vs admin); 2FA TOTP untuk panel admin; *rate limiting*; proteksi OWASP standar; data pelanggan terenkripsi *at rest*; *audit log immutable* untuk keputusan refund/klaim admin.
* **Ketersediaan:** Vercel + Supabase managed; backup harian/PITR Supabase; target uptime ≥ 99,5%.

### 7.4 Catatan Regulasi & Legalitas (verifikasi bersama tim legal)

* **Sistem Pembayaran:** Midtrans berizin Bank Indonesia; settlement langsung ke rekening brand — tanpa penampungan dana pihak ketiga skala besar, sehingga beban regulasi escrow longgar.
* **Pelindungan Data Pribadi (UU PDP):** data pelanggan (nama, no. HP/WA, alamat), consent, kebijakan retensi, dan hak penghapusan pasca-kewajiban transaksi.
* **Perpajakan & E-Commerce:** faktur biaya layanan, pelaporan transaksi, dan *Terms of Service* untuk peran perantara maupun ritel perlu ditinjau bersama konsultan hukum/pajak sebelum rilis publik.

---

## 8. Model Bisnis & Struktur Biaya

* **Margin produk** sebagai sumber utama (bukan biaya platform) — toko adalah milik brand sendiri.
* **Tier harga per kuantitas** sebagai insentif volume (mis. 12/24/50/100 pcs dengan harga per pcs menurun) — mendorong order lebih besar sekaligus proteger margin produksi.
* **Biaya Payment Gateway:** ditanggung **pembeli** sebagai baris *"Biaya Penanganan"* transparan di checkout (nominal yang dilihat brand tetap bersih; rekonsiliasi ledger sederhana).
* **Ongkir:** tarif agregator kurir (ditanggung pembeli atau gratis-min-transaction sebagai strategi).
* **Fase lanjutan (opsional):** fitur Pro — analitik pelanggan, pengingat keranjang via WhatsApp otomatis, reseller berkomisi.

---

## 9. Risiko Utama & Strategi Mitigasi

| Risiko | Dampak | Strategi Mitigasi |
| :--- | :--- | :--- |
| **Loop konfirmasi desain via WA lambat** — desain/logo tidak segera disepakati sehingga produksi molor. | Lead time meleset; pembeli kecewa; status macet di "Menunggu Konfirmasi Desain". | SLA internal ≤24 jam + pengingat otomatis; template brief desain; status terlihat oleh pembeli; opsi P2 upload desain di checkout. |
| **Konflik stok toko vs ERP** — stok berubah di ERP saat pembeli checkout. | Oversell / batal di tengah proses. | ERP = source of truth; **validasi ulang stok saat checkout & sebelum konfirmasi bayar**; alur out-of-stock (pilih varian lain/konfirmasi WA). |
| **Ekspektasi pre-order tidak selaras** — pembeli mengira ready stock. | Klaim "lama kirim" meski produk sesuai janji. | Badge lead time konsisten di PDP, keranjang, checkout, dan notifikasi; estimasi tanggal tiba. |
| **Klaim tanpa bukti kuat (*friendly fraud*)** | Kerugian refund & waktu admin. | Wajib foto/video (panduan unboxing); masa klaim terbatas 3×24 jam; histori pembeli sebagai referensi. |
| **Stok "basi" antar impor** — stok berubah di ERP setelah impor terakhir dilakukan. | Oversell atau pesanan bermasalah saat fulfillment. | Validasi stok snapshot saat checkout; indikator tanggal impor di situs; frekuensi impor diatur (§11 Q7); pesanan bermasalah ditandai saat ekspor. |
| **Pemetaan ERP↔toko menyimpang (schema drift)** — format file ekspor ERP berubah. | Impor/ekspor gagal tanpa peringatan. | Join key SKU + `external_ref`; format file impor divalidasi (lapor baris gagal); perubahan format disepakati (§7.2). |
| **Kapasitas produksi sablon musiman** (event/wedding peak) | Antrean produksi panjang. | Lead time per produk dapat dinaikkan manual; catatan kapasitas di panel admin; pre-order dibuka terkontrol. |

---

## 10. Roadmap Pengembangan (~10–12 minggu)

Asumsi tim kecil (1–2 engineer fullstack + 1 designer/owner brand). Scope jauh lebih ramping daripada marketplace karena ERP & fondasi Supabase sudah ada.

### Minggu 1–2 — Fase 1: Fondasi & Kontrak Data
Identitas visual brand + design system (Tailwind/shadcn); finalisasi skema Prisma (produk, varian, tier, bundling, pesanan, klaim) + **format file impor/ekspor CSV** disepakati dengan sisi ERP; scaffold proyek & utility impor; sandbox Midtrans & RajaOngkir; prototipe alur checkout.

### Minggu 3–8 — Fase 2: Pembangunan MVP
Katalog (varian, tier harga, bundling, lead time); *direct link* per produk/varian; keranjang + checkout + Midtrans + ongkir; *Pesanan Saya* + tracking resi + status konfirmasi desain; komplain/refund; panel admin (pesanan, klaim, voucher, laporan); ulasan terverifikasi; notifikasi (web push + email) + Vercel Cron (kedaluwarsa bayar, auto-selesai klaim, SLA desain).

### Minggu 9–12 — Fase 3: Pilot & Rilis Publik
Uji tertutup 10–20 pembeli awal (kasus nyata klaim/desain); uji beban & keamanan; optimasi SEO & performa (LCP <2,5s); peluncuran publik bertahap + kampanye akuisisi via WA/IG brand.

---

## 11. Kriteria Siap Rilis MVP (*Release Gate*) & Pertanyaan Terbuka

**Syarat Minimum Sebelum Go-Live:**
* Seluruh skenario P0 lulus UAT *end-to-end* di staging: bayar berhasil, kedaluwarsa 24 jam, batal (stok habis/konfirmasi desain gagal), selesai otomatis, komplain refund penuh, komplain refund parsial, tukar barang.
* Rekonsiliasi harian settlement Midtrans vs `store_payments` selisih **Rp0** selama minimal 1 minggu pilot.
* Alur impor katalog (upsert per SKU + laporan baris gagal) dan ekspor pesanan ↔ pemrosesan ERP teruji end-to-end; stok snapshot tidak menghasilkan oversell yang tak tertangani.
* Halaman produk & checkout mulus di Chrome Android, Safari iOS, dan desktop.
* Kebijakan Privasi, Syarat & Ketentuan, dan SOP Klaim/Retur disetujui & aksesibel dari footer + halaman checkout.

**Pertanyaan Terbuka (diputuskan bersama stakeholder):**
1. **Integrasi sync langsung ERP↔toko (fase berikutnya):** webhook, polling, atau akses DB bersama? *(Ditunda — butuh inspeksi kode/arsitektur ERP.)*
2. **Nama brand & domain** final.
3. **Minimum order (MOQ):** apakah ada batas minimum kuantitas (mis. mulai 12 pcs) sebagai validasi checkout?
4. **Kurasi katalog web:** seluruh SKU ERP ikut diimpor, atau hanya produk terpilih?
5. **Tanggung ongkir retur** per jenis klaim (rusak pabrik vs salah pesan oleh pembeli).
6. **Provider email notifikasi** (Resend atau layanan lain yang sudah dipakai brand).
7. **Format & frekuensi impor katalog:** kolom wajib file CSV/Excel dari ERP dan seberapa sering (harian/mingguan) — menentukan kesegaran stok.

---

## 12. Changelog & Keputusan Terkunci

### Riwayat Versi
* **v1.0 (25 Des 2026):** Draf PRD marketplace multi-penjual *DirectTrust/AmanBeli* dengan lapisan escrow — arsip ideasi.
* **v2.0 (25 Des 2026):** Revisi scope menjadi **toko brand sendiri** (sablon cup plastik & packaging); escrow & multi-penjual digugurkan; integrasi ERP Supabase dikunci; stack TypeScript end-to-end ditetapkan; roadmap dipercepat 24 → 10–12 minggu.
* **v2.1 (25 Des 2026):** Toko **dipisah dari ERP** — database Supabase mandiri, katalog/stok via impor CSV/Excel manual (join key SKU), pesanan via ekspor; sync langsung menyusul tanpa mengubah skema; proyek web di root workspace.

### Keputusan Stakeholder Terkunci (25 Desember 2026)

| # | Keputusan |
| :-- | :--- |
| 1 | Toko **D2C satu brand** (sablon cup plastik & packaging) — bukan marketplace. |
| 2 | **ERP existing (Vercel + Supabase)** = source of truth produk/varian/SKU/stok. |
| 3 | Toko baru = **proyek Vercel terpisah**, Next.js full-stack, di root workspace (database: lihat #11). |
| 4 | **ERP memotong stok** & memproses fulfillment; toko mencatat pesanan lalu diekspor ke ERP (v2.1). |
| 5 | **Tier harga per kuantitas & bundling** = konsep baru milik toko (tabel `price_tiers`/`bundles`). |
| 6 | Produk punya **varian, bundling, pre-order/lead time**; desain/logo disepakati via **WA pasca-order**. |
| 7 | **Escrow digugurkan** — kepercayaan via garansi retur (masa klaim default 3×24 jam, konfigurabel) + ulasan terverifikasi. |
| 8 | Komunikasi pembeli-brand via **tombol WhatsApp** (prefill produk), bukan chat in-app. |
| 9 | Pembayaran **Midtrans** (biaya *"Penanganan"* ditanggung pembeli); ongkir RajaOngkir/agregator. |
| 10 | Jobs via **Vercel Cron** (tanpa Redis/BullMQ); pencarian cukup PostgreSQL FTS (tanpa Meilisearch). |
| 11 | **Toko mandiri dari ERP (v2.1):** DB Supabase terpisah; katalog/stok via impor manual (join key SKU + `external_ref`), pesanan via ekspor; sync langsung menyusul. |
