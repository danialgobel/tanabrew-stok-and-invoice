import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, LayoutDashboard, ArrowRight } from "lucide-react";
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
    const delay = prefersReduced ? 0 : 220;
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
          className="fixed inset-0 z-[120] bg-[#FFFDF5] nb-transition-overlay flex items-center justify-center"
        >
          <div className="border-[3px] border-[#111111] bg-[#86EFAC] px-6 py-4 shadow-[6px_6px_0px_#111111] rounded-[6px] nb-transition-badge">
            <p className="text-sm font-black uppercase tracking-wide text-[#111111]">
              Membuka Tanabrew Studio...
            </p>
          </div>
        </div>
      )}

      <main className="px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-6 lg:pt-8 max-w-lg lg:max-w-4xl mx-auto tanabrew-page-enter">
        <header className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-primary">Tools</h1>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Daftar Tools Tanabrew">
          {/* Tanabrew Finance */}
          <article className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src="/tanabrew-finance-logo.jpg"
                alt="Logo Tanabrew Finance"
                width={56}
                height={56}
                className="h-14 w-14 shrink-0 rounded-2xl object-cover border border-border"
              />
              <div className="min-w-0">
                <h2 className="text-base font-bold text-foreground truncate">
                  Tanabrew Finance
                </h2>
                <p className="text-xs font-mono text-muted-foreground mt-0.5 truncate">
                  tanabrew-finance.web.app
                </p>
              </div>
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

          {/* Tanabrew Studio (Content Planner) */}
          <article className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] border-2 border-[#111111] bg-[#FDE047] text-[#111111] shadow-[3px_3px_0px_#111111]"
                aria-hidden="true"
              >
                <LayoutDashboard size={24} strokeWidth={2.5} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-foreground truncate">
                  Tanabrew Studio
                </h2>
                <p className="text-xs font-medium text-muted-foreground mt-0.5 truncate">
                  Instagram, TikTok & Threads
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenStudio}
              className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] border-2 border-[#111111] bg-[#86EFAC] px-4 py-2.5 text-sm font-extrabold text-[#111111] shadow-[3px_3px_0px_#111111] transition-colors hover:bg-[#6EE7B7] cursor-pointer"
            >
              <span>Buka Tanabrew Studio</span>
              <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </article>
        </section>
      </main>
    </>
  );
};

export default Tools;
