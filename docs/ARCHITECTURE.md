# Arsitektur Sistem & Desain Perangkat Lunak Tanabrew

Dokumen ini mendokumentasikan cetak biru (*system blueprint*), prinsip desain antarmuka, alur data (*data flow*), serta teknologi pada **Tanabrew Stock & Invoice + Tanabrew Studio** (`v3.22.1`).

---

## 1. Gambaran Umum & Filosofi Desain

Aplikasi Tanabrew dirancang dengan paradigma **Dual-Responsive Hybrid Architecture**:
1. **Smartphone & Tablet (< 1024px)**:
   - Beroperasi sebagai Progressive Web App (PWA) modern dengan *Floating Glassmorphic Bottom Navigation Bar*, gestur *Pull-to-Refresh*, dan dialog drawer sentuh.
   - Modul **Tanabrew Studio** (`/content-planner`) memakai gaya Neobrutalism editorial terisolasi (`@layer components` `.ts-*`) dengan bottom nav 5 menu + drawer menu lengkap dan tab platform responsif 44px bebas potong teks.
2. **Desktop & Laptop (>= 1024px)**:
   - *Permanent Collapsible Left Sidebar* (`w-20` / `w-64`), Beranda 12-grid, POS Touch Tiles di Cetak Invoice, dan Master-Detail Split Pane di Riwayat Transaksi.
   - Mendukung mode terang & gelap di Web App utama (sementara Tanabrew Studio mempertahankan kanvas editorial Neobrutalism `#F6F3EB` secara konsisten).

---

## 2. Tumpukan Teknologi (Technology Stack)

* **Frontend Framework**: React 18, TypeScript, Vite, React Router v6.
* **Styling & Design System**: Tailwind CSS v3, Shadcn UI primitives, Lucide Icons, custom motion primitives (`StudioMotion.tsx`).
* **State & Query**: TanStack React Query, React Context (`AuthContext.tsx`), singleton shared Firestore listeners (`useProducts.ts`, `useNavBadges.ts`).
* **Database & Auth**: Google Firebase (Cloud Firestore dengan live RBAC `firestore.rules`, Firebase Authentication + Custom Claims).
* **Serverless Backend (Vercel Hobby — 12/12 Penuh)**:
  - Lihat daftar lengkap 12 endpoint di [Runbook Keamanan & Pemeliharaan](SECURITY_AND_MAINTENANCE_RUNBOOK.md).
  - Fitur utama: `/api/meta-sync.ts` (IG + Threads + TikTok Live API + Auto-Refresh), `/api/studio-ai.ts` (Gemini AI), `/api/cron-dispatcher.ts` (email laporan PDF harian + token maintenance), `/api/whatsapp.ts` + `/api/whatsapp-send.ts`, `/api/admin-users.ts`, `/api/public-store.ts`, `/api/send-notification.ts`.
* **Push Notifications**: OneSignal Web Push SDK + REST API.
* **Pembuatan Dokumen**: `jspdf` + `html2canvas` (diproses di browser klien).

---

## 3. Alur Data & Siklus Hidup Sesi (Session Lifecycle)

```mermaid
graph TD
    A["Pengguna Buka Web"] --> B{"Pemeriksaan Sesi Firebase Auth"}
    B -->|"IndexedDB Ada"| C["Login Otomatis Instan"]
    B -->|"Tidak Ada"| D["Halaman Login / Rute Publik"]
    C --> E["AutoUpdateBanner Cek /version.json (CDN)"]
    E -->|"Versi Baru Terdeteksi"| F["Banner Pembaruan Muncul"]
    E -->|"Versi Cocok"| G["Akses Halaman Sesuai Role (RBAC)"]
    G --> H["Singleton Listeners (useProducts & useNavBadges)"]
```

### Karakteristik Penting:
1. **Ketahanan Sesi (IndexedDB Persistence)**: Token login Firebase tersimpan di `IndexedDB` sehingga pembaruan aplikasi tidak me-logout pengguna.
2. **Deteksi Versi Nol-Beban Database (`AutoUpdateBanner.tsx`)**: Hanya memeriksa file statis `/version.json` dari CDN Vercel (tiap 5 menit + saat fokus tab), tanpa membaca atau menulis `system/app_version` di Firestore. Reload ditunda otomatis jika kasir sedang mengisi keranjang POS.

---

## 4. Perlindungan Stabilitas & Keamanan Global

1. **Global Error Boundary (`src/components/ErrorBoundary.tsx`)**: Mencegah *blank white screen* saat terjadi error tak terduga.
2. **Live RBAC Firestore Rules (`firestore.rules`)**:
   - Registrasi mandiri terkunci sebagai `staff` (`users/{uid}.role` immutable untuk non-Master Dev).
   - Koleksi rahasia server (`studio_private_tokens`, `system_settings`, `team_messages`, `system`) diblokir total dari klien (`allow read, write: if false`).
   - Master Developer (`danialgobel26@gmail.com`) terverifikasi via Firebase Auth Custom Claim (`developer: true`) & email terverifikasi, terlindungi dari perubahan role atau impersonation pihak lain.
3. **Backup & Restore Penuh v2 (`src/lib/firestoreBackup.ts`)**: Mencadangkan dan memulihkan 16 koleksi klien secara batch dengan preservasi penuh Firestore `Timestamp`, mengecualikan koleksi rahasia server.

---

## 5. Arsitektur Efisiensi Kuota Firestore & Master Cron Vercel

1. **Perlindungan Kuota Firebase Spark**:
   - **Bounded Listeners**: `invoices` di Beranda `limit(80)`, `activity_logs` & `stock_movements` `limit(50)`, Riwayat memakai kursor `limit(60)`.
   - **Singleton Listeners Bersama**: `useProducts.ts` (mengecualikan `config_pricelist` ~205 KB base64 + cleanup idle 10 detik) dan `useNavBadges.ts` (menyatukan listener badge `invoices` belum lunas & `web_orders` baru lintas komponen).
   - **Obrolan Tim Dinonaktifkan Sementara**: `Obrolan.tsx` & `useUnreadChat.ts` nol polling / nol reads; `api/team-chat.ts` dimatikan dengan kill-switch `503` kecuali `ENABLE_TEAM_CHAT=true`.
   - **Batas Array User**: `dismissed_activity_ids` dibatasi 50 item terakhir.
2. **Master Cron Dispatcher (`api/cron-dispatcher.ts`)**:
   - Berjalan otomatis tiap hari pukul **23:00 WIB** (`0 16 * * *` UTC) dengan verifikasi `CRON_SECRET`.
   - Mengirim laporan omzet harian (PDF) ke pengguna aktif (dengan resilient fallback jika kuota Firestore padat) sekaligus menjalankan maintenance auto-refresh token Studio (`POST /api/meta-sync` `action: "refresh-tokens"`).

---

## 6. Arsitektur Multi-Platform (Web PWA, Android, & iOS via Capacitor)

- Basis kode inti berada di `src/`; Android (`android/`) dan iOS (`ios/`) disinkronkan melalui `npm run build` + `npx cap sync`.
- Modul sensitif platform diisolasi di `src/lib/` (`printUtils.ts`, `onesignal.ts`) dengan *graceful fallback* otomatis agar tidak memicu crash di WebView.

---

## 7. Sub-Sistem Otomasi WhatsApp (Hybrid Edge-Cloud)

Lihat detail lengkap di [Panduan Integrasi Otomasi WhatsApp](WHATSAPP_INTEGRATION.md).
- Gateway Vercel (`api/whatsapp.ts` & `api/whatsapp-send.ts`) terhubung ke daemon lokal laptop kasir (`whatsapp-service/`, port `3001`, Cloudflare Quick Tunnel) dengan autentikasi secret acak `WHATSAPP_SERVICE_API_KEY`, CORS ketat, verifikasi role `isAdminRole`, dan whitelist grup resmi ganda.
