import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  LayoutDashboard,
  Lightbulb,
  Plus,
  ScanLine,
  Share2,
  Trash2,
} from "lucide-react";
import {
  PLATFORM_META,
  calcDeltaPercent,
  calcEngagement,
  fmtNum,
  statusBadgeColor,
  summarizeAllMetrics,
  summarizeAllTargets,
  type ContentScheduleItem,
  type IdeaItem,
  type PlannerMonthData,
  type PlannerSection,
  type SocialPlatform,
} from "./mockData";
import { PlatformIcon } from "./PlatformIcon";
import { triggerHaptic } from "@/lib/haptics";

interface Props {
  activePlatform: SocialPlatform;
  onSelectPlatform: (p: SocialPlatform) => void;
  activeSection: PlannerSection;
  onSelectSection: (s: PlannerSection) => void;
  monthData: PlannerMonthData;
  prevMonthData?: PlannerMonthData;
  canPrevMonth: boolean;
  canNextMonth: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  schedule: ContentScheduleItem[];
  ideas: IdeaItem[];
  onCycleStatus: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
  onCopyCaption: (text: string) => void;
  onPromoteIdea: (idea: IdeaItem) => void;
  onCopyRecap: () => void;
  onOpenScan: () => void;
  onOpenInput: () => void;
  onBackToTanabrew: () => void;
}

const pctWidth = (val: number, target: number) => {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.round((val / target) * 100));
};

export const ContentPlannerMobile = ({
  activePlatform,
  onSelectPlatform,
  activeSection,
  onSelectSection,
  monthData,
  prevMonthData,
  canPrevMonth,
  canNextMonth,
  onPrevMonth,
  onNextMonth,
  schedule,
  ideas,
  onCycleStatus,
  onDeleteSchedule,
  onCopyCaption,
  onPromoteIdea,
  onCopyRecap,
  onOpenScan,
  onOpenInput,
  onBackToTanabrew,
}: Props) => {
  const isAll = activePlatform === "all";
  const allMetrics = summarizeAllMetrics(monthData.metrics);
  const allTargets = summarizeAllTargets(monthData.targets);
  const prevAll = prevMonthData ? summarizeAllMetrics(prevMonthData.metrics) : undefined;
  const activeMetrics = isAll ? allMetrics : monthData.metrics[activePlatform];
  const activeTargets = isAll ? allTargets : monthData.targets[activePlatform];
  const prevMetrics = isAll ? prevAll : prevMonthData?.metrics[activePlatform];

  const publishedCount = isAll
    ? schedule.filter((s) => s.status === "TAYANG").length
    : schedule.filter((s) => s.status === "TAYANG" && s.platform === activePlatform).length;
  const filteredSchedule = isAll
    ? schedule
    : schedule.filter((item) => item.platform === activePlatform);

  const mobileTabs: { id: PlannerSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "instagram", label: "Konten", icon: FileText },
    { id: "calendar", label: "Kalender", icon: Calendar },
    { id: "ideas", label: "Ide", icon: Lightbulb },
  ];

  const activeColor = isAll ? "#86EFAC" : PLATFORM_META[activePlatform].bg;

  return (
    <div className="lg:hidden min-h-screen w-full pb-28">
      {/* Header HP */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#111111] bg-[#FFFDF5] px-3 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToTanabrew}
            aria-label="Kembali ke Tools"
            className="nb-btn min-h-[40px] px-2.5 bg-[#FFFFFF] inline-flex items-center gap-1 text-xs cursor-pointer shrink-0"
          >
            <ArrowLeft size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>Tools</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenScan}
              aria-label="Scan Screenshot Insight"
              className="nb-btn min-h-[40px] min-w-[40px] bg-[#FDE047] inline-flex items-center justify-center cursor-pointer"
            >
              <ScanLine size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenInput}
              aria-label="Input Data Baru"
              className="nb-btn min-h-[40px] min-w-[40px] bg-[#86EFAC] inline-flex items-center justify-center cursor-pointer"
            >
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <img
            src="/logo-tanabrew-hijau.png"
            alt="Logo Tanabrew"
            width={58}
            height={58}
            className="h-[58px] w-[58px] shrink-0 rounded-[10px] border-2 border-[#111111] bg-[#FFFFFF] object-contain p-1 shadow-[3px_3px_0px_#111111]"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#525252]">
              Tanabrew Studio
            </p>
            <h1 className="text-xl font-black leading-tight text-[#111111] truncate">
              Content Planner
            </h1>
          </div>
        </div>
      </header>

      <main className="px-4 pt-3.5 space-y-4">
        {/* Month Switcher + Salin Rekap WA */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevMonth}
              disabled={!canPrevMonth}
              aria-label="Bulan sebelumnya"
              className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <span className="nb-badge bg-[#FDE047] py-1.5 px-2.5">{monthData.shortLabel}</span>
            <button
              type="button"
              onClick={onNextMonth}
              disabled={!canNextMonth}
              aria-label="Bulan berikutnya"
              className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={onCopyRecap}
            className="nb-btn min-h-[34px] bg-[#FFFFFF] px-2.5 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Share2 size={12} strokeWidth={2.5} aria-hidden="true" />
            <span>Rekap WA</span>
          </button>
        </div>

        {/* Platform Switcher Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="Pilih Platform">
          {(
            [
              { id: "all", label: "Semua", bg: "#86EFAC" },
              { id: "instagram", label: "Instagram", bg: PLATFORM_META.instagram.bg },
              { id: "tiktok", label: "TikTok", bg: PLATFORM_META.tiktok.bg },
              { id: "threads", label: "Threads", bg: PLATFORM_META.threads.bg },
            ] as const
          ).map((tab) => {
            const active = activePlatform === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  triggerHaptic(8);
                  onSelectPlatform(tab.id);
                }}
                style={{ backgroundColor: active ? tab.bg : "#FFFFFF" }}
                className={`nb-btn min-h-[40px] shrink-0 px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                  active ? "nb-btn-active" : ""
                }`}
              >
                {tab.id !== "all" && <PlatformIcon platform={tab.id} size={17} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section Content */}
        {activeSection === "ideas" ? (
          <section className="space-y-3">
            <h2 className="text-sm font-black uppercase text-[#111111]">Bank Ide & Caption</h2>
            {ideas.map((idea) => (
              <article key={idea.id} className="nb-card p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="nb-badge bg-[#FDE047]">{idea.tag}</span>
                  <span
                    className="nb-badge inline-flex items-center gap-1"
                    style={{ backgroundColor: PLATFORM_META[idea.platform].bg }}
                  >
                    <PlatformIcon platform={idea.platform} size={14} />
                    <span>{PLATFORM_META[idea.platform].label}</span>
                  </span>
                </div>
                <p className="text-sm font-black text-[#111111] leading-snug">{idea.title}</p>
                <p className="text-xs text-[#404040] bg-[#FFFDF5] border-2 border-[#111111] rounded-[5px] p-2">
                  {idea.caption}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyCaption(idea.caption)}
                    className="nb-btn min-h-[38px] bg-[#FFFFFF] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Copy size={12} strokeWidth={2.5} aria-hidden="true" />
                    <span>Salin Caption</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPromoteIdea(idea)}
                    className="nb-btn min-h-[38px] bg-[#86EFAC] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
                    <span>Jadwalkan</span>
                  </button>
                </div>
              </article>
            ))}
          </section>
        ) : activeSection === "calendar" ? (
          <section className="space-y-3">
            <h2 className="text-sm font-black uppercase text-[#111111]">
              Pipeline Konten ({monthData.shortLabel})
            </h2>
            {filteredSchedule.length === 0 ? (
              <div className="nb-card p-6 text-center text-xs font-bold text-[#525252]">
                Belum ada konten di bulan ini. Tekan tombol + di atas untuk menambah.
              </div>
            ) : (
              filteredSchedule.map((item) => (
                <article key={item.id} className="nb-card p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="nb-badge inline-flex items-center gap-1"
                      style={{ backgroundColor: PLATFORM_META[item.platform].bg }}
                    >
                      <PlatformIcon platform={item.platform} size={14} />
                      <span>{PLATFORM_META[item.platform].label}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onCycleStatus(item.id)}
                        style={{ backgroundColor: statusBadgeColor(item.status) }}
                        className="nb-btn px-2 py-1 text-[10px] cursor-pointer"
                      >
                        {item.status}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(item.id)}
                        aria-label="Hapus jadwal"
                        className="nb-btn h-7 w-7 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={12} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-extrabold text-[#111111]">{item.title}</p>
                  <p className="text-xs font-bold text-[#525252]">
                    {item.format} • {item.date}
                    {item.views ? ` • ${fmtNum(item.views)} views` : ""}
                  </p>
                </article>
              ))
            )}
          </section>
        ) : (
          <>
            {/* Profile Summary Card */}
            <section
              className="nb-card p-4"
              style={{
                backgroundColor: isAll ? "#86EFAC" : PLATFORM_META[activePlatform].soft,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {!isAll && (
                    <span
                      className="nb-badge inline-flex items-center justify-center p-2.5 shrink-0"
                      style={{ backgroundColor: PLATFORM_META[activePlatform].bg }}
                    >
                      <PlatformIcon platform={activePlatform} size={24} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase text-[#111111]">
                      {isAll ? "Gabungan 3 Platform" : PLATFORM_META[activePlatform].label}
                    </p>
                    <p className="text-lg font-black text-[#111111] truncate">
                      {isAll ? "@tanabrew.id" : PLATFORM_META[activePlatform].handle}
                    </p>
                  </div>
                </div>
                <span className="nb-badge bg-[#FFFFFF] shrink-0">PREVIEW</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-black text-[#111111] tabular-nums">
                  {fmtNum(activeMetrics.followers)} <span className="text-xs font-bold">Followers</span>
                </p>
                <span className="text-xs font-black text-[#111111]">
                  +{fmtNum(activeMetrics.followersDelta)}
                </span>
              </div>
            </section>

            {/* 2x2 KPI Grid */}
            <section className="grid grid-cols-2 gap-3" aria-label="KPI Bulanan">
              <div className="nb-card-sm p-3 bg-[#67E8F9]">
                <p className="text-[10px] font-black uppercase text-[#111111]">Views Bln Ini</p>
                <p className="text-xl font-black text-[#111111] tabular-nums mt-1">
                  {fmtNum(activeMetrics.views)}
                </p>
                <p className="text-[11px] font-bold text-[#111111] mt-1">
                  {prevMetrics ? `${calcDeltaPercent(activeMetrics.views, prevMetrics.views)} vs lalu` : "Awal"}
                </p>
              </div>
              <div className="nb-card-sm p-3 bg-[#F9A8D4]">
                <p className="text-[10px] font-black uppercase text-[#111111]">Likes Bln Ini</p>
                <p className="text-xl font-black text-[#111111] tabular-nums mt-1">
                  {fmtNum(activeMetrics.likes)}
                </p>
                <p className="text-[11px] font-bold text-[#111111] mt-1">
                  {prevMetrics ? `${calcDeltaPercent(activeMetrics.likes, prevMetrics.likes)} vs lalu` : "Awal"}
                </p>
              </div>
              <div className="nb-card-sm p-3 bg-[#C4B5FD]">
                <p className="text-[10px] font-black uppercase text-[#111111]">Komentar</p>
                <p className="text-xl font-black text-[#111111] tabular-nums mt-1">
                  {fmtNum(activeMetrics.comments)}
                </p>
                <p className="text-[11px] font-bold text-[#111111] mt-1">
                  ER {calcEngagement(activeMetrics)}
                </p>
              </div>
              <div className="nb-card-sm p-3 bg-[#FDE047]">
                <p className="text-[10px] font-black uppercase text-[#111111]">Saves / Share</p>
                <p className="text-xl font-black text-[#111111] tabular-nums mt-1">
                  {fmtNum(activeMetrics.saves + activeMetrics.shares)}
                </p>
                <p className="text-[11px] font-bold text-[#111111] mt-1">{monthData.shortLabel}</p>
              </div>
            </section>

            {/* Target Bulanan Mobile */}
            <section className="nb-card p-3.5 space-y-2.5">
              <h2 className="text-xs font-black uppercase text-[#111111]">
                Progres Target {isAll ? "Gabungan" : PLATFORM_META[activePlatform].label}
              </h2>
              {[
                { label: "Followers", cur: activeMetrics.followers, tgt: activeTargets.targetFollowers, color: "#86EFAC" },
                { label: "Views", cur: activeMetrics.views, tgt: activeTargets.targetViews, color: "#67E8F9" },
                { label: "Tayang", cur: publishedCount, tgt: activeTargets.targetPosts, color: "#C4B5FD" },
              ].map((r) => {
                const pct = pctWidth(r.cur, r.tgt);
                return (
                  <div key={r.label} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-[#111111]">
                      <span>{r.label}</span>
                      <span className="tabular-nums">
                        {fmtNum(r.cur)} / {fmtNum(r.tgt)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-3 border-2 border-[#111111] rounded-[4px] bg-[#FFFDF5] overflow-hidden">
                      <div
                        className="h-full border-r-2 border-[#111111] transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: r.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Grafik 7 Hari */}
            <section className="nb-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-black text-[#111111]">Views 7 Hari Terakhir</h2>
                <span className="text-[10px] font-black uppercase text-[#525252]">Preview</span>
              </div>
              <div className="h-32 flex items-end justify-between gap-2 border-b-[2.5px] border-l-[2.5px] border-[#111111] px-2 pt-2">
                {activeMetrics.weeklyBars.map((bar) => (
                  <div key={bar.day} className="flex-1 flex items-end justify-center h-full">
                    <div
                      className="w-full max-w-[26px] border-2 border-b-0 border-[#111111] transition-all duration-300"
                      style={{ height: `${bar.value}%`, backgroundColor: activeColor }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between px-2 pt-1.5">
                {activeMetrics.weeklyBars.map((bar) => (
                  <span key={bar.day} className="flex-1 text-center text-[10px] font-black text-[#111111]">
                    {bar.day}
                  </span>
                ))}
              </div>
            </section>

            {/* Jadwal Ringkas */}
            <section className="space-y-2.5">
              <h2 className="text-sm font-black uppercase text-[#111111]">Jadwal Konten</h2>
              {filteredSchedule.slice(0, 3).map((item) => (
                <article key={item.id} className="nb-card-sm p-3 flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#111111] truncate">{item.title}</p>
                    <p className="text-[11px] font-bold text-[#525252] mt-0.5">
                      {PLATFORM_META[item.platform].label} • {item.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCycleStatus(item.id)}
                    style={{ backgroundColor: statusBadgeColor(item.status) }}
                    className="nb-btn shrink-0 px-2 py-1 text-[10px] cursor-pointer"
                  >
                    {item.status}
                  </button>
                </article>
              ))}
            </section>
          </>
        )}
      </main>

      {/* Bottom Navigation DI-PORTAL ke document.body agar SELALU terkunci di bawah layar HP */}
      {typeof document !== "undefined" &&
        createPortal(
          <nav
            aria-label="Navigasi Content Planner Mobile"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-[90] border-t-[3px] border-[#111111] bg-[#FFFDF5] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
              {mobileTabs.map((tab) => {
                const active =
                  activeSection === tab.id ||
                  (tab.id === "instagram" &&
                    (activeSection === "tiktok" || activeSection === "threads"));
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onSelectSection(tab.id);
                    }}
                    className={`nb-btn min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] cursor-pointer ${
                      active ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
                    }`}
                  >
                    <tab.icon size={16} strokeWidth={2.5} aria-hidden="true" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>,
          document.body
        )}
    </div>
  );
};
