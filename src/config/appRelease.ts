export interface ChangelogHighlight {
  title: string;
  desc: string;
  badge: "Baru" | "Peningkatan" | "Perbaikan" | "Fitur";
  badgeColor: string;
}

export interface AppReleaseInfo {
  version: string;
  versionLabel: string;
  releaseDate: string;
  title: string;
  subtitle: string;
  highlights: ChangelogHighlight[];
}

export const CURRENT_RELEASE: AppReleaseInfo = {
  version: "3.32.0",
  versionLabel: "v3.32.0",
  releaseDate: "30 Desember 2026",
  title: "Kalender Planner Khusus Bank Ide & Penyederhanaan Ruang Konten",
  subtitle: "Menambahkan kalender planner tersendiri di dalam Bank Ide dengan isian ringkas (Narasi, Platform, Deskripsi, Tanggal Upload, dan dropdown status Plan / Progres / Upload) serta menghapus sub-tab Produksi agar alur kerja Tanabrew Studio lebih cepat",
  highlights: [
    {
      title: "Kalender Planner Khusus di Dalam Bank Ide (Terpisah dari Kalender Live)",
      desc: "Bank Ide kini punya kalender planner bulanan sendiri yang langsung terhubung dengan tanggal upload tiap ide. Isi form dibuat ringkas (Narasi, Platform, Deskripsi, Tanggal Upload) plus dropdown status Plan, Progres, dan Upload langsung di kartu maupun form.",
      badge: "Baru",
      badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    },
    {
      title: "Sub-Tab Produksi Dihapus & Beranda Studio Diselaraskan",
      desc: "Tab Konten kini lebih bersih hanya dengan Bank Ide dan Kalender Live. Ringkasan dan jadwal mendatang di Beranda Studio otomatis menampilkan status Plan / Progres / Upload dari Kalender Bank Ide.",
      badge: "Peningkatan",
      badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
    },
  ],
};

export const RELEASE_HISTORY: AppReleaseInfo[] = [
  {
    version: "3.31.2",
    versionLabel: "v3.31.2",
    releaseDate: "28 Desember 2026",
    title: "Batas Tanggal Sinkron Finance (28 Des), Badge Status WA & Abaikan/Pulihkan",
    subtitle: "Menyaring antrean invoice lunas ke Tanabrew Finance mulai 28 Desember 2026 agar 60 invoice lama tidak muncul dobel, menyimpan paid_at untuk invoice baru langsung Lunas, serta menambah badge status WA dan fitur Abaikan/Pulihkan di Finance",
    highlights: [
      {
        title: "Antrean Finance Mulai 28 Desember 2026 + Pencatatan paid_at Otomatis",
        desc: "Hanya invoice yang lunas mulai 28 Desember 2026 ke depan yang muncul di Tanabrew Finance (riwayat lama tidak tercampur). Pembuatan invoice baru yang langsung LUNAS kini ikut mencatat paid_at.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Badge Status WA & Tombol Abaikan (Bisa Dipulihkan) di Tanabrew Finance",
        desc: "Kartu invoice di Finance kini menampilkan status WA Terkirim / WA Belum Terkirim. Tombol Tutup menjaga invoice tetap di antrean, sedangkan tombol Abaikan (dengan pop-up konfirmasi) memindahkannya ke daftar Diabaikan yang dapat dipulihkan.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.31.1",
    versionLabel: "v3.31.1",
    releaseDate: "28 Desember 2026",
    title: "Jalur Sinkronisasi Otomatis Invoice ke Tanabrew Finance Aktif",
    subtitle: "Menambahkan jalur server-to-server aman (FINANCE_SYNC_SECRET) langsung dari backend Stok ke Tanabrew Finance API agar antrean invoice lunas langsung aktif tanpa duplikasi kredensial Firebase",
    highlights: [
      {
        title: "Sinkronisasi Invoice Lunas Langsung Aktif (Server-to-Server Aman)",
        desc: "Jembatan data invoice LUNAS antara Web App Stok dan Tanabrew Finance kini terhubung langsung melalui rahasia sinkronisasi terenkripsi di Vercel tanpa perlu menyalin Service Account ke proyek lain.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.31.0",
    versionLabel: "v3.31.0",
    releaseDate: "28 Desember 2026",
    title: "Integrasi Sinkronisasi Tanabrew Finance & Mention WA Bendahara",
    subtitle: "Menghubungkan invoice berstatus LUNAS ke antrean konfirmasi Tanabrew Finance dengan pemecahan otomatis Dompet Roastery & Warehouse, serta menambahkan mention WhatsApp asli ke Bendahara pada pengiriman PDF invoice LUNAS",
    highlights: [
      {
        title: "Mention WhatsApp Asli ke Bendahara saat Invoice Lunas",
        desc: "Saat invoice berstatus LUNAS dikirim ke grup WhatsApp, bot otomatis men-tag nomor Bendahara dengan pesan konfirmasi ke Tanabrew Finance. Nomor WA Bendahara dapat diatur aman oleh Developer di Pengaturan WhatsApp.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Antrean Uang Masuk Invoice Lunas di Tanabrew Finance",
        desc: "Seluruh invoice LUNAS kini otomatis muncul di Tanabrew Finance (Dashboard & Transaksi) dengan pemecahan divisi Roastery dan Warehouse secara otomatis, anti-dobel, dan pencatatan kas atomik 1-klik oleh Bendahara.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.30.1",
    versionLabel: "v3.30.1",
    releaseDate: "28 Desember 2026",
    title: "Perbaikan Scroll Keranjang HP & Animasi Masuk Keranjang Ringan",
    subtitle: "Mengunci scroll vertikal pada Bottom Sheet keranjang HP agar tidak menggeser kanan-kiri atau menarik halaman belakang, serta menambahkan animasi ringan berbasis GPU saat produk masuk ke keranjang (Desktop & HP)",
    highlights: [
      {
        title: "Scroll Keranjang HP Terkunci Vertikal & Anti Auto-Zoom",
        desc: "Mengunci scroll background saat Bottom Sheet terbuka, menerapkan touch-pan-y + overflow-x-hidden, dan menyetel input keranjang HP ke 16px agar layar tidak auto-zoom atau bergeser ke kanan-kiri saat mengetik maupun scroll.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Animasi Produk Meluncur ke Keranjang & Getar Halus (GPU-Only)",
        desc: "Saat kartu produk ditekan di Desktop maupun HP, thumbnail produk meluncur ringan menuju keranjang lalu keranjang bergetar halus. Dibangun dengan Web Animations API (hanya transform & opacity, nol re-render, patuh reduced-motion).",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.30.0",
    versionLabel: "v3.30.0",
    releaseDate: "28 Desember 2026",
    title: "Cetak Invoice Mode Kasir (POS) Bergambar ala Update Stok",
    subtitle: "Mengubah pemilihan barang di Cetak Invoice menjadi katalog kartu produk bergambar 1-tap seperti kasir (3 kolom HP, 4-5 kolom Desktop split-screen), dilengkapi pilihan Gudang Jogja/Lombok, mode harga Retail/B2B, proteksi stok otomatis, dan keranjang Bottom Sheet mulus di HP",
    highlights: [
      {
        title: "Katalog Produk Bergambar 1-Tap (Split-Screen Desktop & 3 Kolom HP)",
        desc: "Pilih barang kini langsung dari kartu produk bergambar yang selaras dengan tampilan Update Stok, lengkap dengan pencarian instan, filter Roastery/Warehouse, filter stok tersedia, dan kontrol +/- langsung pada kartu.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Proteksi Stok per Gudang, Harga Retail/B2B & Pembayaran Cepat",
        desc: "Stok pada kartu otomatis mengikuti Gudang Jogja/Lombok (produk habis dikunci dan konflik stok saat pindah gudang langsung diperingatkan). Tersedia switch harga Retail/B2B, edit harga nego di keranjang, tombol Uang Pas (Lunas), serta bar keranjang melayang + Bottom Sheet di HP.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.29.4",
    versionLabel: "v3.29.4",
    releaseDate: "27 Desember 2026",
    title: "Sinkronisasi Penuh Logika Studio & Konfirmasi Singkat Aksi Krusial",
    subtitle: "Menyinkronkan status Tayang dengan checklist 100% dan status per platform secara dua arah, merapikan urutan kartu Beranda Studio, membersihkan data variasi saat hapus konten, membawa Tujuan Konten dari Bank Ide, serta menambahkan pop-up konfirmasi singkat untuk aksi krusial",
    highlights: [
      {
        title: "Checklist 100% Otomatis, Sinkron 2 Arah Platform & Hapus Konten Bersih",
        desc: "Status Tayang otomatis menyelesaikan checklist ke 100% (dan tersedia tombol Centang Semua). Jika semua platform target ditandai tayang, status konten utama ikut otomatis naik ke Tayang. Menghapus konten kini ikut membersihkan variasi platformnya di Firestore dan membuka kunci ide asalnya.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Pop-up Konfirmasi Singkat Aksi Krusial + Urutan Beranda & Tujuan Bank Ide",
        desc: "Menandai platform tayang/batal, mengubah status konten ke Tayang/Batal, serta menghapus konten atau variasi kini menampilkan konfirmasi singkat. Urutan kartu Beranda Studio diselaraskan ke alur baru (Terjadwal -> Produksi -> Editing -> Siap -> Tayang) dan Tujuan Konten kini tersedia di Bank Ide.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.29.3",
    versionLabel: "v3.29.3",
    releaseDate: "27 Desember 2026",
    title: "Perbaikan Permanen Simpan Brief Studio & Tampilan Ringkas Konten Tayang",
    subtitle: "Menghilangkan error Firestore undefined saat menyimpan Brief/Ide/Variasi secara permanen, memperbaiki label tab HP agar tidak terpotong titik-titik, serta membuka konten yang sudah Tayang dalam mode ringkas (Brief/Platform/Checklist baru muncul saat diklik)",
    highlights: [
      {
        title: "Perbaikan Permanen Simpan Brief & Anti-Error Undefined di Semua Penyimpanan Studio",
        desc: "Menambahkan pembersih otomatis stripUndefinedDeep sebelum seluruh penyimpanan Firestore Studio dan memuat ulang field tujuan (funnel) dengan akurat sehingga tombol Simpan Brief selalu lancar.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Label Tab HP Jelas (Anti-Kepotong) & Mode Ringkas untuk Konten Sudah Tayang",
        desc: "Label tab diringkas menjadi Brief, Platform, dan Checklist agar selalu terbaca utuh di HP. Untuk konten berstatus Tayang, detail panjang terlipat rapi secara bawaan dan baru terbuka saat tombolnya diklik.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.29.2",
    versionLabel: "v3.29.2",
    releaseDate: "27 Desember 2026",
    title: "Hotfix Buka Kartu Produksi Studio & Default Filter Semua Status",
    subtitle: "Memperbaiki error React #310 saat membuka detail kartu konten di Ruang Produksi serta mengembalikan filter bawaan Produksi ke Semua Status",
    highlights: [
      {
        title: "Perbaikan Error Saat Membuka Kartu Konten di Ruang Produksi",
        desc: "Memindahkan urutan hook useMemo deteksi Live API ke atas blok early-return sehingga membuka kartu konten (baik yang aktif maupun sudah Tayang) berjalan mulus tanpa error.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Default Filter Produksi Kembali ke Semua Status",
        desc: "Tab Produksi kini langsung menampilkan Semua Status secara bawaan, dengan pilihan filter Aktif (Belum Tayang) tetap tersedia di dropdown.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.29.1",
    versionLabel: "v3.29.1",
    releaseDate: "27 Desember 2026",
    title: "Alur Produksi Studio Lebih Natural, Status per Platform & Deteksi Live API",
    subtitle: "Menyembunyikan konten yang sudah Tayang dari daftar aktif Produksi secara bawaan, merapikan urutan status menjadi Ide -> Terjadwal -> Produksi -> Editing -> Siap Tayang -> Tayang, menampilkan status tayang per platform (IG ✓ / TT · Belum), tombol tambah platform cepat, serta deteksi tayang otomatis dari Live API",
    highlights: [
      {
        title: "Filter Bawaan Aktif (Belum Tayang) & Urutan Status Lebih Masuk Akal",
        desc: "Ruang Produksi kini otomatis menyembunyikan konten yang sudah Tayang atau Batal agar daftar kerja tetap bersih. Urutan status dirapikan menjadi Ide -> Terjadwal -> Produksi -> Editing -> Siap Tayang -> Tayang.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Status Tayang per Platform + Tambah Platform Cepat + Deteksi Live API",
        desc: "Tiap kartu menampilkan status jelas per platform (misal IG ✓, TH ✓, TT · Belum), tersedia tombol 1-klik tambah/tandai tayang per platform di detail konten, serta deteksi otomatis postingan yang sudah tayang di Live API IG/Threads/TikTok.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.29.0",
    versionLabel: "v3.29.0",
    releaseDate: "27 Desember 2026",
    title: "Tanabrew Studio: Otak Brand & AI, Meteran Mingguan Otomatis & Status Performa",
    subtitle: "Menghadirkan kartu Otak Brand & AI khusus Developer yang otomatis memandu seluruh Gemini AI, Meteran Target Mingguan otomatis (Kalender + postingan spontan live IG/Threads/TikTok), Brief 4 Langkah opsional, Status Performa Otomatis + Catatan Belajar, serta cache 3 menit sinkronisasi sosmed",
    highlights: [
      {
        title: "Otak Brand & AI Tanabrew (Edit Khusus Developer, Baca Semua Tim)",
        desc: "Di tab Pengaturan Studio, Developer kini bisa mengatur karakter brand, target pembeli B2B/B2C, daftar kata terlarang AI, contoh gaya kalimat favorit, dan target mingguan. Semua otomatis disuntikkan ke Bantu Ide, Brief, Caption, dan Audit Performa AI.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Meteran Mingguan Otomatis (Kalender + Postingan Spontan Live)",
        desc: "Di atas Kalender Studio tampil progress mingguan Jangkauan (Engagement), Kepercayaan (Authority), dan Jualan (Sales) yang otomatis menggabungkan jadwal Kalender dan postingan spontan IG/Threads/TikTok tanpa klik manual.",
        badge: "Fitur",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Status Performa Otomatis + Catatan Belajar + Brief 4 Langkah",
        desc: "Tiap postingan live otomatis mendapat status Unggulan, Stabil, Perlu Poles, Ganti Pola, atau Baru Tayang lengkap dengan tombol Jadikan Ide Sekuel. Ruang Produksi kini mendukung Brief 4 Langkah opsional, indikator Belum disimpan, dan cache 3 menit /api/meta-sync.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.28.4",
    versionLabel: "v3.28.4",
    releaseDate: "27 Desember 2026",
    title: "Penyesuaian Posisi Logo Beranda HP & Menu Bawah Obrolan",
    subtitle: "Menurunkan posisi logo Tanabrew Trademark di Beranda HP agar lebih proporsional serta mengembalikan tab Obrolan (mode nonaktif sementara) di menu bawah dan shortcut Pesanan Website di Beranda",
    highlights: [
      {
        title: "Posisi Logo Beranda HP Lebih Lega",
        desc: "Menambah jarak atas pada logo Tanabrew Trademark dan seluruh elemen di bawahnya pada tampilan HP agar tidak terlalu mepet ke tepi atas layar.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Tab Obrolan Kembali di Menu Bawah + Shortcut Pesanan Web di Beranda",
        desc: "Tab Obrolan kembali hadir di menu bawah (tetap dalam status dinonaktifkan sementara saat ditekan) dan tombol akses cepat Pesanan Website kembali tersedia di Beranda HP.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
    ],
  },
  {
    version: "3.28.3",
    versionLabel: "v3.28.3",
    releaseDate: "27 Desember 2026",
    title: "Tampilan HP Lebih Bersih, Ringkas & Bebas Duplikasi",
    subtitle: "Menghapus kartu profil duplikat di Beranda HP, mengganti tab Obrolan nonaktif di menu bawah menjadi Pesanan Web, memindahkan tombol tema HP agar tidak melayang menutupi konten, membersihkan item redundan di Akun, serta melipat form tambah produk di Update Stok HP",
    highlights: [
      {
        title: "Beranda HP & Menu Bawah Lebih Fokus",
        desc: "Kartu profil duplikat di Beranda HP dihapus (cukup lewat tab Akun), tab Obrolan nonaktif di menu bawah diganti langsung menjadi Pesanan Web dengan indikator order baru, serta kartu Pengingat Admin di HP hanya tampil saat ada peringatan aktif.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Tombol Tema Tidak Lagi Melayang di HP + Halaman Akun & Stok Lebih Rapi",
        desc: "Tombol ganti tema di HP kini terpasang rapi di kanan atas Beranda (ikut scroll) dan di halaman Akun. Item duplikat/mati di Akun dibersihkan, kartu WhatsApp dikhususkan untuk Developer, dan form Tambah Produk di Update Stok HP kini terlipat agar daftar stok langsung terlihat.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
    ],
  },
  {
    version: "3.28.2",
    versionLabel: "v3.28.2",
    releaseDate: "27 Desember 2026",
    title: "Perbaikan Loading Awal PWA & Anti-Bengong Saat Pindah Tab",
    subtitle: "Mengaktifkan cache lokal Firestore IndexedDB + auto-detect long polling, menambahkan fallback anti-bengong pada listener Produk & Beranda, serta mempercepat muat rute utama dan prefetch tab harian di PWA",
    highlights: [
      {
        title: "Cache Lokal Firestore & Anti-Bengong Saat Buka PWA",
        desc: "Firestore kini memakai persistentLocalCache multi-tab dan experimentalAutoDetectLongPolling sehingga data terakhir langsung muncul saat PWA dibuka dan koneksi tidak lagi nyangkut diam-diam sampai harus pindah tab.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Muat Beranda Langsung, Auto-Retry & Prefetch Tab Harian",
        desc: "Halaman Beranda dimuat langsung tanpa antre lazy chunk, rute lain dilengkapi retry otomatis jika jaringan tersendat, serta tab harian (Stok, Invoice, Riwayat, Tools) di-prefetch ringan di latar belakang.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.28.1",
    versionLabel: "v3.28.1",
    releaseDate: "26 Desember 2026",
    title: "Tombol Salin Cepat di Seluruh Output AI & Ruang Kerja Studio",
    subtitle: "Menambahkan tombol Salin dengan konfirmasi Tersalin dan fallback clipboard aman HP di modal Bantu AI (Ide, Brief, Caption), Laporan Audit Performa AI, Ruang Produksi (Siap Posting, Brief, Link Aset), serta Detail Postingan Live",
    highlights: [
      {
        title: "Tombol Salin di Semua Mode AI & Laporan Audit Performa",
        desc: "Hasil Bantu Ide AI kini punya Salin Caption dan Salin Ide, Bantu Brief AI punya Salin Brief, Bantu Caption AI punya Salin Siap Posting (Threads otomatis 0 hashtag), dan panel Audit Performa AI punya Salin Laporan untuk langsung dibagikan ke grup WA tim.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Salin Siap Posting, Brief, Link Aset & Postingan Live",
        desc: "Di Ruang Produksi tersedia Salin Siap Posting (gabung caption, CTA, dan hashtag sekali klik), Salin Brief untuk shooting, Salin Link di tiap file Drive/Canva, serta Salin Caption dan Link di detail postingan live.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.28.0",
    versionLabel: "v3.28.0",
    releaseDate: "26 Desember 2026",
    title: "Role Tim Studio, Notifikasi Estafet & Pilih Format AI Multi-Platform",
    subtitle: "Menghadirkan pengaturan Role Studio khusus Developer (bisa rangkap) dengan notifikasi push estafet otomatis per peran, kartu Giliran Kamu di Beranda Studio, serta pemilih format per platform (Reels, Carousel, Video Pendek, Utas) sebelum generate ide AI",
    highlights: [
      {
        title: "Pengaturan Role Studio (Khusus Developer) + Auto-Isi Petugas",
        desc: "Di tab Pengaturan Studio, Developer kini dapat menetapkan peran Lead, Planner, Creator, Editor, dan Publisher untuk tiap anggota aktif (boleh rangkap) serta menyalakan/mematikan notifikasi estafet. Semua anggota aktif tetap bebas mengerjakan seluruh tahap konten.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Notifikasi Push Estafet Otomatis + Kartu Giliran Kamu",
        desc: "Saat status konten berpindah tahap atau ada catatan baru di Ruang Produksi, sistem otomatis mengirim push notification OneSignal ke HP peran berikutnya (tidak ke diri sendiri) yang saat diklik langsung membuka kartu kontennya. Beranda Studio juga menampilkan daftar Giliran Kamu.",
        badge: "Fitur",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Pilih Platform & Format Sebelum Generate Ide AI (Opsi B)",
        desc: "Modal Bantu Ide AI kini mendukung pemilihan 1 platform (3 variasi ide untuk format terpilih atau Otomatis) maupun 2 sampai 4 platform sekaligus dengan pilihan format spesifik per platform (Reels, Carousel, Video Pendek, Slide Foto, Utas Teks) serta tombol Simpan Semua ke Bank Ide.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.27.0",
    versionLabel: "v3.27.0",
    releaseDate: "26 Desember 2026",
    title: "Hardening Tahap 2: Otoritas Tertinggi Khusus Developer di Seluruh Sistem",
    subtitle: "Mengunci seluruh kendali teknis dan root (Dev Panel, manajemen akun, token API sosmed, server WhatsApp, trigger cron, siaran update, serta peran Studio) eksklusif untuk Developer tanpa mengganggu operasional bisnis Owner, Admin, dan Staff",
    highlights: [
      {
        title: "Dev Panel (/dev) & Manajemen Akun Eksklusif Developer",
        desc: "Akses halaman Dev Panel, daftar pengguna, ubah role, hapus akun, dan switch user kini terkunci khusus bagi Developer baik di tampilan maupun backend api/admin-users.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Kendali Teknis Token Sosmed, Server WhatsApp, Cron & Siaran Update",
        desc: "Tombol dan endpoint pengelolaan token IG/Threads/TikTok, pengaturan URL/pairing/disconnect WhatsApp, trigger cron manual, dan siaran notifikasi pembaruan aplikasi kini khusus Developer. Owner tetap penuh mengelola bisnis dan Arahan Owner.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
      {
        title: "Pemisahan Keamanan Pengaturan Studio di Firestore",
        desc: "Aturan Firestore studio_settings/workspace (Content Pillars) kini dikunci untuk Owner & Developer, sementara dokumen studio_settings/roles (untuk Role Studio di tahap berikutnya) dikunci 100% khusus Developer.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.26.0",
    versionLabel: "v3.26.0",
    releaseDate: "26 Desember 2026",
    title: "Hardening Keamanan Tahap 1: Persetujuan Akun Baru, Dev Panel & Anti-Spam",
    subtitle: "Menutup celah pendaftaran publik dengan sistem persetujuan Developer (pending), mengganti rute panel ke /dev (Dev Panel), mengunci anti-spam pengunjung secara persisten, serta memasang header Content-Security-Policy",
    highlights: [
      {
        title: "Sistem Persetujuan Akun Baru (Pending Approval) + Notif ke Developer",
        desc: "Pendaftar baru di halaman /register kini otomatis masuk status Menunggu ACC dan tidak dapat mengakses data bisnis maupun API sampai disetujui di Dev Panel. Developer langsung menerima notifikasi push saat ada pendaftar baru dan dapat menyetujui atau menghapus akun secara permanen (Auth & Firestore).",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Rute Panel Baru /dev (Dev Panel) dengan Redirect Aman",
        desc: "Mengganti nama dan tautan panel menjadi /dev (Dev Panel) yang lebih singkat dan rapi, lengkap dengan badge jumlah akun menunggu persetujuan serta pengalihan otomatis dari rute lama agar bookmark tetap berfungsi.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Kunci Anti-Spam Pengunjung (5 Menit Persisten) & Content-Security-Policy",
        desc: "Endpoint visitor-event kini membatasi origin resmi saja dengan throttle global persisten 5 menit di Firestore agar notifikasi dan kuota log aman dari spam bot, ditambah perlindungan header Content-Security-Policy di vercel.json.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
    ],
  },
  {
    version: "3.25.0",
    versionLabel: "v3.25.0",
    releaseDate: "26 Desember 2026",
    title: "Tanabrew Studio 4 Tab Ringkas, Format AI Pintar & Audit Performa AI",
    subtitle: "Menyatukan Bank Ide, Kalender, dan Produksi ke 1 tab Konten lengkap dengan penjadwalan ide 1 klik, membekali AI dengan konteks performa asli Tanabrew plus deteksi format otomatis, serta menghadirkan fitur Audit Performa AI ber-cache 6 jam",
    highlights: [
      {
        title: "Navigasi 4 Tab Super Lega + Jadwalkan Ide 1 Klik dari Kalender",
        desc: "Tab utama Tanabrew Studio kini dipadatkan menjadi 4 menu (Beranda, Konten, Performa & Arsip, Pengaturan). Di dalam tab Konten tersedia sub-tab Bank Ide, Kalender, dan Produksi, serta tombol Dari Bank Ide di Kalender untuk menjadwalkan ide ke tanggal terpilih dalam sekali klik.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "AI Format Otomatis & Gaya Bahasa Alami Berbasis Data Asli Tanabrew",
        desc: "Bantu Ide AI kini otomatis menyarankan 3 format berbeda sesuai platform (Reels, Carousel, Story, Slide Foto, Utas Threads) lengkap dengan panduan eksekusi singkat, belajar dari Top 3 postingan terbaik akun sendiri, menghindari klise AI, dan langsung menyimpan format aslinya ke Bank Ide & Produksi.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Fitur Baru Audit Performa AI di Tab Performa (Hemat Kuota)",
        desc: "Tombol Audit Performa AI membedah hingga 24 postingan live IG, Threads, dan TikTok untuk merangkum format terkuat, pola audiens, dan 3 rekomendasi konten minggu depan yang bisa langsung disimpan ke Bank Ide. Hasil audit otomatis disimpan cache 6 jam agar kuota Gemini tetap irit.",
        badge: "Fitur",
        badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
      },
    ],
  },
  {
    version: "3.24.0",
    versionLabel: "v3.24.0",
    releaseDate: "26 Desember 2026",
    title: "Alur 5 Tab Ringkas Tanabrew Studio & Metrik Performa Langsung di Kalender",
    subtitle: "Memadatkan navigasi Tanabrew Studio dari 7 tab menjadi 5 tab alur kerja linear yang semuanya tampil langsung di menu bawah HP, serta menampilkan angka Views dan ER langsung pada setiap postingan tayang di Kalender Konten",
    highlights: [
      {
        title: "Navigasi 5 Tab Linear (Semua Menu Langsung Tampil di HP)",
        desc: "Memadatkan 7 tab lama menjadi 5 tab terstruktur: Beranda, Ide & Produksi (sub-tab Bank Ide dan Ruang Produksi), Kalender, Performa & Arsip (sub-tab Performa Live dan Arsip Konten), dan Pengaturan. Seluruh menu kini langsung tampil di bottom nav HP tanpa drawer tersembunyi.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Angka Views, ER & Total Views Harian Langsung di Kalender",
        desc: "Setiap postingan tayang IG, Threads, dan TikTok di Kalender (mode Bulan, Minggu, dan Daftar) kini menampilkan ringkasan Views dan Engagement Rate serta total Views harian di panel agenda tanggal terpilih agar evaluasi pola performa makin cepat.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.23.3",
    versionLabel: "v3.23.3",
    releaseDate: "26 Desember 2026",
    title: "Perbaikan Sticky Sidebar Desktop & Header Tanabrew Studio",
    subtitle: "Mengganti overflow-x: hidden pada root dokumen menjadi overflow-x: clip dan menambahkan self-start agar sidebar desktop Studio benar-benar menempel penuh dari atas sampai bawah saat halaman di-scroll",
    highlights: [
      {
        title: "Sidebar Kiri Tanabrew Studio Kini Benar-Benar Menempel (Sticky)",
        desc: "Memperbaiki aturan overflow-x global pada html, body, dan #root menjadi overflow-x: clip serta menambah self-start pada sidebar desktop agar seluruh menu kiri dan logo tetap diam penuh di layar saat halaman di-scroll ke bawah tanpa terpotong atau menyisakan ruang kosong di bawah.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.23.2",
    versionLabel: "v3.23.2",
    releaseDate: "26 Desember 2026",
    title: "Penyempurnaan Menyeluruh Tanabrew Studio & Penutup Audit Anti-Slop (Gelombang 3)",
    subtitle: "Menyelesaikan seluruh 28 temuan audit Anti-Slop pada Tanabrew Studio: memperbaiki sticky sidebar, kontras tombol progres & tahan-hapus, error state API/Firestore, layout kalender HP/tablet, keyboard, dan target sentuh",
    highlights: [
      {
        title: "Sticky Sidebar, Kalender HP/Tablet & Filter Dashboard Akurat",
        desc: "Memperbaiki sticky sidebar dan tinggi 100dvh pada Tanabrew Studio, merapikan kotak kalender bulan di HP dan tampilan minggu di tablet, menghapus area klik mati pada SearchExpand, serta menghubungkan kartu Lewat Batas dan Belum Ada Petugas ke filter produksi nyata.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Kontras AA/AAA, Keyboard Lengkap & Pesan Error Jujur di Studio",
        desc: "Memperbaiki kontras HoldToConfirmButton dan ButtonToProgress di setiap fase progres, menambah navigasi keyboard di tab/hapus/tabel dan tombol Escape di semua drawer & modal Studio, serta menampilkan error koneksi API/Firestore dan error scan AI dengan indikator merah yang jelas.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Target Sentuh Nyaman, Media Anti-CLS & Proteksi Hapus Kampanye",
        desc: "Menaikkan ukuran tombol aksi dan tautan Studio agar nyaman ditekan di HP, menambahkan dimensi eksplisit pada foto & iframe preview, menambahkan tombol Reset Filter di semua halaman kosong terfilter, serta melindungi aksi hapus kampanye dengan tahan-hapus.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
    ],
  },
  {
    version: "3.23.1",
    versionLabel: "v3.23.1",
    releaseDate: "26 Desember 2026",
    title: "Animasi Bottom Sheet Halus di HP, Aksesibilitas Global & Audit Anti-Slop (Gelombang 2)",
    subtitle: "Menyatukan 15 popup bawah layar HP dengan animasi naik-turun GPU ala iOS, membuka izin zoom HP, menambah dukungan Escape & keyboard di seluruh modal, serta merapikan blur dan target sentuh Web App",
    highlights: [
      {
        title: "Animasi Bottom Sheet Naik-Turun Halus Berbasis GPU di HP",
        desc: "Seluruh popup yang menyambung ke bagian bawah HP (Total Produk, Stok, Omzet, Transaksi, Terjual, Profil, Riwayat, Update Stok, Akun, Konfirmasi, dan Pembaruan) kini meluncur mulus dari bawah ke atas dan turun kembali memakai kurva drawer 380ms/240ms tanpa blur berat.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Aksesibilitas Global, Dukungan Keyboard & Escape di Semua Modal",
        desc: "Mengaktifkan kembali pinch-to-zoom di HP, menambah fokus keyboard terlihat dan base cursor pointer, menambahkan kontrol keyboard Enter/Space pada tombol tahan-hapus, tombol Escape di 17 modal Web App, serta efek toggle squash di halaman Akun.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Kebersihan Navigasi, Target Tap HP & Halaman 404 Bahasa Indonesia",
        desc: "Menghapus backdrop-blur berlebih di bottom nav/sidebar/modal, menambahkan penanda nonaktif sementara pada menu Obrolan, melengkapi ukuran dimensi gambar, merapikan banner impersonasi, dan menerjemahkan halaman 404 ke Bahasa Indonesia.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.23.0",
    versionLabel: "v3.23.0",
    releaseDate: "26 Desember 2026",
    title: "Rombak Pop-up Pembaruan, Bingkai Gelap Kartu Stok & Perbaikan Kritis Audit Anti-Slop (Gelombang 1)",
    subtitle: "Menyederhanakan pop-up pembaruan menjadi bottom sheet 1 scroll di HP, meredupkan foto produk stok dengan bingkai gelap halus, menyelaraskan halaman Tools ke Dark Mode, serta memperbaiki bug kontras kritis dan data contoh produksi",
    highlights: [
      {
        title: "Pop-up Pembaruan Bebas Macet di HP & Tanpa Elemen AI Slop",
        desc: "Dirombak menjadi bottom sheet di layar HP dengan satu area scroll tunggal, mendukung tombol Escape, judul poin tampil utuh tanpa terpotong, serta menghapus glow kedip, ikon Sparkles berputar, dan kartu bersarang.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
      {
        title: "Kartu Produk Stok Bingkai Gelap Redup Halus & Halaman Tools Dark Mode",
        desc: "Foto produk berlatar putih kini dibingkai gelap tipis dengan kecerahan lebih lembut saat mode gelap aktif, badge Tipis diperjelas agar lolos kontras AA, dan halaman Tools kini menyatu rapi di mode terang maupun gelap.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
      },
      {
        title: "Perbaikan Bug Kritis Kontras, Kasir & Kejujuran Data Produksi",
        desc: "Memperbaiki tombol konfirmasi yang sebelumnya hilang di Dark Mode, memperbaiki teks grup WhatsApp di Cetak Invoice, menghapus data contoh fiktif saat Firestore gagal memuat di Beranda dan Riwayat, serta menyelaraskan teks status dan kontras AA di Web App.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      },
    ],
  },
  {
    version: "3.22.3",
    versionLabel: "v3.22.3",
    releaseDate: "25 Desember 2026",
    title: "Tahap 7: Dark Mode Lebih Rapi & Transisi Lebih Ringan",
    subtitle: "Menyempurnakan sisa tampilan mode gelap pada toggle Haptic, kartu produk stok, banner pembaruan, dan modal WhatsApp, serta mengganti seluruh transisi transition-all di Web App utama ke transisi spesifik agar makin ringan di HP",
    highlights: [
      {
        title: "Perbaikan 4 Titik Tampilan Dark Mode Web App Utama",
        desc: "Memperbaiki warna bulatan toggle Haptic di halaman Akun agar tetap terlihat jelas saat aktif di mode gelap, menyelaraskan kotak foto dan badge RST/WH kartu stok, menjadikan banner pembaruan bernuansa gelap netral, serta memperjelas kontras badge modal WhatsApp (kotak QR tetap putih agar mudah dipindai).",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Optimasi 65 Transisi UI & Banner Pembaruan Lebih Ringan",
        desc: "Mengganti seluruh 65 pemakaian transition-all pada halaman dan komponen utama dengan utilitas transisi spesifik (transition-ui, transition-[width], transition-opacity) serta menghapus blur dan animasi ping terus-menerus pada banner pembaruan agar beban render di HP jauh lebih enteng.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.22.2",
    versionLabel: "v3.22.2",
    releaseDate: "25 Desember 2026",
    title: "Fondasi UI & Motion: Transisi Dark Mode Halus 780ms, Code Splitting & Pembersihan Kode",
    subtitle: "Menghilangkan efek ke-refresh saat ganti mode gelap/terang, memperhalus durasi lingkaran tema menjadi 780ms ease-in-out, memecah bundle awal dengan React.lazy agar jauh lebih ringan di HP, dan membersihkan kode legacy",
    highlights: [
      {
        title: "Transisi Mode Gelap/Terang 780ms Halus & Bebas Efek Ke-Refresh",
        desc: "Menghapus kelas theme-switching global yang sebelumnya memicu hitung-ulang DOM 3 kali dan memutar ulang animasi masuk halaman, serta mengganti kurva lingkaran menjadi 780ms ease-in-out yang lebih tenang dan elegan.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Code Splitting React.lazy & Pemecahan Bundle Vendor",
        desc: "Seluruh 14 rute halaman dan modal pricelist kini dimuat sesuai kebutuhan (lazy-loaded) bersama chunk vendor terpisah, sehingga muat awal di HP dan halaman publik /menu jauh lebih cepat.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Pembersihan Fondasi CSS, Token Motion & Kode Legacy",
        desc: "Menghapus kelas CSS lama (.nb-*) dan 6 file legacy content-planner yang sudah tidak dipakai, merapikan blur kartu berat, serta memindahkan kurva motion ke token Tailwind resmi tanpa warning build.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.22.1",
    versionLabel: "v3.22.1",
    releaseDate: "25 Desember 2026",
    title: "Auto-Refresh Token Studio & Full Backup/Restore 16 Koleksi (Tahap 5)",
    subtitle: "Menambahkan mesin auto-refresh server-side untuk token Threads, Instagram, dan TikTok lewat cron harian, status token di Pengaturan Studio, serta Backup & Restore penuh 16 koleksi dengan preservasi Timestamp",
    highlights: [
      {
        title: "Auto-Refresh Server-Side Token Threads, Instagram & TikTok",
        desc: "Token Threads (th_refresh_token), Instagram Login, dan TikTok kini dipantau dan diperpanjang otomatis di server lewat koleksi privat studio_private_tokens dan cron harian tanpa menambah file API Vercel.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Panel Status Masa Berlaku Token di Pengaturan Studio",
        desc: "Owner dan Developer kini dapat melihat status auto-refresh, estimasi sisa masa berlaku token 3 platform, dan menjalankan tombol Cek & Refresh Token langsung dari Tanabrew Studio > Pengaturan.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Upgrade Full Backup & Restore v2 (16 Koleksi + Timestamp Utuh)",
        desc: "Developer Center kini mencadangkan seluruh 7 koleksi operasional inti dan 9 koleksi Tanabrew Studio, memulihkan secara batch sambil menjaga tipe Firestore Timestamp asli, serta mengecualikan koleksi rahasia server.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.22.0",
    versionLabel: "v3.22.0",
    releaseDate: "25 Desember 2026",
    title: "Tanabrew Studio UI Polish: Tab Mobile Utuh, Kartu 3 Akun Besar & Kartu Threads Asli 1:1 (Tahap 4)",
    subtitle: "Memperbaiki tab platform mobile yang sempat terpotong, memperbesar kartu profil Instagram/Threads/TikTok agar mudah dibaca di HP & desktop, dan merombak kartu postingan Threads bergaya native 1:1 yang ringan",
    highlights: [
      {
        title: "Tab Platform Mobile & Desktop Utuh Tanpa Terpotong",
        desc: "Tab Semua, Instagram, Threads, dan TikTok kini tampil penuh dengan ikon lebih jelas serta target sentuh lega 44px sehingga tidak lagi terpotong menjadi Se..., I..., THR..., atau Tik... di layar HP.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Kartu Profil 3 Akun Lebih Besar & Interaktif (Desktop & HP)",
        desc: "Kartu akun Instagram, Threads, dan TikTok kini menggunakan grid lega dengan foto profil besar, lencana platform, handle @username tegas, serta 3 metrik utama yang dapat diklik langsung untuk menyaring platform.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Kartu Utas Threads Gaya Asli 1:1 Tanpa Beban Iframe",
        desc: "Tampilan kartu Threads di Dashboard, Performa, Arsip, dan Modal Detail kini menyerupai utas asli: latar putih bersih, avatar asli, garis utas vertikal, waktu relatif, teks di atas, media membulat di bawah, dan baris ikon interaksi.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.21.3",
    versionLabel: "v3.21.3",
    releaseDate: "25 Desember 2026",
    title: "Optimasi Kuota Firestore, Nonaktifkan Data Obrolan & Penghematan Bandwidth (Tahap 3)",
    subtitle: "Menonaktifkan polling & beban data Obrolan Tim sementara, menyatukan listener real-time duplikat, mengecualikan banner base64 dari query produk, dan membatasi pertumbuhan array notifikasi user",
    highlights: [
      {
        title: "Obrolan Tim Dinonaktifkan Sementara (0 Polling & 0 Reads)",
        desc: "Halaman Obrolan tetap bisa dibuka dengan keterangan status rapi, sementara polling 60 detik, listener Firestore, dan endpoint /api/team-chat dimatikan sementara untuk menghemat kuota dan menutup permukaan serangan.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Penyatuan Listener Duplikat & Penghentian Query Produk 205 KB",
        desc: "Listener invoice belum lunas dan pesanan web kini memakai 1 langganan bersama di seluruh halaman, serta query produk tidak lagi ikut mengunduh gambar base64 pricelist (~205 KB) di setiap sesi.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Pembersihan Banner Update & Batas Array Aktivitas User",
        desc: "Menghapus tulis/baca Firestore yang ditolak pada AutoUpdateBanner (cukup via /version.json) dan membatasi riwayat dismissed_activity_ids maksimal 50 item terakhir agar dokumen user tetap ramping.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.21.2",
    versionLabel: "v3.21.2",
    releaseDate: "25 Desember 2026",
    title: "Penguncian Live Firestore Security Rules Berbasis Role (Tahap 2)",
    subtitle: "Menyimpan dan men-deploy Firestore Security Rules berbasis role (RBAC), mengunci anti-ubah role di users, melindungi produk & invoice di level database, serta mengamankan aturan default-deny koleksi privat",
    highlights: [
      {
        title: "Proteksi Anti-Ubah Role pada Koleksi Users di Level Database",
        desc: "Pendaftar baru di Firestore Rules kini mutlak dibatasi sebagai staff dan tidak ada pengguna yang dapat menaikkan role dirinya sendiri via konsol browser.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Pembatasan Role pada Produk, Invoice, Pesanan Web & Studio",
        desc: "Hapus produk/invoice dan perubahan harga kini dikunci khusus Owner/Developer di database, sementara transaksi kasir potong stok dan log aktivitas tetap berjalan lancar tanpa hambatan.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Version Control firestore.rules & Isolasi Koleksi Server-Only",
        desc: "Aturan keamanan Firestore & Storage kini tercatat rapi di repositori bersama salinan cadangan rules lama untuk rollback instan, serta memblokir akses klien ke token privat server.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.21.1",
    versionLabel: "v3.21.1",
    releaseDate: "25 Desember 2026",
    title: "Penguatan Keamanan Server, Autentikasi & Proteksi Akun Developer (Tahap 1)",
    subtitle: "Menutup akses publik cron laporan, mengamankan sinkronisasi daemon WhatsApp dengan secret acak, mengunci pendaftaran mandiri ke role Staff, serta melindungi akun Master Developer",
    highlights: [
      {
        title: "Proteksi Autentikasi Cron Laporan & Anti-Kebocoran Email",
        desc: "Endpoint laporan otomatis kini wajib memakai verifikasi Vercel CRON_SECRET atau token login Developer/Owner dari God Mode, serta tidak lagi mengembalikan daftar email mentah.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Kunci Sinkronisasi WhatsApp, Notifikasi Siaran & CORS Ketat",
        desc: "Menghapus secret cadangan hardcoded di server WhatsApp, menyinkronkan API key acak di Vercel & laptop kasir, membatasi aksi pair-code dan siaran APP_UPDATE hanya untuk role berwenang.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Registrasi Aman (Default Staff) & Perlindungan Master Developer",
        desc: "Menghapus kode akses role dari halaman daftar publik, menonaktifkan preview_mode di production, serta melindungi akun Master Developer dari modifikasi atau impersonation pihak lain.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.21.0",
    versionLabel: "v3.21.0",
    releaseDate: "25 Desember 2026",
    title: "TikTok Live API (@tanabrew.tm) & 7 Upgrade Audit Tanabrew Studio",
    subtitle: "Menyatukan data live TikTok Display API v2 bersama Instagram & Threads, sinkron real-time Dashboard–Performa, ER berbasis Views, navigasi status interaktif, dan layout mobile yang lebih padat",
    highlights: [
      {
        title: "Integrasi Resmi TikTok Live API (@tanabrew.tm) dengan Auto-Refresh",
        desc: "Menarik profil, followers, total likes, daftar video, views, likes, komentar, shares, durasi, dan thumbnail cover TikTok ke Dashboard, Kalender, Performa, Arsip, dan Pengaturan dengan tombol 1-klik Hubungkan TikTok.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Sinkronisasi Live Dashboard & Performa + Rumus ER Berbasis Views",
        desc: "Menu Performa kini otomatis menggabungkan data live Instagram, Threads, dan TikTok secara real-time tanpa perlu sinkron manual dulu, serta menghitung Engagement Rate menggunakan Views saat Reach kosong.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Kartu Status & Perlu Perhatian Interaktif + UI Mobile Lebih Padat",
        desc: "Seluruh 6 kartu Status Produksi dan 3 kartu Perlu Perhatian di Dashboard kini bisa diklik langsung ke filter terkait, Arsip memakai SearchExpand + TabPillGlide, dan tombol header mobile dirapikan.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.20.0",
    versionLabel: "v3.20.0",
    releaseDate: "25 Desember 2026",
    title: "Tanabrew Studio Multi-Platform (IG + Threads Live + TikTok) & Reveal Mode Malam",
    subtitle: "Menghubungkan Threads API (@tanabrew.tm) langsung di samping Instagram, desain cover khas Threads, switcher multi-platform di Dashboard/Kalender/Performa/Arsip, dan animasi Mode Malam real-time 560ms bebas lag",
    highlights: [
      {
        title: "Integrasi Live Threads API (@tanabrew.tm) + Cover Khas Threads",
        desc: "Menarik profil, daftar utas (teks/foto/carousel), views harian, likes, replies, reposts, dan quotes Threads langsung lewat /api/meta-sync dengan desain kartu kutipan khas Threads berwarna lavender.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Switcher Multi-Platform (Semua · Instagram · Threads · TikTok)",
        desc: "Dashboard, Kalender Konten, Performa, Arsip, dan Pengaturan kini menampilkan Instagram, Threads, dan TikTok secara jelas, rapi, dan tersinkron tanpa duplikat (ig_* & th_*).",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Animasi Mode Malam Real-Time Circular Wipe (560ms Smooth Bezier)",
        desc: "Setiap kartu, teks, grafik, dan sidebar kini berubah langsung mengikuti garis lingkaran yang membesar dari tombol pojok kanan atas dengan durasi santai 560ms dan rem anti-lag backdrop-filter.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.19.1",
    versionLabel: "v3.19.1",
    releaseDate: "25 Desember 2026",
    title: "Fix Kalender Daftar, Anti-Duplikat Otomatis & Mode Malam Hitam Obsidian",
    subtitle: "Memperbaiki tombol Bulan/Minggu/Daftar Kalender & Ruang Produksi, auto-bersihkan duplikat saat Sinkron IG, serta perombakan Mode Malam menjadi hitam obsidian mulus 60fps tanpa kartu putih",
    highlights: [
      {
        title: "Fix Total Kalender (Bulan / Minggu / Daftar) & Tab Produksi",
        desc: "Memperbaiki prop TabPillGlide dan tombol aksi di Kalender Konten, Ruang Produksi, dan Bank Ide sehingga perpindahan mode tidak pernah blank atau macet.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Sinkron IG Anti-Duplikat Otomatis & Mode Malam Obsidian",
        desc: "Auto-heal duplikat saat Sinkron IG dan ganti palet Mode Malam ke hitam obsidian tanpa kartu putih di Beranda.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.19.0",
    versionLabel: "v3.19.0",
    releaseDate: "25 Desember 2026",
    title: "Tanabrew Studio Visual Upgrade, Micro-Interactions & Mode Malam Web App",
    subtitle: "Perbaikan anti-duplikat sinkron IG, grid kartu visual Performa, kalender cover thumbnail + hari unggah terbaik, micro-interaction di Studio, dan Mode Malam dengan animasi Circular Reveal di Web App utama",
    highlights: [
      {
        title: "Performa Anti-Duplikat & Tampilan Grid Kartu Visual",
        desc: "Sinkronisasi IG kini memakai ID unik per postingan agar tidak dobel meski dijalankan dari HP dan laptop, dilengkapi tombol Bersihkan Duplikat, tampilan Kartu/Tabel, serta indikator progres 0%–100%.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Kalender Cover Thumbnail, Hari Terbaik & Strip Belum Dijadwalkan",
        desc: "Setiap tanggal di Kalender Konten kini menampilkan cover mini postingan IG (1–3 split), sorotan otomatis hari unggah terbaik, serta daftar konten yang belum punya tanggal posting.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.18.1",
    versionLabel: "v3.18.1",
    releaseDate: "25 Desember 2026",
    title: "Bahasa Pembagian Tugas Lebih Mudah & Opsi Muat 24 Postingan IG",
    subtitle: "Mengganti istilah teknis PIC/Planner/Creator/Editor/Publisher ke bahasa sehari-hari yang mudah dipahami serta menambah opsi muat 24 postingan Instagram Live",
    highlights: [
      {
        title: "Istilah Pembagian Tugas Ramah Orang Awam",
        desc: "Mengganti label PIC menjadi Yang Ngerjain / Belum Ada Petugas, serta peran menjadi Konsep & Jadwal, Ambil Foto / Video, Edit Video / Foto, dan Upload & Caption.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Opsi Muat 12 / 24 Postingan Instagram Live",
        desc: "Menambahkan tombol Muat 24 di Galeri Postingan Live Dashboard agar tim bisa melihat lebih banyak riwayat postingan Instagram secara langsung.",
        badge: "Fitur",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.18.0",
    versionLabel: "v3.18.0",
    releaseDate: "25 Desember 2026",
    title: "Perombakan Total Dashboard, Grafik Tren Harian & Alur Ringkas Studio",
    subtitle: "Grafik batang harian Neobrutalism, penyatuan data Instagram Live ke Dashboard/Kalender/Performa/Arsip, pop-up detail postingan, dan penyederhanaan Ruang Produksi menjadi 3 tab",
    highlights: [
      {
        title: "Grafik Batang Tren Harian Neobrutalism (7H / 14H)",
        desc: "Menarik Reach dan Views harian asli dari Meta Graph API dengan sorotan warna kuning pada hari puncak serta indikator tren naik/turun.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Sinkronisasi Otomatis IG Live ke Kalender, Performa & Arsip",
        desc: "Postingan IG yang sudah tayang otomatis tampil di Kalender (IG Tayang), bisa disinkron 1-klik ke Performa, dan muncul sebagai galeri visual 4:5 di Arsip.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.17.1",
    versionLabel: "v3.17.1",
    releaseDate: "25 Desember 2026",
    title: "Penguatan Keamanan API Tanabrew Studio & Insights Penuh Instagram",
    subtitle: "Menambahkan verifikasi Firebase Auth ID Token dan pembatasan CORS pada /api/meta-sync dan /api/studio-ai serta mengaktifkan metrik Views, Reach, Saves, dan Shares Instagram",
    highlights: [
      {
        title: "Proteksi Autentikasi Wajib di Endpoint Serverless Studio",
        desc: "Endpoint /api/meta-sync dan /api/studio-ai kini memverifikasi Firebase ID Token di sisi server, membatasi origin CORS, dan menyembunyikan detail error mentah.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.17.0",
    versionLabel: "v3.17.0",
    releaseDate: "25 Desember 2026",
    title: "Integrasi Instagram Live (Meta Graph API) di Tanabrew Studio",
    subtitle: "Menghubungkan Tanabrew Studio langsung ke Meta Graph API melalui /api/meta-sync untuk menampilkan profil live, thumbnail asli, likes, dan komentar Instagram otomatis",
    highlights: [
      {
        title: "Feed Instagram Live di Dashboard Tanabrew Studio",
        desc: "Menampilkan profil Instagram terhubung (followers & jumlah postingan) serta grid postingan terbaru/likes terbanyak lengkap dengan thumbnail asli dari Meta dan tombol Simpan 1-klik ke Performa.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.16.2",
    versionLabel: "v3.16.2",
    releaseDate: "25 Desember 2026",
    title: "Tampilan Ringkas & Proporsional Tanabrew Studio",
    subtitle: "Memperkecil ukuran kartu Sorotan Postingan (2 kolom di HP, 4 kolom di desktop), merapikan preview embed IG/TikTok, serta memadatkan seluruh kartu Dashboard dan Performa",
    highlights: [
      {
        title: "Kartu Sorotan Postingan Lebih Ringkas (2–4 Kolom)",
        desc: "Preview embed Instagram kini otomatis mengikuti lebar kartu secara proporsional di tinggi ringkas, tampil 2 kolom di HP dan hingga 4 kolom di desktop (Top Views, Top Likes, Top ER, Terbaru).",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.16.1",
    versionLabel: "v3.16.1",
    releaseDate: "25 Desember 2026",
    title: "Perbaikan Gemini AI Tanabrew Studio (Auto-Fallback & Parser REST)",
    subtitle: "Memperbaiki error 503 dan pembacaan respons Gemini API di endpoint /api/studio-ai agar fitur Bantu Ide, Brief, Caption, dan Scan Screenshot AI berjalan stabil",
    highlights: [
      {
        title: "Model Gemini Terbaru dengan Auto-Fallback",
        desc: "Mengganti model tunggal yang sering penuh (503) ke gemini-helium dengan fallback otomatis ke gemini-3.5-flash-lite dan gemini-4-hydrogen.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Perbaikan Parser Respons Interactions REST API",
        desc: "Memperbarui pembacaan JSON dari payload.steps agar hasil ide, brief, caption, dan scan screenshot selalu terbaca akurat di server Vercel.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
    ],
  },
  {
    version: "3.16.0",
    versionLabel: "v3.16.0",
    releaseDate: "25 Desember 2026",
    title: "Sorotan Postingan Terbaik & Input Performa 1 Langkah",
    subtitle: "Dashboard Tanabrew Studio kini menampilkan postingan Views tertinggi dan Likes terbanyak lengkap dengan preview otomatis, input 1 langkah + Scan Screenshot AI, serta edit dan hapus performa",
    highlights: [
      {
        title: "Sorotan Top Views & Top Likes di Dashboard",
        desc: "Begitu membuka Tanabrew Studio, postingan dengan views tertinggi dan likes terbanyak langsung tampil di bagian atas lengkap dengan preview cover Instagram/TikTok.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Catat Postingan 1 Langkah & Scan Screenshot AI",
        desc: "Tombol Catat Postingan kini tersedia langsung di Dashboard dan Performa tanpa wajib membuat brief terlebih dahulu, lengkap dengan fitur Scan Screenshot AI untuk membaca angka Insight otomatis.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.15.1",
    versionLabel: "v3.15.1",
    releaseDate: "25 Desember 2026",
    title: "Perbaikan Kontras Teks & Preview Otomatis Link Postingan",
    subtitle: "Memperbaiki seluruh teks tidak terbaca di Tanabrew Studio serta menampilkan preview otomatis link Instagram dan TikTok tanpa menyimpan file gambar ke database",
    highlights: [
      {
        title: "Perbaikan Kontras Warna & Teks Tanabrew Studio",
        desc: "Memindahkan style .ts-card, .ts-btn, dan .ts-tag ke dalam @layer components serta menegaskan warna kontras pada kartu hijau tua, tombol aktif kalender, dan label teks tipis.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Preview Otomatis Postingan Instagram & TikTok",
        desc: "Menempelkan link postingan di Ruang Produksi atau Performa otomatis menampilkan embed Instagram atau thumbnail oEmbed TikTok tanpa input URL gambar manual.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.15.0",
    versionLabel: "v3.15.0",
    releaseDate: "25 Desember 2026",
    title: "Tanabrew Studio Workspace Produksi Konten (Firestore)",
    subtitle: "Perombakan menyeluruh Tanabrew Studio menjadi 7 menu kolaborasi produksi konten permanen di Cloud Firestore tanpa beban upload file besar",
    highlights: [
      {
        title: "7 Menu Workspace Editorial Neobrutalism",
        desc: "Dashboard, Bank Ide, Ruang Produksi, Kalender Konten (Bulan/Minggu/Daftar), Arsip Konten, Performa, dan Pengaturan dengan palet hijau Tanabrew #0B4F19 dan off-white #F6F3EB.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Data Permanen Cloud Firestore & Link Aset Ringan",
        desc: "Seluruh ide, brief, penugasan PIC fleksibel, checklist, variasi multi-platform, komentar, dan angka performa tersimpan di koleksi studio_* terpisah.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.14.0",
    versionLabel: "v3.14.0",
    releaseDate: "25 Desember 2026",
    title: "Alur Kerja Baru Tanabrew Studio & Integrasi Gemini AI",
    subtitle: "Navigasi dirapikan menjadi 3 tab lurus (Dashboard, Ide, Jadwal) dengan endpoint AI Gemini asli untuk membuat ide konten dan membaca screenshot Insight",
    highlights: [
      {
        title: "Integrasi Gemini AI Server (/api/studio-ai)",
        desc: "Menghubungkan fitur Buat Ide AI dan Scan Screenshot AI ke environment variable GEMINI_API_KEY_CONTENT_PLANNER di Vercel tanpa membocorkan API key ke browser.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.13.0",
    versionLabel: "v3.13.0",
    releaseDate: "25 Desember 2026",
    title: "Tanabrew Studio, Kalender Bulanan & Pembersihan Teks",
    subtitle: "Content Planner berganti nama menjadi Tanabrew Studio dengan kalender interaktif, date picker, alur input lengkap, serta pembersihan teks berulang di seluruh halaman",
    highlights: [
      {
        title: "Pembersihan Teks Berulang di Web App",
        desc: "Menghapus subtitle dan teks keterangan panjang yang berulang di Beranda, Riwayat, Update Stok, Cetak Invoice, dan Tools agar tampilan lebih ringkas.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Tanabrew Studio & Kalender Bulanan Interaktif",
        desc: "Content Planner resmi berganti nama menjadi Tanabrew Studio dengan grid kalender bulanan (Sen-Min), date picker tanggal tayang, dan tombol tambah konten langsung di tanggal terpilih.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.12.0",
    versionLabel: "v3.12.0",
    releaseDate: "25 Desember 2026",
    title: "Navigasi Baru, Menu Tools & Preview Content Planner",
    subtitle: "Akses cepat Update Stok & Cetak Invoice di Beranda, tab Tools untuk Tanabrew Finance, serta preview dashboard Content Planner bertema Neobrutalism",
    highlights: [
      {
        title: "Update Stok & Cetak Invoice Pindah ke Beranda",
        desc: "Tombol akses cepat Cetak Invoice dan Update Stok kini tampil langsung di Beranda (mobile & desktop) lengkap dengan tombol Kembali ke Beranda di kedua halaman tersebut.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Tab Baru: Tools (Tanabrew Finance & Content Planner)",
        desc: "Urutan menu bawah kini Beranda, Obrolan, Riwayat, Tools, dan Akun. Kartu Tanabrew Finance langsung membuka tanabrew-finance.web.app dengan logo aslinya.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.11.1",
    versionLabel: "v3.11.1",
    releaseDate: "19 Desember 2026",
    title: "Kembalikan Warna Aksen Kartu Ringkasan Beranda",
    subtitle: "Kartu Omzet Hari Ini, Total Transaksi, Terjual Hari Ini, dan Terjual Bulanan kembali berwarna sementara tampilan pop-up modal tetap bersih",
    highlights: [
      {
        title: "Warna Kartu Ringkasan Beranda Dikembalikan",
        desc: "Omzet Hari Ini (hijau emerald), Total Transaksi (biru), Terjual Hari Ini (amber), dan Terjual Bulanan (ungu) kembali tampil berwarna di Beranda, sedangkan seluruh isi modal saat ditekan tetap memakai tampilan ledger bersih.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.11.0",
    versionLabel: "v3.11.0",
    releaseDate: "19 Desember 2026",
    title: "Penyeragaman Visual Anti-Slop Global & Perbaikan Portal Modal",
    subtitle: "Menyelaraskan seluruh halaman ke palet Tanabrew (Forest Green & netral), menghapus nested boxes, dot berkedip berlebih, serta membungkus 8 modal tersisa ke React Portal",
    highlights: [
      {
        title: "Desain Ledger Bersih di Beranda & Semua Modal",
        desc: "Kartu ringkasan dan seluruh modal di Beranda kini seragam dengan palet hijau Tanabrew + netral, pemisah garis tipis tanpa kotak bertumpuk, angka tabular-nums, dan tombol tutup lebih besar di HP.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Perbaikan Portal pada 8 Modal Tersisa",
        desc: "Modal di Update Stok, Riwayat, Akun, Obrolan, dan God Mode kini memakai createPortal ke document.body agar selalu tampil aman di atas layar tanpa bug stacking context.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Tampilan Lebih Tenang di Seluruh Halaman",
        desc: "Menghapus animasi pulse/ping berulang pada dot status dan menyeragamkan warna tombol/badge di Riwayat, Update Stok, Cetak Invoice, Pesanan Web, Akun, Obrolan, dan God Mode.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.10.7",
    versionLabel: "v3.10.7",
    releaseDate: "19 Desember 2026",
    title: "Desain Bersih Anti-Slop pada Modal Produk Terjual Bulanan",
    subtitle: "Menghilangkan nested boxes, warna ungu acak, dan badge ramai pada modal Produk Terjual Bulanan di Beranda agar lebih selaras dengan identitas Tanabrew",
    highlights: [
      {
        title: "Tata Letak Ledger Bersih & Palet Tanabrew",
        desc: "Modal Produk Terjual Bulanan kini memakai palet Forest Green + netral, garis pemisah tipis tanpa kotak bertumpuk, bar proporsi Roastery vs Warehouse, tabular-nums, dan target sentuh 44px.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.9.0",
    versionLabel: "v3.9.0",
    releaseDate: "29 November 2026",
    title: "Varian Gramasi & Spesifikasi Lengkap Katalog Website",
    subtitle: "Menambahkan input berat kemasan, varian harga ukuran (preset 100g/200g/500g/1kg + manual), proses, varietal, altitude, dan catatan roaster",
    highlights: [
      {
        title: "Varian Ukuran & Harga Website (Preset + Manual)",
        desc: "Owner dapat mengatur berat kemasan utama dan daftar harga varian (100g, 200g, 500g, 1kg, atau ukuran manual) langsung dari Update Stok tanpa mengubah stok kasir.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Spesifikasi Kopi & Penanda Lengkapi Info Web",
        desc: "Menambahkan kolom opsional Proses, Varietal, Altitude, serta Catatan Roaster untuk halaman detail produk website, beserta badge pengingat pada produk lama.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.8.0",
    versionLabel: "v3.8.0",
    releaseDate: "28 November 2026",
    title: "Integrasi Katalog Website Resmi (.com) & Upload Foto Produk Cloudinary",
    subtitle: "Menambahkan upload foto produk terkompresi, pengaturan visibilitas website, API katalog publik, dan halaman monitoring Pesanan Web",
    highlights: [
      {
        title: "Upload Foto Produk ke Cloudinary",
        desc: "Admin dan Owner kini dapat mengunggah foto per produk langsung dari halaman Update Stok dengan kompresi otomatis di browser, preview instan, dan toggle tampil di website.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "API Katalog & Order Website (/api/public-store)",
        desc: "Menyediakan endpoint publik aman untuk menyinkronkan stok gabungan dan harga retail ke website resmi, serta menerima notifikasi pesanan WA masuk.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Halaman Monitoring Pesanan Web",
        desc: "Menambahkan halaman Pesanan Web untuk memantau order masuk dari website resmi secara real-time beserta tombol balas WhatsApp langsung.",
        badge: "Baru",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.7.5",
    versionLabel: "v3.7.5",
    releaseDate: "24 November 2026",
    title: "Penyempurnaan Dialog Kirim Manual & Alur Pengiriman WhatsApp Mobile",
    subtitle: "Peningkatan prioritas lapisan modal (z-150), auto-scroll halus ke tombol aksi, dan penutupan otomatis lembar faktur saat dokumen sukses terkirim",
    highlights: [
      {
        title: "Lapisan Dialog Paling Depan (Anti-Freeze Kirim Manual)",
        desc: "Meningkatkan prioritas z-index pop-up kirim manual ke lapisan paling depan (z-150) sehingga tidak lagi tertumpuk di belakang detail faktur dan dapat ditutup dengan mulus tanpa kendala layar terkunci di smartphone.",
        badge: "Perbaikan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Auto-Scroll & Loading Responsif Kirim Ulang",
        desc: "Menekan tombol Kirim Ulang kini otomatis menggulirkan layar HP secara halus ke tombol aksi bawah serta menampilkan animasi loading putar instan langsung pada tombol yang diklik.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Auto-Close Modal Faktur Mobile Saat Sukses",
        desc: "Setelah invoice berhasil terkirim ke WhatsApp, sistem menampilkan konfirmasi sukses dan otomatis menutup lembar detail faktur di HP, mengembalikan kasir langsung ke tab Riwayat.",
        badge: "Fitur",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.7.4",
    versionLabel: "v3.7.4",
    releaseDate: "24 November 2026",
    title: "Pembersihan Tuntas Sesi Chrome & Peningkatan Keandalan WhatsApp Service",
    subtitle: "Mekanisme auto-cleanup proses Chrome hantu, pembersihan file lock, dan fail-fast timeout pada pengiriman invoice PDF",
    highlights: [
      {
        title: "Pembersihan Tuntas Sesi & Anti-Lock WhatsApp",
        desc: "Script nyalakan dan matikan server WhatsApp kini otomatis mematikan proses Chrome hantu dan menghapus stale lock file, menjamin server langsung aktif dan terkoneksi tanpa perlu matikan-nyalakan berulang kali.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Transparansi Status Server & WhatsApp di Akun",
        desc: "Antarmuka akun kini membedakan secara tegas status 'Server Laptop' dan 'WhatsApp Terhubung / Belum Siap' serta menampilkan alasan kendala secara transparan di jendela Cek Status.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Respons Cepat Gagal Kirim (Fail-Fast Timeout)",
        desc: "Menghilangkan jeda tunggu buta saat koneksi WhatsApp belum siap, sehingga staf kasir tidak perlu menunggu lama dan langsung dialihkan ke opsi kirim manual secara instan.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
    ],
  },
  {
    version: "3.7.3",
    versionLabel: "v3.7.3",
    releaseDate: "14 November 2026",
    title: "Ketahanan Koneksi WhatsApp Kasir & Detached Frame Auto-Recovery (14 November 2026)",
    subtitle: "Mekanisme pemulihan otomatis sesi Chromium WhatsApp saat idle serta proteksi retry ganda saat pelunasan faktur",
    highlights: [
      {
        title: "Pemulihan Otomatis Sesi WhatsApp (Anti-Detached Frame)",
        desc: "Menambahkan heartbeat keepalive 45 detik dan parameter Chromium isolasi tunggal agar browser WhatsApp Web tidak mengalami 'detached frame' saat laptop kasir ditinggal lama atau idle.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Proteksi Retry Ganda Pelunasan Faktur",
        desc: "Jika terjadi jeda koneksi sementara saat owner/kasir menandai invoice lunas, sistem secara otomatis melakukan self-healing dan mencoba kirim ulang dalam hitungan detik tanpa membatalkan transaksi.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Penyempurnaan Pesan Status Pengiriman",
        desc: "Menghilangkan pesan error teknis rumit di antarmuka Riwayat dan menggantinya dengan petunjuk tombol kirim ulang yang ramah pengguna.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.7.2",
    versionLabel: "v3.7.2",
    releaseDate: "6 November 2026",
    title: "Akses Penuh Developer Pelunasan Invoice & Autokirim Dokumen LUNAS",
    subtitle: "Penyelarasan hak akses penuh peran Developer untuk menandai lunas invoice serta pengiriman otomatis PDF berstatus LUNAS ke WhatsApp",
    highlights: [
      {
        title: "Otorisasi Penuh Pelunasan Invoice untuk Developer",
        desc: "Menyelaraskan pemeriksaan hak akses peran Developer/Webdev agar memiliki wewenang penuh menandai lunas invoice di tab Riwayat secara instan.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Pengiriman Otomatis PDF Lunas ke WhatsApp",
        desc: "Saat invoice ditandai lunas, sistem secara otomatis menerbitkan dokumen PDF faktur resmi berstatus LUNAS warna hijau dan mengirimkannya langsung ke grup WhatsApp.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.7.1",
    versionLabel: "v3.7.1",
    releaseDate: "5 November 2026",
    title: "Konsolidasi Serverless API Vercel (Limit 12) & Auto-Sync Tunnel WhatsApp",
    subtitle: "Konsolidasi 5 fungsi serverless WhatsApp menjadi 1 endpoint terpadu dan auto-sinkronisasi URL Cloudflare Tunnel",
    highlights: [
      {
        title: "Konsolidasi Endpoint Serverless (Solusi Batas 12 Fungsi Vercel Hobby)",
        desc: "Seluruh endpoint status, konfigurasi, pairing code, dan disconnect disatukan ke dalam 1 fungsi terpadu api/whatsapp.ts.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Auto-Sync URL Tunnel Otomatis (Tanpa Copy-Paste Manual)",
        desc: "Laptop kasir kini secara mandiri melaporkan URL Cloudflare aktif langsung ke basis data cloud setiap kali menyala.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.6.9",
    versionLabel: "v3.6.9",
    releaseDate: "5 November 2026",
    title: "Sinkronisasi Otomatis URL Cloudflare Tunnel & Ketahanan Koneksi WhatsApp Kasir",
    subtitle: "Sinkronisasi dinamis domain tunnel cloudflared ke basis data cloud dan penyempurnaan endpoint API",
    highlights: [
      {
        title: "Fallback Cerdas URL Server di Seluruh Endpoint API",
        desc: "Endpoint status, kirim invoice, pairing code, dan disconnect kini memprioritaskan URL aktif yang tersimpan di Firestore.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
  {
    version: "3.6.8",
    versionLabel: "v3.6.8",
    releaseDate: "5 November 2026",
    title: "Sistem Keamanan Whitelist WhatsApp (Anti-Bocor) & Manajemen Kontrol Laptop (5 November 2026)",
    subtitle: "Penguncian ketat bot WhatsApp hanya ke grup resmi Tanabrew, isolasi total kontak/grup pribadi, serta penonaktifan autostart laptop untuk mencegah overheat",
    highlights: [
      {
        title: "Proteksi Whitelist Ketat Penerima WhatsApp (Anti-Bocor)",
        desc: "Layanan WhatsApp kini dilindungi whitelist ganda di cloud dan server lokal. Pesan dan faktur PDF hanya dapat dikirim ke grup resmi Tanabrew ('Tanabrew transaksi' dan 'aniv 7 mei'). Seluruh pengiriman ke nomor atau grup pribadi otomatis ditolak keras (Block 403).",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Privasi Total Akun Pribadi & Filter Grup Otomatis",
        desc: "Daftar grup di web kasir kini otomatis menyaring dan menyembunyikan seluruh grup keluarga atau obrolan pribadi pemilik akun, sehingga hanya grup transaksi toko yang dapat dipilih.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Manajemen Kontrol Manual: Auto-Start Dimatikan (Anti-Overheat)",
        desc: "Layanan latar belakang tidak lagi otomatis berjalan saat laptop dinyalakan agar laptop tetap adem dan hemat RAM. Kontrol penuh dapat diaktifkan atau dinonaktifkan secara manual melalui shortcut desktop resmi Tanabrew.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.6.7",
    versionLabel: "v3.6.7",
    releaseDate: "5 November 2026",
    title: "Dua Tombol Terpisah Cetak/Kirim Otomatis & Desain Faktur PDF Identik 100% (5 November 2026)",
    subtitle: "Pemisahan tombol Cetak & Kirim Otomatis (tanpa popup) vs Cetak Manual (kertas), desain faktur PDF identik asli Tanabrew, serta testing ke grup aniv 7 mei",
    highlights: [
      {
        title: "Dua Tombol Terpisah di Kasir & Riwayat (Otomatis vs Manual)",
        desc: "Tombol 'Cetak & Kirim Otomatis' kini hanya menampilkan status loading dan langsung mengirim PDF ke grup WhatsApp tanpa memicu pop-up blocker di mobile. Untuk cetak fisik kasir, disediakan tombol 'Cetak Manual'.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Desain PDF WhatsApp 100% Identik Sesuai Format Cetak Asli",
        desc: "Layout PDF telah diselaraskan penuh dengan dokumen cetak asli Tanabrew: logo tajam, header hijau sage (#A5D6A7), baris rincian pembayaran full-width, serta instruksi rekening SeaBank & Bank Jago a.n. AHMAD FARID MUSADDAD.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Perbaikan Izin Staf & Pengujian Grup WhatsApp 'aniv 7 mei'",
        desc: "Semua staf kasir kini dapat langsung mengirimkan dokumen ke grup WhatsApp tanpa kendala error hak akses, dan dokumen uji coba telah sukses terkirim ke grup testing aniv 7 mei.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
    ],
  },
  {
    version: "3.6.6",
    versionLabel: "v3.6.6",
    releaseDate: "5 November 2026",
    title: "Tombol Cetak & Kirim Otomatis Real-Time & Desain Faktur PDF Identik 100% (5 November 2026)",
    subtitle: "Penyelarasan visual PDF WhatsApp dengan cetakan kasir, tombol gabungan Cetak & Kirim Otomatis dengan sinkronisasi loading, serta kirim faktur tersimpan",
    highlights: [
      {
        title: "Desain PDF WhatsApp 100% Identik Cetakan Faktur Asli",
        desc: "Dokumen PDF yang dikirim ke grup WhatsApp kini membawa logo resmi Tanabrew, header tabel warna hijau sage (#A5D6A7), font, layout, dan instruksi rekening yang sama persis dengan cetak manual kasir.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Tombol 'Cetak & Kirim Otomatis' dengan Sinkronisasi Loading",
        desc: "Tombol cetak di Kasir dan Riwayat kini berlabel 'Cetak & Kirim Otomatis', menampilkan status loading 'Sedang Mencetak & Mengirim ke WhatsApp...' dan otomatis berubah hijau 'Terkirim ke WhatsApp ✅'.",
        badge: "Fitur",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Dukungan Kirim Otomatis untuk Faktur Baru Maupun Tersimpan",
        desc: "Baik pembuatan invoice baru di POS maupun pencetakan ulang invoice yang sudah jadi di Riwayat, file PDF langsung meluncur otomatis ke grup WhatsApp tanpa terhalang proteksi duplikasi.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
    ],
  },
  {
    version: "3.6.5",
    versionLabel: "v3.6.5",
    releaseDate: "5 November 2026",
    title: "Perbaikan Pengiriman Dokumen PDF WhatsApp, Engine Anti-Collision, & Uji Kirim Berhasil (5 November 2026)",
    subtitle: "Penyempurnaan parser base64 PDF, patch model media WhatsApp Web anti-error memoize, dan verifikasi pengiriman PDF ke grup transaksi",
    highlights: [
      {
        title: "Perbaikan Pengiriman Dokumen PDF WhatsApp (Anti-Collision ID)",
        desc: "Menyelesaikan kendala internal WhatsApp Web ('Data passed to getter must include an id property') serta parser header datauri, sehingga file PDF invoice kasir terkirim mulus ke grup WhatsApp.",
        badge: "Perbaikan",
        badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      },
      {
        title: "Uji Pengiriman Teks & PDF Invoice Berhasil 100%",
        desc: "Uji coba pengiriman teks 'test bot automation tanabrew' dan file faktur PDF langsung terkirim dan terkonfirmasi masuk ke grup Tanabrew transaksi melalui akun WA kedua.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Auto-Patch Permanen & Shortcut Auto-Start Desktop",
        desc: "Patch otomatis permanen di microservice lokal serta shortcut berlogo Tanabrew di Desktop Windows siap menjaga bot tetap aktif otomatis di latar belakang saat laptop dinyalakan.",
        badge: "Baru",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
    ],
  },
  {
    version: "3.6.4",
    versionLabel: "v3.6.4",
    releaseDate: "5 November 2026",
    title: "Engine WhatsApp Web Chrome Anti-Blokir, Indikator Pengiriman PDF Real-Time, & Shortcut Desktop Otomatis (5 November 2026)",
    subtitle: "Transisi ke Engine Google Chrome Asli, Indikator Pengiriman PDF Anti-Miskomunikasi di Riwayat & Kasir, serta Shortcut Tanabrew Auto-Start di Desktop",
    highlights: [
      {
        title: "Engine WhatsApp Web Chrome Anti-Blokir (whatsapp-web.js)",
        desc: "Menggunakan Google Chrome resmi laptop yang bebas dari blokir WhatsApp 'tidak bisa menautkan perangkat'. Sesi tersimpan permanen di laptop tanpa perlu scan berulang.",
        badge: "Fitur",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Indikator Status Pengiriman PDF Real-Time (Anti-Miskomunikasi)",
        desc: "Banner konfirmasi dan badge pengiriman WhatsApp (Terkirim, Sedang Kirim, Gagal, Belum) hadir langsung di kartu invoice Riwayat & pratinjau POS lengkap dengan nama grup WhatsApp tujuan.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Shortcut Desktop Berlogo Tanabrew & Windows Auto-Start",
        desc: "Shortcut resmi berlogo Tanabrew di Desktop untuk Nyalakan, Matikan, dan Cek Status, serta otomatis berjalan di latar belakang saat laptop dinyalakan (Windows Startup).",
        badge: "Baru",
        badgeColor: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/20",
      },
    ],
  },
  {
    version: "3.6.3",
    versionLabel: "v3.6.3",
    releaseDate: "5 November 2026",
    title: "Otomasi Pengiriman WhatsApp Invoice Grup & Sistem Siaran Pembaruan Aplikasi (5 November 2026)",
    subtitle: "Pengiriman PDF Faktur Realtime ke Grup WhatsApp, Deteksi Server Laptop Cerdas, Opsi Kirim Manual Anti-Gagal, serta Notifikasi Siaran Pembaruan",
    highlights: [
      {
        title: "Otomasi Pengiriman PDF Faktur ke Grup WhatsApp & Deteksi Offline",
        desc: "Kirim PDF faktur beserta caption status (LUNAS / BELUM LUNAS) otomatis ke grup WhatsApp saat cetak invoice atau saat pelunasan oleh Owner.",
        badge: "Fitur",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
      {
        title: "Pemantau Status Server WhatsApp & Ganti Akun di Profil Akun",
        desc: "Kartu status server realtime (Online / Offline), nomor WhatsApp pengirim aktif, dan grup tujuan di menu Akun.",
        badge: "Peningkatan",
        badgeColor: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      },
      {
        title: "Siaran Notifikasi Pembaruan Aplikasi (App Update Push)",
        desc: "Fitur siaran notifikasi push OneSignal bagi Owner/Admin untuk menyiarkan info rilis versi terbaru Tanabrew langsung ke seluruh smartphone dan desktop karyawan dalam 1 klik.",
        badge: "Baru",
        badgeColor: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/20",
      },
    ],
  },
  {
    version: "3.6.2",
    versionLabel: "v3.6.2",
    releaseDate: "5 November 2026",
    title: "Pembaruan Rekening Pembayaran Resmi Bank Jago & Migrasi Total Aset Brand Mandiri (5 November 2026)",
    subtitle: "Standardisasi Rekening Pembayaran Utama Seluruh Dokumen Faktur & Kemandirian Aset Visual Tanabrew",
    highlights: [
      {
        title: "Standardisasi Rekening Utama Bank Jago",
        desc: "Memperbarui rekening pembayaran pada faktur menjadi Bank Jago 5021 3576 9162 a.n AHMAD FARID MUSADDAD.",
        badge: "Peningkatan",
        badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      },
    ],
  },
];
