# PROPOSAL PERENCANAAN MVP (MINIMUM VIABLE PRODUCT)

## CHEEZU

### Studio Online Photo Booth Berbasis Web untuk Generasi Z

> _"Hai, Cheezu! Your Cute Moment Starts Here"_

**Nama** : Nanda Maulana
**NIM** : 5520124001
**Kelas** : IF A 24
**Mata Kuliah** : Technopreneur
**Program Studi** : Teknik Informatika
**Tahun** : 2026

---

## BAB I — PENDAHULUAN

### 1.1 Latar Belakang

Cheezu merupakan bisnis photo booth digital berbasis kiosk, web, dan Augmented Reality (AR) yang ditujukan untuk generasi Z. Pada proposal bisnis sebelumnya telah dijelaskan bahwa target pengguna utama — pelajar, mahasiswa, pengunjung kafe, pengunjung event, pasangan LDR, dan calon pengantin — sering mengalami keterbatasan dari photo booth konvensional: hasil foto berhenti di kertas tanpa nilai digital, alur penggunaan mesin yang rumit dan butuh antrean, biaya yang tidak transparan, serta ketidakmampuan untuk berfoto bersama ketika berjauhan.

Visi Cheezu adalah menghadirkan pengalaman berfoto yang seru, interaktif, dan terjangkau melalui tiga layanan terintegrasi: **Kiosk Photo Booth** fisik, **Studio Online** berbasis browser, dan **Portal Wedding & Event** virtual. Namun, membangun ketiga layanan tersebut sekaligus membutuhkan modal fisik yang besar (satu kiosk ≈ Rp29 juta) dan risiko validasi yang tinggi jika langsung diluncurkan tanpa pengguna awal.

Oleh karena itu, sebelum kiosk fisik beroperasi, Cheezu merancang **MVP (Minimum Viable Product)** berupa **Studio Online** — versi awal platform web yang dapat diakses dari browser tanpa perlu perangkat keras apapun. Studio Online adalah cara Cheezu memvalidasi minat dan kebiasaan pengguna secara nyata, membangun komunitas awal, dan menghasilkan pendapatan pertama dari penjualan frame premium — semua sebelum investasi fisik kiosk dilakukan.

---

## BAB II — KEBUTUHAN PENGGUNA

### 2.1 Profil Pengguna

Pengguna utama MVP Studio Online Cheezu adalah:

- **Pelajar SMA & Mahasiswa** (usia 16–24 tahun) di Cianjur dan sekitarnya, aktif di Instagram dan TikTok, terbiasa mengabadikan momen di kafe atau bersama teman.
- **Pasangan LDR & Kreator Konten** yang ingin berfoto bersama tanpa harus berada di tempat yang sama.
- **Calon pengguna kafe & event** yang belum pernah mencoba kiosk Cheezu karena belum ada secara fisik.
- **Calon pengantin & panitia event kampus** yang ingin mencoba konsep photo booth digital sebelum menyewa paket lengkap.

Semua profil ini memiliki kesamaan: mereka sudah terbiasa dengan layanan berbasis browser dan tidak mau menginstal aplikasi tambahan.

### 2.2 Kebiasaan Pengguna Saat Menggunakan Produk Sejenis

Berdasarkan analisis terhadap kebiasaan target pengguna Cheezu saat menggunakan photo booth atau layanan foto digital lain:

| Kebiasaan Pengguna                                                     | Hambatan yang Dialami                                                                                  | Kebutuhan yang Muncul                                                                 |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Datang ke photobox mal (PhotoBebaz, OURStudio) untuk foto bareng teman | Harus antre, bayar tunai atau QRIS di tempat, foto hanya bisa dilakukan saat datang langsung ke lokasi | Layanan yang bisa diakses kapan saja dari browser tanpa harus ke lokasi fisik         |
| Foto selfie biasa di kamera HP lalu diedit manual                      | Hasil kurang estetik, tidak ada frame/layout photobooth yang khas, proses editing memakan waktu        | Frame photobooth yang langsung bisa dipilih dan diunduh tanpa skill editing           |
| Kirim foto ke teman lewat WA/Instagram untuk "foto bareng" virtual     | Tidak tersinkron, hasilnya tidak terlihat seperti foto booth sesungguhnya, tidak ada layout bersama    | Ruang foto virtual realtime (LDR Room) untuk foto bareng dari dua tempat yang berbeda |
| Beli frame Canva atau preset Instagram berbayar                        | Perlu berlangganan, tidak spesifik untuk photobooth, sulit dipakai langsung                            | Frame premium photobooth dengan harga satuan terjangkau (Rp5.000–Rp20.000)            |
| Berbagi foto di Instagram & TikTok                                     | Foto dari photo booth biasa tidak ada identitas merek yang menarik                                     | Foto dengan watermark Cheezu yang estetis (gratis) atau tanpa watermark (berbayar)    |

### 2.3 Kebutuhan Pengguna terhadap Produk

| Kebutuhan Pengguna                                              | Wujud Fitur pada MVP Studio Online                                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Foto photobooth dari mana saja tanpa perlu ke lokasi fisik      | Studio Online di browser (studio.cheezu.id) berbasis WebRTC — akses langsung via kamera perangkat            |
| Pilihan tampilan foto yang khas dan estetik                     | Pilihan layout: strip vertikal (1×4), horizontal, dan grid 2×2 dengan berbagai frame gratis dan premium      |
| Berfoto bersama teman atau pasangan yang sedang berjauhan (LDR) | Realtime LDR Room — dua kamera dari dua perangkat berbeda tersinkronisasi dan menghasilkan satu foto bersama |
| Bayar mudah via QRIS, harga terjangkau                          | Pembelian frame premium atau akses tanpa watermark mulai Rp5.000 via Midtrans QRIS                           |
| Unduh dan bagikan langsung ke media sosial                      | Unduh foto hasil dengan/tanpa watermark, format JPEG siap share ke Stories (9:16)                            |
| Tidak mau instal aplikasi tambahan                              | Seluruh layanan berjalan di browser (Chrome, Safari) tanpa perlu install apapun                              |

### 2.4 Mengapa Studio Online sebagai MVP

Membangun kiosk fisik membutuhkan investasi awal ≈ Rp29 juta dan belum bisa divalidasi minatnya tanpa pengguna nyata. Studio Online adalah bentuk MVP yang paling hemat biaya dan paling cepat bisa dirilis: tidak butuh perangkat keras, tidak butuh lokasi fisik, dan bisa menjangkau seluruh Indonesia langsung dari hari pertama. Setiap pengguna Studio Online adalah data validasi nyata bahwa konsep Cheezu diminati, sekaligus menjadi calon pelanggan loyal saat kiosk fisik diluncurkan.

---

## BAB III — REVIEW PENGGUNA TERHADAP PRODUK

### 3.1 Asumsi Review Pengguna

Tim Cheezu melakukan uji coba awal (beta testing) terhadap prototype Studio Online kepada 5 profil responden dari target segmen pengguna di Cianjur dan sekitarnya:

| Pengguna (Asumsi)                                                 | Kebiasaan Sebelumnya                                     | Review terhadap Produk                                                                                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Rara, 19 tahun**, mahasiswi UNSUR Cianjur                       | Foto selfie dengan teman di kafe, diposting ke TikTok    | "Langsung bisa pilih frame dan foto dari HP tanpa instal apa-apa, seru banget! Cuma saya mau ada lebih banyak pilihan frame yang tema-nya aesthetic Korea."                                            |
| **Dimas, 21 tahun**, mahasiswa UNPI, punya pacar LDR di Bandung   | Kirim foto masing-masing ke WA lalu edit manual di Canva | "LDR Room-nya gila banget, pertama kali bisa foto bareng pacar secara realtime dari Cianjur dan Bandung. Sempat lag sedikit tapi fotonya bagus. Harga frame Rp5.000 masuk akal."                       |
| **Kirana, 22 tahun**, kreator konten Instagram                    | Beli preset Lightroom dan frame Canva berlangganan       | "Konsepnya segar. Watermark Cheezu-nya cukup estetis jadi tidak terlalu mengganggu. Tapi saya mau ada fitur langsung share ke Instagram Stories dengan rasio 9:16."                                    |
| **Bagas, 24 tahun**, panitia BEM kampus                           | Sewa photo booth konvensional untuk event kampus         | "Ini cocok banget buat event kampus online atau hybrid! Kita bisa kirim link ke peserta, mereka foto sendiri dengan bingkai tema acara. Tapi perlu ada fitur admin untuk upload frame custom sendiri." |
| **Ibu Leni, 35 tahun**, calon pengantin yang sedang survei vendor | Mencari vendor photo booth di Instagram dan WA           | "Saya tidak tahu ada studio online seperti ini. Menarik untuk gladi resik digital tamu. Tapi saya perlu lihat tampilan frame weddingnya lebih elegan dulu sebelum pesan paket."                        |

### 3.2 Ringkasan Review

| Isi Review                                                         | Jumlah   | Jenis               |
| ------------------------------------------------------------------ | -------- | ------------------- |
| Studio Online mudah diakses dari HP tanpa instal aplikasi          | 5 dari 5 | ✅ Positif          |
| LDR Room berhasil menghubungkan dua kamera berbeda secara realtime | 4 dari 5 | ✅ Positif          |
| Pilihan frame / tema masih terbatas, ingin lebih banyak variasi    | 4 dari 5 | ⚠️ Masalah konten   |
| Belum ada fitur share langsung ke Instagram Stories (rasio 9:16)   | 3 dari 5 | ⚠️ Masalah aplikasi |
| LDR Room kadang lag, perlu optimasi koneksi WebRTC                 | 2 dari 5 | ⚠️ Masalah teknis   |
| Belum ada fitur upload frame custom untuk organizer event          | 1 dari 5 | ⚠️ Masalah aplikasi |

### 3.3 Evaluasi Review terhadap Produk

| Temuan Review                                 | Jumlah   | Dampak | Tindak Lanjut pada MVP                                                                                                     |
| --------------------------------------------- | -------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| Variasi frame/tema terbatas                   | 4 dari 5 | Tinggi | Tambah minimal 10 frame gratis (tema: aesthetic Korea, retro, minimalis, birthday, event) + paket frame premium tiap bulan |
| Belum bisa share ke Instagram Stories 9:16    | 3 dari 5 | Tinggi | Tambah tombol "Export ke Stories" dengan crop otomatis ke rasio 9:16                                                       |
| LDR Room kadang lag                           | 2 dari 5 | Sedang | Optimasi WebRTC peer-to-peer; tambah indikator kualitas koneksi dan opsi fallback resolusi rendah                          |
| Tidak ada fitur upload frame custom organizer | 1 dari 5 | Sedang | Jadikan fitur roadmap Tahap 2 (Portal Event) — bukan prioritas MVP                                                         |
| Akses mudah & LDR Room disukai                | 5 dari 5 | —      | Dipertahankan dan dijadikan USP utama konten pemasaran TikTok & Instagram                                                  |

---

## BAB IV — KONSEP MVP

### 4.1 Nama dan Bentuk MVP

**Nama MVP**: Cheezu Studio Online
**URL**: `studio.cheezu.id`

MVP berbentuk **aplikasi web progressif (PWA) mobile-first** yang dapat diakses langsung dari browser Chrome (Android) dan Safari (iOS) tanpa perlu menginstal aplikasi apapun. Pengguna cukup membuka tautan dari bio Instagram/TikTok Cheezu, langsung memilih layout, mengizinkan akses kamera, dan mulai berfoto.

### 4.2 Tujuan MVP

1. **Memvalidasi minat pasar** sebelum investasi kiosk fisik dilakukan: apakah generasi Z benar-benar mau menggunakan photo booth digital berbasis browser.
2. **Membangun pengguna awal** (early adopters) yang bisa menjadi pelanggan loyal saat kiosk fisik diluncurkan di Bulan 3–6.
3. **Menghasilkan pendapatan pertama** dari penjualan frame premium (Rp5.000–Rp20.000) dan fitur tanpa watermark via QRIS Midtrans.
4. **Menguji teknologi inti** yang akan dipakai di kiosk: WebRTC capture, Sharp/Canvas image compositor, Cloudflare R2 storage, dan integrasi Midtrans QRIS.
5. **Membangun brand awareness Cheezu** di Instagram dan TikTok melalui konten yang dihasilkan pengguna (UGC) — setiap foto dengan watermark Cheezu yang dibagikan adalah iklan gratis.

### 4.3 Fitur Inti MVP

Fitur MVP difokuskan pada **tiga alur utama** yang langsung bisa dijalankan pengguna dari HP:

**Alur 1 — Solo Photo Booth (Gratis)**
Pengguna membuka `studio.cheezu.id` → memilih layout (strip 1×4, horizontal, grid 2×2) → memilih frame gratis → mengizinkan kamera → foto otomatis dengan hitung mundur 3-2-1 → hasil foto tersimpan & bisa diunduh (dengan watermark Cheezu).

**Alur 2 — Upgrade Frame Premium (Berbayar)**
Pengguna memilih frame premium → sistem menampilkan harga (Rp5.000–Rp20.000) → scan QRIS Midtrans → pembayaran berhasil → hasil foto tanpa watermark langsung tersedia untuk diunduh.

**Alur 3 — LDR Room (Foto Bersama Jarak Jauh)**
Pengguna membuat LDR Room → sistem menghasilkan link unik → kirim link ke teman/pasangan → teman buka link di HP masing-masing → kedua kamera tersambung realtime via WebRTC → foto bersama tersinkron → satu foto gabungan dihasilkan → bisa diunduh bersama.

### 4.4 Gambaran Teknis Sederhana

Pada tahap MVP, seluruh sistem dibangun di atas **monorepo Turborepo + pnpm** dengan komponen:

- **Frontend** (`apps/studio`): Next.js, mengakses kamera via WebRTC, komposisi frame menggunakan Canvas API di browser.
- **Backend** (`services/api`): NestJS, menangani WebSocket untuk LDR Room synchronization, integrasi Midtrans QRIS untuk pembayaran frame premium, upload file ke Cloudflare R2 (auto-delete 15 hari), dan generate link unik LDR Room.
- **Storage**: Cloudflare R2 — foto tersimpan sementara 15 hari lalu dihapus otomatis.
- **Pembayaran**: Midtrans QRIS dinamis — pengguna scan QR, pembayaran terverifikasi otomatis via webhook.

> [!NOTE]
> Pengembangan perangkat lunak dikerjakan sendiri sehingga biaya sistem awal sangat rendah — hanya VPS (Rp210.000/bulan) dan domain (Rp200.000/tahun).

---

## BAB V — ALUR PENGGUNAAN UNTUK MENGHASILKAN NILAI PRODUK

### 5.1 Penjelasan Alur Penggunaan

Alur penggunaan Studio Online Cheezu melibatkan tiga pihak utama: **Pengguna (User)**, **Platform Studio Online** (`studio.cheezu.id`), dan **Sistem Pembayaran Midtrans**. Bagian yang menjadi fokus MVP adalah alur dari membuka browser hingga mendapatkan foto yang siap dibagikan — baik solo maupun bersama via LDR Room.

![Gambar 5.1 — Diagram Alur Penggunaan Studio Online Cheezu](images/fig_5_1_alur_swimlane.svg)

_Gambar 5.1 Diagram Alur Penggunaan Studio Online Cheezu (Swimlane 3 Pihak: Pengguna / Platform / Midtrans)_

### 5.2 Alur Khusus: LDR Room (Foto Bersama Jarak Jauh)

![Gambar 5.6 — Tampilan LDR Room Cheezu](images/fig_5_6_ldr_room.svg)

_Gambar 5.6 Tampilan LDR Room — Dua Kamera Tersambung Realtime (Split View)_

### 5.3 Prototype Tampilan MVP Studio Online

**A. Halaman Utama Studio (`studio.cheezu.id`)**

Halaman utama menampilkan branding Cheezu yang playful dan colorful, pilihan mode (Solo / LDR Room), serta galeri contoh hasil foto dari frame-frame yang tersedia. Tombol CTA utama: **"Mulai Foto Sekarang — Gratis!"** dan **"Foto Bareng Teman (LDR Room)"**.

![Gambar 5.2 — Tampilan Halaman Utama Studio Online Cheezu](images/fig_5_2_home.svg)

_Gambar 5.2 Tampilan Halaman Utama Studio Online — studio.cheezu.id (Mobile View)_

---

**B. Halaman Pilih Layout & Frame**

Pengguna memilih layout (Strip 1×4 | Horizontal | Grid 2×2) dan frame. Frame gratis ditampilkan lebih dulu dengan badge "FREE". Frame premium diberi badge harga (Rp5.000, Rp10.000, Rp20.000) dan preview thumbnail. Jika memilih frame premium, muncul halaman pembayaran QRIS Midtrans.

![Gambar 5.3 — Tampilan Halaman Pilih Layout & Frame](images/fig_5_3_layout_frame.svg)

_Gambar 5.3 Tampilan Halaman Pilih Layout & Frame (Frame Gratis vs Premium + QRIS)_

---

**C. Halaman Sesi Foto (Kamera Aktif)**

Preview kamera realtime penuh layar dengan overlay frame yang dipilih. Hitung mundur 3-2-1 berjalan otomatis untuk tiap jepretan. Jumlah jepretan menyesuaikan layout (4 jepretan untuk strip, 4 untuk grid 2×2). Ada tombol "Ulangi" jika pengguna tidak puas.

![Gambar 5.4 — Tampilan Halaman Sesi Foto](images/fig_5_4_sesi_foto.svg)

_Gambar 5.4 Tampilan Halaman Sesi Foto (Kamera Aktif + Overlay Frame + Countdown 3-2-1)_

---

**D. Halaman Hasil & Unduh**

Foto hasil ditampilkan besar. Tombol "Unduh Foto" (dengan watermark jika gratis, tanpa watermark jika sudah bayar). Tombol "Share ke Instagram Stories" (crop otomatis 9:16). Tombol "Buat Foto Baru". Di bagian bawah: CTA ringan "Coba LDR Room — Foto Bareng Temanmu!".

![Gambar 5.5 — Tampilan Halaman Hasil & Unduh](images/fig_5_5_hasil_unduh.svg)

_Gambar 5.5 Tampilan Halaman Hasil & Unduh (Foto Jadi + Tombol Download + Share ke Stories)_

### 5.4 Nilai yang Dihasilkan (Value Creation)

| Aspek                  | Nilai bagi Pengguna                                                                     | Nilai bagi Cheezu                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Akses Tanpa Batas**  | Bisa photo booth kapan saja dari HP, tanpa perlu ke lokasi fisik, tanpa instal aplikasi | Menjangkau pengguna di seluruh Indonesia sejak hari pertama tanpa modal fisik               |
| **Koneksi Jarak Jauh** | Pasangan LDR dan teman yang berjauhan bisa berfoto bersama secara realtime              | Fitur unik yang membedakan Cheezu dari photo booth manapun; viral potential tinggi          |
| **Harga Terjangkau**   | Frame gratis tersedia; frame premium mulai Rp5.000 — masuk kantong pelajar              | Pendapatan pertama dari frame premium membuktikan willingness to pay sebelum kiosk dibangun |
| **Konten Siap Share**  | Hasil foto langsung bisa diunduh dan dibagikan ke Instagram/TikTok                      | Setiap foto ber-watermark Cheezu yang dibagikan = iklan gratis (UGC marketing)              |
| **Validasi Teknologi** | Pengguna merasakan langsung WebRTC, QRIS, dan image compositor                          | Tim mendapat data nyata: fitur mana yang paling diminati sebelum bangun kiosk               |

### 5.5 Strategi Penjualan Digital Studio Online

Berdasarkan analisis review pengguna yang mengutamakan konten visual, kemudahan akses, dan sharing ke media sosial, strategi penjualan digital MVP dijalankan melalui:

1. **Akuisisi via TikTok & Instagram Reels**: Konten video "Foto bareng pacar dari beda kota pakai Cheezu!" dan "Photo booth gratis di browser HP, begini caranya!" — satu tautan menuju `studio.cheezu.id` di bio dan caption. Strategi konten: 40% hasil foto & testimonial, 30% engagement (polling tema frame), 20% promosi frame premium, 10% behind the scene teknologi.

2. **Konversi Mandiri di Studio Online**: Pengunjung dari media sosial langsung bisa foto tanpa hambatan (zero friction onboarding — tidak perlu daftar akun untuk foto gratis). Upsell terjadi secara alami: watermark gratis mendorong pengguna untuk beli akses tanpa watermark (Rp5.000–Rp20.000).

3. **UGC sebagai Mesin Pemasaran**: Setiap foto dengan watermark Cheezu yang dibagikan pengguna di Instagram & TikTok adalah iklan organik. Cheezu me-repost konten terbaik ke akun resmi, memberikan reward berupa 1 frame premium gratis.

4. **WhatsApp Business untuk Paket Wedding & Event**: Calon pengantin atau panitia event yang tertarik paket sewa kiosk diarahkan ke WhatsApp Business Cheezu melalui tombol CTA di halaman Studio Online.

---

## BAB VI — RENCANA IMPLEMENTASI DAN KESIMPULAN

### 6.1 Jadwal dan Indikator Keberhasilan MVP

| Tahapan                    | Waktu       | Kegiatan Utama                                                                                                                                                                                 | Target / Indikator Capaian                                                                 |
| -------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Tahap 1 — Fondasi**      | Minggu 1–2  | Setup monorepo Turborepo + pnpm; NestJS backend; Prisma + PostgreSQL schema; Cloudflare R2 (lifecycle 15 hari); integrasi Midtrans QRIS                                                        | Backend API siap; schema tervalidasi; QRIS bisa menerima pembayaran test                   |
| **Tahap 2 — Studio Core**  | Minggu 3–5  | Bangun `apps/studio`: WebRTC camera capture, Canvas compositor (Strip 1×4, Horizontal, Grid 2×2), sistem frame gratis (10 frame awal) + frame premium, watermark engine, unduh & share Stories | Prototype Studio Online live di `studio.cheezu.id`; bisa foto dan unduh dari HP            |
| **Tahap 3 — LDR Room**     | Minggu 6–7  | WebSocket server untuk sinkronisasi dua kamera; signaling WebRTC P2P; generate link unik LDR Room; sinkronisasi countdown dan pengambilan foto                                                 | LDR Room bisa menghubungkan dua HP dari dua lokasi berbeda dan menghasilkan 1 foto bersama |
| **Tahap 4 — Beta Testing** | Minggu 8    | Uji terbatas kepada 30–50 pengguna (kampus UNSUR, UNPI Cianjur, komunitas kreator konten); kumpulkan review; perbaiki bug kritis                                                               | Minimal 30 pengguna aktif; skor kepuasan ≥ 4,0/5                                           |
| **Tahap 5 — Peluncuran**   | Minggu 9–10 | Perbaikan dari beta; optimasi performa mobile; produksi konten TikTok & Instagram perdana; peluncuran resmi                                                                                    | Studio Online live; target 100 sesi foto aktif di bulan pertama                            |

### 6.2 Indikator Keberhasilan MVP (Setelah Rilis)

| Indikator                          | Target Bulan Pertama | Target Bulan 1–2 (Sebelum Kiosk) |
| ---------------------------------- | -------------------- | -------------------------------- |
| Jumlah sesi foto                   | 100+ sesi            | 500+ sesi                        |
| Transaksi frame premium            | 20+ transaksi        | 100+ transaksi                   |
| Rating kepuasan pengguna           | ≥ 4,0/5              | ≥ 4,5/5                          |
| Pengikut Instagram & TikTok        | 300+                 | 1.000+                           |
| Konten UGC yang dibagikan pengguna | 20+ postingan        | 100+ postingan                   |
| LDR Room session                   | 10+ sesi             | 50+ sesi                         |

> [!IMPORTANT]
> Jika target Bulan 1–2 tercapai, Cheezu memiliki bukti validasi pasar yang cukup untuk memulai investasi kiosk fisik pertama (Pilot Kiosk, Bulan 3–6, estimasi modal Rp29 juta).

### 6.3 Rencana Pengembangan Setelah MVP

Setelah Studio Online divalidasi, pengembangan dilanjutkan sesuai tahapan bisnis:

| Tahap           | Waktu       | Fokus                                                                                                                          |
| --------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Pilot Kiosk** | Bulan 3–6   | Bangun 1 kiosk fisik (layar sentuh 15,6", Polaroid Hi-Print ×2, QRIS); tempatkan di kafe/kampus Cianjur; target 100 sesi/bulan |
| **Growth**      | Bulan 7–12  | Tambah kiosk jika sudah profitable; kembangkan Wedding Portal; perluas mitra kafe, kampus, WO                                  |
| **Scale Up**    | Tahun Kedua | Masuk mal; kelola jaringan kiosk dengan Fleet Management Dashboard; ekspansi ke kota lain                                      |

### 6.4 Kesimpulan

Kebutuhan pengguna terhadap Studio Online Cheezu berangkat dari keterbatasan photo booth konvensional yang mengikat pengguna pada lokasi fisik, jam operasional, dan antrian — serta ketidakmampuan photo booth untuk menjembatani jarak. Oleh karena itu, MVP Cheezu Studio Online difokuskan pada tiga fitur inti yang paling krusial: **Solo Photo Booth berbasis browser** (zero friction, tanpa instal), **frame premium dengan QRIS** (validasi willingness to pay), dan **LDR Room** (diferensiasi unik yang belum ada di photo booth manapun).

Berdasarkan hasil asumsi review pengguna, penyempurnaan variasi frame, optimasi share ke Instagram Stories 9:16, dan peningkatan stabilitas WebRTC LDR Room akan memberikan nilai pengalaman yang optimal bagi pengguna, sekaligus membangun brand Cheezu melalui UGC organik di TikTok dan Instagram — jauh sebelum investasi kiosk fisik Rp29 juta dilakukan.

---

_Cheezu — "Hai, Cheezu! Your Cute Moment Starts Here"_
_studio.cheezu.id | @cheezu.id_
