import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Lightbulb,
  LayoutDashboard,
  List,
  Plus,
  RotateCcw,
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
  getMonthLabel,
  statusBadgeColor,
  summarizeAllMetrics,
  summarizeAllTargets,
  type ContentScheduleItem,
  type ContentStatus,
  type IdeaItem,
  type PlannerMonthData,
  type PlatformKey,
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
  onResetDemo: () => void;
  onBackToTanabrew: () => void;
}

const pctWidth = (val: number, target: number) => {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.round((val / target) * 100));
};

export const ContentPlannerDesktop = ({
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
  onResetDemo,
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

  const topPosts = (isAll ? monthSchedule : monthSchedule.filter((s) => s.platform === activePlatform))
    .filter((item) => (item.views || 0) > 0)
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 3);

  // Skala bar dinamis agar langsung merespon saat angka Views diupdate
  const rawMax = Math.max(...activeMetrics.weeklyBars.map((b) => b.value), 1);
  const scaledBars = activeMetrics.weeklyBars.map((b) => ({
    day: b.day,
    pct: activeMetrics.views > 0 ? Math.max(10, Math.round((b.value / rawMax) * 100)) : 4,
    estViews: Math.round((activeMetrics.views * (b.value / activeMetrics.weeklyBars.reduce((s, x) => s + x.value, 0 || 1))) || 0),
  }));

  const sidebarNav: { id: StudioSection; label: string; step: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Dashboard", step: "Ringkasan", icon: LayoutDashboard },
    { id: "ideas", label: "Bank Ide", step: "1. Ide & Caption", icon: Lightbulb },
    { id: "schedule", label: "Jadwal", step: "2. List & Kalender", icon: Calendar },
  ];

  const activeColor = isAll ? "#86EFAC" : PLATFORM_META[activePlatform].bg;
  const monthLabel = getMonthLabel(monthKey);

  return (
    <div className="hidden lg:flex min-h-screen w-full">
      {/* Sidebar Tanabrew Studio Desktop */}
      <aside className="sticky top-0 h-screen w-64 shrink-0 border-r-[3px] border-[#111111] bg-[#FFFFFF] flex flex-col justify-between p-4">
        <div className="space-y-4">
          <div className="border-[2.5px] border-[#111111] bg-[#86EFAC] rounded-[6px] p-4 shadow-[3px_3px_0px_#111111] flex flex-col items-center text-center gap-2.5">
            <img
              src="/logo-tanabrew-hijau.png"
              alt="Logo Tanabrew"
              width={92}
              height={92}
              className="h-[92px] w-[92px] rounded-[10px] border-2 border-[#111111] bg-[#FFFFFF] object-contain p-1.5"
            />
            <h1 className="text-lg font-black leading-tight text-[#111111]">
              Tanabrew Studio
            </h1>
          </div>

          <button
            type="button"
            onClick={onBackToTanabrew}
            className="nb-btn w-full min-h-[42px] bg-[#FFFDF5] px-3 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>Kembali ke Tools</span>
          </button>

          <nav className="space-y-2 pt-1" aria-label="Menu Tanabrew Studio Desktop">
            {sidebarNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onSelectSection(item.id);
                  }}
                  className={`nb-btn w-full min-h-[48px] px-3 py-2 text-left flex items-center gap-2.5 cursor-pointer ${
                    active ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
                  }`}
                >
                  <item.icon size={18} strokeWidth={2.5} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-black leading-tight truncate">{item.label}</p>
                    <p className="text-[10px] font-bold text-[#525252] truncate">{item.step}</p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="nb-btn w-full min-h-[38px] bg-[#FFFFFF] px-3 py-1.5 text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw size={13} strokeWidth={2.5} aria-hidden="true" />
          <span>Reset Data Contoh</span>
        </button>
      </aside>

      {/* Area Utama Desktop */}
      <main className="flex-1 min-w-0 p-6 xl:p-8 space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrevMonth}
                aria-label="Bulan sebelumnya"
                className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
              <span className="nb-badge bg-[#FDE047] py-1.5 px-3 text-xs">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={onNextMonth}
                aria-label="Bulan berikutnya"
                className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronRight size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
            <h2 className="text-3xl font-black tracking-tight text-[#111111]">
              {activeSection === "ideas"
                ? "Bank Ide & Caption"
                : activeSection === "schedule"
                  ? "Jadwal Konten"
                  : isAll
                    ? "Dashboard"
                    : PLATFORM_META[activePlatform].label}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCopyRecap}
              className="nb-btn min-h-[42px] bg-[#FFFFFF] px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{isAll ? "Rekap WA (Semua)" : `Rekap WA (${PLATFORM_META[activePlatform].short})`}</span>
            </button>
            <button
              type="button"
              onClick={onOpenScan}
              className="nb-btn min-h-[42px] bg-[#FDE047] px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ScanLine size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Scan Screenshot AI</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenNewSchedule(selectedDate)}
              className="nb-btn min-h-[42px] bg-[#86EFAC] px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Tambah Konten</span>
            </button>
          </div>
        </header>

        {/* Platform Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2.5" role="tablist" aria-label="Pilih Platform">
          {(
            [
              { id: "all", label: "SEMUA", bg: "#86EFAC" },
              { id: "instagram", label: "INSTAGRAM", bg: PLATFORM_META.instagram.bg },
              { id: "tiktok", label: "TIKTOK", bg: PLATFORM_META.tiktok.bg },
              { id: "threads", label: "THREADS", bg: PLATFORM_META.threads.bg },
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
                className={`nb-btn min-h-[42px] px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer ${
                  active ? "nb-btn-active" : ""
                }`}
              >
                {tab.id !== "all" && <PlatformIcon platform={tab.id} size={18} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* SECTION: BANK IDE */}
        {activeSection === "ideas" && (
          <section className="nb-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "unscheduled", label: "Belum Dijadwalkan" },
                    { id: "scheduled", label: "Sudah Dijadwalkan" },
                    { id: "all", label: "Semua Ide" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onIdeaFilterChange(f.id)}
                    style={{ backgroundColor: ideaFilter === f.id ? "#FDE047" : "#FFFFFF" }}
                    className={`nb-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                      ideaFilter === f.id ? "nb-btn-active" : ""
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenAiIdea}
                  className="nb-btn min-h-[40px] bg-[#FDE047] px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>Buat Ide AI</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNewIdea}
                  className="nb-btn min-h-[40px] bg-[#86EFAC] px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>Tulis Ide Manual</span>
                </button>
              </div>
            </div>

            {filteredIdeas.length === 0 ? (
              <div className="nb-card-sm bg-[#FFFDF5] p-8 text-center space-y-2">
                <p className="text-sm font-black text-[#111111]">Belum ada ide di filter ini.</p>
                <p className="text-xs font-medium text-[#525252]">
                  Klik &quot;Buat Ide AI&quot; atau &quot;Tulis Ide Manual&quot; untuk mulai.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredIdeas.map((idea) => (
                  <article key={idea.id} className="nb-card-sm bg-[#FFFDF5] p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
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
                      <p className="text-sm font-black leading-snug text-[#111111]">{idea.title}</p>
                      <p className="text-xs leading-relaxed text-[#404040] bg-[#FFFFFF] border-2 border-[#111111] rounded-[5px] p-2.5">
                        {idea.caption}
                      </p>
                      {idea.scheduledItemId && idea.scheduledDate && (
                        <div className="inline-flex items-center gap-1 rounded-[5px] border-2 border-[#111111] bg-[#86EFAC] px-2 py-1 text-[10px] font-black text-[#111111]">
                          <CheckCircle2 size={12} strokeWidth={2.5} aria-hidden="true" />
                          <span>Dijadwalkan {formatIndoDayMonth(idea.scheduledDate)}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onCopyCaption(idea.caption)}
                        className="nb-btn flex-1 min-h-[38px] bg-[#FFFFFF] px-2 py-1.5 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Copy size={12} strokeWidth={2.5} aria-hidden="true" />
                        <span>Salin</span>
                      </button>
                      {idea.scheduledItemId ? (
                        <button
                          type="button"
                          onClick={() => onJumpToScheduled(idea)}
                          className="nb-btn flex-1 min-h-[38px] bg-[#67E8F9] px-2 py-1.5 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Calendar size={12} strokeWidth={2.5} aria-hidden="true" />
                          <span>Lihat Jadwal</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPromoteIdea(idea)}
                          className="nb-btn flex-1 min-h-[38px] bg-[#86EFAC] px-2 py-1.5 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Calendar size={12} strokeWidth={2.5} aria-hidden="true" />
                          <span>Jadwalkan</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteIdea(idea.id)}
                        aria-label="Hapus ide"
                        className="nb-btn h-[38px] w-[38px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer hover:bg-[#FEE2E2]"
                      >
                        <Trash2 size={13} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SECTION: JADWAL (UNIFIED LIST | KALENDER) */}
        {activeSection === "schedule" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onScheduleViewChange("list")}
                  style={{ backgroundColor: scheduleView === "list" ? "#FDE047" : "#FFFFFF" }}
                  className={`nb-btn min-h-[40px] px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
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
                  className={`nb-btn min-h-[40px] px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                    scheduleView === "calendar" ? "nb-btn-active" : ""
                  }`}
                >
                  <Calendar size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>Kalender</span>
                </button>
              </div>

              {scheduleView === "list" && (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleShowAllMonths(false)}
                    style={{ backgroundColor: !showAllMonths ? "#86EFAC" : "#FFFFFF" }}
                    className={`nb-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                      !showAllMonths ? "nb-btn-active" : ""
                    }`}
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleShowAllMonths(true)}
                    style={{ backgroundColor: showAllMonths ? "#86EFAC" : "#FFFFFF" }}
                    className={`nb-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                      showAllMonths ? "nb-btn-active" : ""
                    }`}
                  >
                    Semua Bulan
                  </button>
                </div>
              )}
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
              />
            ) : (
              <div className="nb-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onStatusFilter("ALL")}
                      style={{ backgroundColor: statusFilter === "ALL" ? "#86EFAC" : "#FFFFFF" }}
                      className={`nb-btn px-3 py-1.5 text-[11px] cursor-pointer ${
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
                        className={`nb-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                          statusFilter === st ? "nb-btn-active" : ""
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <span className="nb-badge bg-[#FFFDF5]">{filteredSchedule.length} konten</span>
                </div>

                {filteredSchedule.length === 0 ? (
                  <div className="nb-card-sm bg-[#FFFDF5] p-8 text-center">
                    <p className="text-sm font-black text-[#111111]">Belum ada konten di filter ini.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                    {filteredSchedule.map((item) => (
                      <div key={item.id} className="nb-card-sm p-4 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onEditSchedule(item)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <span
                              className="nb-badge inline-flex items-center gap-1"
                              style={{ backgroundColor: PLATFORM_META[item.platform].bg }}
                            >
                              <PlatformIcon platform={item.platform} size={14} />
                              <span>{PLATFORM_META[item.platform].label}</span>
                            </span>
                            <span className="text-xs font-bold text-[#525252]">
                              {item.format} • {formatIndoDayMonth(item.date)}
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-[#111111] truncate">{item.title}</p>
                          <p className="text-xs font-bold text-[#525252] mt-0.5 tabular-nums">
                            {item.views ? `${fmtNum(item.views)} views` : item.status === "TAYANG" ? "Klik untuk isi views" : "Belum tayang"}
                          </p>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            aria-label={`Status ${item.title}`}
                            value={item.status}
                            onChange={(e) => onChangeStatus(item.id, e.target.value as ContentStatus)}
                            style={{ backgroundColor: statusBadgeColor(item.status) }}
                            className="nb-btn px-2 py-1.5 text-[11px] cursor-pointer focus:outline-none"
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
                            className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer hover:bg-[#FEE2E2]"
                          >
                            <Trash2 size={13} strokeWidth={2.5} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* SECTION: DASHBOARD (OVERVIEW) */}
        {activeSection === "overview" && (
          <>
            {/* Alur Kerja Jelas (Clickable) */}
            <section className="nb-card p-3.5 bg-[#FFFDF5] flex flex-wrap items-center gap-2 text-xs font-black">
              <span className="text-[#525252] uppercase text-[10px] mr-1">Alur:</span>
              <button
                type="button"
                onClick={() => onSelectSection("ideas")}
                className="nb-btn px-3 py-1.5 bg-[#FDE047] text-[11px] cursor-pointer"
              >
                1. Ide & Caption ({ideas.filter((i) => !i.scheduledItemId).length})
              </button>
              <span aria-hidden="true">→</span>
              <button
                type="button"
                onClick={() => {
                  onSelectSection("schedule");
                  onScheduleViewChange("calendar");
                }}
                className="nb-btn px-3 py-1.5 bg-[#67E8F9] text-[11px] cursor-pointer"
              >
                2. Jadwal ({monthSchedule.length})
              </button>
              <span aria-hidden="true">→</span>
              <button
                type="button"
                onClick={() => {
                  onSelectSection("schedule");
                  onScheduleViewChange("list");
                  onStatusFilter("TAYANG");
                }}
                className="nb-btn px-3 py-1.5 bg-[#86EFAC] text-[11px] cursor-pointer"
              >
                3. Tayang ({publishedCount})
              </button>
              <span aria-hidden="true">→</span>
              <button
                type="button"
                onClick={onCopyRecap}
                className="nb-btn px-3 py-1.5 bg-[#FFFFFF] text-[11px] cursor-pointer"
              >
                4. Rekap WA
              </button>
            </section>

            {/* KPI */}
            <section className="space-y-3" aria-label="Ringkasan Statistik">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-black text-[#111111]">
                  Statistik {isAll ? "Gabungan" : PLATFORM_META[activePlatform].label}
                </h3>
                <button
                  type="button"
                  onClick={onOpenStats}
                  className="nb-btn px-3 py-1.5 text-xs bg-[#FFFFFF] cursor-pointer"
                >
                  Update Angka
                </button>
              </div>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="nb-card p-4 bg-[#86EFAC]">
                  <p className="text-[11px] font-black uppercase text-[#111111]">Followers</p>
                  <p className="text-3xl font-black text-[#111111] tabular-nums mt-1">
                    {fmtNum(activeMetrics.followers)}
                  </p>
                  <p className="text-xs font-bold text-[#111111] mt-2">
                    +{fmtNum(activeMetrics.followersDelta)} bln ini
                  </p>
                </div>
                <div className="nb-card p-4 bg-[#67E8F9]">
                  <p className="text-[11px] font-black uppercase text-[#111111]">Views</p>
                  <p className="text-3xl font-black text-[#111111] tabular-nums mt-1">
                    {fmtNum(activeMetrics.views)}
                  </p>
                  <p className="text-xs font-bold text-[#111111] mt-2">
                    {prevMetrics ? `${calcDeltaPercent(activeMetrics.views, prevMetrics.views)} vs bln lalu` : "Bulan awal"}
                  </p>
                </div>
                <div className="nb-card p-4 bg-[#F9A8D4]">
                  <p className="text-[11px] font-black uppercase text-[#111111]">Likes</p>
                  <p className="text-3xl font-black text-[#111111] tabular-nums mt-1">
                    {fmtNum(activeMetrics.likes)}
                  </p>
                  <p className="text-xs font-bold text-[#111111] mt-2">
                    {prevMetrics ? `${calcDeltaPercent(activeMetrics.likes, prevMetrics.likes)} vs bln lalu` : "Bulan awal"}
                  </p>
                </div>
                <div className="nb-card p-4 bg-[#FDE047]">
                  <p className="text-[11px] font-black uppercase text-[#111111]">Engagement Rate</p>
                  <p className="text-3xl font-black text-[#111111] tabular-nums mt-1">
                    {calcEngagement(activeMetrics)}
                  </p>
                  <p className="text-xs font-bold text-[#111111] mt-2">
                    Komentar: {fmtNum(activeMetrics.comments)}
                  </p>
                </div>
              </div>
            </section>

            {/* Target Bulanan */}
            <section className="nb-card p-5 space-y-3" aria-label="Target Bulanan">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-black text-[#111111]">
                  Target {isAll ? "Gabungan" : PLATFORM_META[activePlatform].label} ({monthLabel})
                </h3>
                <button
                  type="button"
                  onClick={onOpenTargets}
                  className="nb-btn px-3 py-1.5 text-xs bg-[#FFFDF5] cursor-pointer"
                >
                  Ubah Target
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Followers", current: activeMetrics.followers, target: activeTargets.targetFollowers, color: "#86EFAC" },
                  { label: "Views", current: activeMetrics.views, target: activeTargets.targetViews, color: "#67E8F9" },
                  { label: "Konten Tayang", current: publishedCount, target: activeTargets.targetPosts, color: "#C4B5FD" },
                ].map((row) => {
                  const pct = pctWidth(row.current, row.target);
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#111111]">
                        <span>{row.label}</span>
                        <span className="tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-4 w-full border-2 border-[#111111] rounded-[4px] bg-[#FFFDF5] overflow-hidden">
                        <div
                          className="h-full border-r-2 border-[#111111] transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: row.color }}
                        />
                      </div>
                      <p className="text-[11px] font-bold text-[#525252] tabular-nums">
                        {fmtNum(row.current)} / {fmtNum(row.target)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Grafik + Ringkasan Platform */}
            <section className="grid grid-cols-12 gap-5">
              <div className="col-span-8 nb-card p-5">
                <h3 className="text-base font-black text-[#111111] mb-4">
                  Distribusi Views 7 Hari Terakhir
                </h3>
                <div className="h-48 flex items-end justify-between gap-3 border-b-[3px] border-l-[3px] border-[#111111] px-4 pt-4">
                  {scaledBars.map((bar) => (
                    <div key={bar.day} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                      <span className="text-[10px] font-black text-[#525252] tabular-nums">
                        {bar.estViews >= 1000 ? `${(bar.estViews / 1000).toFixed(1)}K` : bar.estViews}
                      </span>
                      <div
                        className="w-full max-w-[46px] border-2 border-b-0 border-[#111111] transition-all duration-300"
                        style={{ height: `${bar.pct}%`, backgroundColor: activeColor }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between px-4 pt-2">
                  {scaledBars.map((bar) => (
                    <span key={bar.day} className="flex-1 text-center text-xs font-black text-[#111111]">
                      {bar.day}
                    </span>
                  ))}
                </div>
              </div>

              <div className="col-span-4 space-y-3">
                {(["instagram", "tiktok", "threads"] as PlatformKey[]).map((pid) => {
                  const meta = PLATFORM_META[pid];
                  const m = monthData.metrics[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        onSelectPlatform(pid);
                      }}
                      className="nb-btn w-full p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                      style={{ backgroundColor: activePlatform === pid ? meta.soft : "#FFFFFF" }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="nb-badge inline-flex items-center justify-center p-2 shrink-0"
                          style={{ backgroundColor: meta.bg }}
                        >
                          <PlatformIcon platform={pid} size={20} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-[#111111] truncate">{meta.label}</p>
                          <p className="text-xs font-bold text-[#525252] truncate">{meta.handle}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-[#111111] tabular-nums">{fmtNum(m.followers)}</p>
                        <p className="text-[11px] font-bold text-[#525252]">{fmtNum(m.views)} views</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Konten Performa Terbaik */}
            <section className="nb-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-black text-[#111111]">Konten Performa Terbaik</h3>
                <button
                  type="button"
                  onClick={() => {
                    onSelectSection("schedule");
                    onScheduleViewChange("list");
                  }}
                  className="nb-btn px-3 py-1.5 text-xs bg-[#FFFDF5] cursor-pointer"
                >
                  Lihat Jadwal
                </button>
              </div>
              {topPosts.length === 0 ? (
                <p className="text-xs font-bold text-[#525252] py-3">
                  Belum ada konten tayang dengan angka views di bulan ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {topPosts.map((post, idx) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onEditSchedule(post)}
                      className="nb-card-sm bg-[#FFFDF5] p-3.5 text-left space-y-2 hover:bg-[#FEF9C3] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="nb-badge bg-[#FDE047]">#{idx + 1}</span>
                        <span
                          className="nb-badge inline-flex items-center gap-1"
                          style={{ backgroundColor: PLATFORM_META[post.platform].bg }}
                        >
                          <PlatformIcon platform={post.platform} size={14} />
                          <span>{PLATFORM_META[post.platform].label}</span>
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-[#111111] leading-snug">{post.title}</p>
                      <p className="text-xs font-black tabular-nums text-[#111111]">
                        {fmtNum(post.views || 0)} views
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
