# Aturan Kueri Firestore & Perlindungan Kuota (Anti-Overquota)

Untuk menjaga basis data Cloud Firestore tetap stabil di bawah batas gratis **Firebase Spark Plan** (50.000 Reads/hari, 20.000 Writes/hari, 1 GiB Storage, 10 GiB/bulan egress):

1. **Wajib Membatasi Kueri Realtime & Riwayat (`limit`)**:
   - Kueri dokumen log audit `activity_logs` wajib menggunakan `orderBy("created_at", "desc")` + `limit(50)` atau `limit(10)`. Dilarang keras melakukan `onSnapshot(collection(db, "activity_logs"))` tanpa limitasi.
   - Kueri `stock_movements` wajib menggunakan `orderBy("created_at", "desc")` dan `limit(50)`.
   - Kueri dashboard `invoices` di halaman Beranda dibatasi maksimal `limit(80)`.

2. **Dilarang Membuat Listener Duplikat (Gunakan Singleton Hooks)**:
   - Data produk kopi wajib melalui `src/hooks/useProducts.ts` (singleton module listener + 10s idle cleanup) dan **wajib mengecualikan dokumen `config_pricelist`** (`where(documentId(), "!=", "config_pricelist")`) agar banner base64 ~205 KB tidak terunduh di setiap sesi.
   - Badge invoice belum lunas dan pesanan web baru wajib memakai `src/hooks/useNavBadges.ts` (`useUnpaidInvoiceBadge`, `useNewWebOrdersBadge`) agar `DesktopSidebar`, `BottomNav`, `WebOrderLiveNotifier`, dan `Beranda` berbagi 1 listener bersama.

3. **Obrolan Tim Dinonaktifkan Sementara (0 Polling & 0 Reads)**:
   - `Obrolan.tsx` dan `useUnreadChat.ts` sengaja dibuat nol-biaya (tanpa polling 60 detik atau listener Firestore).
   - `api/team-chat.ts` terkunci kill-switch (`503`) kecuali `ENABLE_TEAM_CHAT=true`. Jangan mengaktifkan kembali polling obrolan tanpa persetujuan eksplisit Owner/Developer.

4. **Zero Firestore Traffic untuk Deteksi Versi (`AutoUpdateBanner.tsx`)**:
   - `AutoUpdateBanner.tsx` hanya boleh memeriksa `/version.json` statis dari CDN Vercel (interval 5 menit + saat fokus tab). Jangan membaca atau menulis `system/app_version` dari klien.

5. **Batasi Pertumbuhan Array di Dokumen `users`**:
   - `dismissed_activity_ids` wajib dipotong maksimal **50 item terakhir** saat disimpan agar dokumen user tidak membengkak.

6. **Ketahanan Serverless Cron Terhadap Overquota**:
   - `api/cron-dispatcher.ts` wajib mempertahankan *resilient fallback* ke tim inti dan variabel `RECIPIENT_EMAILS` jika kuota baca harian Firestore penuh (`8 RESOURCE_EXHAUSTED`).
