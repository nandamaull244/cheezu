# Rencana Implementasi & Spesifikasi Final: CHEEZU — Photo Booth Digital Terintegrasi (V8)

> **"Hai, Cheezu! Your Cute Moment Starts Here"**
>
> Dokumen ini diselaraskan dengan:
>
> 1. **Proposal Bisnis Technopreneurship** oleh Nanda Maulana (NIM: 5520124001, IF A 24, Universitas Suryakencana).
> 2. **UI/UX Master Prompt & Design Specification** (`ui_ux_master_prompt_cheezu_studio_online.md`).
> 3. **Proposal Perencanaan MVP Cheezu** (`proposal_mvp_cheezu.md`).

---

## 1. Alur Lengkap Layanan Kiosk & Fitur AR Live Photo

### 1.1 Alur Utama: Sesi Foto di Kiosk (Self-Service di Layar Sentuh)

```mermaid
sequenceDiagram
    autonumber
    actor Pelanggan as Pelanggan
    participant Kiosk as Kiosk (Layar Sentuh 15,6")
    participant Server as Backend API
    participant Printer as Printer Polaroid Hi-Print (×2)
    participant AR as Engine WebAR (MindAR)

    Note over Pelanggan,Kiosk: Pelanggan Datang ke Kiosk Fisik
    Pelanggan->>Kiosk: 1. Pilih layout (vertikal strip 1x4, grid 2x2, dll)
    Kiosk->>Kiosk: 2. Live preview webcam + hitung mundur 3-2-1
    Kiosk->>Kiosk: 3. Ambil 6-8 foto per sesi
    Kiosk->>Kiosk: 4. Tampilkan hasil foto, pelanggan pilih foto cetak
    Kiosk->>Kiosk: 5. Tampilkan rincian pembayaran → Pelanggan bayar QRIS di layar kiosk
    Kiosk->>Server: Kirim data transaksi & foto ke backend
    Server->>Printer: 6. Cetak 1 foto polaroid (2×3 inci, sudah termasuk paket)
    Kiosk->>Pelanggan: 7. Tampilkan QR Code → Pelanggan scan → Dapat akun sekali pakai (aktif 15 hari)
```

### 1.2 Alur Setelah Sesi: Akun 15 Hari di HP

```mermaid
sequenceDiagram
    autonumber
    actor Pelanggan as Pelanggan (HP Browser)
    participant Server as Backend API
    participant AR as Engine WebAR (MindAR)

    Note over Pelanggan,Server: Pelanggan membuka link dari QR Code kiosk
    Server->>Pelanggan: Tampilkan galeri foto sesi (akun aktif 15 hari)
    Pelanggan->>Pelanggan: 1. Lihat & unduh semua foto sesi

    rect rgb(254, 243, 199)
        Note over Pelanggan,AR: Fitur AR Live Photo (Opsional, Add-on Rp10.000/foto)
        Pelanggan->>Pelanggan: 2. Pilih foto → Aktifkan "Jadikan Foto Hidup (AR Photo)"
        Pelanggan->>Pelanggan: 3. Unggah video dari galeri HP (5-15 detik)
        Pelanggan->>Server: Upload video & bayar add-on AR via QRIS Midtrans
        Server->>AR: Ekstraksi fitur visual foto menjadi Target MindAR
        Server->>Pelanggan: 4. Tampilkan tombol "Scan Foto AR Anda!"
    end

    Pelanggan->>Pelanggan: 5. Buka kamera WebAR di HP → Arahkan ke kertas cetak → Video berputar di atas foto fisik!
```

### 1.3 Poin Penting Alur Operasional

- **Self-service di layar sentuh**: Pelanggan mengoperasikan sesi mandiri di layar sentuh kiosk (tanpa perlu HP saat sesi).
- **Pembayaran QRIS di layar kiosk**: Didukung oleh integrasi Midtrans QRIS dinamis.
- **Akun sekali pakai 15 hari**: Akses galeri digital sementara tanpa registrasi rumit via QR Code.
- **1 Cetak Polaroid Termasuk**: Menggunakan 2 unit printer Polaroid Hi-Print (2×3 inci) yang terpasang di dalam kiosk.
- **Add-on AR Live Photo**: Rp10.000/foto, diunggah via portal HP pelanggan, diproses oleh modul MindAR.js WebAR.
- **Retensi File 15 Hari**: File foto/video di Cloudflare R2 otomatis terhapus setelah 15 hari via bucket lifecycle rule.

---

## 2. Rincian Produk, Layanan & Model Harga

### 2.1 Paket Kiosk — Rp35.000/sesi

- 6–8 foto per sesi dengan hitung mundur dan pilihan layout.
- 1 foto cetak fisik polaroid (2×3 inci).
- Pembayaran QRIS otomatis di layar.
- Akun digital 15 hari untuk unduh semua foto resolusi tinggi.
- Opsi aktivasi AR Live Photo.

**Add-on Kiosk:**
| Add-on | Harga | Keterangan |
|---|---|---|
| Cetak tambahan (1 lembar) | Rp20.000 | Cetak lembar foto tambahan dari sesi yang sama |
| Paket cetak tambahan (3 lembar) | Rp50.000 | Tiga cetak tambahan sekaligus |
| Foto AR Live Photo (per foto) | Rp10.000 | Unggah video 5–15 detik, aktif pada foto cetak via WebAR |

### 2.2 Paket Studio Online (`studio.cheezu.id`) — Gratis (Dasar) & Mikrotransaksi

- **Akses Langsung Tanpa Unduh/Login**: PWA _mobile-first_ & responsif desktop.
- **Layout Foto**: Strip vertikal 1×4, Horizontal, dan Grid 2×2.
- **Screen Studio Lighting & Pro Optics**: Pilihan pencahayaan layar (`Warm Ring Light`, `Softbox Daylight`, `Golden Hour`, `Sunset Glow`) + slider kecerahan, efek _Soft Skin_, _Pro-Mist Bloom_, _Studio Vignette_, dan _Film Grain_.
- **9 Filter Smartphone Populer**: _Original_, _Vivid_, _Natural Glow_, _Warm Latte_, _Seoul Soft_, _Golden Film_, _Retro 90s_, _Dramatic B&W_, _Soft Mono_.
- **Canva PNG Layout + Custom User**: Template overlay PNG transparan dari Canva yang dikelola via CMS (`/admin`) + opsi user custom warna, teks footer, atau upload PNG sendiri.
- **Penyuntingan Cepat & Stiker Bebas**: Tempel, geser, perbesar/perkecil (_resize_), dan putar (_rotate_) stiker khas Cheezu & aset stiker dari CMS di posisi mana saja.
- **Slot Unggah Hibrida (Desktop)**: Ganti foto jepretan kamera tertentu dengan file galeri lokal.
- **Ekspor Stories 9:16**: Tombol instan export ke rasio Instagram Stories tanpa crop manual.
- **Realtime LDR Room**: Sinkronisasi kamera ganda P2P WebRTC untuk berfoto bareng jarak jauh.

**Skema Monetisasi Studio Online:**
| Item | Harga | Benefit |
|---|---|---|
| Frame Standar (Korea, Retro, Minimalis) | **Gratis** | Termasuk watermark estetis `cheezu` |
| Hapus Watermark Saja | **Rp5.000** | Hasil foto frame gratis bersih tanpa watermark |
| Frame Premium (Birthday, Party) | **Rp5.000 – Rp10.000** | Desain eksklusif + otomatis tanpa watermark |
| Frame Custom / Wedding Theme | **Rp20.000** | Desain premium custom + resolusi tinggi |

### 2.3 Paket Wedding & Event (`wedding.cheezu.id`)

| Paket         | Harga Normal | Promo (Diskon 20%) | Layanan                                                                                                                             |
| ------------- | ------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Kiosk Saja    | Rp300.000    | Rp240.000          | Sewa kiosk 3 jam, bingkai standar, galeri digital 15 hari; cetak Rp20.000/lembar                                                    |
| Paket Standar | Rp600.000    | Rp480.000          | 4 jam, operator, bingkai custom, 20 cetak fisik, galeri digital 15 hari                                                             |
| Paket Lengkap | Rp1.000.000  | Rp800.000          | 5 jam, operator, bingkai tema pernikahan, 40 cetak fisik, galeri privat & album ZIP, fitur Teman Virtual (_AI Cutout_ / _LDR Room_) |

**Mode Billing Kiosk:**

- `PAY_PER_USE`: Mode komersial publik (wajib scan QRIS di layar kiosk).
- `EVENT_SPONSORED`: Mode sewa/event (pembayaran di layar dilewati, tamu cetak gratis).

---

## 3. Sistem Desain Global (`packages/ui-kit`)

Sesuai spesifikasi **UI/UX Master Prompt Cheezu Studio Online**, seluruh aplikasi mengadopsi identitas visual bertema editorial kafe Korea yang hangat dan ceria:

### 3.1 Design Tokens

```css
:root {
  --bg-canvas: #faf6f0; /* Warm Cream — latar belakang utama */
  --bg-surface: #fffdf9; /* Butter White — permukaan kartu & modal */
  --ink-primary: #4a3b32; /* Warm Caramel Brown — teks utama & border */
  --ink-secondary: #8c7a6b; /* Muted Cocoa — teks sekunder & keterangan */
  --accent-cheddar: #f59e0b; /* Cheddar Yellow — tombol CTA utama & harga */
  --accent-cheddar-soft: #fef3c7; /* Soft Butter — sorotan kartu aktif */
  --accent-matcha: #84a98c; /* Soft Matcha Green — lencana FREE & online */
  --accent-berry: #f28482; /* Pastel Strawberry Pink — aksen sekunder */
  --accent-plum: #6d597a; /* Warm Plum Indigo — tombol IG Stories 9:16 */
  --shadow-warm: #e6d8c5; /* Bayangan taktil hangat */
}
```

### 3.2 Tipografi & Geometri Komponen

- **Headline & Counter Display**: `Fredoka` / `Fraunces` (tebal, membulat, ramah).
- **Body & UI**: `Plus Jakarta Sans` (tajam, bersih, mudah dibaca).
- **Border & Shadow**: `2px solid #4A3B32` dipadukan dengan elevasi taktil `box-shadow: 0 6px 0 #E6D8C5` (efek tekan ke bawah saat aktif).
- **Border Radius**: Kartu utama `24px–32px`, tombol dan lencana berbentuk pil penuh (`9999px`).

---

## 4. Spesifikasi Perangkat Kiosk Fisik

| Komponen                      | Spesifikasi Teknis                              | Estimasi Harga   |
| ----------------------------- | ----------------------------------------------- | ---------------- |
| Layar Sentuh                  | 15,6 inci FHD Touch (ASUS VT169HE)              | Rp3.300.000      |
| Mini PC                       | Intel Core i3/i5 Mini PC, 8GB RAM, SSD 256GB    | Rp6.000.000      |
| Webcam                        | Logitech C920 Pro USB Full HD 1080p             | Rp1.500.000      |
| Printer Foto                  | 2× Polaroid Hi-Print (Dye-Sublimation 2×3 inci) | Rp4.200.000      |
| Pencahayaan                   | Studio Ring Light & LED Panel Warm White        | Rp2.000.000      |
| Casing Kiosk                  | Custom Wooden/Metal Enclosure bertema Cheezu    | Rp1.500.000      |
| Aksesori & Kabel              | USB Hubs, Power Supply, Kabel & Bracket         | Rp2.000.000      |
| **Total Investasi Perangkat** |                                                 | **Rp20.500.000** |

_Catatan: Total modal awal operasional kiosk pertama (termasuk legalitas, domain, VPS 6 bulan, dan stok kertas foto Polaroid) adalah sebesar **Rp29.150.000**._

---

## 5. Arsitektur Monorepo (Turborepo + pnpm)

```
photo-workspace/
├── apps/
│   ├── landing/                # cheezu.id (Landing page pengenalan ekosistem Cheezu)
│   ├── studio/                 # studio.cheezu.id (MVP Studio Online & LDR Room)
│   ├── kiosk/                  # Layar sentuh kiosk fisik (self-service, printer driver, QRIS)
│   ├── customer-portal/        # Portal pelanggan 15 hari (galeri, AR upload, cetak ulang)
│   ├── wedding/                # wedding.cheezu.id (Portal event & galeri pengantin)
│   └── admin/                  # admin.cheezu.id (Fleet management & CMS bingkai)
├── services/
│   └── api/                    # api.cheezu.id (NestJS backend, Midtrans, WebSockets)
├── packages/
│   ├── database/               # Prisma ORM, skema PostgreSQL
│   ├── ui-kit/                 # Shared design tokens & komponen Cheezu (Tailwind plugin)
│   ├── image-engine/           # HTML5 Canvas / Sharp compositor (strip 1x4, grid 2x2, 9:16)
│   ├── ar-engine/              # MindAR target compiler & WebAR viewer logic
│   ├── webrtc-sync/            # WebSocket signaling & WebRTC P2P (LDR Room)
│   └── storage/                # Cloudflare R2 client (lifecycle otomatis 15 hari)
└── package.json
```

---

## 6. Rencana Eksekusi Berdasarkan Tahapan Bisnis

### Tahap 1: Launching — Studio Online MVP (`studio.cheezu.id`) (Bulan 1–2)

> **Tujuan**: Rilis platform web tanpa modal fisik, validasi minat pasar Gen-Z, peroleh pendapatan digital awal dari frame premium & hapus watermark, bangun brand awareness via Instagram & TikTok.

1. **Inisialisasi Monorepo & UI System**:
   - Turborepo + pnpm workspace setup.
   - `packages/ui-kit`: Implementasi design tokens Cheezu (warna, font Fredoka + Plus Jakarta Sans, tombol pil taktil).
2. **Backend & Skema Database Core (`services/api` & `packages/database`)**:
   - Skema Prisma: `Session`, `PhotoAsset`, `FrameTemplate` (dengan `overlayUrl` & `slotsJson`), `StickerAsset`, `LandingConfig`, `Transaction`, `LdrRoom`.
   - Modul CMS (`/api/v1/frames`, `/api/v1/cms/stickers`, `/api/v1/cms/landing`): Upload PNG Canva, deteksi/mapping koordinat slot foto, aset stiker awal, dan konfigurasi Landing Page dinamis.
   - Modul Midtrans: QRIS dinamis untuk pembelian frame (`Rp5.000–Rp20.000`) dan hapus watermark (`Rp5.000`).
   - Modul Storage: Cloudflare R2 client dengan lifecycle otomatis 15 hari (plus fallback lokal saat development).
3. **Pembangunan `apps/studio` (5 Layar Utama + CMS Admin)**:
   - **Layar 1 (`/`)**: Beranda split-screen desktop & mobile vertical stack + etalase layout populer dinamis dari CMS.
   - **Layar 2 (`/select`)**: Katalog layout Canva PNG & filter kategori dari CMS + opsi Custom Frame (warna, teks, upload PNG) + Modal/Bottom Sheet QRIS Midtrans.
   - **Layar 3 (`/booth`)**: Antarmuka kamera WebRTC dengan koordinat slot dinamis, Studio Lighting (Warm Ring Light, Softbox, Golden Hour, Sunset), exposure, 9 filter smartphone, countdown 3-2-1, slot foto hibrida.
   - **Layar 4 (`/ldr/[roomId]`)**: Split view WebRTC P2P dual-cam dengan synchronized countdown trigger.
   - **Layar 5 (`/result`)**: Pratinjau hasil, 9 Filter Smartphone, Pro Effects (_Bloom_, _Vignette_, _Grain_), stiker bebas (drag, resize, rotate) dari CMS, tombol unduh, tombol ekspor Instagram Stories (9:16).
   - **CMS Admin (`/admin`)**: Upload PNG Canva + **Visual Slot Mapper** (auto-detect area transparan), kelola aset stiker awal, dan kelola konten Landing Page.
4. **Penerbitan Landing Page (`apps/landing`)**:
   - Promosi 3 pilar layanan Cheezu dan integrasi CTA ke Studio Online.

### Tahap 2: Pilot Kiosk — 1 Unit Kiosk Fisik di Cianjur (Bulan 3–6)

> **Tujuan**: Tempatkan 1 kiosk di kafe/kampus Cianjur, kejar minimal 100 sesi/bulan, uji cetak Polaroid & aktivasi AR Live Photo.

1. **Pengembangan `apps/kiosk` (Aplikasi Layar Sentuh)**:
   - Antarmuka sentuh responsif 15,6 inci dengan tombol besar ramah jari.
   - Integrasi jepret webcam 1080p, review hasil, dan pembayaran QRIS di layar.
   - Integrasi pencetakan lokal ke 2 printer Polaroid Hi-Print (Dye-Sub 2×3).
   - Tampilan QR Code di akhir sesi untuk klaim akun digital 15 hari.
2. **Pengembangan `apps/customer-portal`**:
   - Akses galeri mobile sementara berbasis token URL/QR Code.
   - Opsi _Jadikan Foto Hidup (AR Photo)_: upload video 5–15 detik, bayar Rp10.000 QRIS.
3. **Penyelesaian `packages/ar-engine`**:
   - Kompilasi foto cetak menjadi target pelacakan MindAR di backend.
   - WebAR viewer via browser HP (Safari/Chrome) tanpa instal aplikasi.

### Tahap 3: Growth — Tambah Kiosk & Wedding Portal (Bulan 7–12)

> **Tujuan**: Penambahan unit kiosk kedua, kemitraan WO/EO, peluncuran portal pernikahan.

1. **Pengembangan `apps/wedding`**:
   - Portal tamu via scan QR meja resepsi bertema pernikahan.
   - Fitur Teman Virtual: _AI Cutout_ (penghapusan background otomatis) & _LDR Room_.
   - Dasbor privat mempelai untuk unduh seluruh album digital berformat ZIP.
2. **Admin Portal CMS (`apps/admin` v1)**:
   - Manajemen paket sewa event & upload bingkai bertema khusus.

### Tahap 4: Scale Up — Fleet Management & Ekspansi Mal (Tahun Kedua)

> **Tujuan**: Ekspansi ke mal dan jaringan multi-kota dengan monitoring terpusat.

1. **Ekspansi `apps/admin` (Multi-Kiosk Fleet Management)**:
   - Registrasi ID mesin (`KIOSK-CJR-KAFE-01`, dll).
   - Monitoring heartbeat real-time WebSocket (deteksi online/offline).
   - Counter sisa kertas Polaroid (peringatan otomatis < 20 lembar).
   - Saklar instan mode billing: Komersial (`PAY_PER_USE`) ↔ Event Sewa (`EVENT_SPONSORED`).
   - Laporan transaksi finansial QRIS per mesin dan per lokasi.

---

## 7. Model Data Utama (Prisma ORM)

```prisma
// Core Identity & Session
model Session {
  id              String         @id @default(uuid())
  sessionType     SessionType    // STUDIO_ONLINE, KIOSK, WEDDING
  kioskId         String?
  kiosk           KioskMachine?  @relation(fields: [kioskId], references: [id])
  status          SessionStatus  @default(IN_PROGRESS)
  layoutType      String         // STRIP_1X4, GRID_2X2, HORIZONTAL
  frameId         String?
  frame           FrameTemplate? @relation(fields: [frameId], references: [id])
  photoAssets     PhotoAsset[]
  transactions    Transaction[]
  printJobs       PrintJob[]
  arTarget        ArTarget?
  ephemeralToken  String?        @unique
  expiresAt       DateTime
  createdAt       DateTime       @default(now())
}

model PhotoAsset {
  id              String         @id @default(uuid())
  sessionId       String
  session         Session        @relation(fields: [sessionId], references: [id])
  slotIndex       Int
  rawUrl          String
  composedUrl     String?
  hasWatermark    Boolean        @default(true)
  createdAt       DateTime       @default(now())
}

model FrameTemplate {
  id              String         @id @default(uuid())
  name            String
  category        String         // KOREA, RETRO, MINIMALIST, BIRTHDAY, WEDDING
  isPremium       Boolean        @default(false)
  price           Int            @default(0)
  overlayUrl      String
  sessions        Session[]
}

model Transaction {
  id              String         @id @default(uuid())
  sessionId       String
  session         Session        @relation(fields: [sessionId], references: [id])
  orderId         String         @unique
  amount          Int
  purpose         PaymentPurpose // KIOSK_SESSION, FRAME_PREMIUM, WATERMARK_REMOVAL, AR_LIVE_PHOTO, EXTRA_PRINT
  paymentStatus   PaymentStatus  @default(PENDING)
  midtransSnapToken String?
  qrisPayload     String?
  paidAt          DateTime?
  createdAt       DateTime       @default(now())
}

model ArTarget {
  id              String         @id @default(uuid())
  sessionId       String         @unique
  session         Session        @relation(fields: [sessionId], references: [id])
  targetFileUrl   String         // MindAR .mind compiled target
  videoUrl        String         // User uploaded video (5-15s)
  isActive        Boolean        @default(false)
  createdAt       DateTime       @default(now())
}

model KioskMachine {
  id              String         @id
  name            String
  location        String
  billingMode     BillingMode    @default(PAY_PER_USE)
  paperRemaining  Int            @default(120)
  isOnline        Boolean        @default(false)
  lastHeartbeat   DateTime?
  sessions        Session[]
}

enum SessionType { STUDIO_ONLINE; KIOSK; WEDDING }
enum SessionStatus { IN_PROGRESS; COMPLETED; CANCELLED }
enum PaymentPurpose { KIOSK_SESSION; FRAME_PREMIUM; WATERMARK_REMOVAL; AR_LIVE_PHOTO; EXTRA_PRINT }
enum PaymentStatus { PENDING; SETTLEMENT; EXPIRED; CANCELLED }
enum BillingMode { PAY_PER_USE; EVENT_SPONSORED }
```

---

## 8. Indikator Keberhasilan Bisnis & Teknis

| Indikator                                 | Target Tahun Pertama                             |
| ----------------------------------------- | ------------------------------------------------ |
| Rilis Studio Online MVP                   | Sebelum kiosk beroperasi (Bulan 1–2)             |
| Total Sesi Foto Kiosk                     | 1.500+ sesi                                      |
| Jumlah Unit Kiosk Aktif                   | 1–2 unit (unit kedua diproduksi dari hasil laba) |
| Event Sewa Wedding & Kampus               | 10+ event                                        |
| Followers Instagram & TikTok (@cheezu.id) | 2.000+ pengikut                                  |
| Retensi Pengguna Ulang                    | ≥ 30%                                            |
| Skor Kepuasan Pengguna                    | ≥ 4,5 / 5,0                                      |
