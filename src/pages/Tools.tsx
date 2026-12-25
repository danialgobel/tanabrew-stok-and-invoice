import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

const FINANCE_URL = "https://tanabrew-finance.web.app";

const Tools = () => {
  const navigate = useNavigate();
  const [enteringStudio, setEnteringStudio] = useState(false);

  useEffect(() => {
    if (!enteringStudio) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const delay = prefersReduced ? 0 : 200;
    const timer = window.setTimeout(() => {
      navigate("/content-planner");
    }, delay);
    return () => window.clearTimeout(timer);
  }, [enteringStudio, navigate]);

  const handleOpenStudio = () => {
    if (enteringStudio) return;
    triggerHaptic(14);
    setEnteringStudio(true);
  };

  return (
    <>
      {enteringStudio && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[120] bg-[#F6F3EB] dark:bg-[#0a0a0a] ts-transition-overlay flex items-center justify-center p-4"
        >
          <div className="border-2 border-[#161614] dark:border-white/25 bg-[#F6D658] dark:bg-card px-5 py-3.5 shadow-[4px_4px_0px_#161614] dark:shadow-xl rounded-xl ts-transition-badge">
            <p className="text-sm font-bold text-[#161614] dark:text-foreground">
              Membuka Tanabrew Studio...
            </p>
          </div>
        </div>
      )}

      <main className="px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-6 lg:pt-8 max-w-lg lg:max-w-4xl mx-auto tanabrew-page-enter">
        <header className="mb-6 space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-primary">Tools</h1>
          <p className="text-xs text-muted-foreground">
            Akses cepat ke ruang kerja konten dan pencatatan keuangan Tanabrew.
          </p>
        </header>

        <section className="space-y-4" aria-label="Daftar Tools Tanabrew">
          {/* Primary Workspace: Tanabrew Studio */}
          <article className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <img
                  src="/logo-tanabrew-hijau.png"
                  alt="Logo Tanabrew Studio"
                  width={56}
                  height={56}
                  className="h-14 w-14 shrink-0 rounded-xl border border-border bg-[#F6F3EB] dark:bg-neutral-900 object-contain p-1.5"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-foreground">
                      Tanabrew Studio
                    </h2>
                    <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
                      Internal
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Kelola ide konten, jadwal tayang, arsip, dan performa Instagram, Threads, dan TikTok.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={enteringStudio}
                onClick={handleOpenStudio}
                className="inline-flex min-h-[46px] w-full sm:w-auto shrink-0 items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-ui hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {enteringStudio ? "Membuka..." : "Buka Studio"}
              </button>
            </div>
          </article>

          {/* External Companion: Tanabrew Finance */}
          <article className="rounded-2xl border border-border bg-card p-4 sm:p-5 transition-colors hover:border-primary/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/tanabrew-finance-logo.jpg"
                  alt="Logo Tanabrew Finance"
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-xl object-cover border border-border dark:brightness-90"
                />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-foreground truncate">
                    Tanabrew Finance
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Aplikasi terpisah untuk arus kas &amp; pembukuan (<span className="font-mono">tanabrew-finance.web.app</span>).
                  </p>
                </div>
              </div>

              <a
                href={FINANCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => triggerHaptic(12)}
                className="inline-flex min-h-[46px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm font-semibold text-foreground transition-ui hover:bg-muted active:scale-[0.98] cursor-pointer"
              >
                <span>Buka Finance</span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            </div>
          </article>
        </section>
      </main>
    </>
  );
};

export default Tools;
