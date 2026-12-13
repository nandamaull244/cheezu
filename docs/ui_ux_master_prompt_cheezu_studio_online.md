# UI/UX Master Prompt & Design Specification — Cheezu Studio Online

> **Instruksi untuk AI (Gemini / Claude / v0 / Stitch / Cursor):**
> Gunakan dokumen ini sebagai *Single Source of Truth* untuk merancang antarmuka, membuat prototipe interaktif (HTML/CSS/React/Tailwind), maupun menghasilkan desain *high-fidelity* untuk aplikasi web **Cheezu Studio Online (`studio.cheezu.id`)**. Pertahankan konsistensi palet warna, tipografi, gaya komponen, *micro-copy* berbahasa Indonesia, serta tata letak responsif Desktop dan Mobile di bawah ini secara ketat.

---

## 1. Konteks Produk & Identitas Merek

* **Nama Produk:** Cheezu (`studio.cheezu.id`)
* **Tagline:** *"Say Cheezu, Jepret, dan Hidupkan Momenmu!"*
* **Bentuk Produk:** Aplikasi web *self-photo studio* (PWA *mobile-first* dan responsif desktop) berbasis browser tanpa instalasi aplikasi dan tanpa login (*zero-friction onboarding*).
* **Target Pengguna:** Generasi Z (usia 16–24 tahun), pelajar, mahasiswa, pengunjung kafe, pasangan LDR, kreator konten TikTok/Instagram, serta calon penyewa *wedding/event*.
* **Arah Visual & Referensi Gaya (Hybrid Synthesis):**
  1. **Meow Booth (Nuansa & Estetika):** Hangat, *cozy*, *playful*, bergaya editorial kafe Korea dengan ruang bernapas lega, ilustrasi bilik foto pastel, serta aksen bunga aster (*daisy*) dan ikon maskot lucu.
  2. **Photobooth+ (Efisiensi Ruang Kerja Desktop):** Tata letak studio satu layar dengan panel alat vertikal melayang di sisi kiri, bilah kontrol kamera langsung (*Mirror*, *Screen Ring Light*, *Timer*), dan deretan slot unggah hibrida di bagian bawah.
  3. **Photobox Studio (Alur Bertahap & Kustomisasi):** Pemisahan langkah yang jelas (pilih tata letak -> jepret -> sunting stiker/filter -> bayar QRIS/unduh) dengan tombol ramah sentuhan jari.
* **Fungsi Psikologis & Teknis Warna:** Latar krem hangat bukan hanya identitas visual nama "Cheezu", melainkan juga berperan sebagai *soft fill-light* alami dari layar perangkat untuk mencerahkan wajah pengguna saat berfoto di ruangan redup.

---

## 2. Design Tokens (Sistem Desain Global)

### 2.1 Palet Warna
```css
:root {
  --bg-canvas: #FAF6F0;        /* Warm Cream — latar belakang utama */
  --bg-surface: #FFFDF9;       /* Butter White — permukaan kartu & modal */
  --ink-primary: #4A3B32;      /* Warm Caramel Brown — teks utama & garis tepi */
  --ink-secondary: #8C7A6B;    /* Muted Cocoa — teks pendukung & keterangan */
  --accent-cheddar: #F59E0B;   /* Cheddar Yellow — tombol CTA utama & lencana harga */
  --accent-cheddar-soft: #FEF3C7; /* Soft Butter — sorotan kartu aktif */
  --accent-matcha: #84A98C;    /* Soft Matcha Green — lencana FREE & status online */
  --accent-berry: #F28482;     /* Pastel Strawberry Pink — aksen sekunder & CTA highlight */
  --accent-plum: #6D597A;      /* Warm Plum Indigo — tombol Share Instagram Stories */
  --shadow-warm: #E6D8C5;      /* Bayangan taktil hangat */
}
```

### 2.2 Tipografi
* **Display / Headline / Angka Hitung Mundur:** `Fraunces` atau `Fredoka` (tebal, membulat, ramah, ekspresif).
* **UI / Label Tombol / Harga / Body:** `Plus Jakarta Sans` (bersih, geometris, tajam di layar ponsel dan layar sentuh).

### 2.3 Geometri & Gaya Komponen
* **Border Radius:** Kartu utama `24px–32px`, kartu mini `16px`, tombol dan lencana berbentuk pil penuh (`9999px`).
* **Outline & Elevasi:** Garis tepi tegas `2px solid #4A3B32` dipadukan dengan bayangan lembut taktil `box-shadow: 0 6px 0 #E6D8C5` (efek tekan ke bawah saat *hover/active*).
* **Aksen Ilustratif:** Ikon vektor garis cokelat hangat, stiker potongan keju lucu, bunga aster putih-kuning, kilau (*sparkle*), dan hati (`<3`).

---

## 3. Arsitektur Teknis & Alur Utama MVP

* **Stack Target:** Next.js + Tailwind CSS (PWA), WebRTC (kamera & sinkronisasi *LDR Room* P2P), HTML5 Canvas / Sharp (komposisi bingkai), Midtrans QRIS (pembayaran dinamis), Cloudflare R2 (penyimpanan otomatis 15 hari).
* **Tiga Alur Inti yang Harus Tercermin di UI:**
  1. **Solo Photo Booth (Gratis):** Pilih layout & frame gratis -> izinkan kamera -> foto 4x otomatis (hitung mundur 3-2-1) -> unduh hasil (dengan watermark estetis `cheezu`).
  2. **Upgrade Frame Premium / Hapus Watermark (Berbayar):** Pilih frame berbayar (`Rp5.000`–`Rp20.000`) atau klik hapus watermark (`Rp5.000`) -> tampilkan QRIS Midtrans dinamis -> verifikasi otomatis -> hasil bersih tanpa watermark.
  3. **Realtime LDR Room (USP Utama):** Buat ruang -> bagikan kode/tautan unik (`CZ-4F8K`) -> dua kamera tersambung *real-time* via WebRTC P2P -> hitung mundur tersinkron -> hasilkan 1 foto gabungan yang dapat diunduh bersama.

---

## 4. Spesifikasi Detail 5 Layar Utama (Desktop `1440x900` & Mobile `390x844`)

### Layar 1: Halaman Utama Studio (`studio.cheezu.id`)
* **Tujuan:** *Zero-friction entry*, memperkenalkan identitas merek *cozy-warm*, dan langsung membagi jalur ke mode Solo atau LDR Room.
* **Versi Desktop (`1440x900` — Gaya Split-Screen Editorial ala Meow Booth):**
  * **Navbar:** Transparan di atas krem `#FAF6F0`; kiri: logo lowercase membulat `cheezu` + pil kecil `Studio Online`; kanan: tautan `Pilih Frame`, `LDR Room`, `Paket Wedding`.
  * **Kolom Kiri (50%):** 4 ikon maskot bundar kecil (keju, kamera retro, bunga aster, hati), judul besar *"Say Cheezu, Jepret, dan Hidupkan Momenmu!"*, subjudul *"Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre."*, tombol CTA primer kuning cheddar *"Mulai Foto Sekarang - Gratis!"*, tombol sekunder garis hijau matcha *"Foto Bareng Teman (LDR Room)"*, dan 3 pil keunggulan (*"Tanpa instal"*, *"Gratis"*, *"Bayar via QRIS"*).
  * **Kolom Kanan (50%):** Jendela kartu berbingkai membulat (`32px`) berisi ilustrasi vektor hangat bilik foto kayu-krem dengan tirai biru langit, awan lembut, tanaman pot, dan bunga aster di tepi bawah.
  * **Bagian Bawah:** Deretan pratinjau horizontal *"Contoh Hasil Frame"* (strip 1x4: *Aesthetic Korea*, *Retro*, *Minimalis*) menggunakan contoh foto gaya kafe Gen-Z.
* **Versi Mobile (`390x844` — PWA Vertical Stack):**
  * Header ringkas berlogo `cheezu` + lencana `Studio Online`.
  * Kartu *Hero* utama bergradasi krem-kuning mentega (`#FDE68A` ke `#FEF3C7`) dengan garis tepi `#4A3B32`, memuat ilustrasi mini bilik foto, judul, subjudul, tombol pink-stroberi *"Mulai Foto Sekarang - Gratis!"*, dan tombol putih-matcha *"Foto Bareng Teman (LDR Room)"*.
  * Grid 3 kolom *"Contoh Hasil Frame"* (*Aesthetic Korea*, *Retro*, *Minimalis*) dan 3 pil *trust badge* di bagian bawah.

### Layar 2: Pilih Layout & Frame (+ Pembayaran QRIS)
* **Tujuan:** Memisahkan opsi gratis dan berbayar secara transparan tanpa membuat layar penuh sesak.
* **Komponen Utama:**
  * **Header:** Tombol kembali `<- Pilih Layout & Frame` + indikator progres `Langkah 1 dari 3`.
  * **Pilihan Layout (3 Kartu):** `Strip 1x4` (status aktif berlatar `#FEF3C7` dan border `#F59E0B`), `Horizontal`, dan `Grid 2x2` lengkap dengan ikon visual kotak kisi.
  * **Tab Filter Kategori:** Pil filter horizontal (`Semua`, `Korea`, `Retro`, `Minimalis`, `Birthday`, `Event`, `Wedding`).
  * **Grid Pilihan Frame (3x2):**
    * Baris Gratis (lencana hijau `#84A98C` bertuliskan `FREE`): *Aesthetic Korea*, *Retro*, *Minimalis*.
    * Baris Premium (lencana kuning `#F59E0B`): *Birthday (Rp5.000)*, *Event (Rp10.000)*, *Wedding (Rp20.000)*.
  * **Alur Checkout QRIS:**
    * *Desktop:* Split 2 kolom (40% layout & pratinjau langsung di kiri, 60% katalog frame di kanan) dengan kartu melayang/modal QRIS Midtrans di kanan bawah saat frame premium dipilih.
    * *Mobile:* Panel geser bawah (*Bottom Sheet*) yang muncul saat frame premium dipilih atau tombol lanjut ditekan, menampilkan detail *"Frame premium dipilih: Event - Rp10.000"*, *"Bayar via QRIS Midtrans"*, kode QR tajam, dan tombol penuh *"Lanjut - Mulai Foto"*.

### Layar 3: Sesi Foto / Kamera Aktif
* **Tujuan:** Menyediakan kontrol kamera yang lengkap namun intuitif, serta pencahayaan layar hangat untuk hasil maksimal.
* **Versi Desktop (`1440x900` — Gaya Ruang Kerja Satu Layar ala Photobooth+ dalam Tema Hangat):**
  * **Panel Alat Kiri (Dock Vertikal Melayang):** Kartu putih mentega berisi 9 ikon garis cokelat: *Kombo*, *Kisi*, *Lapisan* (dengan lencana angka kuning), *Filter*, *Filter Wajah*, *Pendar*, *Stiker*, *Bingkai*, dan *Ring Light*.
  * **Bilah Kontrol Atas Kanvas:** Indikator `2 / 4 Foto`, zoom `1x`, toggle `Mirror`, rasio `Auto`, `Warm Ring Light` (memberi pendar cahaya krem-persik di tepi layar), dan `Layar Penuh`.
  * **Kanvas Tengah:** Pratinjau langsung strip vertikal 1x4 sesuai frame terpilih (`Frame: Event`) dengan hitung mundur besar membulat warna kuning cheddar (`3`) dan teks penyemangat *"Siap-siap... Cheezu!"*.
  * **Bilah Rana Bawah:** Pengatur timer `3 dtk`, jeda `1 dtk`, tombol rana pil besar *"Say Cheezu!"*, opsi *Foto Tunggal*, *Langsung*, *Simpan*, dan *Baru*.
  * **Deretan Slot Hibrida (`SLOT ANDA`):** 4 kartu bernomor di bagian paling bawah yang masing-masing menyediakan tombol `Unggah` untuk mengganti slot dari galeri perangkat.
* **Versi Mobile (`390x844` — Viewfinder Penuh dengan Bingkai Cahaya Hangat):**
  * **Bilah Atas Melayang:** Pil semi-transparan cokelat tua dengan titik merah + `Jepretan 2 dari 4`.
  * **Kontrol Cepat Kanan Atas (3 Tombol Bundar Ringkas):** `Mirror`, `Warm Light`, dan `Timer 3 dtk / 5 dtk`.
  * **Area Kamera Utama:** Pratinjau kamera penuh dibingkai *overlay* frame terpilih, angka hitung mundur lembut di tengah, serta 4 titik indikator progres (2 terisi kuning cheddar, 2 garis luar).
  * **Bilah Bawah:** Tombol pil `Ulangi` di kiri bawah dan label `Frame: Event` di kanan bawah.

### Layar 4: Realtime LDR Room (Split View)
* **Tujuan:** Menonjolkan fitur pembeda utama Cheezu dengan kejelasan status koneksi WebRTC dan sinkronisasi waktu nyata.
* **Komponen Utama (Desktop Split Horizontal / Mobile Responsif Split Kiri-Kanan atau Atas-Bawah):**
  * **Header Status:** Kartu putih mentega membulat berisi `LDR Room | Kode: CZ-4F8K` (dengan tombol salin tautan) di sisi kiri, dan lencana hijau matcha `Tersambung - 42 ms` di sisi kanan.
  * **Area Dua Kamera:**
    * Kartu Kiri (bingkai pink stroberi `#F28482`): Pil nama `Dimas - Cianjur` + titik aktif merah, pratinjau kamera, dan pil bawah `Kamera aktif`.
    * Kartu Kanan (bingkai hijau matcha `#84A98C`): Pil nama `Pasangan - Bandung` + titik aktif merah, pratinjau kamera, dan pil bawah `Kamera aktif`.
    * **Penghubung Tengah:** Garis putus-putus bertuliskan `WebRTC P2P`, lingkaran kuning cheddar angka hitung mundur `3`, dan teks `Hitung mundur tersinkron di kedua HP`.
  * **Panel Hasil Gabungan (Bawah):** Kartu lebar putih mentega bertuliskan *"Hasil foto gabungan — 1 foto, 2 lokasi berbeda"*, pratinjau mini dua potret berdampingan dengan stiker `<3` di tengah, serta tombol CTA pink stroberi *"Unduh Bersama"*.

### Layar 5: Hasil Foto, Penyuntingan Cepat & Unduh
* **Tujuan:** Memaksimalkan kepuasan estetika, mendorong *UGC sharing* ke media sosial (9:16), dan membuka konversi *upsell* hapus watermark.
* **Komponen Utama (Desktop 2 Kolom 45%/55%, Mobile Stack Vertikal):**
  * **Banner Atas:** Header hijau matcha lembut bertuliskan *"Foto Kamu Sudah Jadi!"* dengan aksen bunga aster.
  * **Area Pratinjau Strip:** Strip foto 1x4 resolusi tinggi yang menonjol dengan watermark halus `cheezu` di bagian bawah frame dan keterangan miring *"Versi gratis: ber-watermark Cheezu"*.
  * **Panel Penyuntingan Cepat (ala Photobox Studio):** Pemilih filter warna hangat (*Original*, *Warm Latte*, *Seoul Soft*, *Retro Film*) dan deretan stiker khas Cheezu yang bisa ditempel (*potongan keju*, *bunga aster*, *sparkle*, *hati*, *telinga kucing*, *pita*).
  * **Tumpukan Tombol Aksi:**
    1. Tombol Utama: `Unduh Foto` (kuning cheddar di desktop / pink stroberi di mobile).
    2. Tombol Viral: `Share ke Instagram Stories (9:16)` (warna plum-indigo `#6D597A`, otomatis menyesuaikan rasio 9:16).
    3. Tombol Sekunder: `Buat Foto Baru` (outline putih mentega).
    4. Tombol Upsell Ringkas: `Hapus Watermark - Rp5.000 (QRIS)` (kuning cheddar lembut).
    5. Banner Promosi Bawah: Kartu kuning cheddar bertuliskan *"Coba LDR Room - Foto Bareng Temanmu!"*.

---

## 5. Keselarasan Ekosistem Jangka Panjang (Catatan Skalabilitas UI)

Saat memperluas desain ke tahap berikutnya, gunakan *design tokens* yang sama untuk modul berikut:
* **Kiosk Layar Sentuh 15,6" (`apps/kiosk`):** Gunakan alur bertahap dengan tombol berukuran besar, sesi 6–8 foto, pilih foto cetak Polaroid 2x3 inci, QRIS di layar, dan QR Code akhir untuk akun sementara 15 hari.
* **Portal Pelanggan 15 Hari (`apps/customer-portal`):** Galeri mobile bergaya tumpukan Polaroid, lencana sisa masa aktif 15 hari, dan kartu aksi kuning cheddar *"✨ Jadikan Foto Hidup (AR Photo) — Rp10.000"* untuk unggah video 5–15 detik (WebAR MindAR).
* **Wedding & Event Portal (`wedding.cheezu.id`):** Kerangka kartu lembut Cheezu dengan warna aksen dinamis mengikuti tema pengantin, tombol pintas *AI Cutout* teman virtual, dan *LDR Room*.

---

## 6. Contoh Perintah Penggunaan untuk AI Lain

Salin salah satu perintah berikut tepat di bawah dokumen ini saat memasukkannya ke **Google Gemini**, **Claude**, atau **Google Stitch**:
* **Untuk Membuat Kode Web Interaktif (Claude / Gemini):** *"Berdasarkan spesifikasi UI/UX Cheezu di atas, buatkan prototipe interaktif 1 halaman penuh menggunakan React + Tailwind CSS (atau HTML/CSS/JS) yang mencakup perpindahan ke-5 layar utama (Home, Pilih Layout & Frame + Bottom Sheet QRIS, Kamera Aktif, LDR Room, dan Halaman Hasil + Stiker) secara responsif untuk Desktop dan Mobile."*
* **Untuk Membuat Desain High-Fidelity (Google Stitch):** *"Generate UI screens mengikuti Design Tokens dan Spesifikasi Layar 1 sampai 5 di atas dalam gaya cozy-warm cream (#FAF6F0) dan cheddar yellow (#F59E0B). Mulai dari Layar 1 versi Desktop (1440x900) dan Mobile (390x844)."*