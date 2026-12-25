import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  FolderKanban,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Settings,
  X,
} from "lucide-react";
import type { StudioSection } from "@/types/studio";
import { triggerHaptic } from "@/lib/haptics";

interface StudioShellProps {
  activeSection: StudioSection;
  onSelectSection: (section: StudioSection) => void;
  onBackToTools: () => void;
  title: string;
  breadcrumb?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS: { id: StudioSection; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", short: "Beranda", icon: LayoutDashboard },
  { id: "ideas", label: "Bank Ide", short: "Ide", icon: Lightbulb },
  { id: "workspace", label: "Ruang Produksi", short: "Produksi", icon: Layers },
  { id: "calendar", label: "Kalender Konten", short: "Kalender", icon: Calendar },
  { id: "performance", label: "Performa", short: "Performa", icon: BarChart3 },
  { id: "library", label: "Arsip Konten", short: "Arsip", icon: FolderKanban },
  { id: "settings", label: "Pengaturan", short: "Atur", icon: Settings },
];

export const StudioShell = ({
  activeSection,
  onSelectSection,
  onBackToTools,
  title,
  breadcrumb,
  headerActions,
  children,
}: StudioShellProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const handleNav = (id: StudioSection) => {
    triggerHaptic(8);
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const showBreadcrumb = Boolean(breadcrumb && breadcrumb.trim() !== title.trim());

  return (
    <div className="ts-scope flex min-h-[100dvh] w-full overflow-x-clip">
      {/* Sidebar Desktop Editorial */}
      <aside className="hidden lg:flex sticky top-0 self-start h-[100dvh] overflow-y-auto w-64 shrink-0 flex-col justify-between gap-4 border-r-2 border-[#161614] bg-[#FFFFFF] p-4">
        <div className="space-y-4">
          <div className="border-2 border-[#161614] rounded-[4px] bg-[#0B4F19] p-3 shadow-[3px_3px_0px_#161614] flex items-center gap-2.5">
            <img
              src="/logo-tanabrew-hijau.png"
              alt="Logo Tanabrew"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-[4px] border-2 border-[#161614] bg-[#F6F3EB] object-contain p-0.5"
            />
            <div className="min-w-0">
              <p className="text-sm font-black leading-tight text-[#F6F3EB] whitespace-nowrap">
                Tanabrew Studio
              </p>
              <p className="text-[11px] font-bold text-[#D4E8CE] mt-0.5 truncate">
                Manajemen Konten
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToTools}
            className="ts-btn w-full min-h-[44px] bg-[#F6F3EB] px-3 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Kembali ke Tools</span>
          </button>

          <nav className="space-y-1.5 pt-1" aria-label="Navigasi Tanabrew Studio">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`ts-btn w-full min-h-[44px] px-3 py-2 text-left text-xs flex items-center gap-2.5 cursor-pointer ${
                    active ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
                  }`}
                >
                  <item.icon size={16} strokeWidth={2.4} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t-2 border-[#161614]/15 pt-3 text-[11px] font-semibold text-[#52524C]">
          <p className="font-black text-[#0B4F19]">Tanabrew Roastery</p>
          <p className="mt-0.5">Tersimpan langsung di Firestore.</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header Tunggal Responsif (satu H1 untuk HP & Desktop) */}
        <header className="sticky top-0 lg:static z-30 border-b-2 border-[#161614] bg-[#FFFFFF] lg:bg-[#FBF9F4] px-3 py-2.5 lg:px-6 lg:py-3.5 flex items-center lg:items-end justify-between gap-2 lg:gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToTools}
              aria-label="Kembali ke Tools"
              className="lg:hidden ts-btn h-11 w-11 bg-[#F6F3EB] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <ArrowLeft size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <img
              src="/logo-tanabrew-hijau.png"
              alt="Logo Tanabrew"
              width={36}
              height={36}
              className="lg:hidden h-9 w-9 shrink-0 rounded-[4px] border-2 border-[#161614] bg-[#F6F3EB] object-contain p-0.5"
            />
            <div className="min-w-0">
              {showBreadcrumb && (
                <p className="hidden lg:block text-[11px] font-extrabold text-[#0B4F19] mb-0.5">
                  Tanabrew Studio / {breadcrumb}
                </p>
              )}
              <h1 className="text-sm lg:text-2xl font-black leading-tight lg:tracking-tight text-[#161614] truncate">
                {title}
              </h1>
              <p className="lg:hidden text-[11px] font-bold text-[#0B4F19] truncate">
                Tanabrew Studio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka semua menu Studio"
            aria-expanded={mobileMenuOpen}
            aria-controls="studio-mobile-drawer"
            className="lg:hidden ts-btn h-11 px-3 bg-[#F6D658] inline-flex items-center gap-1.5 text-xs cursor-pointer shrink-0"
          >
            <Menu size={16} strokeWidth={2.5} aria-hidden="true" />
            <span>Menu</span>
          </button>

          {headerActions && (
            <div className="hidden lg:flex flex-wrap items-center gap-2 shrink-0">
              {headerActions}
            </div>
          )}
        </header>

        {/* Mobile header actions row (ramping agar KPI langsung terlihat above-the-fold) */}
        {headerActions && (
          <div className="lg:hidden grid grid-cols-2 gap-1.5 px-3 pt-2">
            {headerActions}
          </div>
        )}

        <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-5 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Bottom Nav Mobile Portal (5 menu utama, sisanya lewat tombol Menu di atas) */}
      {typeof document !== "undefined" &&
        createPortal(
          <nav
            aria-label="Navigasi bawah Tanabrew Studio"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-[90] border-t-2 border-[#161614] bg-[#FFFFFF] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="grid grid-cols-5 gap-1.5 max-w-lg mx-auto">
              {NAV_ITEMS.slice(0, 5).map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`ts-btn min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] cursor-pointer ${
                      active ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
                    }`}
                  >
                    <item.icon size={16} strokeWidth={2.4} aria-hidden="true" />
                    <span className="truncate max-w-full">{item.short}</span>
                  </button>
                );
              })}
            </div>
          </nav>,
          document.body
        )}

      {/* Drawer Menu Lengkap Mobile Portal (termasuk Arsip & Pengaturan) */}
      {mobileMenuOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            id="studio-mobile-drawer"
            className="lg:hidden fixed inset-0 z-[130] bg-[#161614]/60 flex justify-end"
            onClick={() => setMobileMenuOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Semua Menu Tanabrew Studio"
          >
            <div
              className="w-72 max-w-[85vw] h-[100dvh] overflow-y-auto border-l-2 border-[#161614] bg-[#F6F3EB] p-4 flex flex-col justify-between gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b-2 border-[#161614] pb-3">
                  <span className="text-base font-black text-[#0B4F19]">Semua Menu</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Tutup menu"
                    className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                  >
                    <X size={16} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-2">
                  {NAV_ITEMS.map((item) => {
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        aria-current={active ? "page" : undefined}
                        className={`ts-btn w-full min-h-[44px] px-3 py-2 text-left text-xs flex items-center gap-2.5 cursor-pointer ${
                          active ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
                        }`}
                      >
                        <item.icon size={17} strokeWidth={2.4} aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={onBackToTools}
                style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
                className="ts-btn w-full min-h-[44px] px-3 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>Kembali ke Tools</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
