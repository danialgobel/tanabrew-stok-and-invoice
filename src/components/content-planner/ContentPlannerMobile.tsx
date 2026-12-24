import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  LayoutDashboard,
  Lightbulb,
  List,
  Plus,
  ScanLine,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  PIPELINE_ORDER,
  PLATFORM_META,
  calcDeltaPercent,
  calcEngagement,
  fmtNum,
  formatIndoDayMonth,
  getShortMonthLabel,
  statusBadgeColor,
  summarizeAllMetrics,
  summarizeAllTargets,
  type ContentScheduleItem,
  type ContentStatus,
  type IdeaItem,
  type PlannerMonthData,
  type ScheduleViewMode,
  type SocialPlatform,
  type StudioSection,
} from "./mockData";
import { PlatformIcon } from "./PlatformIcon";
import { CalendarGrid } from "./CalendarGrid";
import { triggerHaptic } from "@/lib/haptics";

interface Props {
  activePlatform: SocialPlatform;
  onSelectPlatform: (p: SocialPlatform) => void;
  activeSection: StudioSection;
  onSelectSection: (s: StudioSection) => void;
  scheduleView: ScheduleViewMode;
  onScheduleViewChange: (v: ScheduleViewMode) => void;
  showAllMonths: boolean;
  onToggleShowAllMonths: (val: boolean) => void;
  ideaFilter: "unscheduled" | "scheduled" | "all";
  onIdeaFilterChange: (f: "unscheduled" | "scheduled" | "all") => void;
  monthKey: string;
  monthData: PlannerMonthData;
  prevMonthData?: PlannerMonthData;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  monthSchedule: ContentScheduleItem[];
  allSchedule: ContentScheduleItem[];
  ideas: IdeaItem[];
  statusFilter: ContentStatus | "ALL";
  onStatusFilter: (s: ContentStatus | "ALL") => void;
  onChangeStatus: (id: string, status: ContentStatus) => void;
  onEditSchedule: (item: ContentScheduleItem) => void;
  onDeleteSchedule: (id: string) => void;
  onOpenNewSchedule: (presetDate?: string) => void;
  onCopyCaption: (text: string) => void;
  onPromoteIdea: (idea: IdeaItem) => void;
  onJumpToScheduled: (idea: IdeaItem) => void;
  onDeleteIdea: (id: string) => void;
  onOpenNewIdea: () => void;
  onOpenAiIdea: () => void;
  onCopyRecap: () => void;
  onOpenScan: () => void;
  onOpenStats: () => void;
  onOpenTargets: () => void;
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
  scheduleView,
  onScheduleViewChange,
  showAllMonths,
  onToggleShowAllMonths,
  ideaFilter,
  onIdeaFilterChange,
  monthKey,
  monthData,
  prevMonthData,
  onPrevMonth,
  onNextMonth,
  selectedDate,
  onSelectDate,
  monthSchedule,
  allSchedule,
  ideas,
  statusFilter,
  onStatusFilter,
  onChangeStatus,
  onEditSchedule,
  onDeleteSchedule,
  onOpenNewSchedule,
  onCopyCaption,
  onPromoteIdea,
  onJumpToScheduled,
  onDeleteIdea,
  onOpenNewIdea,
  onOpenAiIdea,
  onCopyRecap,
  onOpenScan,
  onOpenStats,
  onOpenTargets,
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
    ? monthSchedule.filter((s) => s.status === "TAYANG").length
    : monthSchedule.filter((s) => s.status === "TAYANG" && s.platform === activePlatform).length;

  const listSource = showAllMonths ? allSchedule : monthSchedule;
  const platformListSchedule = isAll
    ? listSource
    : listSource.filter((item) => item.platform === activePlatform);
  const calendarSchedule = isAll
    ? monthSchedule
    : monthSchedule.filter((item) => item.platform === activePlatform);

  const filteredSchedule = platformListSchedule.filter(
    (item) => statusFilter === "ALL" || item.status === statusFilter
  );

  const platformIdeas = isAll
    ? ideas
    : ideas.filter((item) => item.platform === activePlatform);
  const filteredIdeas = platformIdeas.filter((it) => {
    if (ideaFilter === "unscheduled") return !it.scheduledItemId;
    if (ideaFilter === "scheduled") return Boolean(it.scheduledItemId);
    return true;
  });

  const rawMax = Math.max(...activeMetrics.weeklyBars.map((b) => b.value), 1);
  const scaledBars = activeMetrics.weeklyBars.map((b) => ({
    day: b.day,
    pct: activeMetrics.views > 0 ? Math.max(10, Math.round((b.value / rawMax) * 100)) : 4,
  }));

  const mobileTabs: { id: StudioSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "ideas", label: "Ide", icon: Lightbulb },
    { id: "schedule", label: "Jadwal", icon: Calendar },
  ];

  const activeColor = isAll ? "#86EFAC" : PLATFORM_META[activePlatform].bg;
  const shortMonth = getShortMonthLabel(monthKey);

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

          <button
            type="button"
            onClick={onOpenScan}
            className="nb-btn min-h-[40px] px-3 bg-[#FDE047] inline-flex items-center gap-1.5 text-xs cursor-pointer shrink-0"
          >
            <ScanLine size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>Scan AI</span>
          </button>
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
            <h1 className="text-xl font-black leading-tight text-[#111111] truncate">
              Tanabrew Studio
            </h1>
            <p className="text-[11px] font-black uppercase text-[#525252] mt-0.5">
              {activeSection === "ideas"
                ? "Bank Ide & Caption"
                : activeSection === "schedule"
                  ? "Jadwal & Kalender"
                  : "Dashboard"}
            </p>
          </div>
        </div>
      </header>

      <main className="px-4 pt-3.5 space-y-4">
        {/* Month Switcher + Rekap WA */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Bulan sebelumnya"
              className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <span className="nb-badge bg-[#FDE047] py-1.5 px-2.5">{shortMonth}</span>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Bulan berikutnya"
              className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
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
            <span>{isAll ? "Rekap WA" : `WA ${PLATFORM_META[activePlatform].short}`}</span>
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
                className={`nb-btn min-h-[42px] shrink-0 px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                  active ? "nb-btn-active" : ""
                }`}
              >
                {tab.id !== "all" && <PlatformIcon platform={tab.id} size={17} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: DASHBOARD */}
        {activeSection === "overview" && (
          <>
            {/* Alur Cepat HP */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSelectSection("ideas")}
                className="nb-btn min-h-[44px] bg-[#FDE047] px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lightbulb size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>1. Ide ({ideas.filter((i) => !i.scheduledItemId).length})</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectSection("schedule")}
                className="nb-btn min-h-[44px] bg-[#67E8F9] px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Calendar size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>2. Jadwal ({monthSchedule.length})</span>
              </button>
            </div>

            <section
              className="nb-card p-4 space-y-2.5"
              style={{
                backgroundColor: isAll ? "#86EFAC" : PLATFORM_META[activePlatform].soft,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {!isAll && (
                    <span
                      className="nb-badge inline-flex items-center justify-center p-2 shrink-0"
                      style={{ backgroundColor: PLATFORM_META[activePlatform].bg }}
                    >
                      <PlatformIcon platform={activePlatform} size={22} />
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
                <button
                  type="button"
                  onClick={onOpenStats}
                  className="nb-btn px-2.5 py-1.5 text-[10px] bg-[#FFFFFF] cursor-pointer shrink-0"
                >
                  Update
                </button>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl font-black text-[#111111] tabular-nums">
                  {fmtNum(activeMetrics.followers)} <span className="text-xs font-bold">Followers</span>
                </p>
                <span className="text-xs font-black text-[#111111]">
                  +{fmtNum(activeMetrics.followersDelta)}
                </span>
              </div>
            </section>

            <section className="grid grid-cols-2 gap-3" aria-label="KPI Bulanan">
              <div className="nb-card-sm p-3 bg-[#67E8F9]">
                <p className="text-[10px] font-black uppercase text-[#111111]">Views</p>
                <p className="text-xl font-black text-[#111111] tabular-nums mt-1">
                  {fmtNum(activeMetrics.views)}
                </p>
                <p className="text-[11px] font-bold text-[#111111] mt-1">
                  {prevMetrics ? `${calcDeltaPercent(activeMetrics.views, prevMetrics.views)} vs lalu` : "Awal"}
                </p>
              </div>
              <div className="nb-card-sm p-3 bg-[#F9A8D4]">
                <p className="text-[10px] font-black uppercase text-[#111111]">Likes</p>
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
                <p className="text-[11px] font-bold text-[#111111] mt-1">{shortMonth}</p>
              </div>
            </section>

            {/* Target */}
            <section className="nb-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-black uppercase text-[#111111]">
                  Target {isAll ? "Gabungan" : PLATFORM_META[activePlatform].label}
                </h2>
                <button
                  type="button"
                  onClick={onOpenTargets}
                  className="nb-btn px-2 py-1 text-[10px] bg-[#FFFDF5] cursor-pointer"
                >
                  Ubah
                </button>
              </div>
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
              <h2 className="text-sm font-black text-[#111111] mb-3">Distribusi Views 7 Hari</h2>
              <div className="h-32 flex items-end justify-between gap-2 border-b-[2.5px] border-l-[2.5px] border-[#111111] px-2 pt-2">
                {scaledBars.map((bar) => (
                  <div key={bar.day} className="flex-1 flex items-end justify-center h-full">
                    <div
                      className="w-full max-w-[26px] border-2 border-b-0 border-[#111111] transition-all duration-300"
                      style={{ height: `${bar.pct}%`, backgroundColor: activeColor }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between px-2 pt-1.5">
                {scaledBars.map((bar) => (
                  <span key={bar.day} className="flex-1 text-center text-[10px] font-black text-[#111111]">
                    {bar.day}
                  </span>
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB 2: BANK IDE */}
        {activeSection === "ideas" && (
          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenAiIdea}
                className="nb-btn min-h-[44px] bg-[#FDE047] px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles size={14} strokeWidth={2.5} aria-hidden="true" />
                <span>Buat Ide AI</span>
              </button>
              <button
                type="button"
                onClick={onOpenNewIdea}
                className="nb-btn min-h-[44px] bg-[#86EFAC] px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                <span>Tulis Ide</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {(
                [
                  { id: "unscheduled", label: "Belum Dijadwalkan" },
                  { id: "scheduled", label: "Sudah Dijadwalkan" },
                  { id: "all", label: "Semua" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onIdeaFilterChange(f.id)}
                  style={{ backgroundColor: ideaFilter === f.id ? "#FDE047" : "#FFFFFF" }}
                  className={`nb-btn shrink-0 px-2.5 py-1.5 text-[10px] cursor-pointer ${
                    ideaFilter === f.id ? "nb-btn-active" : ""
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredIdeas.length === 0 ? (
              <div className="nb-card p-6 text-center text-xs font-bold text-[#525252]">
                Belum ada ide di filter ini.
              </div>
            ) : (
              filteredIdeas.map((idea) => (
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
                  {idea.scheduledItemId && idea.scheduledDate && (
                    <div className="inline-flex items-center gap-1 rounded-[5px] border-2 border-[#111111] bg-[#86EFAC] px-2 py-1 text-[10px] font-black text-[#111111]">
                      <CheckCircle2 size={12} strokeWidth={2.5} aria-hidden="true" />
                      <span>Dijadwalkan {formatIndoDayMonth(idea.scheduledDate)}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCopyCaption(idea.caption)}
                      className="nb-btn flex-1 min-h-[38px] bg-[#FFFFFF] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Copy size={12} strokeWidth={2.5} aria-hidden="true" />
                      <span>Salin</span>
                    </button>
                    {idea.scheduledItemId ? (
                      <button
                        type="button"
                        onClick={() => onJumpToScheduled(idea)}
                        className="nb-btn flex-1 min-h-[38px] bg-[#67E8F9] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Calendar size={12} strokeWidth={2.5} aria-hidden="true" />
                        <span>Lihat Jadwal</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPromoteIdea(idea)}
                        className="nb-btn flex-1 min-h-[38px] bg-[#86EFAC] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Calendar size={12} strokeWidth={2.5} aria-hidden="true" />
                        <span>Jadwalkan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteIdea(idea.id)}
                      aria-label="Hapus ide"
                      className="nb-btn h-[38px] w-[38px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={13} strokeWidth={2.5} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {/* TAB 3: JADWAL (LIST | KALENDER) */}
        {activeSection === "schedule" && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onScheduleViewChange("list")}
                  style={{ backgroundColor: scheduleView === "list" ? "#FDE047" : "#FFFFFF" }}
                  className={`nb-btn min-h-[38px] px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer ${
                    scheduleView === "list" ? "nb-btn-active" : ""
                  }`}
                >
                  <List size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  onClick={() => onScheduleViewChange("calendar")}
                  style={{ backgroundColor: scheduleView === "calendar" ? "#FDE047" : "#FFFFFF" }}
                  className={`nb-btn min-h-[38px] px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer ${
                    scheduleView === "calendar" ? "nb-btn-active" : ""
                  }`}
                >
                  <Calendar size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>Kalender</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenNewSchedule(selectedDate)}
                className="nb-btn min-h-[38px] bg-[#86EFAC] px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>

            {scheduleView === "calendar" ? (
              <CalendarGrid
                monthKey={monthKey}
                selectedDate={selectedDate}
                items={calendarSchedule}
                onSelectDate={onSelectDate}
                onAddOnDate={onOpenNewSchedule}
                onEditItem={onEditSchedule}
                onChangeStatus={onChangeStatus}
                compact
              />
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleShowAllMonths(false)}
                    style={{ backgroundColor: !showAllMonths ? "#86EFAC" : "#FFFFFF" }}
                    className={`nb-btn px-2.5 py-1 text-[10px] cursor-pointer ${!showAllMonths ? "nb-btn-active" : ""}`}
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleShowAllMonths(true)}
                    style={{ backgroundColor: showAllMonths ? "#86EFAC" : "#FFFFFF" }}
                    className={`nb-btn px-2.5 py-1 text-[10px] cursor-pointer ${showAllMonths ? "nb-btn-active" : ""}`}
                  >
                    Semua Bulan
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => onStatusFilter("ALL")}
                    style={{ backgroundColor: statusFilter === "ALL" ? "#86EFAC" : "#FFFFFF" }}
                    className={`nb-btn shrink-0 px-2.5 py-1.5 text-[10px] cursor-pointer ${
                      statusFilter === "ALL" ? "nb-btn-active" : ""
                    }`}
                  >
                    SEMUA
                  </button>
                  {PIPELINE_ORDER.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onStatusFilter(st)}
                      style={{ backgroundColor: statusFilter === st ? statusBadgeColor(st) : "#FFFFFF" }}
                      className={`nb-btn shrink-0 px-2.5 py-1.5 text-[10px] cursor-pointer ${
                        statusFilter === st ? "nb-btn-active" : ""
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {filteredSchedule.length === 0 ? (
                  <div className="nb-card p-6 text-center text-xs font-bold text-[#525252]">
                    Belum ada konten di filter ini.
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
                          <select
                            aria-label={`Status ${item.title}`}
                            value={item.status}
                            onChange={(e) => onChangeStatus(item.id, e.target.value as ContentStatus)}
                            style={{ backgroundColor: statusBadgeColor(item.status) }}
                            className="nb-btn px-2 py-1 text-[10px] cursor-pointer focus:outline-none"
                          >
                            {PIPELINE_ORDER.map((st) => (
                              <option key={st} value={st} className="bg-white text-black">
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onDeleteSchedule(item.id)}
                            aria-label="Hapus konten"
                            className="nb-btn h-7 w-7 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={12} strokeWidth={2.5} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditSchedule(item)}
                        className="w-full text-left cursor-pointer"
                      >
                        <p className="text-sm font-extrabold text-[#111111]">{item.title}</p>
                        <p className="text-xs font-bold text-[#525252] mt-0.5 tabular-nums">
                          {item.format} • {formatIndoDayMonth(item.date)}
                          {item.views ? ` • ${fmtNum(item.views)} views` : item.status === "TAYANG" ? " • Isi views" : ""}
                        </p>
                      </button>
                    </article>
                  ))
                )}
              </>
            )}
          </section>
        )}
      </main>

      {/* Bottom Navigation Portal (3 Tab Jelas) */}
      {typeof document !== "undefined" &&
        createPortal(
          <nav
            aria-label="Navigasi Tanabrew Studio Mobile"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-[90] border-t-[3px] border-[#111111] bg-[#FFFDF5] px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto">
              {mobileTabs.map((tab) => {
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onSelectSection(tab.id);
                    }}
                    className={`nb-btn min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[11px] cursor-pointer ${
                      active ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
                    }`}
                  >
                    <tab.icon size={17} strokeWidth={2.5} aria-hidden="true" />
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
