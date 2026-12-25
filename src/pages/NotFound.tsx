import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center space-y-4 shadow-sm">
        <p className="text-4xl font-black tracking-tight text-primary font-mono">404</p>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-foreground">Halaman tidak ditemukan</h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
          </p>
        </div>
        <Link
          to="/"
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-ui"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
      </div>
    </main>
  );
};

export default NotFound;
