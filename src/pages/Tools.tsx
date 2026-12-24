import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, LayoutDashboard, ArrowRight, Info } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

const FINANCE_URL = "https://tanabrew-finance.web.app";

const Tools = () => {
  const navigate = useNavigate();
  const [enteringPlanner, setEnteringPlanner] = useState(false);

  useEffect(() => {
    if (!enteringPlanner) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const delay = prefersReduced ? 0 : 280;
    const timer = window.setTimeout(() => {
      navigate("/content-planner");
    }, delay);
    return () => window.clearTimeout(timer);
  }, [enteringPlanner, navigate]);

  const handleOpenPlanner = () => {
    if (enteringPlanner) return;
    triggerHaptic(14);
    setEnteringPlanner(true);
  };

  return (
    <>
      {/* Transisi halus menuju tema Neobrutalism Content Planner */}
      {enteringPlanner && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[120] bg-[#FFFDF5] nb-transition-overlay flex items-center justify-center"
        >
          <div className="border-[3px] border-[#111111] bg-[#86EFAC] px-6 py-4 shadow-[6px_6px_0px_#111111] rounded-[6px] nb-transition-badge">
            <p className="text-sm font-black uppercase tracking-wide text-[#111111]">
              Membuka Content Planner...
            </p>
          </div>
        </div>
      )}

      <main className="px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-6 lg:pt-8 max-w-lg lg:max-w-4xl mx-auto tanabrew-page-enter">
        <header className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-primary">Tools</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Akses cepat aplikasi dan modul ekosistem Tanabrew.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Daftar Tools Tanabrew">
          {/* Tanabrew Finance — External App (Option A) */}
          <article className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/tanabrew-finance-logo.jpg"
                    alt="Logo Tanabrew Finance"
                    width={52}
                    height={52}
                    className="h-13 w-13 shrink-0 rounded-2xl object-cover border border-border"
                  />
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-foreground truncate">
                      Tanabrew Finance
                    </h2>
                    <p className="text-xs font-medium text-primary mt-0.5">
                      Aplikasi Eksternal
                    </p>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Kelola kas, multi-dompet, pemasukan, pengeluaran, dan laporan keuangan internal Tanabrew.
              </p>
              <p className="mt-2 text-xs font-mono text-muted-foreground/80 truncate">
                tanabrew-finance.web.app
              </p>
            </div>

            <a
              href={FINANCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerHaptic(12)}
              className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.98]"
            >
              <span>Buka Tanabrew Finance</span>
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          </article>

          {/* Content Planner — Internal Neobrutalism Module */}
          <article className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[10px] border-2 border-[#111111] bg-[#FDE047] text-[#111111] shadow-[3px_3px_0px_#111111]"
                    aria-hidden="true"
                  >
                    <LayoutDashboard size={24} strokeWidth={2.5} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-foreground truncate">
                      Content Planner
                    </h2>
                    <p className="text-xs font-medium text-muted-foreground mt-0.5">
                      Modul Internal (Preview)
                    </p>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Pantau performa Instagram, TikTok, Threads, dan rencanakan jadwal konten bulanan dalam satu dashboard.
              </p>
              <p className="mt-2 text-xs text-muted-foreground/80">
                Tema khusus Neobrutalism aktif saat dibuka.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenPlanner}
              className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] border-2 border-[#111111] bg-[#86EFAC] px-4 py-2.5 text-sm font-extrabold text-[#111111] shadow-[3px_3px_0px_#111111] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0px_#111111] cursor-pointer"
            >
              <span>Buka Content Planner</span>
              <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </article>
        </section>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
          <Info size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p className="leading-relaxed">
            Tanabrew Finance terbuka di tab baru dan tetap memakai sistem login khususnya sendiri.
            Content Planner saat ini masih tahap preview tampilan (Coming Soon).
          </p>
        </div>
      </main>
    </>
  );
};

export default Tools;
