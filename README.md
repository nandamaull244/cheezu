# Cheezu Studio Online

Web photo booth dan studio cetak instan dengan dukungan filter HP, pencahayaan layar, kustomisasi bingkai/stiker, pembayaran QRIS, CMS admin, dan foto bareng jarak jauh (LDR Room).

## Struktur Repositori

- `apps/studio`: Aplikasi frontend Next.js (`/` landing, `/select`, `/booth`, `/result`, `/ldr`, `/admin`).
- `services/api`: Backend API NestJS (`frames`, `cms`, `payments`, `sessions`, `ldr`, `storage`).
- `packages/ui-kit`: Design tokens, komponen bersama, dan aset stiker SVG.
- `packages/image-engine`: Kompositor strip foto, filter warna, pattern bingkai, dan ekspor Story 9:16.
- `packages/database`: Skema Prisma PostgreSQL (`Supabase`) dan seed katalog awal.
- `packages/storage`: Adapter penyimpanan lokal dan Supabase Storage.
- `packages/webrtc-sync`: Utilitas sinkronisasi sinyal WebRTC untuk LDR Room.
- `docs/`: Rencana implementasi, proposal MVP, panduan deploy (`docs/DEPLOYMENT.md`), dan referensi desain (`docs/references/`).
- `DESIGN.md`: Arah visual, warna, tipografi, dan dial motion aplikasi.

## Perintah Utama

```bash
pnpm dev           # Jalankan Studio (port 3000) & API (port 4000)
pnpm typecheck     # Cek TypeScript di seluruh workspace
pnpm lint          # Jalankan ESLint (@cheezu/studio)
pnpm build         # Build production seluruh workspace
```
