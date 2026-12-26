# Aturan Kestabilan Kode & Pencegahan Blank Screen

Setiap kode React dan TypeScript di repositori ini wajib mematuhi panduan keamanan berikut:

1. **Safe Optional Chaining & Default Fallbacks**:
   - Selalu gunakan optional chaining untuk properti berisiko: `userProfile?.role`, `invoice.items?.map(...)`.
   - Selalu berikan fallback default jika data berpotensi `undefined` atau `null`: `items || []`, `total || 0`, `name || ""`.

2. **Perlindungan Crash Global**:
   - Komponen utama dibungkus oleh `<ErrorBoundary>`.
   - Hindari melempar unhandled error di lifecycle render. Tangani data kosong dengan pesan ramah pengguna.

3. **Penyelarasan Date Parsing**:
   - Dilarang membuat format tanggal manual atau `new Date(string)` secara sembarangan karena rawan perbedaan zona waktu dan format Firestore Timestamp.
   - Wajib menggunakan fungsi pembantu dari `src/lib/dateUtils.ts` (`formatInvoiceDate`, `toValidDateInputValue`, dll.).

4. **Verifikasi Import React Hooks**:
   - Pastikan `useState`, `useEffect`, `useMemo`, `useCallback`, dan `useRef` selalu diimpor dengan benar dari paket `"react"` di bagian paling atas file.

5. **Aturan Root `overflow-x: clip` (Anti Sticky Patah)**:
   - Di `src/index.css`, `html, body, #root` wajib mempertahankan `overflow-x: clip;` setelah fallback `overflow-x: hidden;`. Jangan hanya memakai `overflow-x: hidden` di root atau wrapper halaman, karena mematahkan `position: sticky` pada sidebar Studio, header mobile, dan panel pratinjau Riwayat.

6. **Kontras Dark Mode, BottomSheet GPU & Performa HP**:
   - Tombol berlatar `bg-primary` wajib memakai `text-primary-foreground` (bukan `text-white`), karena di Dark Mode `--primary` berwarna terang (`#f5f5f5`).
   - Foto produk berlatar putih di kartu stok Dark Mode memakai bingkai gelap tipis + redup halus (`dark:brightness-[0.84] dark:contrast-[1.04]`).
   - Popup mobile yang menyambung ke bagian bawah layar wajib memakai komponen bersama `src/components/BottomSheet.tsx` (transisi GPU slide-up 380ms / slide-down 240ms, tanpa `backdrop-blur`, sudah mendukung `Escape` dan `role="dialog"`).
   - Hindari `transition-all` dan `backdrop-blur` massal di Web App utama; gunakan utilitas `transition-ui` di `tailwind.config.ts` dan jaga transisi ganti tema tetap berbasis View Transitions API 780ms tanpa kelas global yang memicu ulang animasi halaman.

7. **Kejujuran Data Produksi (Anti Data Dummy)**:
   - Dilarang menampilkan data contoh fiktif (`demoActivities`, `sampleInvoices`, dll.) saat Firestore gagal memuat atau koleksi kosong di produksi. Tampilkan error state / empty state jujur + tombol muat ulang (`preview_mode` khusus `import.meta.env.DEV`).
   - Dilarang memakai `user-scalable=no` atau `maximum-scale=1.0` di `index.html`, serta pastikan karakter em dash tidak muncul pada teks UI.

8. **WAJIB: Semua React Hooks Sebelum Early Return (Anti React Error #310)**:
   - Dilarang keras menaruh `useState`, `useEffect`, `useMemo`, `useCallback`, atau `useRef` di bawah blok `if (!selected) return ...`, `if (!open) return null`, atau `if (loading) return ...`.
   - Pelanggaran ini tidak terdeteksi oleh `tsc` maupun `vite build`, tetapi langsung memicu layar error produksi (`Minified React error #310`) saat kondisi state berubah (misal saat pengguna membuka kartu detail).
   - Setiap kali menambah hook pada komponen yang memiliki early return, wajib periksa urutan hook dan jalankan `npx eslint <file> --rule "react-hooks/rules-of-hooks: error"` sebelum push.

9. **WAJIB: Dilarang Mengirim Nilai `undefined` ke Firestore (`addDoc` / `updateDoc` / `setDoc`)**:
   - Firestore selalu menolak payload yang memiliki key bernilai `undefined` dengan error panjang (`Unsupported field value: undefined`).
   - Seluruh operasi tulis di Tanabrew Studio wajib dibungkus `stripUndefinedDeep(...)` di `src/lib/studioService.ts`. Untuk modul web app utama (`Beranda`, `CetakInvoice`, `UpdateStok`, `Riwayat`, `PesananWeb`, `Akun`), setiap field opsional wajib memakai fallback eksplisit (`""`, `0`, `null`) atau tidak memasukkan key-nya sama sekali.
   - Setiap kali menambah field baru pada dokumen Firestore, wajib pastikan fungsi `load*` pasangannya juga ikut membaca field tersebut agar data tidak hilang setelah refresh.
