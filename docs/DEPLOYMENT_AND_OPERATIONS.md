# Panduan Deployment & Operasional Jangka Panjang (Deployment & Operations)

Dokumen ini berisi panduan konfigurasi variabel lingkungan (*environment variables*), prosedur rilis, backup/pemulihan data v2, dan operasional harian **Tanabrew Stock & Invoice + Tanabrew Studio**.

> Untuk checklist tugas manual rutin Owner/Developer dan peta rollback checkpoint lengkap, lihat [Runbook Keamanan & Pemeliharaan](SECURITY_AND_MAINTENANCE_RUNBOOK.md).

---

## 1. Alur Rilis & Integrasi Berkelanjutan (CI/CD)

Repositori terhubung langsung dengan **Vercel (Hobby Tier)** melalui GitHub cabang `main`:
1. Setiap commit yang di-push ke `main` memicu build produksi:
   ```bash
   npm run build
   ```
   Perintah ini otomatis menjalankan `node scripts/sync-version.js` untuk menyinkronkan versi `src/config/appRelease.ts` ke `package.json` dan `public/version.json`, lalu menjalankan `vite build`.
2. Konfigurasi cache di `vercel.json`:
   - `/version.json`: `Cache-Control: no-store, no-cache, must-revalidate, max-age=0` (deteksi versi instan oleh `AutoUpdateBanner.tsx`).
   - `/assets/(.*)`: `Cache-Control: public, max-age=31536000, immutable`.
   - Cron harian terjadwal: `/api/cron-dispatcher` setiap hari pukul `0 16 * * *` UTC (**23:00 WIB**), diamankan oleh header `Authorization: Bearer $CRON_SECRET`.

---

## 2. Variabel Lingkungan (Vercel Environment Variables)

Jangan pernah memasukkan nilai rahasia ke dalam file kode atau repositori Git. Seluruh variabel rahasia diatur di **Vercel Project Settings > Environment Variables**:

### A. Frontend (Publik, Prefiks `VITE_`)
| Nama Variabel | Deskripsi |
| :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Kunci konfigurasi klien Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | Domain auth Firebase |
| `VITE_FIREBASE_PROJECT_ID` | ID proyek Firebase (`tanabrew`) |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket konfigurasi Firebase |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID Firebase |
| `VITE_FIREBASE_APP_ID` | ID aplikasi web Firebase |
| `VITE_ONESIGNAL_APP_ID` | App ID OneSignal Web Push |
| `VITE_SPREADSHEET_API` | Endpoint integrasi spreadsheet (opsional) |

### B. Backend Serverless (Privat Server-Only — DILARANG Prefiks `VITE_`)
| Nama Variabel | Dipakai Oleh | Deskripsi |
| :--- | :--- | :--- |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Semua API Admin SDK | Kredensial Service Account Firebase Admin |
| `CRON_SECRET` | `api/cron-dispatcher.ts`, `api/meta-sync.ts` | Secret acak 32-byte autentikasi Vercel Cron & maintenance token |
| `ONESIGNAL_REST_API_KEY` | `api/send-notification.ts` | Kunci REST API pengiriman notifikasi push |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `RESEND_API_KEY` | `api/cron-dispatcher.ts` | Pengiriman email laporan omzet harian otomatis (PDF) |
| `WHATSAPP_SERVICE_URL` | `api/whatsapp*.ts` | URL cadangan tunnel daemon kasir jika Firestore kosong |
| `WHATSAPP_SERVICE_API_KEY` | `api/whatsapp*.ts` & `whatsapp-service/.env` | Secret acak 32-byte autentikasi gateway <-> laptop kasir |
| `GEMINI_API_KEY_CONTENT_PLANNER` | `api/studio-ai.ts` | Kunci API Gemini untuk AI Studio (ide, brief, caption, scan insight) |
| `META_IG_ACCESS_TOKEN`, `META_IG_USER_ID` | `api/meta-sync.ts` | Token & User ID akun Instagram `@tanabrew.tm` |
| `META_THREADS_ACCESS_TOKEN`, `META_THREADS_USER_ID` | `api/meta-sync.ts` | Token awal & User ID Threads `@tanabrew.tm` (auto-refresh di `studio_private_tokens/threads`) |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | `api/meta-sync.ts` | Kredensial TikTok Display API v2 (token auto-refresh di `studio_private_tokens/tiktok`) |
| `META_APP_ID`, `META_APP_SECRET` *(Opsional)* | `api/meta-sync.ts` | Jika diisi, mengaktifkan inspeksi `debug_token` presisi untuk token IG `EAA...` |
| `ENABLE_TEAM_CHAT` *(Opsional, default off)* | `api/team-chat.ts` | Set `"true"` hanya jika Obrolan Tim ingin diaktifkan kembali |

---

## 3. SOP Rilis Versi Baru & Titik Balik (Rollback Discipline)

Sebelum melakukan `git push` untuk rilis kode/UI baru:
1. Perbarui `src/config/appRelease.ts` (naikkan versi, pindahkan catatan rilis sebelumnya ke `RELEASE_HISTORY`, tanpa em dash pada copy UI).
2. Pastikan jumlah file `.ts` di direktori `api/` tetap **<= 12** (batas keras Vercel Hobby).
3. Jalankan pemeriksaan wajib (seluruhnya harus exit code `0`):
   ```bash
   npm run typecheck
   npm test -- --run
   npm run build
   graphify update .
   ```
4. Stage hanya file yang relevan (**jangan pernah** stage `.gitignore`, `.gitattributes`, `.env*`, atau `anti-slop/`), commit, buat tag checkpoint bila perubahan signifikan (`git tag -a checkpoint/<nama> -m "..."`), lalu push:
   ```bash
   git push origin main
   git push origin checkpoint/<nama>
   ```
5. Jika ada perubahan pada `firestore.rules`, wajib delegasikan ke subagent `firestore-rules-author`, validasi rules, buat backup rules lama terlebih dahulu, lalu deploy dengan `firebase deploy --only firestore:rules`.

---

## 4. Prosedur Cadangan & Pemulihan Data (Full Backup v2)

### A. Pencadangan Penuh Bulanan (Format v2 — 16 Koleksi + Timestamp Utuh)
1. Masuk ke **Developer Center** (`/god-mode`) menggunakan akun Master Developer / Owner.
2. Buka tab **Backup**, lalu klik **"Export Full Backup JSON v2 (16 Koleksi)"**.
3. File `tanabrew-full-backup-v2-*.json` mencakup seluruh **7 koleksi operasional inti** dan **9 koleksi Tanabrew Studio** dengan tipe `Timestamp` Firestore terjaga utuh, sementara koleksi rahasia server (`studio_private_tokens`, dll.) dikecualikan secara otomatis.
4. Simpan file backup ke **Google Drive pribadi Tanabrew** (jangan pernah unggah ke GitHub publik).

### B. Pencadangan Riwayat Transaksi (CSV)
- Buka **Riwayat** (`/riwayat`) -> klik **Export CSV** untuk arsip spreadsheet pembukuan.

### C. Pemulihan Data (*Restore*)
- Buka `/god-mode` > tab **Backup** -> pilih file JSON backup (mendukung format **v1 maupun v2**).
- Sistem menampilkan ringkasan konfirmasi (format versi, jumlah koleksi, jumlah dokumen) sebelum menulis secara batch (400 dokumen/batch) dengan memulihkan seluruh `Timestamp` menjadi tipe asli Firestore.

---

## 5. Operasional Harian WhatsApp Service & Laptop Kasir

Untuk panduan teknis lengkap, lihat [Panduan Integrasi Otomasi WhatsApp & Hybrid Daemon](WHATSAPP_INTEGRATION.md).

### A. Pengoperasian Melalui Desktop Shortcut
1. **`Nyalakan WhatsApp Tanabrew.lnk`**: Menjalankan port `3001` dan Cloudflare Tunnel secara tersembunyi saat toko buka.
2. **`Cek Status WhatsApp Tanabrew.lnk`**: Memeriksa port `3001`, autentikasi WhatsApp, dan URL tunnel aktif (membaca `WHATSAPP_SERVICE_API_KEY` langsung dari `whatsapp-service/.env`).
3. **`Matikan WhatsApp Tanabrew.lnk`**: Menghentikan Node.js dan Cloudflare saat toko tutup.

### B. Manajemen Daya & Suhu Laptop Kasir
- Gunakan profil daya **Balanced** (suhu kerja 38°C–45°C).
- Setel layar mati otomatis 5–10 menit (tidak mematikan daemon), dan setel **Sleep: Never** saat tersambung charger agar koneksi server WhatsApp tetap siaga.
