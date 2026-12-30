import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit2,
  Lightbulb,
  List,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  IDEA_PLANNER_STATUS_ORDER,
  PLATFORM_META,
  normalizeIdeaPlannerStatus,
  type ContentPillar,
  type IdeaPlannerStatus,
  type StudioIdea,
  type StudioPlatform,
} from "@/types/studio";
import { formatStudioDate, formatStudioShortDate } from "@/lib/studioService";
import { PlatformTag, StudioPlatformIcon, ideaStatusColor } from "./StudioBadges";
import { SearchExpand, TabPillGlide } from "./StudioMotion";
import { triggerHaptic } from "@/lib/haptics";

interface StudioIdeaBankProps {
  ideas: StudioIdea[];
  pillars: ContentPillar[];
  currentUser: { uid: string; name: string };
  initialStatusFilter?: "all" | IdeaPlannerStatus;
  initialSelectedDate?: string;
  onCreateIdea: (data: Omit<StudioIdea, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  onUpdateIdea: (id: string, patch: Partial<StudioIdea>) => Promise<void>;
  onDeleteIdea: (idea: StudioIdea) => Promise<void>;
  onOpenAiIdea: () => void;
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const PLATFORMS: StudioPlatform[] = ["instagram", "tiktok", "threads", "facebook"];

const toLocalIso = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const parseIsoToLocalDate = (iso: string): Date => {
  const parts = iso.split("-").map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
};

const formatMonthTitle = (d: Date): string =>
  new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(d);

const buildMonthGrid = (anchor: Date): { date: Date; iso: string; inMonth: boolean }[] => {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const firstDay = new Date(year, month, 1);
  // Senin = 0 ... Minggu = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const startDate = new Date(year, month, 1 - startOffset);

  const cells: { date: Date; iso: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    cells.push({
      date: cur,
      iso: toLocalIso(cur),
      inMonth: cur.getMonth() === month,
    });
  }
  return cells;
};

export const StudioIdeaBank = ({
  ideas,
  pillars,
  currentUser,
  initialStatusFilter = "all",
  initialSelectedDate = "",
  onCreateIdea,
  onUpdateIdea,
  onDeleteIdea,
  onOpenAiIdea,
}: StudioIdeaBankProps) => {
  const todayIso = useMemo(() => toLocalIso(new Date()), []);
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [anchor, setAnchor] = useState<Date>(() =>
    initialSelectedDate ? parseIsoToLocalDate(initialSelectedDate) : new Date()
  );
  const [selectedIso, setSelectedIso] = useState<string>(() => initialSelectedDate || todayIso);

  const [search, setSearch] = useState("");
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | IdeaPlannerStatus>(initialStatusFilter);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudioIdea | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StudioIdea | null>(null);

  // Form ringkas sesuai kebutuhan planner Bank Ide
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [platforms, setPlatforms] = useState<StudioPlatform[]>(["instagram"]);
  const [uploadDate, setUploadDate] = useState("");
  const [status, setStatus] = useState<IdeaPlannerStatus>("Plan");

  useEffect(() => {
    setFilterStatus(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (!initialSelectedDate) return;
    setSelectedIso(initialSelectedDate);
    setAnchor(parseIsoToLocalDate(initialSelectedDate));
    setViewMode("calendar");
  }, [initialSelectedDate]);

  useEffect(() => {
    if (!modalOpen && !confirmDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmDelete) setConfirmDelete(null);
      else if (modalOpen) setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, confirmDelete]);

  const counts = useMemo(() => {
    let plan = 0;
    let progres = 0;
    let upload = 0;
    for (const idea of ideas) {
      const s = normalizeIdeaPlannerStatus(idea.status);
      if (s === "Upload") upload += 1;
      else if (s === "Progres") progres += 1;
      else plan += 1;
    }
    return { total: ideas.length, plan, progres, upload };
  }, [ideas]);

  const hasActiveFilter =
    Boolean(search.trim()) || filterPlatform !== "all" || filterStatus !== "all";

  const resetFilters = () => {
    setSearch("");
    setFilterPlatform("all");
    setFilterStatus("all");
  };

  const filteredIdeas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ideas
      .filter((idea) => {
        const normStatus = normalizeIdeaPlannerStatus(idea.status);
        if (filterStatus !== "all" && normStatus !== filterStatus) return false;
        if (filterPlatform !== "all" && !idea.platforms.includes(filterPlatform)) return false;
        if (q && !`${idea.title} ${idea.description} ${idea.mainIdea}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Urutkan yang punya tanggal upload terdekat, lalu terbaru
        const da = a.uploadDate || "";
        const db = b.uploadDate || "";
        if (da && db && da !== db) return da.localeCompare(db);
        if (da && !db) return -1;
        if (!da && db) return 1;
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        return tb - ta;
      });
  }, [ideas, search, filterPlatform, filterStatus]);

  const ideasByDate = useMemo(() => {
    const map = new Map<string, StudioIdea[]>();
    for (const idea of filteredIdeas) {
      if (!idea.uploadDate) continue;
      const list = map.get(idea.uploadDate) || [];
      list.push(idea);
      map.set(idea.uploadDate, list);
    }
    return map;
  }, [filteredIdeas]);

  const unscheduledIdeas = useMemo(
    () => filteredIdeas.filter((i) => !i.uploadDate),
    [filteredIdeas]
  );

  const selectedDayIdeas = useMemo(
    () => ideasByDate.get(selectedIso) || [],
    [ideasByDate, selectedIso]
  );

  const monthCells = useMemo(() => buildMonthGrid(anchor), [anchor]);

  const openNew = (presetDate = "") => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setPlatforms(["instagram"]);
    setUploadDate(presetDate || selectedIso || todayIso);
    setStatus("Plan");
    setModalOpen(true);
  };

  const openEdit = (idea: StudioIdea) => {
    setEditing(idea);
    setTitle(idea.title);
    setDescription(idea.description || idea.mainIdea || "");
    setPlatforms(idea.platforms && idea.platforms.length > 0 ? idea.platforms : ["instagram"]);
    setUploadDate(idea.uploadDate || "");
    setStatus(normalizeIdeaPlannerStatus(idea.status));
    setModalOpen(true);
  };

  const togglePlatform = (pid: StudioPlatform) => {
    setPlatforms((prev) =>
      prev.includes(pid)
        ? prev.length > 1
          ? prev.filter((x) => x !== pid)
          : prev
        : [...prev, pid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const cleanDate = uploadDate.trim();
      const defaultPillar = pillars.find((p) => !p.archived) || pillars[0];
      if (editing) {
        await onUpdateIdea(editing.id, {
          title: title.trim(),
          description: description.trim(),
          mainIdea: description.trim(),
          platforms,
          uploadDate: cleanDate,
          status,
        });
      } else {
        await onCreateIdea({
          title: title.trim(),
          description: description.trim(),
          mainIdea: description.trim(),
          uploadDate: cleanDate,
          pillarId: defaultPillar?.id || "",
          pillarName: defaultPillar?.name || "Umum",
          priority: "Sedang",
          status,
          platforms,
          formats: [],
          referenceLinks: [],
          proposedByUid: currentUser.uid,
          proposedByName: currentUser.name,
          createdBy: currentUser.name,
          updatedBy: currentUser.name,
        });
      }
      if (cleanDate) {
        setSelectedIso(cleanDate);
        setAnchor(parseIsoToLocalDate(cleanDate));
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (idea: StudioIdea, nextStatus: IdeaPlannerStatus) => {
    triggerHaptic(10);
    setUpdatingStatusId(idea.id);
    try {
      await onUpdateIdea(idea.id, { status: nextStatus });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleQuickAssignDate = async (idea: StudioIdea, dateIso: string) => {
    triggerHaptic(10);
    setUpdatingStatusId(idea.id);
    try {
      await onUpdateIdea(idea.id, { uploadDate: dateIso });
      setSelectedIso(dateIso);
      setAnchor(parseIsoToLocalDate(dateIso));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleCopyIdea = async (idea: StudioIdea) => {
    const platNames = idea.platforms.map((p) => PLATFORM_META[p]?.label || p).join(", ");
    const text = [
      `Narasi: ${idea.title}`,
      `Platform: ${platNames}`,
      idea.uploadDate ? `Tanggal Upload: ${formatStudioDate(idea.uploadDate)}` : "",
      idea.description ? `\nDeskripsi:\n${idea.description}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(10);
      setCopiedId(idea.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === idea.id ? null : prev)), 1800);
    } catch {
      // Fallback diam jika clipboard diblokir browser
    }
  };

  const renderIdeaCard = (idea: StudioIdea, showAssignToSelected = false) => {
    const normStatus = normalizeIdeaPlannerStatus(idea.status);
    const statusBg = ideaStatusColor(normStatus);
    const busy = updatingStatusId === idea.id;
    const desc = idea.description || idea.mainIdea || "";

    return (
      <article
        key={idea.id}
        className="ts-card-soft p-3.5 space-y-2.5 bg-[#FFFFFF]"
      >
        {/* Header: Platform + Dropdown Status 1-Klik */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(idea.platforms || ["instagram"]).map((p) => (
              <PlatformTag key={p} platform={p} compact />
            ))}
            {idea.uploadDate && (
              <span className="ts-tag bg-[#F6F3EB] text-[#161614] text-[10px]">
                <CalendarIcon size={10} aria-hidden="true" />
                <span>{formatStudioShortDate(idea.uploadDate)}</span>
              </span>
            )}
          </div>

          <select
            aria-label={`Ubah status ${idea.title}`}
            value={normStatus}
            disabled={busy}
            onChange={(e) =>
              void handleQuickStatusChange(idea, e.target.value as IdeaPlannerStatus)
            }
            style={{ backgroundColor: statusBg }}
            className="h-8 rounded-[4px] border-2 border-[#161614] px-2 text-[11px] font-black text-[#161614] cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0B4F19]"
          >
            {IDEA_PLANNER_STATUS_ORDER.map((st) => (
              <option key={st} value={st} className="bg-white text-[#161614]">
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Narasi & Deskripsi */}
        <div className="space-y-1">
          <h4 className="text-sm font-black text-[#161614] leading-snug break-words">
            {idea.title}
          </h4>
          {desc && (
            <p className="text-xs text-[#42423D] whitespace-pre-line leading-relaxed break-words">
              {desc}
            </p>
          )}
        </div>

        {/* Footer Aksi Ringkas */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#161614]/15">
          {showAssignToSelected ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickAssignDate(idea, selectedIso)}
              className="ts-btn bg-[#F6D658] min-h-[34px] px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              <CalendarIcon size={12} aria-hidden="true" />
              <span>Taruh di {formatStudioShortDate(selectedIso)}</span>
            </button>
          ) : (
            <span className="text-[10.5px] font-semibold text-[#52524C] truncate">
              {idea.proposedByName || idea.createdBy || "Tim"}
            </span>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleCopyIdea(idea)}
              className="ts-btn bg-[#F6F3EB] min-h-[34px] px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer"
              title="Salin narasi & deskripsi"
            >
              {copiedId === idea.id ? (
                <>
                  <Check size={12} aria-hidden="true" />
                  <span>Disalin</span>
                </>
              ) : (
                <>
                  <Copy size={12} aria-hidden="true" />
                  <span>Salin</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => openEdit(idea)}
              aria-label={`Edit ${idea.title}`}
              className="ts-btn bg-[#FFFFFF] h-[34px] w-[34px] inline-flex items-center justify-center cursor-pointer"
              title="Edit ide & tanggal"
            >
              <Edit2 size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(idea)}
              aria-label={`Hapus ${idea.title}`}
              className="ts-btn bg-[#F3C1C1] h-[34px] w-[34px] inline-flex items-center justify-center cursor-pointer"
              title="Hapus ide"
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Ringkasan Status Cepat (klik untuk filter) */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { id: "all" as const, label: "Total", value: counts.total, bg: "#FFFFFF", text: "#161614" },
          { id: "Plan" as const, label: "Plan", value: counts.plan, bg: "#F6D658", text: "#161614" },
          { id: "Progres" as const, label: "Progres", value: counts.progres, bg: "#A5E8F5", text: "#161614" },
          { id: "Upload" as const, label: "Upload", value: counts.upload, bg: "#0B4F19", text: "#F6F3EB" },
        ].map((card) => {
          const active = filterStatus === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setFilterStatus(card.id);
              }}
              style={{ backgroundColor: card.bg, color: card.text }}
              className={`ts-card p-2.5 text-left cursor-pointer transition-transform ${
                active ? "ring-2 ring-offset-2 ring-[#161614]" : "opacity-90 hover:opacity-100"
              }`}
            >
              <p className="text-[11px] font-black opacity-90 truncate">{card.label}</p>
              <p className="text-lg sm:text-xl font-black tabular-nums leading-none mt-1">
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Toolbar: Switch Kalender/Daftar, Aksi Tambah & Filter */}
      <div className="ts-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabPillGlide
            size="sm"
            ariaLabel="Pilih tampilan Bank Ide: Kalender Planner atau Semua Daftar"
            value={viewMode}
            onChange={(next) => setViewMode(next)}
            activeBg="#0B4F19"
            activeText="#F6F3EB"
            options={[
              {
                id: "calendar" as const,
                label: "Kalender Planner",
                icon: <CalendarIcon size={13} aria-hidden="true" />,
              },
              {
                id: "list" as const,
                label: `Semua Daftar (${filteredIdeas.length})`,
                icon: <List size={13} aria-hidden="true" />,
              },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAiIdea}
              className="ts-btn min-h-[42px] px-3 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lightbulb size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Bantu Ide AI</span>
            </button>
            <button
              type="button"
              onClick={() => openNew(selectedIso)}
              className="ts-btn ts-btn-primary min-h-[42px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Tambah Ide</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchExpand
            value={search}
            onChange={setSearch}
            placeholder="Cari narasi atau deskripsi..."
            className="shrink-0"
          />
          <select
            aria-label="Filter platform"
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value as "all" | StudioPlatform)}
            className="ts-input !w-auto !min-h-[40px] text-xs"
          >
            <option value="all">Semua Platform</option>
            {PLATFORMS.map((pid) => (
              <option key={pid} value={pid}>
                {PLATFORM_META[pid].label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as "all" | IdeaPlannerStatus)}
            className="ts-input !w-auto !min-h-[40px] text-xs"
          >
            <option value="all">Semua Status</option>
            {IDEA_PLANNER_STATUS_ORDER.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="ts-btn bg-[#F6F3EB] min-h-[40px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* MODE 1: KALENDER PLANNER KHUSUS BANK IDE */}
      {viewMode === "calendar" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Kiri: Grid Kalender Bulanan */}
          <section className="lg:col-span-7 ts-card p-3.5 sm:p-4 space-y-3" aria-label="Kalender Planner Bank Ide">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setAnchor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                  }
                  aria-label="Bulan sebelumnya"
                  className="ts-btn bg-[#FFFFFF] h-9 w-9 inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <h3 className="text-sm sm:text-base font-black text-[#161614] capitalize min-w-[140px] text-center">
                  {formatMonthTitle(anchor)}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setAnchor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                  }
                  aria-label="Bulan berikutnya"
                  className="ts-btn bg-[#FFFFFF] h-9 w-9 inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setAnchor(now);
                  setSelectedIso(todayIso);
                }}
                className="ts-btn bg-[#F6F3EB] min-h-[36px] px-3 text-xs cursor-pointer"
              >
                Hari Ini
              </button>
            </div>

            {/* Legenda Status */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#161614]">
              {IDEA_PLANNER_STATUS_ORDER.map((st) => (
                <span key={st} className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-3 w-3 rounded-[2px] border border-[#161614]"
                    style={{ backgroundColor: ideaStatusColor(st) }}
                    aria-hidden="true"
                  />
                  <span>{st}</span>
                </span>
              ))}
            </div>

            {/* Header Hari */}
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-black text-[#52524C]">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            {/* Sel Tanggal */}
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell) => {
                const dayIdeas = ideasByDate.get(cell.iso) || [];
                const isSelected = cell.iso === selectedIso;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setSelectedIso(cell.iso);
                    }}
                    className={`min-h-[60px] sm:min-h-[82px] rounded-[4px] border-2 p-1 sm:p-1.5 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#0B4F19] bg-[#E8F3E5] shadow-[2px_2px_0px_#0B4F19]"
                        : isToday
                          ? "border-[#161614] bg-[#FEF8DC]"
                          : cell.inMonth
                            ? "border-[#161614]/25 bg-[#FFFFFF] hover:border-[#161614]"
                            : "border-transparent bg-[#F6F3EB]/60 opacity-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-0.5 w-full">
                      <span
                        className={`text-[11px] sm:text-xs font-black tabular-nums leading-none ${
                          isSelected || isToday ? "text-[#0B4F19]" : "text-[#161614]"
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                      {dayIdeas.length > 0 && (
                        <span className="text-[9px] font-black px-1 rounded bg-[#161614] text-[#F6F3EB] tabular-nums">
                          {dayIdeas.length}
                        </span>
                      )}
                    </div>

                    {/* Desktop: chip narasi singkat; Mobile: titik warna status */}
                    {dayIdeas.length > 0 && (
                      <>
                        <div className="hidden sm:flex flex-col gap-0.5 mt-1 w-full overflow-hidden">
                          {dayIdeas.slice(0, 2).map((item) => {
                            const st = normalizeIdeaPlannerStatus(item.status);
                            return (
                              <span
                                key={item.id}
                                style={{ backgroundColor: ideaStatusColor(st) }}
                                className="block w-full truncate rounded-[2px] border border-[#161614] px-1 py-0.5 text-[9.5px] font-extrabold text-[#161614] leading-tight"
                                title={`${st}: ${item.title}`}
                              >
                                {item.title}
                              </span>
                            );
                          })}
                          {dayIdeas.length > 2 && (
                            <span className="text-[9px] font-black text-[#0B4F19]">
                              +{dayIdeas.length - 2} lagi
                            </span>
                          )}
                        </div>
                        <div className="flex sm:hidden flex-wrap gap-0.5 mt-1">
                          {dayIdeas.slice(0, 4).map((item) => (
                            <span
                              key={item.id}
                              style={{
                                backgroundColor: ideaStatusColor(
                                  normalizeIdeaPlannerStatus(item.status)
                                ),
                              }}
                              className="h-2 w-2 rounded-full border border-[#161614]"
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Kanan: Panel Rencana Tanggal Terpilih + Ide Belum Dijadwalkan */}
          <div className="lg:col-span-5 space-y-4">
            <section className="ts-card p-4 space-y-3" aria-label="Rencana konten tanggal terpilih">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[#161614]/15">
                <div>
                  <p className="text-[10.5px] font-black uppercase tracking-wide text-[#52524C]">
                    Rencana Upload
                  </p>
                  <h3 className="text-sm sm:text-base font-black text-[#161614]">
                    {formatStudioDate(selectedIso)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => openNew(selectedIso)}
                  className="ts-btn ts-btn-primary min-h-[38px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>Tambah di Tanggal Ini</span>
                </button>
              </div>

              {selectedDayIdeas.length === 0 ? (
                <div className="ts-card-soft p-5 text-center space-y-1.5">
                  <p className="text-xs font-black text-[#161614]">
                    Belum ada rencana konten di tanggal ini.
                  </p>
                  <p className="text-[11px] text-[#52524C]">
                    Klik tombol &quot;Tambah di Tanggal Ini&quot; atau pilih ide dari daftar di bawah.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayIdeas.map((idea) => renderIdeaCard(idea, false))}
                </div>
              )}
            </section>

            {/* Ide yang belum diberi tanggal upload (termasuk hasil Bantu Ide AI) */}
            {unscheduledIdeas.length > 0 && (
              <section className="ts-card p-4 space-y-3 bg-[#FBF9F4]" aria-label="Ide belum dijadwalkan">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-[#161614]">
                      Belum Ada Tanggal Upload ({unscheduledIdeas.length})
                    </h3>
                    <p className="text-[11px] text-[#52524C]">
                      Taruh langsung ke tanggal yang sedang dipilih di kalender.
                    </p>
                  </div>
                </div>
                <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-0.5">
                  {unscheduledIdeas.map((idea) => renderIdeaCard(idea, true))}
                </div>
              </section>
            )}
          </div>
        </div>
      ) : (
        /* MODE 2: SEMUA DAFTAR IDE */
        <section className="space-y-3" aria-label="Semua daftar Bank Ide">
          {filteredIdeas.length === 0 ? (
            <div className="ts-card p-8 text-center space-y-2">
              <p className="text-sm font-black text-[#161614]">Belum ada ide yang cocok</p>
              <p className="text-xs text-[#52524C]">
                Tambahkan ide baru atau reset filter untuk melihat seluruh rencana konten.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredIdeas.map((idea) => renderIdeaCard(idea, !idea.uploadDate))}
            </div>
          )}
        </section>
      )}

      {/* Modal Tambah / Edit Ide Simpel */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => !saving && setModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={editing ? "Edit Rencana Konten" : "Tambah Rencana Konten"}
              className="ts-card w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#F6F3EB] p-4 sm:p-5 space-y-4 rounded-t-xl sm:rounded-[4px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#161614]">
                <h3 className="text-base font-black text-[#161614]">
                  {editing ? "Edit Rencana Konten" : "Tambah ke Kalender Bank Ide"}
                </h3>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup form"
                  className="ts-btn bg-[#FFFFFF] h-9 w-9 inline-flex items-center justify-center cursor-pointer"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-3.5">
                {/* 1. Narasi */}
                <div className="space-y-1">
                  <label htmlFor="idea-narasi" className="block text-xs font-black text-[#161614]">
                    Narasi Konten <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    id="idea-narasi"
                    type="text"
                    required
                    maxLength={200}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Beda metode proses kopi, beda juga rasanya..."
                    className="ts-input"
                  />
                </div>

                {/* 2. Platform yang akan di-upload */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-black text-[#161614]">
                    Platform yang Akan di-Upload
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {PLATFORMS.map((pid) => {
                      const active = platforms.includes(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => togglePlatform(pid)}
                          style={{
                            backgroundColor: active ? PLATFORM_META[pid].bg : "#FFFFFF",
                          }}
                          className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                            active ? "ring-2 ring-[#0B4F19]" : "opacity-75"
                          }`}
                        >
                          <StudioPlatformIcon platform={pid} size={14} />
                          <span>{PLATFORM_META[pid].label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Deskripsi Konten */}
                <div className="space-y-1">
                  <label htmlFor="idea-desc" className="block text-xs font-black text-[#161614]">
                    Deskripsi Konten
                  </label>
                  <textarea
                    id="idea-desc"
                    rows={4}
                    maxLength={3000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tulis poin isi konten, catatan pengambilan gambar, atau caption singkat..."
                    className="ts-input !min-h-[100px] py-2"
                  />
                </div>

                {/* 4. Tanggal Upload & 5. Dropdown Status (Plan / Progres / Upload) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="idea-date" className="block text-xs font-black text-[#161614]">
                      Tanggal Upload (Kalender)
                    </label>
                    <input
                      id="idea-date"
                      type="date"
                      value={uploadDate}
                      onChange={(e) => setUploadDate(e.target.value)}
                      className="ts-input"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="idea-status" className="block text-xs font-black text-[#161614]">
                      Status
                    </label>
                    <select
                      id="idea-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as IdeaPlannerStatus)}
                      style={{ backgroundColor: ideaStatusColor(status) }}
                      className="ts-input font-black"
                    >
                      {IDEA_PLANNER_STATUS_ORDER.map((st) => (
                        <option key={st} value={st} className="bg-white text-[#161614]">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t-2 border-[#161614]/15">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                    className="ts-btn bg-[#FFFFFF] min-h-[42px] px-4 text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !title.trim()}
                    className="ts-btn ts-btn-primary min-h-[42px] px-5 text-xs cursor-pointer disabled:opacity-50"
                  >
                    {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan ke Kalender"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal Konfirmasi Hapus */}
      {confirmDelete &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] bg-black/60 flex items-center justify-center p-4"
            onClick={() => setConfirmDelete(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Konfirmasi hapus ide"
              className="ts-card w-full max-w-sm bg-[#F6F3EB] p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-black text-[#161614]">Hapus ide ini?</h3>
              <p className="text-xs text-[#42423D] break-words">
                &quot;{confirmDelete.title}&quot; akan dihapus permanen dari Kalender Bank Ide.
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="ts-btn bg-[#FFFFFF] min-h-[40px] px-3.5 text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmDelete;
                    setConfirmDelete(null);
                    void onDeleteIdea(target);
                  }}
                  className="ts-btn bg-[#991B1B] text-[#FFFFFF] min-h-[40px] px-3.5 text-xs cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
