import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Globe, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useNewWebOrdersBadge } from "@/hooks/useNavBadges";
import { triggerHaptic } from "@/lib/haptics";

const fmt = (n: number) => `Rp ${Math.max(0, Number(n || 0)).toLocaleString("id-ID")}`;

export default function WebOrderLiveNotifier() {
  const { currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const newOrders = useNewWebOrdersBadge();
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const prevCountRef = useRef(0);

  const isPublicOrOrderPage =
    location.pathname === "/pesanan-web" ||
    location.pathname === "/login" ||
    location.pathname === "/register" ||
    location.pathname === "/pricelist" ||
    location.pathname === "/menu";

  useEffect(() => {
    if (newOrders.length > prevCountRef.current && prevCountRef.current >= 0) {
      triggerHaptic(30);
    }
    prevCountRef.current = newOrders.length;
  }, [newOrders.length]);

  if (!currentUser || isPublicOrOrderPage) return null;

  const visibleOrders = newOrders.filter((o) => o.id && !dismissedIds.has(o.id));
  if (visibleOrders.length === 0) return null;

  const latestOrder = visibleOrders[0];
  const itemCount = (latestOrder.items || []).reduce(
    (sum, item) => sum + (Number(item.jumlah) || 0),
    0
  );
  const firstItemName = latestOrder.items?.[0]?.nama_barang || "Produk Tanabrew";

  const handleOpenOrders = () => {
    navigate("/pesanan-web");
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissedIds((prev) => {
      const next = new Set(prev);
      for (const o of visibleOrders) {
        if (o.id) next.add(o.id);
      }
      return next;
    });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 inset-x-3 sm:inset-x-auto sm:top-4 sm:right-4 sm:w-[360px] z-[90] animate-in slide-in-from-top-4 fade-in duration-300"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={handleOpenOrders}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpenOrders();
          }
        }}
        className="cursor-pointer rounded-2xl border-2 border-primary bg-card shadow-2xl overflow-hidden transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
      >
        <div className="bg-primary px-3.5 py-2 text-primary-foreground flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex rounded-full h-2.5 w-2.5 shrink-0 bg-amber-300" aria-hidden="true" />
            <Globe size={15} className="shrink-0" aria-hidden="true" />
            <span className="text-xs font-black uppercase tracking-wider truncate">
              Pesanan Dari Web
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-black">
              {visibleOrders.length} Baru
            </span>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tutup notifikasi sementara"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground/90 hover:bg-white/15 hover:text-white"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-foreground truncate">
              {latestOrder.customer_name || "Pelanggan Website"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {firstItemName}
              {itemCount > 1 ? ` (${itemCount} item)` : ""} ·{" "}
              <span className="font-semibold text-primary">
                {fmt(latestOrder.total_estimated)}
              </span>
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-bold text-primary">
            Buka
          </span>
        </div>
      </div>
    </div>
  );
}
