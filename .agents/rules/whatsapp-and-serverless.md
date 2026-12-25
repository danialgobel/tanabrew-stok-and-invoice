# Aturan Serverless Functions Vercel & Sub-Sistem Otomasi WhatsApp

Setiap developer dan AI Coding Agent wajib mematuhi panduan ini untuk mencegah kegagalan build pada platform Vercel dan menjaga keamanan serta keandalan layanan server Tanabrew:

### 1. Batas Keras 12 Serverless Function Vercel Hobby (SAAT INI 12/12 PENUH!)
* **DILARANG KERAS** menambah file serverless function baru di direktori `api/`.
* Paket Vercel Hobby membatasi maksimal hanya **12 Serverless Functions** dalam satu deployment, dan **seluruh 12 slot saat ini sudah terisi penuh (0 slot tersisa)**.
* Semua fitur baru **wajib** digabungkan ke endpoint yang sesuai menggunakan parameter routing `action` / `task`:
  - WhatsApp: `api/whatsapp.ts` (`status`, `config`, `pair-code`, `disconnect`, `sync_url`).
  - Media Sosial Studio & Token Refresh: `api/meta-sync.ts` (`GET`, `action=tiktok-exchange`, `action=refresh-tokens`).
  - AI Studio: `api/studio-ai.ts`.
  - Cron & Laporan Harian: `api/cron-dispatcher.ts` (wajib `CRON_SECRET` atau token Owner/Dev).
* Jika sebuah endpoint di `api/` sudah terlalu panjang dan perlu dipecah secara modular (misal `cron-dispatcher.ts` atau `meta-sync.ts`), letakkan modul helper-nya **di luar direktori `api/`** (misalnya di `server-lib/`) lalu impor dari file `api/*.ts`, agar Vercel tidak menghitung file helper tersebut sebagai Serverless Function baru.

### 2. Autentikasi & Proteksi Keamanan Server
* **Dilarang keras** menaruh secret fallback hardcoded di kode (`api/` maupun `whatsapp-service/`).
* Sinkronisasi tunnel WhatsApp wajib memakai `WHATSAPP_SERVICE_API_KEY` acak yang tersinkron antara Vercel Environment Variables dan `whatsapp-service/.env`.
* Aksi sensitif (`pair_code`, broadcast `APP_UPDATE`/`OWNER_ANNOUNCEMENT`, `refresh-tokens`, `cron-dispatcher`) wajib memverifikasi role `isAdminRole` / Owner / Master Developer (atau `CRON_SECRET` via `crypto.timingSafeEqual`).
* Semua endpoint API wajib menerapkan CORS origin whitelist ketat (bukan wildcard `*`).

### 3. Penjagaan Keamanan Whitelist Grup WhatsApp
* Akun WhatsApp yang digunakan adalah akun operasional kasir pribadi/toko.
* **Dilarang** menghapus atau melewati pemeriksaan whitelist grup di `api/whatsapp-send.ts` dan `whatsapp-service/src/index.ts`.
* Pengiriman hanya diizinkan ke ID resmi:
  - `120363406655043675@g.us` (Sandbox / Uji Coba)
  - `120363422161770936@g.us` (Produksi Tanabrew Transaksi)

### 4. Integritas Format Dokumen PDF Kasir (100% Identik)
* Seluruh pencetakan dan pengiriman PDF wajib menggunakan `generateInvoicePdfBlob(invoice)` di `src/lib/invoicePdfGenerator.ts`.
* Saat menandai invoice LUNAS, jangan mengubah tata letak, margin (14 mm), warna header tabel (*Sage Green* `#A5D6A7`), atau rekening bank. Satu-satunya yang berubah adalah status LUNAS berwarna hijau (`#2E7D32`), jumlah dibayar = total, dan sisa = 0.

### 5. Standardisasi Hak Akses Pengguna
* Selalu gunakan `isAdminRole` / `isOwnerRole` dari `src/lib/roleUtils.ts` untuk memeriksa hak akses.
* Hindari pengecekan string manual kaku seperti `role !== "admin" && role !== "owner"` yang dapat memblokir peran `developer`/`webdev`.
