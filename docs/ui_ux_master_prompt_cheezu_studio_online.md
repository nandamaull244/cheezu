# UI/UX Master Prompt & Design Specification — Cheezu Studio Online

> **Instruksi untuk AI (Gemini / Claude / v0 / Stitch / Cursor):**
> Gunakan dokumen ini sebagai _Single Source of Truth_ untuk merancang antarmuka, membuat prototipe interaktif (HTML/CSS/React/Tailwind), maupun menghasilkan desain _high-fidelity_ untuk aplikasi web **Cheezu Studio Online (`studio.cheezu.id`)**. Pertahankan konsistensi palet warna, tipografi, gaya komponen, _micro-copy_ berbahasa Indonesia, serta tata letak responsif Desktop dan Mobile di bawah ini secara ketat.

---

## 1. Konteks Produk & Identitas Merek

- **Nama Produk:** Cheezu (`studio.cheezu.id`)
- **Tagline:** _"Hai, Cheezu! Your Cute Moment Starts Here"_
- **Bentuk Produk:** Aplikasi web _self-photo studio_ (PWA _mobile-first_ dan responsif desktop) berbasis browser tanpa instalasi aplikasi dan tanpa login (_zero-friction onboarding_).
- **Target Pengguna:** Generasi Z (usia 16–24 tahun), pelajar, mahasiswa, pengunjung kafe, pasangan LDR, kreator konten TikTok/Instagram, serta calon penyewa _wedding/event_.
- **Arah Visual & Referensi Gaya (Hybrid Synthesis):**
  1. **Meow Booth (Nuansa & Estetika):** Hangat, _cozy_, _playful_, bergaya editorial kafe Korea dengan ruang bernapas lega, ilustrasi bilik foto pastel, serta aksen bunga aster (_daisy_) dan ikon maskot lucu.
  2. **Photobooth+ (Efisiensi Ruang Kerja Desktop):** Tata letak studio satu layar dengan panel alat vertikal melayang di sisi kiri, bilah kontrol kamera langsung (_Mirror_, _Screen Ring Light_, _Timer_), dan deretan slot unggah hibrida di bagian bawah.
  3. **Photobox Studio (Alur Bertahap & Kustomisasi):** Pemisahan langkah yang jelas (pilih tata letak -> jepret -> sunting stiker/filter -> bayar QRIS/unduh) dengan tombol ramah sentuhan jari.
- **Fungsi Psikologis & Teknis Warna:** Latar krem hangat bukan hanya identitas visual nama "Cheezu", melainkan juga berperan sebagai _soft fill-light_ alami dari layar perangkat untuk mencerahkan wajah pengguna saat berfoto di ruangan redup.

---

## 2. Design Tokens (Sistem Desain Global)

### 2.1 Palet Warna

```css
:root {
  --bg-canvas: #faf6f0; /* Warm Cream — latar belakang utama */
  --bg-surface: #fffdf9; /* Butter White — permukaan kartu & modal */
  --ink-primary: #4a3b32; /* Warm Caramel Brown — teks utama & garis tepi */
  --ink-secondary: #8c7a6b; /* Muted Cocoa — teks pendukung & keterangan */
  --accent-cheddar: #f59e0b; /* Cheddar Yellow — tombol CTA utama & lencana harga */
  --accent-cheddar-soft: #fef3c7; /* Soft Butter — sorotan kartu aktif */
  --accent-matcha: #84a98c; /* Soft Matcha Green — lencana FREE & status online */
  --accent-berry: #f28482; /* Pastel Strawberry Pink — aksen sekunder & CTA highlight */
  --accent-plum: #6d597a; /* Warm Plum Indigo — tombol Share Instagram Stories */
  --shadow-warm: #e6d8c5; /* Bayangan taktil hangat */
}
```

### 2.2 Tipografi

- **Display / Headline / Angka Hitung Mundur:** `Fraunces` atau `Fredoka` (tebal, membulat, ramah, ekspresif).
- **UI / Label Tombol / Harga / Body:** `Plus Jakarta Sans` (bersih, geometris, tajam di layar ponsel dan layar sentuh).

### 2.3 Geometri & Gaya Komponen

- **Border Radius:** Kartu utama `24px–32px`, kartu mini `16px`, tombol dan lencana berbentuk pil penuh (`9999px`).
- **Outline & Elevasi:** Garis tepi tegas `2px solid #4A3B32` dipadukan dengan bayangan lembut taktil `box-shadow: 0 6px 0 #E6D8C5` (efek tekan ke bawah saat _hover/active_).
- **Aksen Ilustratif:** Ikon vektor garis cokelat hangat, stiker potongan keju lucu, bunga aster putih-kuning, kilau (_sparkle_), dan hati (`<3`).

---

## 3. Arsitektur Teknis & Alur Utama MVP

- **Stack Target:** Next.js + Tailwind CSS (PWA), WebRTC (kamera & sinkronisasi _LDR Room_ P2P), HTML5 Canvas / Sharp (komposisi bingkai), Midtrans QRIS (pembayaran dinamis), Cloudflare R2 (penyimpanan otomatis 15 hari).
- **Tiga Alur Inti yang Harus Tercermin di UI:**
  1. **Solo Photo Booth (Gratis):** Pilih layout & frame gratis -> izinkan kamera -> foto 4x otomatis (hitung mundur 3-2-1) -> unduh hasil (dengan watermark estetis `cheezu`).
  2. **Upgrade Frame Premium / Hapus Watermark (Berbayar):** Pilih frame berbayar (`Rp5.000`–`Rp20.000`) atau klik hapus watermark (`Rp5.000`) -> tampilkan QRIS Midtrans dinamis -> verifikasi otomatis -> hasil bersih tanpa watermark.
  3. **Realtime LDR Room (USP Utama):** Buat ruang -> bagikan kode/tautan unik (`CZ-4F8K`) -> dua kamera tersambung _real-time_ via WebRTC P2P -> hitung mundur tersinkron -> hasilkan 1 foto gabungan yang dapat diunduh bersama.

---

## 4. Spesifikasi Detail 5 Layar Utama (Desktop `1440x900` & Mobile `390x844`)

### Layar 1: Halaman Utama Studio (`studio.cheezu.id`)

- **Tujuan:** _Zero-friction entry_, memperkenalkan identitas merek _cozy-warm_, dan langsung membagi jalur ke mode Solo atau LDR Room.
- **Versi Desktop (`1440x900` — Gaya Split-Screen Editorial ala Meow Booth):**
  - **Navbar:** Transparan di atas krem `#FAF6F0`; kiri: logo lowercase membulat `cheezu` + pil kecil `Studio Online`; kanan: tautan `Pilih Frame`, `LDR Room`, `Paket Wedding`.
  - **Kolom Kiri (50%):** 4 ikon maskot bundar kecil (keju, kamera retro, bunga aster, hati), judul besar _"Hai, Cheezu! Your Cute Moment Starts Here"_, subjudul _"Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre."_, tombol CTA primer kuning cheddar _"Mulai Foto Sekarang - Gratis!"_, tombol sekunder garis hijau matcha _"Foto Bareng Teman (LDR Room)"_, dan 3 pil keunggulan (_"Tanpa instal"_, _"Gratis"_, _"Bayar via QRIS"_).
  - **Kolom Kanan (50%):** Jendela kartu berbingkai membulat (`32px`) berisi ilustrasi vektor hangat bilik foto kayu-krem dengan tirai biru langit, awan lembut, tanaman pot, dan bunga aster di tepi bawah.
  - **Bagian Bawah:** Deretan pratinjau horizontal _"Contoh Hasil Frame"_ (strip 1x4: _Aesthetic Korea_, _Retro_, _Minimalis_) menggunakan contoh foto gaya kafe Gen-Z.
- **Versi Mobile (`390x844` — PWA Vertical Stack):**
  - Header ringkas berlogo `cheezu` + lencana `Studio Online`.
  - Kartu _Hero_ utama bergradasi krem-kuning mentega (`#FDE68A` ke `#FEF3C7`) dengan garis tepi `#4A3B32`, memuat ilustrasi mini bilik foto, judul, subjudul, tombol pink-stroberi _"Mulai Foto Sekarang - Gratis!"_, dan tombol putih-matcha _"Foto Bareng Teman (LDR Room)"_.
  - Grid 3 kolom _"Contoh Hasil Frame"_ (_Aesthetic Korea_, _Retro_, _Minimalis_) dan 3 pil _trust badge_ di bagian bawah.

### Layar 2: Pilih Layout & Frame (+ Pembayaran QRIS)

- **Tujuan:** Memisahkan opsi gratis dan berbayar secara transparan tanpa membuat layar penuh sesak.
- **Komponen Utama:**
  - **Header:** Tombol kembali `<- Pilih Layout & Frame` + indikator progres `Langkah 1 dari 3`.
  - **Pilihan Layout (3 Kartu):** `Strip 1x4` (status aktif berlatar `#FEF3C7` dan border `#F59E0B`), `Horizontal`, dan `Grid 2x2` lengkap dengan ikon visual kotak kisi.
  - **Tab Filter Kategori:** Pil filter horizontal (`Semua`, `Korea`, `Retro`, `Minimalis`, `Birthday`, `Event`, `Wedding`).
  - **Grid Pilihan Frame (3x2):**
    - Baris Gratis (lencana hijau `#84A98C` bertuliskan `FREE`): _Aesthetic Korea_, _Retro_, _Minimalis_.
    - Baris Premium (lencana kuning `#F59E0B`): _Birthday (Rp5.000)_, _Event (Rp10.000)_, _Wedding (Rp20.000)_.
  - **Alur Checkout QRIS:**
    - _Desktop:_ Split 2 kolom (40% layout & pratinjau langsung di kiri, 60% katalog frame di kanan) dengan kartu melayang/modal QRIS Midtrans di kanan bawah saat frame premium dipilih.
    - _Mobile:_ Panel geser bawah (_Bottom Sheet_) yang muncul saat frame premium dipilih atau tombol lanjut ditekan, menampilkan detail _"Frame premium dipilih: Event - Rp10.000"_, _"Bayar via QRIS Midtrans"_, kode QR tajam, dan tombol penuh _"Lanjut - Mulai Foto"_.

### Layar 3: Sesi Foto / Kamera Aktif

- **Tujuan:** Menyediakan kontrol kamera yang lengkap namun intuitif, serta pencahayaan layar hangat untuk hasil maksimal.
- **Versi Desktop (`1440x900` — Gaya Ruang Kerja Satu Layar ala Photobooth+ dalam Tema Hangat):**
  - **Panel Alat Kiri (Dock Vertikal Melayang):** Kartu putih mentega berisi 9 ikon garis cokelat: _Kombo_, _Kisi_, _Lapisan_ (dengan lencana angka kuning), _Filter_, _Filter Wajah_, _Pendar_, _Stiker_, _Bingkai_, dan _Ring Light_.
  - **Bilah Kontrol Atas Kanvas:** Indikator `2 / 4 Foto`, zoom `1x`, toggle `Mirror`, rasio `Auto`, `Warm Ring Light` (memberi pendar cahaya krem-persik di tepi layar), dan `Layar Penuh`.
  - **Kanvas Tengah:** Pratinjau langsung strip vertikal 1x4 sesuai frame terpilih (`Frame: Event`) dengan hitung mundur besar membulat warna kuning cheddar (`3`) dan teks penyemangat _"Siap-siap... Cheezu!"_.
  - **Bilah Rana Bawah:** Pengatur timer `3 dtk`, jeda `1 dtk`, tombol rana pil besar _"Say Cheezu!"_, opsi _Foto Tunggal_, _Langsung_, _Simpan_, dan _Baru_.
  - **Deretan Slot Hibrida (`SLOT ANDA`):** 4 kartu bernomor di bagian paling bawah yang masing-masing menyediakan tombol `Unggah` untuk mengganti slot dari galeri perangkat.
- **Versi Mobile (`390x844` — Viewfinder Penuh dengan Bingkai Cahaya Hangat):**
  - **Bilah Atas Melayang:** Pil semi-transparan cokelat tua dengan titik merah + `Jepretan 2 dari 4`.
  - **Kontrol Cepat Kanan Atas (3 Tombol Bundar Ringkas):** `Mirror`, `Warm Light`, dan `Timer 3 dtk / 5 dtk`.
  - **Area Kamera Utama:** Pratinjau kamera penuh dibingkai _overlay_ frame terpilih, angka hitung mundur lembut di tengah, serta 4 titik indikator progres (2 terisi kuning cheddar, 2 garis luar).
  - **Bilah Bawah:** Tombol pil `Ulangi` di kiri bawah dan label `Frame: Event` di kanan bawah.

### Layar 4: Realtime LDR Room (Split View)

- **Tujuan:** Menonjolkan fitur pembeda utama Cheezu dengan kejelasan status koneksi WebRTC dan sinkronisasi waktu nyata.
- **Komponen Utama (Desktop Split Horizontal / Mobile Responsif Split Kiri-Kanan atau Atas-Bawah):**
  - **Header Status:** Kartu putih mentega membulat berisi `LDR Room | Kode: CZ-4F8K` (dengan tombol salin tautan) di sisi kiri, dan lencana hijau matcha `Tersambung - 42 ms` di sisi kanan.
  - **Area Dua Kamera:**
    - Kartu Kiri (bingkai pink stroberi `#F28482`): Pil nama `Dimas - Cianjur` + titik aktif merah, pratinjau kamera, dan pil bawah `Kamera aktif`.
    - Kartu Kanan (bingkai hijau matcha `#84A98C`): Pil nama `Pasangan - Bandung` + titik aktif merah, pratinjau kamera, dan pil bawah `Kamera aktif`.
    - **Penghubung Tengah:** Garis putus-putus bertuliskan `WebRTC P2P`, lingkaran kuning cheddar angka hitung mundur `3`, dan teks `Hitung mundur tersinkron di kedua HP`.
  - **Panel Hasil Gabungan (Bawah):** Kartu lebar putih mentega bertuliskan _"Hasil foto gabungan — 1 foto, 2 lokasi berbeda"_, pratinjau mini dua potret berdampingan dengan stiker `<3` di tengah, serta tombol CTA pink stroberi _"Unduh Bersama"_.

### Layar 5: Hasil Foto, Penyuntingan Cepat & Unduh

- **Tujuan:** Memaksimalkan kepuasan estetika, mendorong _UGC sharing_ ke media sosial (9:16), dan membuka konversi _upsell_ hapus watermark.
- **Komponen Utama (Desktop 2 Kolom 45%/55%, Mobile Stack Vertikal):**
  - **Banner Atas:** Header hijau matcha lembut bertuliskan _"Foto Kamu Sudah Jadi!"_ dengan aksen bunga aster.
  - **Area Pratinjau Strip:** Strip foto 1x4 resolusi tinggi yang menonjol dengan watermark halus `cheezu` di bagian bawah frame dan keterangan miring _"Versi gratis: ber-watermark Cheezu"_.
  - **Panel Penyuntingan Cepat (ala Photobox Studio):** Pemilih filter warna hangat (_Original_, _Warm Latte_, _Seoul Soft_, _Retro Film_) dan deretan stiker khas Cheezu yang bisa ditempel (_potongan keju_, _bunga aster_, _sparkle_, _hati_, _telinga kucing_, _pita_).
  - **Tumpukan Tombol Aksi:**
    1. Tombol Utama: `Unduh Foto` (kuning cheddar di desktop / pink stroberi di mobile).
    2. Tombol Viral: `Share ke Instagram Stories (9:16)` (warna plum-indigo `#6D597A`, otomatis menyesuaikan rasio 9:16).
    3. Tombol Sekunder: `Buat Foto Baru` (outline putih mentega).
    4. Tombol Upsell Ringkas: `Hapus Watermark - Rp5.000 (QRIS)` (kuning cheddar lembut).
    5. Banner Promosi Bawah: Kartu kuning cheddar bertuliskan _"Coba LDR Room - Foto Bareng Temanmu!"_.

---

## 5. Keselarasan Ekosistem Jangka Panjang (Catatan Skalabilitas UI)

Saat memperluas desain ke tahap berikutnya, gunakan _design tokens_ yang sama untuk modul berikut:

- **Kiosk Layar Sentuh 15,6" (`apps/kiosk`):** Gunakan alur bertahap dengan tombol berukuran besar, sesi 6–8 foto, pilih foto cetak Polaroid 2x3 inci, QRIS di layar, dan QR Code akhir untuk akun sementara 15 hari.
- **Portal Pelanggan 15 Hari (`apps/customer-portal`):** Galeri mobile bergaya tumpukan Polaroid, lencana sisa masa aktif 15 hari, dan kartu aksi kuning cheddar _"✨ Jadikan Foto Hidup (AR Photo) — Rp10.000"_ untuk unggah video 5–15 detik (WebAR MindAR).
- **Wedding & Event Portal (`wedding.cheezu.id`):** Kerangka kartu lembut Cheezu dengan warna aksen dinamis mengikuti tema pengantin, tombol pintas _AI Cutout_ teman virtual, dan _LDR Room_.

---

## 6. Contoh Perintah Penggunaan untuk AI Lain

Salin salah satu perintah berikut tepat di bawah dokumen ini saat memasukkannya ke **Google Gemini**, **Claude**, atau **Google Stitch**:

- **Untuk Membuat Kode Web Interaktif (Claude / Gemini):** _"Berdasarkan spesifikasi UI/UX Cheezu di atas, buatkan prototipe interaktif 1 halaman penuh menggunakan React + Tailwind CSS (atau HTML/CSS/JS) yang mencakup perpindahan ke-5 layar utama (Home, Pilih Layout & Frame + Bottom Sheet QRIS, Kamera Aktif, LDR Room, dan Halaman Hasil + Stiker) secara responsif untuk Desktop dan Mobile."_
- **Untuk Membuat Desain High-Fidelity (Google Stitch):** _"Generate UI screens mengikuti Design Tokens dan Spesifikasi Layar 1 sampai 5 di atas dalam gaya cozy-warm cream (#FAF6F0) dan cheddar yellow (#F59E0B). Mulai dari Layar 1 versi Desktop (1440x900) dan Mobile (390x844)."_
