# Kamus Basis Data & Skema Firestore (Database Schema)

Dokumen ini mendefinisikan struktur seluruh **16 koleksi aktif klien** dan **4 koleksi privat server-only** di Google Firebase Cloud Firestore pada **Tanabrew Stock & Invoice + Tanabrew Studio** (sesuai live `firestore.rules` versi `v3.22.1`).

---

## 1. Peta Lengkap Koleksi Firestore

```text
firestore/
├── [OPERASIONAL INTI — 7 Koleksi, Masuk Full Backup v2]
│   ├── products/               # Katalog kopi & stok multi-gudang (Jogja & Lombok) + doc 'config_pricelist'
│   ├── invoices/               # Dokumen faktur penjualan & kasir POS (INV/TNB/YYYY/MM/XXXX)
│   ├── users/                  # Profil pengguna, RBAC role (immutable utk non-Master Dev), & status tim
│   ├── web_orders/             # Pesanan masuk dari etalase publik /menu (dibuat khusus Admin SDK)
│   ├── invoice_counters/       # Penghitung nomor urut invoice bulanan ({YYYY-MM})
│   ├── activity_logs/          # Audit trail aktivitas sistem & event pengunjung (append-only)
│   └── stock_movements/        # Riwayat pergerakan stok masuk/keluar/transfer (append-only)
│
├── [TANABREW STUDIO — 9 Koleksi, Masuk Full Backup v2]
│   ├── studio_ideas/           # Bank ide konten
│   ├── studio_campaigns/       # Kampanye konten terkelompok
│   ├── studio_contents/        # Brief proyek produksi, penugasan PIC, & checklist
│   ├── content_variants/       # Variasi per platform (caption, hashtag, jadwal tayang)
│   ├── content_assets/         # Link aset eksternal (Google Drive, Canva, Figma — tanpa file binary)
│   ├── content_comments/       # Komentar kolaborasi per konten
│   ├── content_activity_logs/  # Riwayat aktivitas tim Studio
│   ├── content_performance/    # Rekaman performa konten (sinkron Live API & input manual)
│   └── studio_settings/        # Dokumen 'workspace' (contentPillars & metadata integrasi)
│
└── [PRIVAT SERVER-ONLY — 4 Koleksi, Client Denied Total, Dikecualikan dari Backup Klien]
    ├── studio_private_tokens/  # Token OAuth & auto-refresh metadata (instagram, threads, tiktok)
    ├── system_settings/        # Konfigurasi privat server (URL tunnel WhatsApp daemon)
    ├── team_messages/          # Arsip Obrolan Tim (dinonaktifkan sementara di Tahap 3)
    └── system/                 # Metadata internal server (tidak lagi diakses oleh AutoUpdateBanner)
```

---

## 2. Rincian Skema Koleksi Operasional Inti

### A. Koleksi `products`
Menyimpan katalog biji kopi specialty & produk operasional dengan stok independen **Jogja** dan **Lombok**.
- **Catatan Penting (`config_pricelist`)**: Dokumen khusus `products/config_pricelist` menyimpan gambar banner price list (~205 KB base64). Kueri katalog di `src/hooks/useProducts.ts` dan `api/public-store.ts` **wajib** mengecualikannya memakai `where(documentId(), "!=", "config_pricelist")` agar tidak memboroskan egress harian.

| Field | Tipe Data | Wajib | Keterangan |
| :--- | :--- | :---: | :--- |
| `nama_barang` | `string` | Ya | Nama produk (1..200 karakter) |
| `kategori` | `string` | Tidak | Kategori produk |
| `divisi` | `string` | Tidak | `"Roastery"` \| `"Warehouse"` \| `""` |
| `stok_jogja` | `number` | Ya | Jumlah stok fisik Gudang Jogja (>= 0) |
| `stok_lombok` | `number` | Ya | Jumlah stok fisik Gudang Lombok (>= 0) |
| `total_stok` | `number` | Ya | Total stok gabungan (`stok_jogja + stok_lombok`) |
| `harga` | `number` | Ya | Harga jual standar (Rupiah, >= 0) |
| `harga_b2b` | `number` | Tidak | Harga grosir/B2B (opsional) |
| `image_url` | `string` | Tidak | URL foto produk (Cloudinary CDN) |
| `web_visible` | `boolean` | Tidak | Tampil di etalase publik `/menu` |
| `dibuat_oleh*` / `created_at` | `string` / `timestamp` | Ya | Immutable setelah create |
| `diedit_oleh*` / `updated_at` | `string` / `timestamp` | Tidak | Audit perubahan terakhir |

### B. Koleksi `invoices`
Menyimpan transaksi kasir dan faktur penagihan resmi. Hapus invoice dikunci khusus `owner` / `webdev` di `firestore.rules`.

| Field | Tipe Data | Wajib | Keterangan |
| :--- | :--- | :---: | :--- |
| `no_invoice` | `string` | Ya | Format `INV/TNB/YYYY/MM/XXXX` (immutable) |
| `tanggal` | `string` | Ya | Tanggal transaksi |
| `customer` | `string` | Ya | Nama pelanggan / mitra |
| `stock_location` | `string` | Tidak | `"Jogja"` atau `"Lombok"` |
| `items` | `array<object>` | Ya | Daftar item dibeli (1..100 item) |
| `subtotal`, `diskon`, `total`, `jumlah_dibayar` | `number` | Ya | Nominal transaksi (>= 0) |
| `sisa` | `number` | Ya | Sisa tagihan (boleh negatif jika ada kembalian tunai) |
| `status` | `string` | Ya | `"LUNAS"` \| `"BELUM LUNAS"` \| `"PENDING"` \| `"BATAL"` |
| `dibuat_oleh*` / `created_at` | `string` / `timestamp` | Ya | Audit pembuat (immutable) |
| `paid_at` / `paid_by*` | `timestamp` / `string` | Tidak | Audit pelunasan (khusus Admin+) |

### C. Koleksi `users`
- ID dokumen sama dengan Firebase Auth `uid`.
- **Proteksi Anti-Eskalasi Role**: Self-create di `firestore.rules` mutlak mensyaratkan `role == 'staff'`. Self-update melarang perubahan `role`, `uid`, `email`, dan `created_at`.
- `dismissed_activity_ids` dibatasi di klien maksimal **50 item terakhir** (batas rules: 500 item).

### D. Koleksi `activity_logs` & `stock_movements`
- Bersifat **append-only** untuk seluruh user login (`user_id == request.auth.uid`); hanya Master Developer yang dapat mengubah atau menghapus (termasuk pembersihan log > 90 hari di `/god-mode`).

### E. Koleksi `web_orders` & `invoice_counters`
- `web_orders`: dibuat eksklusif server-side via `api/public-store.ts` (Admin SDK); Admin+ dapat memperbarui `status` (`BARU`, `DIPROSES`, `SELESAI`, `BATAL`) dan `notes`.
- `invoice_counters`: dokumen `{YYYY-MM}` hanya boleh di-increment tepat `+1` oleh user login via transaksi kasir.

---

## 3. Aturan Optimasi Kuota & Perlindungan Firebase Spark Plan

Untuk menjaga aplikasi tetap stabil di bawah batas gratis **Firebase Spark Plan** (50.000 Reads/hari, 20.000 Writes/hari, 1 GiB Storage, 10 GiB/bulan egress):

1. **Bounded Listeners Wajib (`limit`)**:
   - `activity_logs` & `stock_movements`: wajib `orderBy("created_at", "desc")` + `limit(50)` (atau `limit(10)`).
   - Dashboard `invoices` di Beranda: `limit(80)` dalam satu listener tunggal.
   - Halaman Riwayat: paginasi kursor (`startAfter`) maksimal `limit(60)` per muatan.
2. **Singleton Listeners Bersama (`useProducts.ts` & `useNavBadges.ts`)**:
   - `useProducts.ts`: satu listener tingkat modul + cleanup idle 10 detik + mengecualikan `config_pricelist` (menghemat ~205 KB per sesi).
   - `useNavBadges.ts`: menyatukan listener badge `invoices` belum lunas dan `web_orders` baru lintas `DesktopSidebar`, `BottomNav`, `WebOrderLiveNotifier`, dan `Beranda`.
3. **Zero Polling Obrolan & Zero Firestore Reads di AutoUpdateBanner**:
   - `useUnreadChat.ts` dan `Obrolan.tsx` dinonaktifkan sementara (0 polling, 0 reads).
   - `AutoUpdateBanner.tsx` hanya membaca `/version.json` statis dari CDN Vercel (setiap 5 menit + saat fokus tab), tidak pernah menulis/membaca `system/app_version`.
4. **Backup & Restore Penuh (`src/lib/firestoreBackup.ts`)**:
   - Format Backup v2 mencadangkan seluruh **16 koleksi klien** dengan penanda eksplisit `{ __fsType: "Timestamp", seconds, nanoseconds }` sehingga seluruh tipe `Timestamp` pulih utuh saat restore secara batch (400 dokumen/batch).
   - Koleksi `studio_private_tokens`, `system_settings`, `team_messages`, dan `system` selalu dikecualikan.
