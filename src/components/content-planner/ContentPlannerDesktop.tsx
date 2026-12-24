import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Lightbulb,
  LayoutDashboard,
  Plus,
  RotateCcw,
  ScanLine,
  Share2,
  Trash2,
} from "lucide-react";
import { PlatformIcon } from "./PlatformIcon";
import {
  PIPELINE_ORDER,
  PLATFORM_META,
  calcDeltaPercent,
  calcEngagement,
  fmtNum,
  statusBadgeColor,
  summarizeAllMetrics,
  summarizeAllTargets,
  type ContentScheduleItem,
  type ContentStatus,
  type IdeaItem,
  type MonthKey,
  type PlannerMonthData,
  type PlannerSection,
  type PlatformKey,
  type SocialPlatform,
} from "./mockData";
import { triggerHaptic } from "@/lib/haptics";

interface Props {
  activePlatform: SocialPlatform;
  onSelectPlatform: (p: SocialPlatform) => void;
  activeSection: PlannerSection;
  onSelectSection: (s: PlannerSection) => void;
  monthKey: MonthKey;
  monthData: PlannerMonthData;
  prevMonthData?: PlannerMonthData;
  canPrevMonth: boolean;
  canNextMonth: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  schedule: ContentScheduleItem[];
  ideas: IdeaItem[];
  statusFilter: ContentStatus | "ALL";
  onStatusFilter: (s: ContentStatus | "ALL") => void;
  onCycleStatus: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
  onCopyCaption: (text: string) => void;
  onPromoteIdea: (idea: IdeaItem) => void;
  onCopyRecap: () => void;
  onOpenScan: () => void;
  onOpenInput: () => void;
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
  monthData,
  prevMonthData,
  canPrevMonth,
  canNextMonth,
  onPrevMonth,
  onNextMonth,
  schedule,
  ideas,
  statusFilter,
  onStatusFilter,
  onCycleStatus,
  onDeleteSchedule,
  onCopyCaption,
  onPromoteIdea,
  onCopyRecap,
  onOpenScan,
  onOpenInput,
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
    ? schedule.filter((s) => s.status === "TAYANG").length
    : schedule.filter((s) => s.status === "TAYANG" && s.platform === activePlatform).length;

  const filteredSchedule = schedule.filter((item) => {
    const matchPlat = isAll || item.platform === activePlatform;
    const matchStatus = statusFilter === "ALL" || item.status === statusFilter;
    return matchPlat && matchStatus;
  });

  const topPosts = schedule
    .filter((item) => (isAll || item.platform === activePlatform) && (item.views || 0) > 0)
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 3);

  const sidebarItems: {
    id: PlannerSection;
    label: string;
    platform?: SocialPlatform;
    icon?: typeof LayoutDashboard;
    brandIcon?: PlatformKey;
  }[] = [
    { id: "overview", label: "Overview", platform: "all", icon: LayoutDashboard },
    { id: "instagram", label: "Instagram", platform: "instagram", brandIcon: "instagram" },
    { id: "tiktok", label: "TikTok", platform: "tiktok", brandIcon: "tiktok" },
    { id: "threads", label: "Threads", platform: "threads", brandIcon: "threads" },
    { id: "calendar", label: "Kalender Konten", icon: Calendar },
    { id: "ideas", label: "Ide & Caption", icon: Lightbulb },
  ];

  const handleSidebarClick = (item: (typeof sidebarItems)[number]) => {
    triggerHaptic(8);
    onSelectSection(item.id);
    if (item.platform) {
      onSelectPlatform(item.platform);
    }
  };

  const activeColor = isAll ? "#86EFAC" : PLATFORM_META[activePlatform].bg;

  return (
    <div className="hidden lg:flex min-h-screen w-full">
      {/* Sidebar Khusus Content Planner Desktop */}
      <aside className="sticky top-0 h-screen w-64 shrink-0 border-r-[3px] border-[#111111] bg-[#FFFFFF] flex flex-col justify-between p-4">
        <div className="space-y-4">
          <div className="border-[2.5px] border-[#111111] bg-[#86EFAC] rounded-[6px] p-4 shadow-[3px_3px_0px_#111111] flex flex-col items-center text-center gap-3">
            <img
              src="/logo-tanabrew-hijau.png"
              alt="Logo Tanabrew"
              width={92}
              height={92}
              className="h-[92px] w-[92px] rounded-[10px] border-2 border-[#111111] bg-[#FFFFFF] object-contain p-1.5"
            />
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#111111]">
                Tanabrew Studio
              </p>
              <h1 className="text-lg font-black leading-tight text-[#111111]">
                Content Planner
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToTanabrew}
            className="nb-btn w-full min-h-[42px] bg-[#FFFDF5] px-3 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Kembali ke Tools</span>
          </button>

          <nav className="space-y-2 pt-1" aria-label="Menu Content Planner Desktop">
            <p className="px-1 text-[11px] font-black uppercase tracking-wide text-[#525252]">
              Navigasi
            </p>
            {sidebarItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSidebarClick(item)}
                  className={`nb-btn w-full min-h-[40px] px-3 py-2 text-left text-xs flex items-center gap-2.5 cursor-pointer ${
                    active ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
                  }`}
                >
                  {item.brandIcon ? (
                    <PlatformIcon platform={item.brandIcon} size={19} />
                  ) : (
                    item.icon && <item.icon size={17} strokeWidth={2.5} aria-hidden="true" />
                  )}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <div className="nb-card-sm bg-[#FFFDF5] p-3">
            <p className="text-[11px] font-black uppercase text-[#111111]">Mode Testing</p>
            <p className="text-[11px] font-medium text-[#404040] mt-1 leading-snug">
              Perubahan tidak disimpan permanen. Refresh halaman untuk kembali ke awal.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="nb-btn w-full min-h-[38px] bg-[#FFFFFF] px-3 py-1.5 text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} strokeWidth={2.5} aria-hidden="true" />
            <span>Reset Data Contoh</span>
          </button>
        </div>
      </aside>

      {/* Area Utama Desktop */}
      <main className="flex-1 min-w-0 p-6 xl:p-8 space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrevMonth}
                disabled={!canPrevMonth}
                aria-label="Bulan sebelumnya"
                className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
              <span className="nb-badge bg-[#FDE047] py-1.5 px-3 text-xs">
                {monthData.label}
              </span>
              <button
                type="button"
                onClick={onNextMonth}
                disabled={!canNextMonth}
                aria-label="Bulan berikutnya"
                className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
            <h2 className="text-3xl font-black tracking-tight text-[#111111]">
              {activeSection === "calendar"
                ? "Kalender & Pipeline Konten"
                : activeSection === "ideas"
                  ? "Bank Ide & Caption"
                  : isAll
                    ? "Semua Platform"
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
              <span>Salin Rekap WA</span>
            </button>
            <button
              type="button"
              onClick={onOpenScan}
              className="nb-btn min-h-[42px] bg-[#FDE047] px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ScanLine size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Scan Screenshot</span>
            </button>
            <button
              type="button"
              onClick={onOpenInput}
              className="nb-btn min-h-[42px] bg-[#86EFAC] px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Input Data</span>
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
                  if (activeSection === "calendar" || activeSection === "ideas") return;
                  onSelectSection(tab.id === "all" ? "overview" : tab.id);
                }}
                style={{ backgroundColor: active ? tab.bg : "#FFFFFF" }}
                className={`nb-btn min-h-[40px] px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                  active ? "nb-btn-active" : ""
                }`}
              >
                {tab.id !== "all" && <PlatformIcon platform={tab.id} size={18} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section Khusus Kalender */}
        {activeSection === "calendar" ? (
          <section className="nb-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-black text-[#111111]">Pipeline Konten ({monthData.label})</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onStatusFilter("ALL")}
                  className={`nb-btn px-2.5 py-1.5 text-[11px] cursor-pointer ${
                    statusFilter === "ALL" ? "bg-[#111111] text-[#FFFFFF]" : "bg-[#FFFFFF]"
                  }`}
                >
                  SEMUA
                </button>
                {PIPELINE_ORDER.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onStatusFilter(st)}
                    style={{
                      backgroundColor: statusFilter === st ? statusBadgeColor(st) : "#FFFFFF",
                    }}
                    className={`nb-btn px-2.5 py-1.5 text-[11px] cursor-pointer ${
                      statusFilter === st ? "nb-btn-active" : ""
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredSchedule.length === 0 ? (
              <div className="nb-card-sm bg-[#FFFDF5] p-8 text-center">
                <p className="text-sm font-black text-[#111111]">Belum ada konten di filter ini.</p>
                <p className="text-xs text-[#525252] mt-1">Klik "+ Input Data" untuk menambahkan jadwal baru.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {filteredSchedule.map((item) => (
                  <div key={item.id} className="nb-card-sm p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className="nb-badge inline-flex items-center gap-1"
                          style={{ backgroundColor: PLATFORM_META[item.platform].bg }}
                        >
                          <PlatformIcon platform={item.platform} size={14} />
                          <span>{PLATFORM_META[item.platform].label}</span>
                        </span>
                        <span className="text-xs font-bold text-[#525252]">
                          {item.format} • {item.date}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-[#111111] truncate">{item.title}</p>
                      {item.caption && (
                        <p className="text-xs text-[#525252] truncate mt-0.5">{item.caption}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onCycleStatus(item.id)}
                        title="Klik untuk geser status berikutnya"
                        style={{ backgroundColor: statusBadgeColor(item.status) }}
                        className="nb-btn px-2.5 py-1.5 text-[11px] cursor-pointer"
                      >
                        {item.status}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(item.id)}
                        aria-label="Hapus jadwal"
                        className="nb-btn h-8 w-8 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer hover:bg-[#FEE2E2]"
                      >
                        <Trash2 size={13} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : activeSection === "ideas" ? (
          <section className="nb-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#111111]">Bank Ide & Caption Siap Salin</h3>
              <span className="nb-badge bg-[#86EFAC]">{ideas.length} Ide</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ideas.map((idea) => (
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
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onCopyCaption(idea.caption)}
                      className="nb-btn min-h-[38px] bg-[#FFFFFF] px-2 py-1.5 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Copy size={12} strokeWidth={2.5} aria-hidden="true" />
                      <span>Salin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPromoteIdea(idea)}
                      className="nb-btn min-h-[38px] bg-[#86EFAC] px-2 py-1.5 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
                      <span>Jadwalkan</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <>
            {/* Row 1: 4 KPI Cards */}
            <section className="grid grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Ringkasan Metrik">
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
                <p className="text-[11px] font-black uppercase text-[#111111]">Views Bulan Ini</p>
                <p className="text-3xl font-black text-[#111111] tabular-nums mt-1">
                  {fmtNum(activeMetrics.views)}
                </p>
                <p className="text-xs font-bold text-[#111111] mt-2">
                  {prevMetrics ? `${calcDeltaPercent(activeMetrics.views, prevMetrics.views)} vs bln lalu` : "Bulan awal"}
                </p>
              </div>
              <div className="nb-card p-4 bg-[#F9A8D4]">
                <p className="text-[11px] font-black uppercase text-[#111111]">Likes Bulan Ini</p>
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
            </section>

            {/* Target Bulanan (Tersambung Otomatis dengan Metrik + Jadwal Tayang) */}
            <section className="nb-card p-5 space-y-3" aria-label="Target Bulanan">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-black text-[#111111]">
                  Progres Target {isAll ? "Gabungan" : PLATFORM_META[activePlatform].label} ({monthData.label})
                </h3>
                <button
                  type="button"
                  onClick={onOpenInput}
                  className="nb-btn px-3 py-1.5 text-[11px] bg-[#FFFDF5] cursor-pointer"
                >
                  Ubah Target
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {[
                  {
                    label: isAll ? "Followers Gabungan" : `Followers ${PLATFORM_META[activePlatform].short}`,
                    current: activeMetrics.followers,
                    target: activeTargets.targetFollowers,
                    color: "#86EFAC",
                  },
                  {
                    label: isAll ? "Total Views" : `Views ${PLATFORM_META[activePlatform].short}`,
                    current: activeMetrics.views,
                    target: activeTargets.targetViews,
                    color: "#67E8F9",
                  },
                  {
                    label: isAll ? "Konten Tayang" : `Tayang ${PLATFORM_META[activePlatform].short}`,
                    current: publishedCount,
                    target: activeTargets.targetPosts,
                    color: "#C4B5FD",
                  },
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

            {/* Row 2: Grafik + Ringkasan Platform */}
            <section className="grid grid-cols-12 gap-5">
              <div className="col-span-8 nb-card p-5">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="text-base font-black text-[#111111]">
                      Tren Views 7 Hari Terakhir
                    </h3>
                    <p className="text-xs font-medium text-[#525252]">
                      Mengikuti platform & bulan yang sedang dipilih
                    </p>
                  </div>
                  <span className="nb-badge bg-[#FFFDF5]">DATA CONTOH</span>
                </div>

                <div className="h-48 flex items-end justify-between gap-3 border-b-[3px] border-l-[3px] border-[#111111] px-4 pb-0 pt-4">
                  {activeMetrics.weeklyBars.map((bar) => (
                    <div key={bar.day} className="flex-1 flex flex-col items-center justify-end h-full">
                      <div
                        className="w-full max-w-[46px] border-2 border-b-0 border-[#111111] transition-all duration-300"
                        style={{ height: `${bar.value}%`, backgroundColor: activeColor }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between px-4 pt-2">
                  {activeMetrics.weeklyBars.map((bar) => (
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
                        onSelectSection(pid);
                      }}
                      className="nb-btn w-full p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                      style={{ backgroundColor: activePlatform === pid ? meta.soft : "#FFFFFF" }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="nb-badge inline-flex items-center justify-center p-2"
                            style={{ backgroundColor: meta.bg }}
                          >
                            <PlatformIcon platform={pid} size={20} />
                          </span>
                          <span className="text-sm font-black text-[#111111] truncate">{meta.label}</span>
                        </div>
                        <p className="text-xs font-bold text-[#525252] mt-1">{meta.handle}</p>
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

            {/* Row 3: Jadwal + Top Konten */}
            <section className="grid grid-cols-12 gap-5">
              <div className="col-span-7 nb-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-black text-[#111111]">Jadwal Konten Terbaru</h3>
                  <span className="text-[11px] font-bold text-[#525252]">Klik status untuk geser</span>
                </div>
                <div className="space-y-2.5">
                  {filteredSchedule.length === 0 ? (
                    <p className="text-xs font-bold text-[#525252] py-4 text-center">
                      Belum ada jadwal untuk bulan & filter ini.
                    </p>
                  ) : (
                    filteredSchedule.slice(0, 4).map((item) => (
                      <div key={item.id} className="nb-card-sm p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="nb-badge inline-flex items-center justify-center p-1.5"
                              style={{ backgroundColor: PLATFORM_META[item.platform].bg }}
                            >
                              <PlatformIcon platform={item.platform} size={16} />
                            </span>
                            <span className="text-xs font-bold text-[#525252]">{item.date}</span>
                          </div>
                          <p className="text-sm font-extrabold text-[#111111] truncate mt-1">{item.title}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCycleStatus(item.id)}
                          style={{ backgroundColor: statusBadgeColor(item.status) }}
                          className="nb-btn shrink-0 px-2.5 py-1.5 text-[11px] cursor-pointer"
                        >
                          {item.status}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="col-span-5 nb-card p-5 space-y-3">
                <h3 className="text-base font-black text-[#111111]">Konten Performa Terbaik</h3>
                <div className="space-y-2.5">
                  {topPosts.length === 0 ? (
                    <p className="text-xs font-bold text-[#525252] py-4 text-center">
                      Belum ada konten tayang dengan data views.
                    </p>
                  ) : (
                    topPosts.map((post, idx) => (
                      <div key={post.id} className="nb-card-sm bg-[#FFFDF5] p-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="nb-badge bg-[#FDE047]">#{idx + 1}</span>
                            <span
                              className="nb-badge inline-flex items-center gap-1"
                              style={{ backgroundColor: PLATFORM_META[post.platform].bg }}
                            >
                              <PlatformIcon platform={post.platform} size={14} />
                              <span>{PLATFORM_META[post.platform].label}</span>
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-[#111111] mt-1.5 leading-snug">
                            {post.title}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-black tabular-nums text-[#111111]">
                            {fmtNum(post.views || 0)}
                          </p>
                          <p className="text-[11px] font-bold text-[#525252]">views</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};
