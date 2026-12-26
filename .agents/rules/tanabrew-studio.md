# Aturan Pengembangan Tanabrew Studio (Content Planner)

Aturan ini wajib dipatuhi oleh setiap AI Coding Agent dan Developer sebelum menyentuh fitur **Tanabrew Studio** (`/content-planner`).

---

## 1. Isolasi Modul & Zona Terlarang

1. **Dilarang menyentuh modul operasional inti** saat mengerjakan Tanabrew Studio:
   - Jangan ubah `Beranda.tsx`, `CetakInvoice.tsx`, `UpdateStok.tsx`, `Riwayat.tsx`, `PesananWeb.tsx`, `Obrolan.tsx`, `GodMode.tsx`, atau `whatsapp-service/` kecuali diminta eksplisit.
   - Jangan ubah koleksi Firestore kasir/stok (`products`, `invoices`, `stock_movements`, `activity_logs`, `invoice_counters`, `web_orders`, `users`).
2. **Isolasi CSS Neobrutalism**:
   - Seluruh class `.ts-*` di `src/index.css` **WAJIB** berada di dalam `@layer components { ... }`.
   - Jangan pernah menaruh `.ts-card`, `.ts-btn`, atau `.ts-tag` di luar `@layer components`, karena akan menimpa utility Tailwind (`bg-[#0B4F19]`, `text-[#F6F3EB]`, dll.).
   - Untuk kartu/tombol berlatar hijau tua `#0B4F19`, selalu pastikan warna latar dan teks `#F6F3EB` eksplisit dan memenuhi kontras WCAG AA.

---

## 2. Arsitektur Firestore & Perlindungan Kuota Spark Plan

1. **9 Koleksi Khusus Studio** (seluruhnya masuk Full Backup v2 dan dilindungi oleh live `firestore.rules`):
   - `studio_ideas`, `studio_campaigns`, `studio_contents`, `content_variants`, `content_assets`, `content_comments`, `content_activity_logs`, `content_performance`, `studio_settings` (dokumen `workspace` untuk Owner/Developer dan dokumen `roles` 100% khusus Master Developer).
2. **Koleksi Token Privat Server-Only (`studio_private_tokens/{instagram|threads|tiktok}`)**:
   - Terkunci mutlak `allow read, write: if false;` di `firestore.rules`.
   - Hanya boleh diakses oleh Firebase Admin SDK di `api/meta-sync.ts`. **Dilarang keras** mengirim isi token mentah ke frontend atau memasukkannya ke export Backup JSON klien.
3. **Dilarang upload file binary media ke Firebase Storage atau base64 ke Firestore**:
   - Aset produksi wajib berupa **link eksternal** (Google Drive, Canva, Figma).
   - Pratinjau postingan live memakai data resmi API di `/api/meta-sync` (Instagram Graph v22, Threads API v1, TikTok Display API v2) dengan kartu native 1:1 `ThreadsPostCover` (ringan tanpa iframe embed).
   - **Dilarang keras** menggunakan teknik scraping, spoofing User-Agent crawler, atau anti-bot bypass.
4. **Aturan Immutable Field saat `updateDoc`**:
   - Live `firestore.rules` mengunci field `createdAt`, `createdBy`, `createdByUid`, `proposedByUid`, dan `addedByUid` agar tidak berubah saat update. Selalu buang field tersebut dari payload `updateDoc` di `src/lib/studioService.ts`.
5. **Perubahan Firestore Rules**:
   - Seluruh rules Studio kini sudah menyatu di file utama `firestore.rules` (dengan `isMasterDeveloper()` berbasis custom claim `developer == true` dan email terverifikasi; `users/{uid}.role` juga sudah dikunci immutable).
   - Setiap perubahan `firestore.rules` wajib didelegasikan ke subagent `firestore-rules-author`.

---

## 3. Batas Serverless Vercel Hobby (12/12 PENUH, 0 Slot Tersisa!)

1. Direktori `api/` sudah terisi **12 dari 12** slot fungsi Vercel Hobby (**PENUH**).
2. **DILARANG KERAS membuat file baru di `api/`**:
   - Fitur AI & oEmbed Studio masuk ke `api/studio-ai.ts` (`GEMINI_API_KEY_CONTENT_PLANNER`).
   - Fitur Live API Instagram, Threads, TikTok, OAuth exchange TikTok, dan auto-refresh token (`action: "refresh-tokens"`) masuk ke `api/meta-sync.ts`.
   - Jika suatu saat perlu memecah helper server yang panjang, letakkan di folder luar `api/` (misal `server-lib/`) agar jumlah endpoint di `api/` tetap `12`.
   - Jangan pernah expose token/secret ke frontend (`VITE_*`) atau log konsol.

---

## 4. Filosofi Operasional, Struktur 5 Tab & UX Studio

1. **Identitas Visual Tetap Neobrutalism Editorial**:
   - Pertahankan tema `#0B4F19`, `#F6F3EB`, `#F6D658`, `2px solid #161614` (redesign ke tema pastel dibatalkan agar panggung thumbnail tetap lega dan tegas).
2. **Navigasi 4 Tab Utama (`StudioSection`)**:
   - Studio memakai 4 tab utama yang tampil lega di Bottom Nav HP tanpa drawer tersembunyi: `dashboard` (Beranda), `content` (Konten, sub-tab `Bank Ide` | `Kalender` + jadwal 1 klik dari Bank Ide + badge Views/ER | `Produksi`), `performance` (Performa & Arsip, sub-tab `Performa Live` + Audit Performa AI cache 6 jam | `Arsip Konten`), dan `settings` (Pengaturan).
3. **Role Studio Fleksibel, Notif Estafet & Opsi B Format AI**:
   - Developer mengatur peran tim (`Lead`, `Planner`, `Creator`, `Editor`, `Publisher`, boleh rangkap) di `studio_settings/roles` untuk auto-fill petugas, kartu **Giliran Kamu**, tombol estafet 1-klik, dan push notif OneSignal `STUDIO_WORKFLOW` tertarget (`?content=<id>`), sementara semua anggota aktif tetap bebas mengeksekusi seluruh tahap konten.
   - `StudioAiModal` + `api/studio-ai.ts` mendukung pemilihan 1 platform (3 variasi ide untuk format terpilih atau Otomatis) maupun 2 sampai 4 platform sekaligus dengan format spesifik per platform (Opsi B).
   - Performa menggabungkan data Live API (IG, Threads, TikTok) + Firestore secara real-time dengan ID deterministik (`ig_<id>`, `th_<id>`, `tt_<id>`) agar bebas duplikat, dan rumus ER fallback ke `views` bila `reach` kosong.
4. **Mobile-First, Kontras AAA & Anti-Slop**:
   - `StudioShell` memakai `overflow-x-clip`, `100dvh`, `self-start` pada `<aside>` desktop, dan 1 `<h1>` tunggal responsif.
   - Jangan memasang `min-w-[200px]` pada `<SearchExpand>` karena menimbulkan area klik mati saat tertutup.
   - `HoldToConfirmButton` (`#FFFFFF` di `#991B1B` saat aktif) dan `ButtonToProgress` (`#F6F3EB` di `#0B4F19` saat berjalan) wajib menjaga kontras AAA di seluruh fase progres dan mendukung keyboard (`Enter`/`Space`).
   - Pesan error API/Firestore/Scan AI wajib tampil jujur memakai warna error merah (`#F3C1C1` + `role="alert"`), bukan hijau sukses. Hindari ikon `Sparkles` generik pada aksi non-AI, karakter em dash di teks UI, dan pastikan seluruh modal memakai `createPortal(..., document.body)` + tombol `Escape`.

---

## 5. Checklist Wajib Sebelum Commit & Push

1. Perbarui `src/config/appRelease.ts` jika ada perubahan kode/UI (naikkan versi, pindahkan rilis lama ke `RELEASE_HISTORY`).
2. Pastikan jumlah file `.ts` di `api/` tetap `12`.
3. Jalankan `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`), `npm test -- --run`, dan `npm run build` (semua harus exit code `0`).
4. Jalankan `graphify update .`.
5. Jangan pernah stage/push file lokal di luar cakupan (`.gitignore`, `.gitattributes`, `.env*`, `anti-slop/`).
