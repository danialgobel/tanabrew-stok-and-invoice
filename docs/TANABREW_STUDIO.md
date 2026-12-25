# Dokumentasi Arsitektur & Alur Kerja Tanabrew Studio

**Tanabrew Studio** (`/content-planner`) adalah ruang kerja internal untuk perencanaan, produksi, penjadwalan, dan pemantauan performa konten media sosial Tanabrew (Instagram, TikTok, Threads, Facebook).

---

## 1. Struktur File Utama

| Area | File | Fungsi |
|---|---|---|
| Halaman utama | `src/pages/ContentPlanner.tsx` | State loader Firestore, orkestrasi 7 menu, modal AI & modal Catat Postingan |
| Tipe & konstanta | `src/types/studio.ts` | Tipe data 9 koleksi, daftar status, format per platform, warna platform |
| Layanan Firestore | `src/lib/studioService.ts` | CRUD 9 koleksi `studio_*`/`content_*`, perhitungan ER, log aktivitas |
| Parser & embed | `src/lib/studioEmbed.ts` | Normalisasi URL Instagram/TikTok/Threads/Facebook (anti-XSS) |
| Preview postingan | `src/components/studio/StudioPostPreview.tsx` | Embed `iframe` IG resmi & thumbnail oEmbed TikTok |
| Shell & navigasi | `src/components/studio/StudioShell.tsx` | Sidebar desktop (7 menu) & bottom nav mobile (`Beranda, Ide, Produksi, Kalender, Performa` + drawer `Menu`) |
| Dashboard | `src/components/studio/StudioDashboard.tsx` | Sorotan Top Views & Top Likes, ringkasan status, pipeline, jadwal terdekat, tugas saya, perlu perhatian, log |
| Bank Ide | `src/components/studio/StudioIdeaBank.tsx` | Simpan ide mentah, bantu ide AI, konversi 1-klik ke Ruang Produksi |
| Ruang Produksi | `src/components/studio/ProductionWorkspace.tsx` | Search/filter konten, brief, PIC fleksibel, checklist %, variasi multi-platform & caption, link aset, komentar, riwayat |
| Kalender | `src/components/studio/StudioCalendar.tsx` | Tampilan Bulan, Minggu, Daftar; membedakan Batas Produksi vs Tanggal Tayang |
| Arsip Konten | `src/components/studio/StudioLibrary.tsx` | Grid/List semua konten + badge `Ada Link` |
| Performa | `src/components/studio/StudioPerformance.tsx` | Ringkasan metrik, rekap per platform, tabel performa dengan aksi Edit & Hapus |
| Modal Catat Cepat | `src/components/studio/StudioPerformanceModal.tsx` | Input/Edit performa 1 langkah + live preview IG/TikTok + Scan Screenshot AI |
| Modal AI | `src/components/studio/StudioAiModal.tsx` | Bantu Ide, Bantu Brief, dan Bantu Caption via `/api/studio-ai` |
| Pengaturan | `src/components/studio/StudioSettings.tsx` | Kelola Content Pillars, Kampanye, dan status integrasi media sosial |
| Serverless API | `api/studio-ai.ts` | Action: `generate-idea`, `generate-brief`, `generate-caption`, `scan-insight`, `tiktok-oembed` |
| Referensi Rules | `firestore.studio.rules` | Snippet rules 9 koleksi Studio + `isStudioDeveloper()` |

---

## 2. Alur Kerja Harian Tim

### Jalur A — Catat Postingan Tayang & Pantau Performa (1 Langkah)
1. Buka **Dashboard** (atau **Performa**) → tekan **`+ Catat Postingan`**.
2. Pilih platform (**Instagram / TikTok / Threads / Facebook**) & format.
3. Tempel **Link Postingan** → preview cover IG/TikTok otomatis muncul.
4. Isi **Judul Singkat** dan angka **Views, Reach, Likes, Comments, Shares, Saves** — atau tekan **Scan Screenshot AI** untuk membaca angka dari screenshot Insight secara otomatis.
5. Simpan → otomatis muncul di **Sorotan Postingan Terbaik** (Top Views & Top Likes) di bagian atas Dashboard dan masuk ke tabel **Performa** (bisa diedit/dihapus kapan saja).

### Jalur B — Produksi Konten Terencana (Ide → Produksi → Kalender → Tayang)
1. Catat ide di **Bank Ide** (manual atau pakai **Bantu Ide AI**).
2. Tekan **Jadikan Konten** → ide langsung menjadi proyek di **Ruang Produksi** beserta variasi platform awalnya.
3. Lengkapi **Brief & Info**, pilih **Tim PIC** (fleksibel tanpa approval gate), centang **Checklist**, simpan **Link Aset** (Drive/Canva/Figma), dan susun caption + jadwal di tab **Platform**.
4. Pantau jadwal di **Kalender Konten** (Batas Produksi vs Tanggal Tayang).

---

## 3. Integrasi Meta Developer API (`/api/meta-sync.ts`)

- Endpoint `api/meta-sync.ts` (slot ke-12/12 Vercel Hobby) sudah aktif dan mengambil data profil + media Instagram secara aman di server memakai `META_IG_ACCESS_TOKEN` dan `META_IG_USER_ID` (cache CDN 2 menit).
- Untuk memindahkan akun dari akun testing ke akun Instagram resmi Tanabrew (`@tanabrew.tm`), cukup perbarui `META_IG_ACCESS_TOKEN` dan `META_IG_USER_ID` di Vercel Environment Variables lalu redeploy.
- Jika izin `instagram_manage_insights` sudah ditambahkan ke token Meta, angka `views`, `reach`, `saves`, dan `shares` akan otomatis ikut terisi tanpa perlu ubah kode.
