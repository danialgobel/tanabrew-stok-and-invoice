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
   - `studio_ideas`, `studio_campaigns`, `studio_contents`, `content_variants`, `content_assets`, `content_comments`, `content_activity_logs`, `content_performance`, `studio_settings` (dokumen `workspace`).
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

## 3. Batas Serverless Vercel Hobby (12/12 PENUH — 0 Slot Tersisa!)

1. Direktori `api/` sudah terisi **12 dari 12** slot fungsi Vercel Hobby (**PENUH**).
2. **DILARANG KERAS membuat file baru di `api/`**:
   - Fitur AI & oEmbed Studio masuk ke `api/studio-ai.ts` (`GEMINI_API_KEY_CONTENT_PLANNER`).
   - Fitur Live API Instagram, Threads, TikTok, OAuth exchange TikTok, dan auto-refresh token (`action: "refresh-tokens"`) masuk ke `api/meta-sync.ts`.
   - Jangan pernah expose token/secret ke frontend (`VITE_*`) atau log konsol.

---

## 4. Filosofi Operasional & UX Studio

1. **Tanpa Approval Gate Kaku**: Penugasan PIC bersifat fleksibel dan opsional.
2. **Input 1 Langkah & Sinkron Real-Time**: Performa menggabungkan data Live API (IG, Threads, TikTok) + Firestore secara real-time, dengan rumus ER fallback ke `views` bila `reach` kosong.
3. **Mobile-First & Anti-Slop**:
   - Tab platform (`TabPillGlide` `scrollable` `size="lg"`) wajib menampilkan label penuh (`Semua`, `Instagram`, `Threads`, `TikTok`) dengan target sentuh 44px tanpa terpotong di layar HP.
   - Hindari karakter em dash (`—`) di copy UI dan hindari teks pengulangan ganda.
   - Modal/dialog wajib memakai `createPortal(..., document.body)`.

---

## 5. Checklist Wajib Sebelum Commit & Push

1. Perbarui `src/config/appRelease.ts` jika ada perubahan kode/UI (naikkan versi, pindahkan rilis lama ke `RELEASE_HISTORY`).
2. Pastikan jumlah file `.ts` di `api/` tetap `12`.
3. Jalankan `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`), `npm test -- --run`, dan `npm run build` (semua harus exit code `0`).
4. Jalankan `graphify update .`.
5. Jangan pernah stage/push file lokal di luar cakupan (`.gitignore`, `.gitattributes`, `.env*`, `anti-slop/`).
