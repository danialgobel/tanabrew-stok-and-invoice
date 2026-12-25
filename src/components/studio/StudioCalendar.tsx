import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  CONTENT_STATUS_ORDER,
  PLATFORM_META,
  type ContentPillar,
  type ContentStatus,
  type ContentVariant,
  type StudioContent,
  type StudioMember,
  type StudioPlatform,
} from "@/types/studio";
import { formatStudioDate } from "@/lib/studioService";
import { PlatformTag, StatusTag } from "./StudioBadges";
import type { MetaLivePost } from "./StudioMetaLiveCard";

interface StudioCalendarProps {
  contents: StudioContent[];
  variants: ContentVariant[];
  pillars: ContentPillar[];
  members: StudioMember[];
  metaPosts: MetaLivePost[];
  onOpenContent: (contentId: string) => void;
  onSelectMetaPost: (post: MetaLivePost) => void;
  onCreateContent: (presetDeadline: string) => void;
}

interface CalendarEntry {
  id: string;
  contentId?: string;
  metaPost?: MetaLivePost;
  title: string;
  date: string;
  time?: string;
  kind: "deadline" | "publish" | "ig_live";
  platform?: StudioPlatform;
  status: ContentStatus;
  pillarId: string;
  publisherName?: string;
  picUids: string[];
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export const StudioCalendar = ({
  contents,
  variants,
  pillars,
  members,
  metaPosts,
  onOpenContent,
  onSelectMetaPost,
  onCreateContent,
}: StudioCalendarProps) => {
  const [view, setView] = useState<"month" | "week" | "list">("month");
  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedIso, setSelectedIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | ContentStatus>("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterMember, setFilterMember] = useState("all");

  const entries = useMemo<CalendarEntry[]>(() => {
    const contentMap = new Map(contents.map((c) => [c.id, c]));
    const list: CalendarEntry[] = [];

    for (const c of contents) {
      if (c.productionDeadline) {
        list.push({
          id: `dl-${c.id}`,
          contentId: c.id,
          title: c.title,
          date: c.productionDeadline,
          kind: "deadline",
          status: c.status,
          pillarId: c.pillarId,
          picUids: [
            c.assignment.plannerUid,
            c.assignment.creatorUid,
            c.assignment.editorUid,
            c.assignment.publisherUid,
          ].filter(Boolean),
        });
      }
    }

    for (const v of variants) {
      if (v.publishingDate) {
        const parent = contentMap.get(v.contentId);
        list.push({
          id: `pub-${v.id}`,
          contentId: v.contentId,
          title: v.contentTitle,
          date: v.publishingDate,
          time: v.publishingTime,
          kind: "publish",
          platform: v.platform,
          status: v.status,
          pillarId: parent?.pillarId || "",
          publisherName: parent?.assignment.publisherName || "",
          picUids: parent
            ? [
                parent.assignment.plannerUid,
                parent.assignment.creatorUid,
                parent.assignment.editorUid,
                parent.assignment.publisherUid,
              ].filter(Boolean)
            : [],
        });
      }
    }

    for (const p of metaPosts) {
      if (p.recordedAt) {
        list.push({
          id: `ig-${p.id}`,
          metaPost: p,
          title: p.title,
          date: p.recordedAt,
          time: p.timestamp && p.timestamp.length >= 16 ? p.timestamp.slice(11, 16) : "",
          kind: "ig_live",
          platform: "instagram",
          status: "Tayang",
          pillarId: "",
          picUids: [],
        });
      }
    }

    return list.filter((e) => {
      if (filterPlatform !== "all" && e.platform !== filterPlatform) return false;
      if (filterStatus !== "all" && e.status !== filterStatus) return false;
      if (filterPillar !== "all" && e.pillarId !== filterPillar) return false;
      if (filterMember !== "all" && !e.picUids.includes(filterMember)) return false;
      return true;
    });
  }, [contents, variants, metaPosts, filterPlatform, filterStatus, filterPillar, filterMember]);

  const handleOpenEntry = (en: CalendarEntry) => {
    if (en.metaPost) {
      onSelectMetaPost(en.metaPost);
    } else if (en.contentId) {
      onOpenContent(en.contentId);
    }
  };

  const byDate = useMemo(() => {
    const map: Record<string, CalendarEntry[]> = {};
    for (const entry of entries) {
      if (!map[entry.date]) map[entry.date] = [];
      map[entry.date].push(entry);
    }
    return map;
  }, [entries]);

  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(anchor);

  const monthCells = useMemo(() => {
    const y = anchor.getFullYear();
    const m = anchor.getMonth();
    const first = new Date(y, m, 1);
    const total = new Date(y, m + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7;
    const cells: (string | null)[] = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= total; d++) {
      cells.push(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [anchor]);

  const weekCells = useMemo(() => {
    const base = new Date(anchor);
    const offset = (base.getDay() + 6) % 7;
    const monday = new Date(base);
    monday.setDate(base.getDate() - offset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, [anchor]);

  const shiftAnchor = (dir: number) => {
    setAnchor((prev) => {
      const next = new Date(prev);
      if (view === "week") {
        next.setDate(prev.getDate() + dir * 7);
      } else {
        next.setMonth(prev.getMonth() + dir);
      }
      return next;
    });
  };

  const selectedEntries = byDate[selectedIso] || [];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="ts-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftAnchor(-1)}
              aria-label="Sebelumnya"
              className="ts-btn h-9 w-9 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <span className="ts-tag bg-[#F6D658] py-2 px-3 text-xs">{monthLabel}</span>
            <button
              type="button"
              onClick={() => shiftAnchor(1)}
              aria-label="Berikutnya"
              className="ts-btn h-9 w-9 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5">
            {(
              [
                { id: "month", label: "Bulan" },
                { id: "week", label: "Minggu" },
                { id: "list", label: "Daftar" },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className="ts-btn h-9 px-3 text-xs cursor-pointer"
                style={
                  view === v.id
                    ? { backgroundColor: "#0B4F19", color: "#F6F3EB" }
                    : { backgroundColor: "#FFFFFF", color: "#161614" }
                }
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <select aria-label="Filter platform kalender" className="ts-input" value={filterPlatform} onChange={(e) => setFilterPlatform(e.target.value as "all" | StudioPlatform)}>
            <option value="all">Semua Platform</option>
            {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((p) => (
              <option key={p} value={p}>{PLATFORM_META[p].label}</option>
            ))}
          </select>
          <select aria-label="Filter status kalender" className="ts-input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as "all" | ContentStatus)}>
            <option value="all">Semua Status</option>
            {CONTENT_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Filter pilar kalender" className="ts-input" value={filterPillar} onChange={(e) => setFilterPillar(e.target.value)}>
            <option value="all">Semua Pilar</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select aria-label="Filter PIC kalender" className="ts-input" value={filterMember} onChange={(e) => setFilterMember(e.target.value)}>
            <option value="all">Semua Anggota</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>{m.name}</option>
            ))}
          </select>
        </div>

        {/* Legenda pembeda Deadline vs Rencana vs IG Live */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#42423D]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 border border-[#161614] bg-[#F3C1C1] inline-block" />
            Batas Produksi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 border border-[#161614] bg-[#F6D658] inline-block" />
            Jadwal Rencana
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 border border-[#161614] bg-[#C8E6C3] inline-block" />
            IG Sudah Tayang
          </span>
        </div>
      </div>

      {/* MONTH VIEW */}
      {view === "month" && (
        <div className="ts-card p-3 sm:p-4 bg-[#FFFFFF]">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-center text-[10px] sm:text-xs font-black uppercase text-[#52524C]">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((iso, i) => {
              if (!iso) {
                return <div key={`e-${i}`} className="min-h-[52px] sm:min-h-[84px] bg-[#F6F3EB]/50 rounded-[3px]" />;
              }
              const items = byDate[iso] || [];
              const day = Number(iso.slice(8, 10));
              const active = iso === selectedIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedIso(iso)}
                  className={`min-h-[52px] sm:min-h-[84px] p-1 sm:p-1.5 border-2 border-[#161614] rounded-[3px] flex flex-col items-start text-left cursor-pointer ${
                    active ? "bg-[#F6D658]" : items.length > 0 ? "bg-[#FBF9F4]" : "bg-[#FFFFFF]"
                  }`}
                >
                  <span className="text-[11px] font-black">{day}</span>
                  <div className="mt-1 w-full space-y-0.5 hidden sm:block">
                    {items.slice(0, 2).map((en) => (
                      <div
                        key={en.id}
                        className="truncate text-[9px] font-black px-1 py-0.5 border border-[#161614] rounded-[2px]"
                        style={{
                          backgroundColor:
                            en.kind === "deadline"
                              ? "#F3C1C1"
                              : en.kind === "ig_live"
                                ? "#C8E6C3"
                                : "#F6D658",
                        }}
                      >
                        {en.kind === "deadline" ? "DL: " : en.kind === "ig_live" ? "IG: " : ""}
                        {en.title}
                      </div>
                    ))}
                    {items.length > 2 && (
                      <span className="text-[9px] font-black text-[#52524C]">+{items.length - 2}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-0.5 mt-1 sm:hidden">
                    {items.slice(0, 3).map((en) => (
                      <span
                        key={en.id}
                        className="h-2 w-2 rounded-full border border-[#161614]"
                        style={{
                          backgroundColor:
                            en.kind === "deadline"
                              ? "#F3C1C1"
                              : en.kind === "ig_live"
                                ? "#C8E6C3"
                                : "#F6D658",
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2.5">
          {weekCells.map((iso, idx) => {
            const items = byDate[iso] || [];
            return (
              <div key={iso} className="ts-card-flat p-2.5 bg-[#FFFFFF] space-y-2 min-h-[140px]">
                <div className="border-b-2 border-[#161614] pb-1 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase">{WEEKDAYS[idx]}</span>
                  <span className="text-xs font-black">{Number(iso.slice(8, 10))}</span>
                </div>
                {items.length === 0 ? (
                  <p className="text-[10px] font-semibold text-[#5C5C54]">Kosong</p>
                ) : (
                  items.map((en) => (
                    <button
                      key={en.id}
                      type="button"
                      onClick={() => handleOpenEntry(en)}
                      className="w-full p-1.5 border border-[#161614] rounded-[3px] text-left cursor-pointer"
                      style={{
                        backgroundColor:
                          en.kind === "deadline"
                            ? "#F3C1C1"
                            : en.kind === "ig_live"
                              ? "#C8E6C3"
                              : "#F6D658",
                      }}
                    >
                      <p className="text-[9px] font-black uppercase">
                        {en.kind === "deadline"
                          ? "Batas Produksi"
                          : en.kind === "ig_live"
                            ? "IG Tayang"
                            : en.time || "Rencana"}
                      </p>
                      <p className="text-[11px] font-black truncate">{en.title}</p>
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* LIST VIEW */}
      {view === "list" && (
        <div className="ts-card p-4 space-y-2">
          {entries.length === 0 ? (
            <p className="text-xs font-semibold text-[#52524C] py-4 text-center">
              Belum ada jadwal atau batas produksi yang cocok dengan filter.
            </p>
          ) : (
            entries
              .slice()
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((en) => (
                <button
                  key={en.id}
                  type="button"
                  onClick={() => handleOpenEntry(en)}
                  className="ts-card-flat w-full p-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[#FBF9F4] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className="ts-tag"
                        style={{
                          backgroundColor:
                            en.kind === "deadline"
                              ? "#F3C1C1"
                              : en.kind === "ig_live"
                                ? "#C8E6C3"
                                : "#F6D658",
                        }}
                      >
                        {en.kind === "deadline"
                          ? "Batas Produksi"
                          : en.kind === "ig_live"
                            ? "IG Tayang"
                            : "Rencana"}
                      </span>
                      {en.platform && <PlatformTag platform={en.platform} compact />}
                      <StatusTag status={en.status} />
                    </div>
                    <p className="text-sm font-black truncate">{en.title}</p>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <p className="font-black tabular-nums">{formatStudioDate(en.date)}</p>
                    <p className="text-[11px] font-semibold text-[#52524C]">
                      {en.time || en.publisherName || "-"}
                    </p>
                  </div>
                </button>
              ))
          )}
        </div>
      )}

      {/* Detail Tanggal Terpilih (untuk Month View) */}
      {view === "month" && (
        <div className="ts-card p-4 bg-[#FBF9F4] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#161614]">
              Agenda {formatStudioDate(selectedIso)}
            </h3>
            <button
              type="button"
              onClick={() => onCreateContent(selectedIso)}
              className="ts-btn ts-btn-primary h-9 px-3 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Tambah di Tanggal Ini</span>
            </button>
          </div>
          {selectedEntries.length === 0 ? (
            <p className="text-xs font-semibold text-[#52524C]">Belum ada agenda di tanggal ini.</p>
          ) : (
            <div className="space-y-2">
              {selectedEntries.map((en) => (
                <button
                  key={en.id}
                  type="button"
                  onClick={() => handleOpenEntry(en)}
                  className="ts-card-flat w-full p-3 flex items-center justify-between gap-2 text-left bg-[#FFFFFF] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5 mb-1">
                      <span
                        className="ts-tag"
                        style={{
                          backgroundColor:
                            en.kind === "deadline"
                              ? "#F3C1C1"
                              : en.kind === "ig_live"
                                ? "#C8E6C3"
                                : "#F6D658",
                        }}
                      >
                        {en.kind === "deadline"
                          ? "Batas Produksi"
                          : en.kind === "ig_live"
                            ? "IG Tayang"
                            : "Rencana"}
                      </span>
                      {en.platform && <PlatformTag platform={en.platform} compact />}
                      <StatusTag status={en.status} />
                    </div>
                    <p className="text-sm font-black truncate">{en.title}</p>
                  </div>
                  <span className="text-xs font-bold text-[#52524C] shrink-0">
                    {en.time || "-"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
