import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { triggerHaptic } from "@/lib/haptics";
import { ContentPlannerDesktop } from "@/components/content-planner/ContentPlannerDesktop";
import { ContentPlannerMobile } from "@/components/content-planner/ContentPlannerMobile";
import {
  AiIdeaModal,
  IdeaModal,
  InputDataModal,
  ScanScreenshotModal,
  ScheduleModal,
} from "@/components/content-planner/PlannerModals";
import {
  INITIAL_IDEAS,
  INITIAL_MONTHS,
  INITIAL_SCHEDULE,
  PLATFORM_FORMATS,
  PLATFORM_META,
  buildWaRecapText,
  getMonthDataSafe,
  getMonthLabel,
  shiftMonthKey,
  type ContentScheduleItem,
  type ContentStatus,
  type IdeaItem,
  type MonthlyTargets,
  type PlannerMonthData,
  type PlatformKey,
  type PlatformNumericMetrics,
  type ScheduleViewMode,
  type SocialPlatform,
  type StudioSection,
} from "@/components/content-planner/mockData";

const cloneInitialMonths = (): Record<string, PlannerMonthData> =>
  JSON.parse(JSON.stringify(INITIAL_MONTHS));

const ContentPlanner = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  // State in-memory sementara (reset saat refresh halaman)
  const [activePlatform, setActivePlatform] = useState<SocialPlatform>("all");
  const [activeSection, setActiveSection] = useState<StudioSection>("overview");
  const [scheduleView, setScheduleView] = useState<ScheduleViewMode>("list");
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [ideaFilter, setIdeaFilter] = useState<"unscheduled" | "scheduled" | "all">("unscheduled");

  const [monthKey, setMonthKey] = useState<string>("2026-12");
  const [selectedDate, setSelectedDate] = useState<string>("2026-12-26");
  const [monthsData, setMonthsData] = useState<Record<string, PlannerMonthData>>(cloneInitialMonths);
  const [schedule, setSchedule] = useState<ContentScheduleItem[]>(INITIAL_SCHEDULE);
  const [ideas, setIdeas] = useState<IdeaItem[]>(INITIAL_IDEAS);
  const [statusFilter, setStatusFilter] = useState<ContentStatus | "ALL">("ALL");

  const [showScanModal, setShowScanModal] = useState(false);
  const [showAiIdeaModal, setShowAiIdeaModal] = useState(false);
  const [showIdeaModal, setShowIdeaModal] = useState(false);
  const [statsModalState, setStatsModalState] = useState<{ open: boolean; tab: "stats" | "target" }>({
    open: false,
    tab: "stats",
  });
  const [scheduleModalState, setScheduleModalState] = useState<{
    open: boolean;
    editing: ContentScheduleItem | null;
    presetDate: string;
    sourceIdeaId?: string;
  }>({ open: false, editing: null, presetDate: "2026-12-26" });

  const monthData = getMonthDataSafe(monthsData, monthKey);
  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevMonthData = monthsData[prevMonthKey];
  const monthSchedule = schedule.filter((s) => s.date.startsWith(monthKey));

  const defaultModalPlatform: PlatformKey =
    activePlatform === "all" ? "instagram" : activePlatform;

  const changeMonth = (delta: number) => {
    triggerHaptic(8);
    const next = shiftMonthKey(monthKey, delta);
    setMonthKey(next);
    setSelectedDate(`${next}-01`);
  };

  const handleUpdateMetrics = (platform: PlatformKey, patch: Partial<PlatformNumericMetrics>) => {
    setMonthsData((prev) => {
      const base = getMonthDataSafe(prev, monthKey);
      return {
        ...prev,
        [monthKey]: {
          ...base,
          metrics: {
            ...base.metrics,
            [platform]: {
              ...base.metrics[platform],
              ...patch,
            },
          },
        },
      };
    });
    toast({
      title: `Statistik ${PLATFORM_META[platform].label} diperbarui`,
      description: getMonthLabel(monthKey),
    });
  };

  const handleUpdateTargets = (targets: MonthlyTargets) => {
    setMonthsData((prev) => {
      const base = getMonthDataSafe(prev, monthKey);
      return {
        ...prev,
        [monthKey]: {
          ...base,
          targets,
        },
      };
    });
    toast({
      title: "Target bulanan diperbarui",
      description: getMonthLabel(monthKey),
    });
  };

  const handleSaveSchedule = (data: Omit<ContentScheduleItem, "id">, editId?: string) => {
    if (editId) {
      setSchedule((prev) =>
        prev.map((item) => (item.id === editId ? { ...data, id: editId } : item))
      );
      toast({ title: "Konten diperbarui" });
    } else {
      const newId = `sch-${Date.now()}`;
      const newItem: ContentScheduleItem = { ...data, id: newId };
      setSchedule((prev) => [newItem, ...prev]);

      // Jika berasal dari Bank Ide, tandai otomatis ide tersebut sudah dijadwalkan
      if (scheduleModalState.sourceIdeaId) {
        const srcId = scheduleModalState.sourceIdeaId;
        setIdeas((prev) =>
          prev.map((it) =>
            it.id === srcId
              ? { ...it, scheduledItemId: newId, scheduledDate: data.date }
              : it
          )
        );
      }
      toast({ title: "Konten ditambahkan ke Jadwal" });
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      setMonthKey(data.date.slice(0, 7));
      setSelectedDate(data.date);
    }
  };

  const handleChangeStatus = (id: string, status: ContentStatus) => {
    triggerHaptic(10);
    const target = schedule.find((s) => s.id === id);
    setSchedule((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    // Saat status diubah ke TAYANG tapi views belum diisi, buka modal agar user langsung isi Views Aktual
    if (status === "TAYANG" && target && !target.views) {
      setScheduleModalState({
        open: true,
        editing: { ...target, status: "TAYANG" },
        presetDate: target.date,
      });
      toast({
        title: "Status jadi TAYANG",
        description: "Isi Views Aktual agar masuk ke Konten Performa Terbaik.",
      });
    }
  };

  const handleDeleteSchedule = (id: string) => {
    triggerHaptic(10);
    setSchedule((prev) => prev.filter((item) => item.id !== id));
    // Jika ada ide yang mengarah ke jadwal ini, kembalikan statusnya jadi Belum Dijadwalkan
    setIdeas((prev) =>
      prev.map((it) =>
        it.scheduledItemId === id
          ? { ...it, scheduledItemId: undefined, scheduledDate: undefined }
          : it
      )
    );
    toast({ title: "Konten dihapus" });
  };

  const handleCopyCaption = (text: string) => {
    triggerHaptic(10);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    toast({ title: "Caption disalin" });
  };

  const handleAddIdea = (idea: Omit<IdeaItem, "id">) => {
    setIdeas((prev) => [{ ...idea, id: `id-${Date.now()}` }, ...prev]);
    setIdeaFilter("unscheduled");
    toast({ title: "Ide tersimpan di Bank Ide" });
  };

  const handleDeleteIdea = (id: string) => {
    triggerHaptic(10);
    setIdeas((prev) => prev.filter((it) => it.id !== id));
    toast({ title: "Ide dihapus" });
  };

  const handlePromoteIdea = (idea: IdeaItem) => {
    triggerHaptic(12);
    setScheduleModalState({
      open: true,
      editing: {
        id: "",
        platform: idea.platform,
        title: idea.title,
        format: PLATFORM_FORMATS[idea.platform][0],
        date: selectedDate,
        status: "IDE",
        caption: idea.caption,
      },
      presetDate: selectedDate,
      sourceIdeaId: idea.id,
    });
  };

  const handleScheduleAiIdea = (idea: Omit<IdeaItem, "id">) => {
    const newIdeaId = `id-${Date.now()}`;
    setIdeas((prev) => [{ ...idea, id: newIdeaId }, ...prev]);
    setScheduleModalState({
      open: true,
      editing: {
        id: "",
        platform: idea.platform,
        title: idea.title,
        format: PLATFORM_FORMATS[idea.platform][0],
        date: selectedDate,
        status: "IDE",
        caption: idea.caption,
      },
      presetDate: selectedDate,
      sourceIdeaId: newIdeaId,
    });
  };

  const handleJumpToScheduled = (idea: IdeaItem) => {
    triggerHaptic(10);
    if (idea.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(idea.scheduledDate)) {
      setMonthKey(idea.scheduledDate.slice(0, 7));
      setSelectedDate(idea.scheduledDate);
    }
    setActiveSection("schedule");
    setScheduleView("calendar");
  };

  const handleCopyRecap = () => {
    triggerHaptic(12);
    const text = buildWaRecapText(
      activePlatform,
      getMonthLabel(monthKey),
      monthData,
      monthSchedule
    );
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    toast({
      title:
        activePlatform === "all"
          ? "Rekap WA (Semua Platform) disalin"
          : `Rekap WA ${PLATFORM_META[activePlatform].label} disalin`,
    });
  };

  const handleResetDemo = () => {
    triggerHaptic(14);
    setMonthsData(cloneInitialMonths());
    setSchedule(INITIAL_SCHEDULE);
    setIdeas(INITIAL_IDEAS);
    setStatusFilter("ALL");
    setIdeaFilter("unscheduled");
    setMonthKey("2026-12");
    setSelectedDate("2026-12-26");
    toast({ title: "Data contoh direset" });
  };

  const handleBackToTanabrew = () => {
    triggerHaptic(10);
    navigate("/tools");
  };

  const openNewSchedule = (presetDate?: string) => {
    setScheduleModalState({
      open: true,
      editing: null,
      presetDate: presetDate || selectedDate,
      sourceIdeaId: undefined,
    });
  };

  const openEditSchedule = (item: ContentScheduleItem) => {
    setScheduleModalState({
      open: true,
      editing: item,
      presetDate: item.date,
      sourceIdeaId: undefined,
    });
  };

  return (
    <div className="nb-scope nb-enter relative w-full overflow-x-hidden" data-theme="neobrutalism">
      <ContentPlannerDesktop
        activePlatform={activePlatform}
        onSelectPlatform={setActivePlatform}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        scheduleView={scheduleView}
        onScheduleViewChange={setScheduleView}
        showAllMonths={showAllMonths}
        onToggleShowAllMonths={setShowAllMonths}
        ideaFilter={ideaFilter}
        onIdeaFilterChange={setIdeaFilter}
        monthKey={monthKey}
        monthData={monthData}
        prevMonthData={prevMonthData}
        onPrevMonth={() => changeMonth(-1)}
        onNextMonth={() => changeMonth(1)}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        monthSchedule={monthSchedule}
        allSchedule={schedule}
        ideas={ideas}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        onChangeStatus={handleChangeStatus}
        onEditSchedule={openEditSchedule}
        onDeleteSchedule={handleDeleteSchedule}
        onOpenNewSchedule={openNewSchedule}
        onCopyCaption={handleCopyCaption}
        onPromoteIdea={handlePromoteIdea}
        onJumpToScheduled={handleJumpToScheduled}
        onDeleteIdea={handleDeleteIdea}
        onOpenNewIdea={() => setShowIdeaModal(true)}
        onOpenAiIdea={() => setShowAiIdeaModal(true)}
        onCopyRecap={handleCopyRecap}
        onOpenScan={() => setShowScanModal(true)}
        onOpenStats={() => setStatsModalState({ open: true, tab: "stats" })}
        onOpenTargets={() => setStatsModalState({ open: true, tab: "target" })}
        onResetDemo={handleResetDemo}
        onBackToTanabrew={handleBackToTanabrew}
      />

      <ContentPlannerMobile
        activePlatform={activePlatform}
        onSelectPlatform={setActivePlatform}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        scheduleView={scheduleView}
        onScheduleViewChange={setScheduleView}
        showAllMonths={showAllMonths}
        onToggleShowAllMonths={setShowAllMonths}
        ideaFilter={ideaFilter}
        onIdeaFilterChange={setIdeaFilter}
        monthKey={monthKey}
        monthData={monthData}
        prevMonthData={prevMonthData}
        onPrevMonth={() => changeMonth(-1)}
        onNextMonth={() => changeMonth(1)}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        monthSchedule={monthSchedule}
        allSchedule={schedule}
        ideas={ideas}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        onChangeStatus={handleChangeStatus}
        onEditSchedule={openEditSchedule}
        onDeleteSchedule={handleDeleteSchedule}
        onOpenNewSchedule={openNewSchedule}
        onCopyCaption={handleCopyCaption}
        onPromoteIdea={handlePromoteIdea}
        onJumpToScheduled={handleJumpToScheduled}
        onDeleteIdea={handleDeleteIdea}
        onOpenNewIdea={() => setShowIdeaModal(true)}
        onOpenAiIdea={() => setShowAiIdeaModal(true)}
        onCopyRecap={handleCopyRecap}
        onOpenScan={() => setShowScanModal(true)}
        onOpenStats={() => setStatsModalState({ open: true, tab: "stats" })}
        onOpenTargets={() => setStatsModalState({ open: true, tab: "target" })}
        onBackToTanabrew={handleBackToTanabrew}
      />

      {/* Modals */}
      <ScanScreenshotModal
        open={showScanModal}
        onClose={() => setShowScanModal(false)}
        defaultPlatform={defaultModalPlatform}
        onApplyMetrics={handleUpdateMetrics}
      />

      <AiIdeaModal
        open={showAiIdeaModal}
        onClose={() => setShowAiIdeaModal(false)}
        defaultPlatform={defaultModalPlatform}
        onSaveIdea={handleAddIdea}
        onScheduleIdea={handleScheduleAiIdea}
      />

      <InputDataModal
        open={statsModalState.open}
        initialTab={statsModalState.tab}
        onClose={() => setStatsModalState((s) => ({ ...s, open: false }))}
        defaultPlatform={defaultModalPlatform}
        monthLabel={getMonthLabel(monthKey)}
        currentMetrics={monthData.metrics}
        currentTargets={monthData.targets}
        onUpdateMetrics={handleUpdateMetrics}
        onUpdateTargets={handleUpdateTargets}
      />

      <ScheduleModal
        open={scheduleModalState.open}
        onClose={() =>
          setScheduleModalState((s) => ({
            ...s,
            open: false,
            editing: null,
            sourceIdeaId: undefined,
          }))
        }
        defaultPlatform={defaultModalPlatform}
        defaultDate={scheduleModalState.presetDate}
        editingItem={scheduleModalState.editing}
        onSave={(data, editId) =>
          handleSaveSchedule(data, editId && editId.length > 0 ? editId : undefined)
        }
        onDelete={handleDeleteSchedule}
      />

      <IdeaModal
        open={showIdeaModal}
        onClose={() => setShowIdeaModal(false)}
        defaultPlatform={defaultModalPlatform}
        onSave={handleAddIdea}
      />

      {/* Watermark Portal Fixed */}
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
