import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { CURRENT_RELEASE } from "@/config/appRelease";
import { triggerHaptic } from "@/lib/haptics";
import { X } from "lucide-react";

interface AppUpdateAnnouncementModalProps {
  forceOpen?: boolean;
  onForceClose?: () => void;
}

export const openAppChangelogModal = () => {
  window.dispatchEvent(new CustomEvent("tanabrew:open-changelog"));
};

export const AppUpdateAnnouncementModal = ({
  forceOpen,
  onForceClose,
}: AppUpdateAnnouncementModalProps) => {
  const { currentUser, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  // Periksa versi update otomatis saat pengguna login membuka aplikasi
  useEffect(() => {
    if (loading || !currentUser) return;

    const isPublicPage =
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/pricelist") ||
        window.location.pathname.startsWith("/menu"));
    if (isPublicPage && !forceOpen) return;

    try {
      const seenVersion = localStorage.getItem("tanabrew_seen_app_version");
      if (seenVersion !== CURRENT_RELEASE.version) {
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 600);
        return () => clearTimeout(timer);
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, [currentUser, loading, forceOpen]);

  // Listener untuk membuka manual dari Halaman Akun atau Sidebar
  useEffect(() => {
    const handleOpenManual = () => {
      triggerHaptic(15);
      setIsOpen(true);
    };

    window.addEventListener("tanabrew:open-changelog", handleOpenManual);
    return () => window.removeEventListener("tanabrew:open-changelog", handleOpenManual);
  }, []);

  const handleDismiss = useCallback(() => {
    triggerHaptic(20);
    try {
      localStorage.setItem("tanabrew_seen_app_version", CURRENT_RELEASE.version);
    } catch {
      // Abaikan error storage
    }
    setIsOpen(false);
    if (onForceClose) onForceClose();
  }, [onForceClose]);

  const showModal = forceOpen !== undefined ? forceOpen : isOpen;

  const isPublicPage =
    typeof window !== "undefined" &&
    (window.location.pathname.startsWith("/pricelist") ||
      window.location.pathname.startsWith("/menu"));

  const isVisible = showModal && (!isPublicPage || Boolean(forceOpen));

  // Tutup dialog dengan tombol Escape (R-26, R-32)
  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleDismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isVisible, handleDismiss]);

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={handleDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-update-modal-title"
        className="flex flex-col w-full sm:max-w-md max-h-[85dvh] sm:max-h-[82dvh] rounded-t-2xl sm:rounded-2xl border-t sm:border border-border bg-card shadow-2xl overflow-hidden text-foreground animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Indikator tarik tipis khusus HP */}
        <div className="flex justify-center pt-2.5 pb-0.5 sm:hidden shrink-0" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header nempel atas, rata kiri, tanpa glow/sparkles */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-border px-4 pt-3 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/tanabrew-logo.png"
              alt="Logo Tanabrew"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg border border-border object-cover bg-muted"
            />
            <div className="min-w-0">
              <h2
                id="app-update-modal-title"
                className="text-sm font-bold tracking-tight text-foreground leading-snug"
              >
                Pembaruan {CURRENT_RELEASE.versionLabel}
              </h2>
              <p className="text-xs font-mono text-muted-foreground mt-0.5">
                {CURRENT_RELEASE.releaseDate}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup pembaruan"
            className="inline-flex h-11 w-11 -mr-2 -mt-1.5 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Satu wadah scroll tunggal bebas nested-scroll */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 divide-y divide-border/70">
          <div className="py-3">
            <p className="text-xs font-semibold text-foreground leading-snug">
              {CURRENT_RELEASE.title}
            </p>
          </div>

          {CURRENT_RELEASE.highlights.map((item, idx) => (
            <div key={idx} className="py-3 space-y-1">
              <div className="flex items-start justify-between gap-2.5">
                <h3 className="text-xs font-semibold text-foreground leading-snug">
                  {item.title}
                </h3>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${item.badgeColor}`}
                >
                  {item.badge}
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Footer nempel bawah ramah jempol (min 44px) */}
        <div
          className="shrink-0 border-t border-border px-4 pt-3"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full min-h-[44px] inline-flex items-center justify-center rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-xs font-bold hover:opacity-95 active:scale-[0.98] transition-ui cursor-pointer"
          >
            Tutup &amp; Lanjut
          </button>
        </div>
      </div>
    </div>
  );
};

export default AppUpdateAnnouncementModal;
