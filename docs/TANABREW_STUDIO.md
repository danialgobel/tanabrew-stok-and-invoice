# Dokumentasi Arsitektur & Alur Kerja Tanabrew Studio

**Tanabrew Studio** (`/content-planner`) adalah ruang kerja internal bertema Neobrutalism editorial untuk perencanaan, produksi, penjadwalan, dan pemantauan performa konten media sosial Tanabrew (**Instagram, Threads, TikTok, dan Facebook**).

---

## 1. Struktur File Utama

| Area | File | Fungsi |
| :--- | :--- | :--- |
| Halaman utama | `src/pages/ContentPlanner.tsx` | State loader Firestore + Live API 3 platform (`/api/meta-sync`), orkestrasi 7 menu, modal AI, modal Catat Postingan, modal Detail Postingan Live, dan handler Refresh Token |
| Tipe & konstanta | `src/types/studio.ts` | Tipe data 9 koleksi Studio, daftar status, format per platform, dan palet warna platform |
| Layanan Firestore | `src/lib/studioService.ts` | CRUD 9 koleksi `studio_*`/`content_*`, rumus Engagement Rate (fallback Views bila Reach kosong), dedup performa, dan log aktivitas |
| Auth Fetch API | `src/lib/studioAuthFetch.ts` | Helper request terautentikasi dengan Firebase ID Token untuk `/api/meta-sync` dan `/api/studio-ai` |
| Parser & embed | `src/lib/studioEmbed.ts` | Normalisasi URL Instagram/TikTok/Threads/Facebook (anti-XSS) |
| Shell & navigasi | `src/components/studio/StudioShell.tsx` | Sidebar desktop (7 menu) & bottom nav mobile (`Beranda, Ide, Produksi, Kalender, Performa` + drawer `Menu`) |
| Komponen Motion | `src/components/studio/StudioMotion.tsx` | `TabPillGlide` (responsive scrollable, anti-potong teks mobile, tap target 44px), `HoldToConfirmButton`, `MagneticButton`, `SearchExpand`, `LiquidHeartButton`, `ButtonToProgress` |
| Dashboard | `src/components/studio/StudioDashboard.tsx` | Switcher 4 tab (`Semua`, `Instagram`, `Threads`, `TikTok`), kartu profil 3 akun interaktif (grid 3 kolom / hero banner), 4 KPI adaptif, grafik tren, 4 kartu sorotan 2x2, galeri live, status produksi, jadwal, tugas, dan log |
| Kartu Live & Threads 1:1 | `src/components/studio/StudioMetaLiveCard.tsx` | Galeri postingan live gabungan IG/Threads/TikTok + `ThreadsPostCover` bergaya asli 1:1 (avatar asli, garis utas vertikal, waktu relatif, teks di atas, media membulat di bawah, ikon aksi Threads) |
| Modal Detail Post Live | `src/components/studio/StudioPostDetailModal.tsx` | Detail 6 metrik + ER + tombol simpan ke Performa + tampilan penuh kartu native Threads 1:1 untuk utas Threads |
| Bank Ide | `src/components/studio/StudioIdeaBank.tsx` | Simpan ide mentah, bantu ide AI, konversi 1-klik ke Ruang Produksi |
| Ruang Produksi | `src/components/studio/ProductionWorkspace.tsx` | Search/filter konten, brief, PIC fleksibel, checklist %, variasi multi-platform & caption, link aset, komentar, riwayat |
| Kalender | `src/components/studio/StudioCalendar.tsx` | Tampilan Bulan (dengan thumbnail cover per tanggal), Minggu, Daftar; membedakan Batas Produksi, Jadwal Rencana, IG/Threads/TikTok Tayang + rekomendasi hari unggah terbaik |
| Arsip Konten | `src/components/studio/StudioLibrary.tsx` | Grid/List arsip produksi + arsip postingan live 3 platform dengan kartu Threads 1:1 |
| Performa | `src/components/studio/StudioPerformance.tsx` | Sinkronisasi real-time data Live API + Firestore, tampilan Kartu & Tabel, pembersih duplikat otomatis, dan catat manual |
| Pengaturan & Token Health | `src/components/studio/StudioSettings.tsx` | Kelola Content Pillars, Kampanye, status koneksi 3 platform Live API, sisa masa berlaku token, dan tombol **Cek & Refresh Token** (khusus Owner/Developer) |
| Serverless AI | `api/studio-ai.ts` | Action: `generate-idea`, `generate-brief`, `generate-caption`, `scan-insight`, `tiktok-oembed` |
| Serverless Live Sync | `api/meta-sync.ts` | Live API Instagram Graph v22, Threads API v1, TikTok Display API v2, OAuth TikTok (`action=tiktok-exchange`), dan auto-refresh token (`action=refresh-tokens`) |
| Aturan Keamanan Live | `firestore.rules` | Aturan RBAC terpadu seluruh proyek termasuk 9 koleksi Studio dan blokir mutlak klien pada `studio_private_tokens` |

---

## 2. Alur Kerja Harian Tim

### Jalur A: Pantau Live & Simpan Performa (Otomatis + 1 Langkah Manual)
1. Buka **Dashboard** atau **Performa**: postingan terbaru dari **Instagram**, **Threads**, dan **TikTok** otomatis tertarik secara live melalui `/api/meta-sync`.
2. Klik kartu akun (Instagram / Threads / TikTok) di tab **Semua** untuk langsung menyaring dashboard ke platform tersebut.
3. Klik postingan mana saja untuk membuka **Modal Detail** (melihat metrik lengkap, Engagement Rate, atau tekan **Simpan ke Performa** untuk mengarsipkan ke Firestore).
4. Untuk input manual (atau platform lain seperti Facebook), tekan **`+ Catat Postingan`** (atau pakai **Scan Screenshot AI**).

### Jalur B: Produksi Konten Terencana (Ide -> Produksi -> Kalender -> Tayang)
1. Catat ide di **Bank Ide** (manual atau pakai **Bantu Ide AI**).
2. Tekan **Jadikan Konten** untuk memindahkan ide ke **Ruang Produksi** beserta variasi platform awalnya.
3. Lengkapi **Brief & Info**, pilih **Tim PIC** (fleksibel tanpa approval gate), centang **Checklist**, simpan **Link Aset** (Google Drive/Canva/Figma), dan susun caption + jadwal di tab **Platform**.
4. Pantau jadwal di **Kalender Konten** (Batas Produksi, Jadwal Rencana, dan postingan Live yang sudah tayang).

---

## 3. Arsitektur Integrasi Live API 3 Platform & Auto-Refresh Token (`/api/meta-sync.ts`)

1. **Instagram (`META_IG_ACCESS_TOKEN`, `META_IG_USER_ID`)**:
   - Menarik profil, followers, media, daily insights (14 hari), dan insights per postingan (`views`, `reach`, `saves`, `shares`).
   - Metadata kesehatan token dilacak di koleksi privat server `studio_private_tokens/instagram`.
   - Mendukung inspeksi expiry presisi via `debug_token` (jika `META_APP_ID` + `META_APP_SECRET` diisi), `ig_refresh_token` otomatis jika memakai token `IGAA...`, atau **System User Token (Never Expires)** untuk operasional tanpa batas waktu.
2. **Threads (`META_THREADS_ACCESS_TOKEN`, `META_THREADS_USER_ID`)**:
   - Menarik profil (termasuk `threads_profile_picture_url` untuk kartu Threads 1:1), daftar utas, media/carousel, daily insights, dan metrik per utas (`views`, `likes`, `replies`, `reposts`, `quotes`).
   - **Auto-Refresh Otomatis**: Menggunakan endpoint resmi `graph.threads.net/refresh_access_token?grant_type=th_refresh_token` (tidak memerlukan app secret) dan menyimpan token segar di `studio_private_tokens/threads`. Cron harian (`api/cron-dispatcher.ts`) memperpanjang otomatis setiap 14 hari setelah usia token >24 jam.
3. **TikTok (`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `studio_private_tokens/tiktok`)**:
   - Menggunakan **TikTok Display API v2** (Login Kit Sandbox untuk akun internal `@tanabrew.tm`, gratis tanpa App Review).
   - Login 1 kali via tombol **Hubungkan TikTok** -> server menyimpan `access_token` + rotating `refresh_token` di `studio_private_tokens/tiktok` dan memperpanjang otomatis di setiap pemanggilan maupun cron harian.
4. **Pengaman Rotasi Manual (`sourceHash`)**:
   - Server menyimpan hash SHA-256 parsial dari env var token. Jika Owner/Developer memperbarui token di Vercel Environment Variables secara manual, server langsung mendeteksi sidik jari baru dan memakai token tersebut tanpa konflik dengan cache Firestore.
5. **Keamanan Mutlak**:
   - Koleksi `studio_private_tokens/{docId}` terkunci `allow read, write: if false;` di `firestore.rules` (hanya Firebase Admin SDK server yang bisa mengakses) dan dikecualikan dari fitur Backup JSON klien di Developer Center.
