# Aturan Pengembangan Tanabrew Studio (Content Planner)

Aturan ini wajib dipatuhi oleh setiap AI Coding Agent dan Developer sebelum menyentuh fitur **Tanabrew Studio** (`/content-planner`).

---

## 1. Isolasi Modul & Zona Terlarang

1. **Dilarang menyentuh modul operasional inti** saat mengerjakan Tanabrew Studio:
   - Jangan ubah `Beranda.tsx`, `CetakInvoice.tsx`, `UpdateStok.tsx`, `Riwayat.tsx`, `PesananWeb.tsx`, `Obrolan.tsx`, `GodMode.tsx`, atau `whatsapp-service/` kecuali diminta eksplisit.
   - Jangan ubah koleksi Firestore kasir/stok (`products`, `invoices`, `stock_movements`, `activity_logs`, `invoice_counters`, `web_orders`, `users`).
2. **Isolasi CSS Neobrutalism**:
   - Seluruh class `.ts-*` di `src/index.css` **WAJIB** berada di dalam `@layer components { ... }`.
   - Jangan pernah menaruh `.ts-card`, `.ts-btn`, atau `.ts-tag` di luar `@layer components`, karena akan menimpa utility Tailwind (`bg-[#0B4F19]`, `text-[#F6F3EB]`, dll.) dan menyebabkan teks putih hilang di atas latar putih.
   - Untuk kartu/tombol berlatar hijau tua `#0B4F19`, selalu pastikan warna latar dan warna teks `#F6F3EB` eksplisit dan kontras.

---

## 2. Arsitektur Firestore & Perlindungan Kuota Spark Plan

1. **9 Koleksi Khusus Studio** (terpisah dari koleksi kasir):
   - `studio_ideas`
   - `studio_campaigns`
   - `studio_contents`
   - `content_variants`
   - `content_assets`
   - `content_comments`
   - `content_activity_logs`
   - `content_performance`
   - `studio_settings` (dokumen `workspace`)
2. **Dilarang upload file gambar/video/audio ke Firebase Storage atau base64 ke Firestore**:
   - Proyek Firebase `tanabrew` berjalan di **Spark Plan (gratis)** yang juga menopang kasir dan stok harian.
   - Aset produksi wajib disimpan sebagai **link eksternal** (Google Drive, Canva, Figma).
   - Preview postingan wajib menggunakan **link resmi** via `src/lib/studioEmbed.ts` + `StudioPostPreview.tsx` (Instagram `/embed/` iframe, TikTok official public oEmbed). Jangan pernah tambahkan input URL gambar manual untuk cover postingan.
   - **Dilarang keras** menggunakan teknik scraping, spoofing User-Agent crawler, atau anti-bot bypass untuk menarik thumbnail.
3. **Aturan Immutable Field saat `updateDoc`**:
   - Firestore Rules mengunci field `createdAt` dan `createdBy` (serta `createdByUid` / `addedByUid`) agar tidak berubah saat update.
   - Saat menulis fungsi `updateDoc` di `src/lib/studioService.ts`, **selalu buang `createdBy` dan `createdAt`** dari payload update.
4. **Hak Akses Developer (`isStudioDeveloper()`)**:
   - Referensi rules Studio ada di `firestore.studio.rules`.
   - Metode utama adalah Firebase Auth Custom Claim `request.auth.token.developer == true` dengan fallback email master terverifikasi. Jangan baca `users/{uid}.role` di rules Studio selama field `role` di `users/{uid}` belum dikunci immutable.
   - Setiap perubahan `firestore.studio.rules` wajib didelegasikan ke subagent `firestore-rules-author`.

---

## 3. Batas Serverless Vercel Hobby (Maksimal 12 File `api/` — PENUH 12/12!)

1. Saat ini folder `api/` sudah terisi **12 dari 12** slot fungsi Vercel Hobby (penuh!).
2. **DILARANG KERAS membuat file baru di `api/`**.
   - Semua fitur AI & oEmbed Studio masuk ke `api/studio-ai.ts` (env var: `GEMINI_API_KEY_CONTENT_PLANNER`).
   - Semua fitur sinkronisasi Meta / Instagram / Threads masuk ke `api/meta-sync.ts` (env var: `META_IG_ACCESS_TOKEN`, `META_IG_USER_ID`).
   - Jangan pernah expose token atau API key ke frontend (`VITE_*`).

---

## 4. Filosofi Operasional & UX Studio

1. **Tanpa Approval Gate Kaku**:
   - Jangan buat status wajib seperti `Menunggu ACC`, `Needs Approval`, atau penguncian edit berdasarkan jabatan.
   - Penugasan PIC (`Planner`, `Creator`, `Editor`, `Publisher`) bersifat opsional, fleksibel, dan satu orang boleh memegang lebih dari satu peran.
2. **Input 1 Langkah**:
   - Pencatatan performa postingan harus bisa dilakukan langsung dari **Dashboard** maupun **Performa** tanpa memaksa user membuat brief di Ruang Produksi terlebih dahulu (hubungan ke konten produksi bersifat opsional; untuk catatan mandiri gunakan `contentId: "standalone"` dan `variantId: "standalone-<timestamp>"`).
3. **Bahasa & Anti-Slop**:
   - Gunakan Bahasa Indonesia yang natural, singkat, dan langsung ke inti. Hindari karakter em dash (`—`) di copy UI dan hindari teks keterangan berulang.
   - Modal/dialog di Studio wajib memakai `createPortal(..., document.body)` agar aman di mobile maupun desktop.

---

## 5. Checklist Wajib Sebelum Commit & Push

1. Perbarui `src/config/appRelease.ts` (naikkan versi, pindahkan catatan versi lama ke `RELEASE_HISTORY`).
2. Jalankan `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`) — **WAJIB** menggunakan `-p tsconfig.app.json` karena root `tsconfig.json` memiliki `"files": []`.
3. Jalankan `npm test -- --run` (semua unit test harus lulus, termasuk `studioService.test.ts` dan `studioEmbed.test.ts`).
4. Jalankan `npm run build` (otomatis sinkron `package.json` & `public/version.json`).
5. Jalankan `graphify update .`.
6. Jangan pernah stage/push file lokal di luar cakupan (`.gitignore`, `.gitattributes`, `anti-slop/`).
