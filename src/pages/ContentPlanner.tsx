import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { triggerHaptic } from "@/lib/haptics";
import { ContentPlannerDesktop } from "@/components/content-planner/ContentPlannerDesktop";
import { ContentPlannerMobile } from "@/components/content-planner/ContentPlannerMobile";
import { InputDataModal, ScanScreenshotModal } from "@/components/content-planner/PlannerModals";
import {
  INITIAL_IDEAS,
  INITIAL_MONTHS,
  INITIAL_SCHEDULE,
  MONTH_KEYS,
  buildWaRecapText,
  nextPipelineStatus,
  type ContentScheduleItem,
  type ContentStatus,
  type IdeaItem,
  type MonthKey,
  type MonthlyTargets,
  type PlannerMonthData,
  type PlannerSection,
  type PlatformKey,
  type PlatformNumericMetrics,
  type SocialPlatform,
} from "@/components/content-planner/mockData";

const cloneInitialMonths = (): Record<MonthKey, PlannerMonthData> =>
  JSON.parse(JSON.stringify(INITIAL_MONTHS));

const ContentPlanner = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  // State in-memory sementara (tidak disimpan permanen — reset saat refresh halaman)
  const [activePlatform, setActivePlatform] = useState<SocialPlatform>("all");
  const [activeSection, setActiveSection] = useState<PlannerSection>("overview");
  const [monthIdx, setMonthIdx] = useState<number>(1); // default Desember 2026
  const [monthsData, setMonthsData] = useState<Record<MonthKey, PlannerMonthData>>(cloneInitialMonths);
  const [schedule, setSchedule] = useState<ContentScheduleItem[]>(INITIAL_SCHEDULE);
  const [ideas] = useState<IdeaItem[]>(INITIAL_IDEAS);
  const [statusFilter, setStatusFilter] = useState<ContentStatus | "ALL">("ALL");

  const [showScanModal, setShowScanModal] = useState(false);
  const [showInputModal, setShowInputModal] = useState(false);

  const monthKey = MONTH_KEYS[monthIdx];
  const monthData = monthsData[monthKey];
  const prevMonthData = monthIdx > 0 ? monthsData[MONTH_KEYS[monthIdx - 1]] : undefined;
  const monthSchedule = schedule.filter((s) => s.month === monthKey);

  const defaultModalPlatform: PlatformKey =
    activePlatform === "all" ? "instagram" : activePlatform;

  const handleUpdateMetrics = (platform: PlatformKey, patch: Partial<PlatformNumericMetrics>) => {
    setMonthsData((prev) => ({
      ...prev,
      [monthKey]: {
        ...prev[monthKey],
        metrics: {
          ...prev[monthKey].metrics,
          [platform]: {
            ...prev[monthKey].metrics[platform],
            ...patch,
          },
        },
      },
    }));
    toast({
      title: "Metrik diperbarui (sementara)",
      description: `Data ${platform} untuk ${monthData.label} langsung diperbarui di preview.`,
    });
  };

  const handleUpdateTargets = (targets: MonthlyTargets) => {
    setMonthsData((prev) => ({
      ...prev,
      [monthKey]: {
        ...prev[monthKey],
        targets,
      },
    }));
    toast({
      title: "Target bulanan diperbarui",
      description: `Progress bar ${monthData.label} otomatis menyesuaikan.`,
    });
  };

  const handleAddSchedule = (item: Omit<ContentScheduleItem, "id">) => {
    const newItem: ContentScheduleItem = {
      ...item,
      id: `sch-${Date.now()}`,
    };
    setSchedule((prev) => [newItem, ...prev]);
    toast({
      title: "Jadwal ditambahkan (sementara)",
      description: `"${item.title}" masuk ke pipeline ${item.status}.`,
    });
  };

  const handleCycleStatus = (id: string) => {
    triggerHaptic(10);
    setSchedule((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: nextPipelineStatus(item.status) } : item
      )
    );
  };

  const handleDeleteSchedule = (id: string) => {
    triggerHaptic(10);
    setSchedule((prev) => prev.filter((item) => item.id !== id));
    toast({ title: "Jadwal dihapus (sementara)" });
  };

  const handleCopyCaption = (text: string) => {
    triggerHaptic(10);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    toast({ title: "Caption berhasil disalin" });
  };

  const handlePromoteIdea = (idea: IdeaItem) => {
    triggerHaptic(12);
    handleAddSchedule({
      month: monthKey,
      platform: idea.platform,
      title: idea.title,
      format: idea.platform === "threads" ? "Utas" : "Reels/Video",
      date: "Segera",
      status: "IDE",
      caption: idea.caption,
    });
    setActiveSection("calendar");
  };

  const handleCopyRecap = () => {
    triggerHaptic(12);
    const publishedCounts: Record<PlatformKey, number> = {
      instagram: monthSchedule.filter((s) => s.status === "TAYANG" && s.platform === "instagram").length,
      tiktok: monthSchedule.filter((s) => s.status === "TAYANG" && s.platform === "tiktok").length,
      threads: monthSchedule.filter((s) => s.status === "TAYANG" && s.platform === "threads").length,
    };
    const text = buildWaRecapText(monthData.label, monthData, publishedCounts);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    toast({
      title: "Rekap WhatsApp disalin",
      description: "Tinggal tempel di grup tim Tanabrew.",
    });
  };

  const handleResetDemo = () => {
    triggerHaptic(14);
    setMonthsData(cloneInitialMonths());
    setSchedule(INITIAL_SCHEDULE);
    setStatusFilter("ALL");
    setMonthIdx(1);
    toast({ title: "Data contoh dikembalikan ke awal" });
  };

  const handleBackToTanabrew = () => {
    triggerHaptic(10);
    navigate("/tools");
  };

  return (
    <div className="nb-scope nb-enter relative w-full overflow-x-hidden" data-theme="neobrutalism">
      <ContentPlannerDesktop
        activePlatform={activePlatform}
        onSelectPlatform={setActivePlatform}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        monthKey={monthKey}
        monthData={monthData}
        prevMonthData={prevMonthData}
        canPrevMonth={monthIdx > 0}
        canNextMonth={monthIdx < MONTH_KEYS.length - 1}
        onPrevMonth={() => setMonthIdx((i) => Math.max(0, i - 1))}
        onNextMonth={() => setMonthIdx((i) => Math.min(MONTH_KEYS.length - 1, i + 1))}
        schedule={monthSchedule}
        ideas={ideas}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        onCycleStatus={handleCycleStatus}
        onDeleteSchedule={handleDeleteSchedule}
        onCopyCaption={handleCopyCaption}
        onPromoteIdea={handlePromoteIdea}
        onCopyRecap={handleCopyRecap}
        onOpenScan={() => setShowScanModal(true)}
        onOpenInput={() => setShowInputModal(true)}
        onResetDemo={handleResetDemo}
        onBackToTanabrew={handleBackToTanabrew}
      />

      <ContentPlannerMobile
        activePlatform={activePlatform}
        onSelectPlatform={setActivePlatform}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        monthData={monthData}
        prevMonthData={prevMonthData}
        canPrevMonth={monthIdx > 0}
        canNextMonth={monthIdx < MONTH_KEYS.length - 1}
        onPrevMonth={() => setMonthIdx((i) => Math.max(0, i - 1))}
        onNextMonth={() => setMonthIdx((i) => Math.min(MONTH_KEYS.length - 1, i + 1))}
        schedule={monthSchedule}
        ideas={ideas}
        onCycleStatus={handleCycleStatus}
        onDeleteSchedule={handleDeleteSchedule}
        onCopyCaption={handleCopyCaption}
        onPromoteIdea={handlePromoteIdea}
        onCopyRecap={handleCopyRecap}
        onOpenScan={() => setShowScanModal(true)}
        onOpenInput={() => setShowInputModal(true)}
        onBackToTanabrew={handleBackToTanabrew}
      />

      {/* Modal Aktif (Portal) */}
      <ScanScreenshotModal
        open={showScanModal}
        onClose={() => setShowScanModal(false)}
        defaultPlatform={defaultModalPlatform}
        onApplyMetrics={handleUpdateMetrics}
      />

      <InputDataModal
        open={showInputModal}
        onClose={() => setShowInputModal(false)}
        defaultPlatform={defaultModalPlatform}
        monthKey={monthKey}
        monthLabel={monthData.label}
        currentMetrics={monthData.metrics}
        currentTargets={monthData.targets}
        onUpdateMetrics={handleUpdateMetrics}
        onAddSchedule={handleAddSchedule}
        onUpdateTargets={handleUpdateTargets}
      />

      {/* Watermark COMING SOON DI-PORTAL ke document.body agar SELALU diam tepat di tengah layar saat di-scroll */}
      {typeof document !== "undefined" &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center overflow-hidden p-6 select-none"
          >
            <div className="-rotate-12 text-center">
              <p
                className="font-black uppercase tracking-[0.08em] leading-tight text-[clamp(2.2rem,8.5vw,5.8rem)] max-w-[92vw]"
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.52) 55%, rgba(255,255,255,0.3) 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  WebkitTextStroke: "2px rgba(17,17,17,0.42)",
                  filter: "drop-shadow(0 6px 18px rgba(17,17,17,0.18))",
                }}
              >
                SABAR YA PANTEKKK!!
              </p>
              <p
                className="mt-2 font-black uppercase tracking-[0.2em] text-[clamp(0.7rem,1.8vw,1rem)]"
                style={{
                  color: "rgba(255,255,255,0.7)",
                  textShadow: "0 2px 10px rgba(17,17,17,0.45)",
                }}
              >
                Preview Interaktif • Data Tidak Disimpan
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default ContentPlanner;
