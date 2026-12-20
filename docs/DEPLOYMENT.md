# Deploy VPS dengan Docker (langkah demi langkah)

Hasil uji: stack ini sudah dijalankan penuh di Docker (studio + API + Caddy HTTPS). Kamera booth, LDR dua peserta,
upload video AR 20 MB, dan header kamera lolos lewat HTTPS.

## Prasyarat
- VPS Linux (Ubuntu 22.04/24.04), minimal 2 vCPU / 2 GB RAM, dan **domain** yang A-record-nya mengarah ke IP VPS.
  Kamera browser hanya aktif lewat HTTPS, jadi domain wajib (alamat `http://IP:3001` tidak akan menyalakan kamera).
- Firewall VPS membuka: 22, 80, 443. Untuk LDR lintas operator seluler: juga 3478 (TCP/UDP) dan 49160-49200 (UDP).
- VPS butuh internet saat build (font Google dan paket npm diunduh).

## Langkah
1. **Pasang Docker**: `curl -fsSL https://get.docker.com | sh`, lalu `sudo usermod -aG docker $USER` dan login ulang.
2. **Ambil kode**: `git clone <url-repo> cheezu && cd cheezu`.
3. **Buat `.env`**: `cp .env.docker.example .env`, lalu isi minimal:
   - `SITE_ADDRESS=studio.domainmu.com` dan `CORS_ORIGIN=https://studio.domainmu.com`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET` (acak, minimal 32 karakter). Jangan pakai nilai bawaan.
   - `DATABASE_URL` (Supabase Session Pooler IPv4, atau jalankan profil `local-db`), dan storage (`SUPABASE_*` atau `R2_*`).
   - Produksi Midtrans: `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION=true`, `ENABLE_DEMO_PAYMENT=false`.
4. **(Opsional, disarankan) TURN untuk LDR**: isi `TURN_URL=turn:IP_VPS:3478?transport=udp,turn:IP_VPS:3478?transport=tcp`,
   `TURN_PASSWORD`, `TURN_EXTERNAL_IP=IP_VPS`. Nilai TURN ditanam saat build, jadi isi sebelum langkah 5.
5. **Build dan jalankan**:
   - Tanpa TURN: `docker compose --profile https up -d --build`
   - Dengan TURN: `docker compose --profile https --profile turn up -d --build`
6. **Sinkronkan skema database** (sekali, dan setiap kali `schema.prisma` berubah):
   `docker compose run --rm --no-deps api sh -c "cd /app/packages/database && ./node_modules/.bin/prisma db push"`
7. **Cek**: `docker compose ps` (api dan studio `healthy`), lalu buka `https://studio.domainmu.com/api/v1/health`
   (`"database":"postgresql"`, `"storage"` bukan `local-fallback`). Caddy mengurus sertifikat Let's Encrypt otomatis
   (butuh domain sudah mengarah ke VPS dan port 80/443 terbuka).
8. **Uji di HP**: buka `/booth` (kamera menyala), buat ruang di `/ldr` dan gabung dari dua HP di jaringan berbeda,
   login `/admin`, tab CMS lalu Background (unggah 1600x1600 px).

## Update versi
`git pull && docker compose --profile https up -d --build`, lalu ulangi langkah 6 bila skema berubah.

## Catatan
- Tanpa `DATABASE_URL`, API jalan di mode memori (data hilang saat restart). Tanpa `SUPABASE_*`/`R2_*`, file disimpan di volume
  `cheezu_storage` (aman untuk uji, bukan untuk banyak pengguna).
- Log: `docker compose logs -f api studio caddy`. Backup: volume `cheezu_storage` dan database.

---

# Panduan Deploy Produksi Cheezu Studio Online (Tahap 1)

## 1. Checklist Keamanan Sebelum Go-Live
1. **Ganti Password Database Supabase** di *Project Settings → Database*.
2. **Rotate `service_role` Key** di *Project Settings → API Keys*.
3. **Ubah Kredensial Admin CMS** di environment production (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET` minimal 32 karakter acak).
4. Set `NODE_ENV="production"` dan `ENABLE_DEMO_PAYMENT="false"` saat sudah memakai kunci Midtrans asli.

---

## 2. Deploy Backend (`services/api`) ke Railway / Render / VPS
- **Root / Workdir**: root monorepo (`photo-workspace`)
- **Build Command**:
  ```bash
  pnpm install --frozen-lockfile && pnpm --filter @cheezu/database db:generate && pnpm --filter @cheezu/api build
  ```
- **Start Command**:
  ```bash
  node services/api/dist/main.js
  ```
- **Environment Variables wajib**:
  - `PORT=4000`
  - `NODE_ENV=production`
  - `CORS_ORIGIN=https://studio.cheezu.id` (sesuaikan domain frontend Vercel kamu)
  - `DATABASE_URL` → pakai **Session Pooler URI** dari tombol *Connect* di Supabase Dashboard
  - `SUPABASE_URL=https://<project-ref>.supabase.co`
  - `SUPABASE_SERVICE_ROLE_KEY=<service_role_key>`
  - `SUPABASE_STORAGE_BUCKET=cheezu-assets` (pastikan bucket **Public**)
  - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET`
  - `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION=true` (atau `false` untuk Sandbox), `ENABLE_DEMO_PAYMENT=false`

- **Webhook Midtrans**:
  Di Midtrans Dashboard (*Settings → Payment Notification URL*), isi:
  `https://<domain-api-kamu>/api/v1/payments/midtrans/webhook`

---

## 3. Deploy Frontend (`apps/studio`) ke Vercel
- **Framework Preset**: Next.js
- **Build Command** (dari root monorepo):
  `pnpm turbo run build --filter=@cheezu/studio`
- **Output Directory**: `apps/studio/.next`
- **Environment Variable**:
  - `NEXT_PUBLIC_API_URL=https://<domain-api-kamu>`

---

## 4. Verifikasi Pasca-Deploy
1. Buka `https://<domain-api-kamu>/api/v1/health` → pastikan `"status": "ok"`, `"database": "postgresql"`, `"storage": "supabase"`.
2. Login ke `https://<domain-studio-kamu>/admin` → unggah template Canva PNG, atur stiker, dan aktifkan banner promo/campaign.
3. Buka `/ldr` di dua perangkat terpisah untuk menguji WebRTC P2P + sinkronisasi countdown lintas jaringan.
