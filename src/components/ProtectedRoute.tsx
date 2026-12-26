import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { isActiveTeamRole } from "@/lib/roleUtils";
import { Clock, Loader2, LogOut } from "lucide-react";

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { currentUser, userProfile, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setShowManualFallback(true), 3000);
    return () => clearTimeout(timer);
  }, [loading]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-background text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
        <p className="text-sm font-medium text-foreground">Menghubungkan ke Tanabrew...</p>
        <p className="text-xs text-muted-foreground mt-1">Memeriksa status sesi pengguna</p>
        {showManualFallback && (
          <button
            type="button"
            onClick={() => navigate("/login", { replace: true })}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-primary hover:bg-muted transition-colors"
          >
            Lanjut ke Halaman Login
          </button>
        )}
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  const hasActiveAccess = isActiveTeamRole(userProfile?.role, currentUser.email);
  if (!hasActiveAccess) {
    const handleLogout = async () => {
      setLoggingOut(true);
      try {
        await logout();
        navigate("/login", { replace: true });
      } finally {
        setLoggingOut(false);
      }
    };

    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-background">
        <section className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Clock className="h-7 w-7" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-foreground">Menunggu Persetujuan Developer</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Akun Anda sudah terdaftar, tetapi akses data Tanabrew belum aktif sebelum disetujui oleh Developer.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-left space-y-0.5">
            <p className="text-xs font-semibold text-foreground truncate">
              {userProfile?.name || currentUser.displayName || "Pengguna Baru"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {userProfile?.email || currentUser.email || "-"}
            </p>
            <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 pt-1">
              Status: Menunggu ACC (Halaman terbuka otomatis setelah disetujui)
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-background hover:bg-muted px-4 py-2.5 text-xs font-semibold text-foreground transition-colors disabled:opacity-50"
          >
            {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            <span>{loggingOut ? "Keluar..." : "Keluar dari Akun Ini"}</span>
          </button>
        </section>
      </main>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;

