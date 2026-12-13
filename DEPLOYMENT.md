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
