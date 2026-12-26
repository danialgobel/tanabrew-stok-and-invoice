# Runbook Keamanan, Pemeliharaan & Checklist Tugas Manual (Tanabrew)

Dokumen ini adalah panduan operasional terstruktur pasca pengerjaan hardening dan optimasi menyeluruh **Tahap 1 s/d Tahap 5 (`v3.21.1` – `v3.22.1`)**. Gunakan dokumen ini sebagai rujukan utama bagi Owner, Master Developer, dan AI Coding Agent ke depannya.

---

## 1. Ringkasan Status Keamanan & Ketahanan Sistem (`v3.22.1`)

| Area | Status Saat Ini | Detail Terverifikasi |
| :--- | :--- | :--- |
| **Master Developer** | Aktif & Terverifikasi | `danialgobel26@gmail.com` (`role: "webdev"`, custom claim `developer: true`), dilindungi dari modifikasi/impersonation oleh pihak lain di `api/admin-users.ts` dan `firestore.rules`. |
| **Autentikasi Endpoint Server** | Terkunci | `api/cron-dispatcher.ts` wajib `CRON_SECRET` atau Owner/Dev token; `api/whatsapp.ts` wajib `WHATSAPP_SERVICE_API_KEY` acak tanpa fallback hardcoded; `api/send-notification.ts` membatasi broadcast ke Owner/Dev; `api/meta-sync.ts` wajib Firebase ID Token (dan `CRON_SECRET` / Owner+Dev untuk `refresh-tokens`). |
| **Firestore Security Rules** | Live RBAC (`firestore.rules`) | Dideploy ke proyek `tanabrew`: self-register dikunci `role == 'staff'`, `users/{uid}.role` immutable untuk non-Master Dev, hapus produk/invoice dikunci Owner/Dev, transaksi kasir potong stok aman, dan koleksi privat server (`studio_private_tokens`, `system_settings`, `team_messages`, `system`) dikunci `allow read, write: if false`. |
| **Firebase Storage Rules** | Siaga (`storage.rules`) | Proyek `tanabrew` saat ini tidak mengaktifkan Firebase Storage (foto produk memakai Cloudinary CDN / aset statis `/public/`). File `storage.rules` default-deny tersedia di repo jika Storage suatu saat diaktifkan. |
| **Obrolan Tim (`/obrolan`)** | Dinonaktifkan Sementara | Halaman tetap bisa dibuka dengan keterangan status; 0 polling, 0 Firestore reads, `api/team-chat.ts` mengembalikan `503` kecuali `ENABLE_TEAM_CHAT=true`. |
| **Efisiensi Kuota Spark Plan** | Dioptimalkan | Listener badge disatukan di `src/hooks/useNavBadges.ts`, `products/config_pricelist` (~205 KB base64) dikecualikan di query `useProducts.ts` & `api/public-store.ts`, `AutoUpdateBanner.tsx` murni memakai `/version.json`, dan `dismissed_activity_ids` dibatasi 50 item terakhir. |
| **Auto-Refresh Token Studio** | Aktif (Threads & TikTok) | Threads (`th_refresh_token`) dan TikTok (`refresh_token`) diperpanjang otomatis di server lewat `studio_private_tokens` + cron harian. Instagram (`EAA...`) dipantau kesehatannya harian dan memberi alert bila <= 10 hari / gagal. |
| **Full Backup & Restore v2** | Teruji Live | Export & restore 16 koleksi (7 operasional inti + 9 Tanabrew Studio) secara batch dengan preservasi tipe `Timestamp` Firestore dan pengecualian koleksi rahasia server. |
| **Keamanan Repo Publik** | Bersih (0 Secret) | Hasil pemindaian seluruh file terlacak Git memastikan tidak ada token Meta, kunci TikTok, private key Firebase, atau `.env` yang masuk ke repositori publik. |

---

## 2. Checklist Tugas Manual Owner / Master Developer (Tidak Bisa Dilakukan AI Agent)

Hal-hal di bawah ini melibatkan akun pribadi, dashboard eksternal (Meta, TikTok, Firebase, Vercel, Google Drive), atau perangkat fisik (laptop kasir / Android / iOS), sehingga harus dieksekusi langsung oleh **Bel (Master Developer / Owner)**.

### A. Prioritas Tinggi (Lakukan Minggu Ini)

- [ ] **1. Pindahkan File Backup JSON ke Penyimpanan Cloud Pribadi (Off-Site)**
  - File backup terverifikasi (`tanabrew-full-backup-v2-2026-12-25T15-23-23-762Z.json`, ~2,25 MB, 2.716 dokumen, 3.270 Timestamp utuh, 0 secret server) saat ini berada di folder `D:\Downloads\`.
  - Pindahkan/salin ke folder **Google Drive pribadi Tanabrew** (akses restricted/hanya Owner & Developer).
  - **LARANGAN KERAS**: Jangan pernah memindahkan file backup ke dalam folder repositori Git karena repositori bersifat **publik** dan file backup memuat data transaksi pelanggan serta email tim.

- [ ] **2. Verifikasi Daemon WhatsApp di Laptop Kasir**
  - Di Tahap 1, `WHATSAPP_SERVICE_API_KEY` baru telah disinkronkan antara Vercel dan `whatsapp-service/.env` lalu daemon sudah di-build ulang.
  - Jalankan shortcut `Nyalakan WhatsApp Tanabrew.lnk` dan `Cek Status WhatsApp Tanabrew.lnk` di laptop kasir, lalu lakukan 1 tes kirim faktur/cek status di **Developer Center (`/god-mode`) > WhatsApp** untuk memastikan koneksi tunnel & auth berjalan 100% mulus.

- [ ] **3. Rotasi Opsional Kredensial yang Pernah Terlihat di Chat / Screenshot Setup**
  - Selama proses setup integrasi awal, beberapa token/kredensial sempat terkirim di obrolan/screenshot sesi kerja (bukan di GitHub). Demi kebersihan keamanan jangka panjang:
    1. **TikTok Sandbox Client Secret**: Jika ingin merotasi, buka **TikTok for Developers > Tanabrew Studio (Sandbox) > App details**, regenerate Client Secret, perbarui `TIKTOK_CLIENT_SECRET` di Vercel Production, redeploy, lalu klik **Hubungkan TikTok** 1 kali di Studio.
    2. **Token Threads (`META_THREADS_ACCESS_TOKEN`)**: Akan otomatis ter-rotasi ke string token baru oleh server setelah usia >24 jam lewat `th_refresh_token` di `studio_private_tokens/threads`.
    3. **Token Instagram (`META_IG_ACCESS_TOKEN`)**: Disarankan sekalian diganti ke **Meta Business System User Token (Never Expires)** pada poin #4 di bawah.

### B. Prioritas Menengah (Sebelum ~23 Februari 2027 / Sisa < 55 Hari)

- [ ] **4. Upgrade Token Instagram ke Meta Business System User Token (Agar Permanen / Never Expires)**
  - Token Instagram saat ini berjenis Facebook Graph (`EAA...`) dengan estimasi masa aktif ~60 hari (dibuat 25 Desember 2026). Meta tidak menyediakan auto-refresh tanpa batas untuk user token Facebook biasa.
  - Langkah di **Meta Business Portfolio** (`business.facebook.com/settings`):
    1. Masuk ke **Users > System Users** -> buat System User baru (role **Admin**).
    2. Klik **Assign Assets** -> berikan akses ke **Facebook Page Tanabrew** dan **Akun Instagram `@tanabrew.tm`**.
    3. Klik **Generate New Token** -> pilih aplikasi **Tanabrew Studio**, pilih masa berlaku **Never**, centang izin `instagram_basic`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`.
    4. Ganti nilai `META_IG_ACCESS_TOKEN` di **Vercel > Settings > Environment Variables (Production)** lalu redeploy. Server akan otomatis mendeteksi sidik jari token baru (`sourceHash`).
  - *Opsional tambahan*: Tambahkan `META_APP_ID` dan `META_APP_SECRET` di Vercel Production agar server bisa memanggil endpoint resmi `debug_token` dan menampilkan badge **Permanen** (atau tanggal expired pasti) di **Tanabrew Studio > Pengaturan**.

- [ ] **5. Bersihkan `activity_logs` Lebih Dari 90 Hari Secara Berkala**
  - Audit backup 25 Des 2026 menunjukkan `activity_logs` sudah mencapai **1.506 dokumen** (terbesar di database, disusul `stock_movements` 881 dokumen).
  - Setelah mengunduh backup bulanan, buka `/god-mode` > tab **Console / Log** -> klik **Bersihkan Log > 90 Hari** agar ukuran database tetap ramping di bawah batas 1 GiB Spark Plan.

- [ ] **6. Pastikan Akun Threads `@tanabrew.tm` Tetap Publik**
  - Aturan Meta Threads API: auto-refresh (`th_refresh_token`) otomatis memperpanjang izin 90 hari secara berkelanjutan **hanya jika profil Threads bersifat publik**. Jika diubah menjadi akun privat, izin wajib OAuth ulang setiap 90 hari.

### C. Rutin Bulanan & Saat Rilis Native

- [ ] **7. Jadwal Backup Penuh Bulanan (Setiap Tanggal 1)**
  - Buka **Developer Center (`/god-mode`) > Backup** -> klik **Export Full Backup JSON v2 (16 Koleksi)** -> simpan ke Google Drive pribadi Tanabrew (pertahankan minimal 3 arsip bulan terakhir).

- [ ] **8. Pantau Kuota Gratis Firebase Spark & Vercel Hobby**
  - **Firebase Console > Firestore > Usage**: pastikan harian tetap jauh di bawah 50.000 reads, 20.000 writes, 20.000 deletes, dan total penyimpanan < 1 GiB.
  - **Vercel Dashboard > Usage**: pastikan penggunaan Serverless Function dan bandwidth bulanan aman di batas Hobby Tier.
  - **TikTok Sandbox vs Production**: Selama hanya dipakai internal oleh tim Tanabrew untuk akun `@tanabrew.tm`, mode **Sandbox** gratis selamanya tanpa App Review. Jika suatu saat ingin dibuka untuk pengguna publik di luar tim, baru perlu mengajukan App Review Production di TikTok Developer Portal.

- [ ] **9. Sinkronisasi Build Aplikasi Android / iOS (`npx cap sync`)**
  - Jika perubahan `v3.21.1`–`v3.22.1` ingin langsung masuk ke aplikasi Android APK / iOS, jalankan secara lokal:
    ```bash
    npm run build
    npx cap sync
    ```
    lalu build ulang paket instalasi di Android Studio / Xcode.

- [x] **10. Pembersihan Kode Legacy (Selesai di `v3.22.2`)**
  - Folder legacy `src/components/content-planner/` (6 file, ~2.560 baris) dan file snippet lama `firestore.studio.rules` telah dihapus bersih. Seluruh Studio kini terpusat di `src/components/studio/` dan aturan live menyatu di `firestore.rules`.

---

## 3. Inventaris Resmi 12/12 Vercel Serverless Functions (PENUH)

Paket Vercel Hobby membatasi maksimal **12 file** di direktori `api/`. Saat ini seluruh **12 slot sudah terisi penuh (0 slot tersisa)**. Setiap fitur backend baru **wajib** digabung memakai parameter `action` pada endpoint terkait:

| No | File Endpoint | Peran & Proteksi Autentikasi |
| :---: | :--- | :--- |
| 1 | `api/admin-users.ts` | Manajemen user & impersonation Developer Center (Firebase Auth Admin SDK, proteksi Master Developer). |
| 2 | `api/cron-dispatcher.ts` | Master Cron harian 23:00 WIB (laporan email omzet PDF + maintenance token Studio; wajib `CRON_SECRET` atau Owner/Dev). |
| 3 | `api/meta-sync.ts` | Live API Instagram + Threads + TikTok + OAuth exchange TikTok + `action=refresh-tokens` (wajib Firebase Token / `CRON_SECRET`). |
| 4 | `api/pricelist.ts` | Layanan data pricelist publik & katalog. |
| 5 | `api/public-store.ts` | Etalase publik `/menu` & pembuatan `web_orders` server-side (mengecualikan `config_pricelist` 205 KB, cache CDN 60 detik). |
| 6 | `api/send-notification.ts` | Gateway push notification OneSignal (`GET` -> `405`, broadcast `APP_UPDATE`/`OWNER_ANNOUNCEMENT` khusus Owner/Dev). |
| 7 | `api/studio-ai.ts` | Helper AI Gemini untuk Tanabrew Studio (ide, brief, caption, scan insight, TikTok oEmbed). |
| 8 | `api/team-chat.ts` | Gateway Obrolan Tim (sementara dimatikan via kill-switch `503` kecuali `ENABLE_TEAM_CHAT=true`). |
| 9 | `api/user-avatar.ts` | Layanan avatar/foto profil pengguna. |
| 10 | `api/visitor-event.ts` | Pelacakan event kunjungan menu publik & klik marketplace. |
| 11 | `api/whatsapp-send.ts` | Pengiriman faktur PDF WhatsApp via daemon kasir (whitelist grup ketat + CORS ketat + role Admin+). |
| 12 | `api/whatsapp.ts` | Endpoint terpadu status, konfigurasi, pair-code (Admin+), disconnect, dan sync URL tunnel (`WHATSAPP_SERVICE_API_KEY`). |

---

## 4. Peta Titik Balik (Git Rollback Checkpoints)

Setiap tahap besar memiliki tag Git permanen di `origin` sehingga pemulihan ke kondisi sebelumnya dapat dilakukan kapan saja tanpa kehilangan riwayat:

| Tag Checkpoint | Versi | Cakupan |
| :--- | :---: | :--- |
| `checkpoint/pre-hardening-v3.21.0` | `v3.21.0` | Baseline sebelum hardening (TikTok Live API + 7 upgrade audit Studio). |
| `checkpoint/tahap-1-v3.21.1` | `v3.21.1` | Hardening server (`cron`, `whatsapp`, `notification`, `admin-users`), register default `staff`, DEV-only `preview_mode`. |
| `checkpoint/tahap-2-v3.21.2` | `v3.21.2` | Live RBAC `firestore.rules`, `storage.rules`, dan `firebase.json` ter-deploy ke Firebase `tanabrew`. |
| `checkpoint/tahap-3-v3.21.3` | `v3.21.3` | Nonaktifkan data/polling Obrolan Tim, satukan `useNavBadges`, kecualikan banner 205 KB, bersihkan `AutoUpdateBanner`. |
| `checkpoint/tahap-4-v3.22.0` | `v3.22.0` | Tab platform mobile utuh, kartu 3 akun besar (HP & Desktop), dan kartu Threads native 1:1. |
| `checkpoint/tahap-5-v3.22.1` | `v3.22.1` | Auto-refresh token Threads/IG/TikTok di server + panel Token Health + Full Backup/Restore v2 (16 koleksi + Timestamp utuh). |
| `checkpoint/tahap-6-fondasi-v3.22.2` | `v3.22.2` | Fondasi UI & Motion: Dark Mode circular wipe 780ms ease-in-out bebas replay/refresh, `React.lazy` code splitting + vendor chunks, bersih warning build & kode legacy. |
| `checkpoint/tahap-7-v3.22.3` | `v3.22.3` | Tahap 7: Perbaikan 4 titik sisa Dark Mode (`Akun`, `StockProductCard`, `AutoUpdateBanner`, `WhatsAppSettingsModal`) + penggantian 65 `transition-all` ke utilitas transisi spesifik (`transition-ui`). |
| `checkpoint/antislop-w1-v3.23.0` | `v3.23.0` | Audit Anti-Slop Gelombang 1 (`#1-#8, #19 Web App, #20`): rombak `AppUpdateAnnouncementModal` bottom-sheet 1 scroll, bingkai gelap redup halus `StockProductCard`, `Tools.tsx` Dark Mode, fix `ConfirmDialog` & `${waSentToGroup}` `CetakInvoice`, hapus data dummy produksi, perbaikan kontras/klaim/emoji. |
| `checkpoint/antislop-w2-v3.23.1` | `v3.23.1` | Audit Anti-Slop Gelombang 2 (`#9-#13, #21-#26`) + GPU `BottomSheet`: animasi slide-up/down ala iOS di 15 popup HP, buka zoom HP, base `cursor: pointer` + `:focus-visible`, `Escape` semua modal, keyboard `HoldToConfirmButton`, hapus `backdrop-blur` berlebih, halaman 404 ID. |
| `checkpoint/antislop-w3-v3.23.2` | `v3.23.2` | Audit Anti-Slop Gelombang 3 (`#14-#18, #19 Studio, #27-#28`, 28/28 selesai): sticky sidebar & 100dvh Studio, hapus area klik mati `SearchExpand`, kontras AA/AAA & keyboard `StudioMotion`, error state API/Firestore & scan AI merah, filter Dashboard nyata, kalender HP/tablet rapi, label form, dimensi media, proteksi hapus kampanye, dan bersih em dash JSDoc. |
| `checkpoint/hotfix-sticky-v3.23.3` | `v3.23.3` | Hotfix root `overflow-x: clip` pada `html, body, #root` + `self-start` pada sidebar Studio agar `position: sticky` bekerja penuh di desktop & HP. |
| `checkpoint/studio-5tabs-v3.24.0` | `v3.24.0` | Pemadatan Tanabrew Studio menjadi 5 tab linear Opsi B (`Beranda`, `Ide & Produksi`, `Kalender`, `Performa & Arsip`, `Pengaturan`) yang tampil penuh di bottom nav HP + badge Views/ER & total views harian langsung di Kalender. |
| `checkpoint/studio-ai-format-4tabs-v3.25.0` | `v3.25.0` | Tanabrew Studio 4 tab utama (`Konten` menyatukan `Bank Ide | Kalender | Produksi` + jadwal ide 1 klik), Format AI otomatis & suara natural berbasis Top 3 post asli, serta Audit Performa AI ber-cache 6 jam di `api/studio-ai.ts` (slot 12/12 tetap aman). |
| `checkpoint/security-pending-visitor-csp-v3.26.0` | `v3.26.0` | Hardening Tahap 1: registrasi baru masuk status `pending` + layar tunggu + push notif khusus Developer (`/dev?tab=users`), rute baru `/dev` (Dev Panel) + redirect `/god-mode`, Approve/Tolak permanen Auth+Firestore, blokir `pending` di `firestore.rules` & semua API, origin whitelist + throttle Firestore 5 menit di `api/visitor-event.ts`, dan header CSP di `vercel.json`. |
| `checkpoint/dev-supreme-access-v3.27.0` | `v3.27.0` | Hardening Tahap 2: kunci penuh otoritas teknis khusus Developer (`/dev`, `api/admin-users`, `api/meta-sync` token & OAuth, `api/whatsapp` config/pair/disconnect, `api/cron-dispatcher` manual trigger, broadcast `APP_UPDATE` di `Akun.tsx` & `send-notification.ts`), serta pisah rules `studio_settings/workspace` (Owner/Dev) & `studio_settings/roles` (khusus Developer). |
| `checkpoint/studio-roles-handoff-ai-format-v3.28.0` | `v3.28.0` | Tahap 3: panel Tim & Role Studio (khusus Developer, multi-role, saklar ON/OFF), auto-fill petugas, tombol estafet 1-klik, push notif OneSignal `STUDIO_WORKFLOW` tertarget dengan deep-link `?content=<id>`, kartu Giliran Kamu di Beranda Studio, serta pemilih format per platform & multi-platform Opsi B di `StudioAiModal` + `api/studio-ai.ts`. |
| `checkpoint/studio-copy-actions-v3.28.1` | `v3.28.1` | Tombol Salin cepat (dengan fallback clipboard HP + status Tersalin + haptic) di seluruh output AI (`StudioAiModal` Ide/Brief/Caption & `StudioPerformance` Audit Laporan), Ruang Produksi (Siap Posting, Brief, Link Aset), dan Detail Postingan Live. |

> **Cara Rollback Cepat Kode (jika suatu saat dibutuhkan):**
> ```bash
> git checkout -b rollback/dari-tahap-X checkpoint/antislop-w1-v3.23.0
> ```
> Untuk rollback khusus `firestore.rules`, salinan cadangan rules sebelum Tahap 2 tersimpan secara lokal di folder scratch sesi hardening (dan versi saat ini selalu terlacak di Git file `firestore.rules`).

---

## 5. Backlog UI, Motion & Audit Anti-Slop (`audit-004`)

- [x] **Tahap 7 (`v3.22.3`)**: 4 titik sisa Dark Mode & ganti 65 `transition-all` ke `transition-ui`.
- [x] **Audit Anti-Slop Gelombang 1 (`v3.23.0`, `#1-#8, #19 Web App, #20`)**: Pop-up pembaruan bottom sheet, bingkai gelap redup halus kartu stok, `Tools.tsx` Dark Mode, fix kontras `ConfirmDialog` & `${waSentToGroup}`, hapus data dummy produksi `Beranda`/`Riwayat`, fix sisa kontras & klaim.
- [x] **Audit Anti-Slop Gelombang 2 (`v3.23.1`, `#9-#13, #21-#26` + Silky GPU `BottomSheet`)**: Komponen `BottomSheet` slide-up/down mulus (`380ms/240ms cubic-bezier(0.32, 0.72, 0, 1)`) di 15 popup HP, aksesibilitas global (`index.html` zoom, base `cursor: pointer`, `:focus-visible`, `prefers-reduced-motion`), tombol `Escape` 17 modal Web App, keyboard `HoldToConfirmButton`, hapus `backdrop-blur` berlebih, 404 Bahasa Indonesia.
- [x] **Audit Anti-Slop Gelombang 3 (`v3.23.2`, `#14-#18, #19 Studio, #27-#28`, 28/28 `audit-004` Tuntas)**: Seluruh temuan Tanabrew Studio (`StudioShell` sticky/scroll/satu H1, `SearchExpand` area klik, kontras AAA & keyboard `StudioMotion`, error state API/Firestore/scan AI, filter Dashboard nyata, kalender HP/tablet rapi, label form, dimensi media, proteksi hapus kampanye, dan pembersihan em dash JSDoc).
- [ ] **Tahap 8b / 9 & 10 (Pending)**: Integrasi `PillTabs`/`ExpandableSearch`/`ButtonToProgress` tambahan di Web App utama + pecah file besar `Beranda.tsx`, `Riwayat.tsx`, dan `UpdateStok.tsx` menjadi sub-komponen & modal terpisah.
- *Catatan Desain Tanabrew Studio*: Rencana redesign Studio ke gaya "Soft Crisp-Line pastel" **ditunda/dibatalkan** agar panggung thumbnail tetap lega; Tanabrew Studio tetap menggunakan tema **Neobrutalism Editorial** (`#0B4F19` + `#F6F3EB`).

---

## 6. Rencana Update & Optimasi Berikutnya (Hasil Audit Teknis `v3.24.0`, 26 Des 2026)

Catatan jujur dan terverifikasi dari pemindaian kode produksi `v3.24.0` untuk dieksekusi bertahap mulai besok (pakai prinsip Ponytail + titik balik Git di setiap tahap).

### Prioritas Tinggi (P1: Keamanan, Kuota Firestore & Stabilitas Bisnis)

- [ ] **P1.1 Batasi Query `invoices` Tanpa `limit()` di `src/pages/Riwayat.tsx:731`**
  - Masalah: Saat menarik laporan/ekspor di baris `L731`, masih ada `getDocs(collection(db, "invoices"))` tanpa batas. Jika riwayat invoice menumpuk ribuan dokumen di tahun berikutnya, 1 kali ekspor bisa menyedot ribuan Firestore reads sekaligus.
  - Rencana perbaikan: Tambahkan filter rentang tanggal (`where("created_at", ">=", ...)`) atau paginasi batch terkendali + konfirmasi jumlah periode sebelum menarik data penuh.

- [x] **P1.2 Kunci CORS & Redam Spam Write di `api/visitor-event.ts` (Selesai di `v3.26.0`)**
  - Selesai: `api/visitor-event.ts` kini menerapkan whitelist origin resmi (menolak origin asing `403`), rem cepat di memori, serta transaksi throttle global persisten 5 menit per jenis event di `system_settings/visitor_throttle`.

- [ ] **P1.3 Tambah Unit Test Alur Kritis Uang & Stok**
  - Masalah: Saat ini ada 9 file test (40 test), tetapi perhitungan subtotal/diskon/kembalian kasir, penomoran faktur `invoiceNumber.ts`, logika potong/transfer stok Jogja-Lombok, dan validasi input endpoint `api/` belum punya unit test.
  - Rencana perbaikan: Tambah test ringkas untuk `invoiceNumber.ts`, kalkulasi nominal & status pelunasan invoice, serta helper validasi backend agar setiap update ke depan aman dari bug hitung uang/stok.

- [ ] **P1.4 Sinkronisasi Build Native Android / iOS (`npx cap sync`)**
  - Masalah: Folder `android/` dan `ios/` terakhir disinkronkan pada 10 September 2026 (`ec67a72`), tertinggal jauh dari seluruh update `v3.21.1` sampai `v3.24.0`.
  - Rencana perbaikan: Jalankan `npm run build` lalu `npx cap sync`, kemudian build ulang APK/iOS saat semua tes web dirasa mantap.

### Prioritas Menengah (P2: Bersihkan Bloat, Pecah File Raksasa & Kecepatan HP)

- [ ] **P2.1 Hapus 45 Komponen Template `src/components/ui/` & Dependensi npm Mati**
  - Temuan terverifikasi: Dari 49 file di `src/components/ui/`, **45 file tidak pernah dipakai** oleh halaman/komponen mana pun (`carousel`, `command`, `drawer`, `input-otp`, `menubar`, `navigation-menu`, `resizable`, `sidebar`, `sonner`, `vaul`, dll.), bersama paket `html2canvas` (`used=False`) dan ~25 paket `@radix-ui/*` bawaan template awal.
  - Manfaat: Build Vercel dan `npm install` jauh lebih cepat, permukaan celah keamanan pihak ketiga turun drastis, dan AI tidak buang token memindai puluhan file mati.

- [ ] **P2.2 Pecah File Raksasa (*God Components* > 1.000 Baris, Tahap 9-10)**
  - File terbesar saat ini: `Beranda.tsx` (2.808 baris), `Riwayat.tsx` (2.401), `api/cron-dispatcher.ts` (1.997), `UpdateStok.tsx` (1.781), `GodMode.tsx` (1.779), `api/meta-sync.ts` (1.531), `ProductionWorkspace.tsx` (1.425), `ContentPlanner.tsx` (1.268), `StudioDashboard.tsx` (1.181), `Akun.tsx` (1.050), `CetakInvoice.tsx` (1.003).
  - Rencana perbaikan: Mulai dari memisahkan modal-modal mandiri di `Beranda.tsx`, `Riwayat.tsx`, dan `UpdateStok.tsx` ke folder sub-komponen agar edit di masa depan lebih cepat, minim regresi, dan hemat token AI. *(Catatan: untuk file `api/`, dilarang menambah file baru di dalam `api/` karena slot Vercel 12/12 penuh; jika ingin memecah helper server, taruh di luar `api/`, misal `server-lib/`.)*

- [ ] **P2.3 Lazy-Load Generator PDF (`vendor-pdf` 618 KB & `WhatsAppFallbackModal` 200 KB)**
  - Masalah: `WhatsAppFallbackModal.tsx` meng-import `invoicePdfGenerator` secara statis sehingga menarik `jspdf` ke chunk modal (200 KB) dan membuat `vendor-pdf` 618 KB muncul peringatan ukuran di Vite.
  - Rencana perbaikan: Ubah ke dynamic `import("@/lib/invoicePdfGenerator")` hanya ketika user benar-benar menekan *Unduh PDF* atau *Kirim WA*, agar muat awal di HP sinyal pelan makin ringan.

- [ ] **P2.4 Rapikan 304 Error ESLint (`206` Tipe `any` Eksplisit & Blok `catch {}` Kosong)**
  - Temuan terverifikasi: `tsc` sudah 0 error, tetapi `npm run lint` masih mencatat 332 temuan (304 error, 28 warning), mayoritas dari `206` pemakaian `any` dan blok `catch {}` kosong.
  - Rencana perbaikan: Bereskan bertahap per modul (prioritas `CetakInvoice`, `Riwayat`, `UpdateStok`, `Beranda`) agar bug typo properti Firestore tertangkap sejak compile.

### Prioritas Rendah (P3: Poles Lanjutan & Kebersihan Jangka Panjang)

- [ ] **P3.1 Arsipkan Riwayat Rilis Lama dari `src/config/appRelease.ts` (1.063 Baris)**
  - Saat ini seluruh riwayat rilis lama ikut masuk ke bundle JS awal. Cukup simpan 6-8 rilis terbaru di `appRelease.ts` dan pindahkan arsip lama ke `docs/CHANGELOG_ARCHIVE.md`.

- [ ] **P3.2 Seragamkan Micro-Interaction di Web App Utama (Tahap 8b)**
  - Terapkan `PillTabs` / `ExpandableSearch` secara selektif di halaman Web App utama (`Riwayat`, `UpdateStok`, `PesananWeb`) jika ingin rasa interaksi 100% seragam dengan Tanabrew Studio.

- [ ] **P3.3 Tugas Manual Berkala (Non-Kode)**
  - Pindahkan backup JSON ke Google Drive pribadi, tes 1x daemon WA kasir, upgrade token Instagram ke **System User Token (Never Expires)** sebelum ~23 Feb 2027, dan bersihkan `activity_logs` > 90 hari tiap awal bulan.
