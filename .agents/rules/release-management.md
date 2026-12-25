# Aturan Wajib: Pembaruan Versi & Pop-up Update Aplikasi

Setiap kali melakukan perubahan kode (fitur baru, perbaikan bug, atau perubahan UI):
1. **Wajib memperbarui `src/config/appRelease.ts`**:
   - Naikkan versi aplikasi (`version` dan `versionLabel`, contoh: `v2.5.0` -> `v2.5.1`).
   - Perbarui tanggal rilis `releaseDate`.
   - Cantumkan **hanya poin pembaruan yang dikerjakan pada hari/versi tersebut (per hari)** secara jelas, singkat, dan padat pada `highlights` dengan badge yang sesuai ("Baru", "Peningkatan", "Perbaikan", "Fitur").
   - Pindahkan poin-poin rilis versi sebelumnya ke array `RELEASE_HISTORY` di `src/config/appRelease.ts` agar modal pop-up tetap fokus, ringkas, dan tidak menumpuk riwayat hari-hari yang lalu.
2. **Pop-up otomatis tunggal (anti-numpuk) di semua role & semua perangkat**:
   - Komponen `src/components/AppUpdateAnnouncementModal.tsx` akan mendeteksi perbedaan versi di `localStorage` dan menampilkan **1 pop-up tunggal versi terbaru** secara otomatis pada semua perangkat pengguna yang telah login di rute mana pun. Pop-up tidak akan menumpuk meskipun terjadi beberapa kali deploy berurutan.
3. **Disiplin Titik Balik (Rollback Checkpoint) & Staging Hygiene**:
   - Untuk perubahan besar, berisiko, atau multi-gelombang, buat tag Git beranotasi (`checkpoint/<nama>-vX.Y.Z`) setelah seluruh pengujian lulus dan push tag tersebut ke `origin`.
   - Selalu gunakan `git add <file-spesifik>` (hindari `git add -A`). **Dilarang** men-stage file lokal di luar cakupan seperti `.gitignore`, `.gitattributes`, `.env*`, atau folder audit lokal `anti-slop/`.
   - Catat setiap tag checkpoint baru ke tabel Peta Titik Balik di `docs/SECURITY_AND_MAINTENANCE_RUNBOOK.md`.
4. **Gate Verifikasi Wajib Sebelum Commit & Push**:
   - Jalankan `npm run typecheck`, `npm test -- --run`, dan `npm run build` hingga semua exit code `0`.
   - Jalankan `graphify update .` setelah mengubah file kode agar peta pengetahuan tetap mutakhir.
   - Pastikan tidak ada karakter em dash pada teks UI atau catatan rilis `appRelease.ts`.
