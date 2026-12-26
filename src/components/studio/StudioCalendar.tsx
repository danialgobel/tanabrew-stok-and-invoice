import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Lightbulb, Plus, RotateCcw } from "lucide-react";
import {
  CONTENT_STATUS_ORDER,
  DEFAULT_STUDIO_AI_BRAIN,
  PLATFORM_META,
  type ContentPillar,
  type ContentStatus,
  type ContentVariant,
  type StudioContent,
  type StudioIdea,
  type StudioMember,
  type StudioPlatform,
  type StudioPostNote,
  type StudioWeeklyTarget,
} from "@/types/studio";
import { calculateEngagementRate, formatStudioDate } from "@/lib/studioService";
import { computeWeeklyFunnelSummary } from "@/lib/studioStrategy";
import { PlatformTag, StatusTag } from "./StudioBadges";
import type { MetaLivePost } from "./StudioMetaLiveCard";
import { StudioWeeklyMeterStrip } from "./StudioWeeklyMeterStrip";
import { TabPillGlide } from "./StudioMotion";

interface StudioCalendarProps {
  contents: StudioContent[];
  variants: ContentVariant[];
  ideas?: StudioIdea[];
  pillars: ContentPillar[];
  members: StudioMember[];
  metaPosts: MetaLivePost[];
  threadsPosts: MetaLivePost[];
  tiktokPosts: MetaLivePost[];
  postNotes?: Record<string, StudioPostNote>;
  weeklyTarget?: StudioWeeklyTarget;
  onOpenContent: (contentId: string) => void;
  onSelectMetaPost: (post: MetaLivePost) => void;
  onCreateContent: (presetDeadline: string) => void;
  onScheduleIdea?: (idea: StudioIdea, dateIso: string) => Promise<void>;
}

interface CalendarEntry {
  id: string;
  contentId?: string;
  metaPost?: MetaLivePost;
  title: string;
  date: string;
  time?: string;
  kind: "deadline" | "publish" | "ig_live" | "threads_live" | "tiktok_live";
  platform?: StudioPlatform;
  status: ContentStatus;
  pillarId: string;
  publisherName?: string;
  picUids: string[];
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const WEEKDAYS_FULL = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

const fmtNum = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));
const fmtCompact = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}rb`;
  return String(Math.round(n));
};

const getPostMetricBadge = (post?: MetaLivePost): string => {
  if (!post) return "";
  const plat = post.platform || "instagram";
  const er = calculateEngagementRate({
    reach: plat === "instagram" ? post.reach : 0,
    views: post.views,
    likes: post.likes,
    comments: post.comments,
    shares: post.shares,
    saves: post.saves,
  });
  const base = post.views > 0 ? `${fmtNum(post.views)} views` : `${fmtNum(post.likes)} likes`;
  return er !== null ? `${base} · ER ${er}%` : base;
};

export const StudioCalendar = ({
  contents,
  variants,
  ideas = [],
  pillars,
  members,
  metaPosts,
  threadsPosts,
  tiktokPosts,
  postNotes = {},
  weeklyTarget = DEFAULT_STUDIO_AI_BRAIN.weeklyTarget,
  onOpenContent,
  onSelectMetaPost,
  onCreateContent,
  onScheduleIdea,
}: StudioCalendarProps) => {
  const [view, setView] = useState<"month" | "week" | "list">("month");
  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedIso, setSelectedIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [showIdeaPicker, setShowIdeaPicker] = useState(false);
  const [schedulingIdeaId, setSchedulingIdeaId] = useState<string | null>(null);
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | ContentStatus>("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterMember, setFilterMember] = useState("all");

  const hasActiveFilter =
    filterPlatform !== "all" ||
    filterStatus !== "all" ||
    filterPillar !== "all" ||
    filterMember !== "all";

  const resetFilters = () => {
    setFilterPlatform("all");
    setFilterStatus("all");
    setFilterPillar("all");
    setFilterMember("all");
  };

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
          metaPost: { ...p, platform: "instagram" },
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

    for (const p of threadsPosts) {
      if (p.recordedAt) {
        list.push({
          id: `th-${p.id}`,
          metaPost: { ...p, platform: "threads" },
          title: p.title,
          date: p.recordedAt,
          time: p.timestamp && p.timestamp.length >= 16 ? p.timestamp.slice(11, 16) : "",
          kind: "threads_live",
          platform: "threads",
          status: "Tayang",
          pillarId: "",
          picUids: [],
        });
      }
    }

    for (const p of tiktokPosts) {
      if (p.recordedAt) {
        list.push({
          id: `tt-${p.id}`,
          metaPost: { ...p, platform: "tiktok" },
          title: p.title,
          date: p.recordedAt,
          time: p.timestamp && p.timestamp.length >= 16 ? p.timestamp.slice(11, 16) : "",
          kind: "tiktok_live",
          platform: "tiktok",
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
  }, [contents, variants, metaPosts, threadsPosts, tiktokPosts, filterPlatform, filterStatus, filterPillar, filterMember]);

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
  const selectedDayLiveViews = useMemo(
    () => selectedEntries.reduce((sum, en) => sum + (en.metaPost?.views || 0), 0),
    [selectedEntries]
  );
  const schedulableIdeas = useMemo(
    () => ideas.filter((i) => !i.convertedContentId && i.status !== "Arsip"),
    [ideas]
  );

  // Hitung hari unggah terbaik otomatis dari rata-rata views IG + Threads + TikTok Live per hari
  const bestUploadDay = useMemo(() => {
    const allLive = [...metaPosts, ...threadsPosts, ...tiktokPosts];
    if (allLive.length < 2) return null;
    const buckets: { sum: number; count: number }[] = Array.from({ length: 7 }, () => ({
      sum: 0,
      count: 0,
    }));
    for (const p of allLive) {
      if (!p.recordedAt) continue;
      const d = new Date(`${p.recordedAt}T12:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const idx = (d.getDay() + 6) % 7;
      buckets[idx].sum += p.views > 0 ? p.views : p.likes;
      buckets[idx].count += 1;
    }
    let bestIdx = -1;
    let bestAvg = 0;
    buckets.forEach((b, idx) => {
      if (b.count > 0) {
        const avg = Math.round(b.sum / b.count);
        if (avg > bestAvg) {
          bestAvg = avg;
          bestIdx = idx;
        }
      }
    });
    return bestIdx >= 0 ? { idx: bestIdx, label: WEEKDAYS_FULL[bestIdx], avg: bestAvg } : null;
  }, [metaPosts, threadsPosts, tiktokPosts]);

  const entryBg = (kind: CalendarEntry["kind"]) =>
    kind === "deadline"
      ? "#F3C1C1"
      : kind === "ig_live"
        ? "#C8E6C3"
        : kind === "threads_live"
          ? "#D4C6FA"
          : kind === "tiktok_live"
            ? "#A5E8F5"
            : "#F6D658";

  const entryLabel = (en: CalendarEntry) =>
    en.kind === "deadline"
      ? "Batas Produksi"
      : en.kind === "ig_live"
        ? "IG Tayang"
        : en.kind === "threads_live"
          ? "Threads Tayang"
          : en.kind === "tiktok_live"
            ? "TikTok Tayang"
            : "Rencana";

  // Konten produksi yang belum punya tanggal produksi maupun jadwal tayang
  const unscheduledContents = useMemo(() => {
    const scheduledIds = new Set<string>();
    for (const v of variants) {
      if (v.publishingDate) scheduledIds.add(v.contentId);
    }
    return contents.filter(
      (c) =>
        !c.productionDeadline &&
        !scheduledIds.has(c.id) &&
        c.status !== "Tayang" &&
        c.status !== "Batal"
    );
  }, [contents, variants]);

  const weeklySummary = useMemo(
    () =>
      computeWeeklyFunnelSummary({
        contents,
        variants,
        livePosts: [
          ...metaPosts.map((p) => ({ ...p, platform: "instagram" as const })),
          ...threadsPosts.map((p) => ({ ...p, platform: "threads" as const })),
          ...tiktokPosts.map((p) => ({ ...p, platform: "tiktok" as const })),
        ],
        postNotes,
        weeklyTarget,
        referenceDate: anchor,
      }),
    [contents, variants, metaPosts, threadsPosts, tiktokPosts, postNotes, weeklyTarget, anchor]
  );

  return (
    <div className="space-y-4">
      <StudioWeeklyMeterStrip summary={weeklySummary} />

      {/* Toolbar */}
      <div className="ts-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftAnchor(-1)}
              aria-label="Sebelumnya"
              className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span className="ts-tag bg-[#F6D658] py-2.5 px-3 text-xs">{monthLabel}</span>
            <button
              type="button"
              onClick={() => shiftAnchor(1)}
              aria-label="Berikutnya"
              className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          <TabPillGlide
            size="sm"
            ariaLabel="Tampilan kalender"
            value={view}
            onChange={(next) => setView(next)}
            activeBg="#0B4F19"
            activeText="#F6F3EB"
            options={[
              { id: "month" as const, label: "Bulan" },
              { id: "week" as const, label: "Minggu" },
              { id: "list" as const, label: "Daftar" },
            ]}
          />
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

        {/* Legenda pembeda Deadline vs Rencana vs IG Live + Hari Terbaik */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#42423D]">
          <div className="flex flex-wrap items-center gap-3">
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
              IG Tayang
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 border border-[#161614] bg-[#D4C6FA] inline-block" />
              Threads Tayang
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 border border-[#161614] bg-[#A5E8F5] inline-block" />
              TikTok Tayang
            </span>
          </div>
          {bestUploadDay && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] border border-[#161614] bg-[#E9F3E6] text-[#0B4F19] font-black text-[10px]">
              Hari terbaik: {bestUploadDay.label} (rata-rata {bestUploadDay.avg.toLocaleString("id-ID")})
            </span>
          )}
        </div>
      </div>

      {/* MONTH VIEW */}
      {view === "month" && (
        <div className="ts-card p-2.5 sm:p-4 bg-[#FFFFFF]">
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((w, idx) => {
              const isBest = bestUploadDay?.idx === idx;
              return (
                <div
                  key={w}
                  className={`text-center text-[10px] sm:text-xs font-black uppercase py-1 rounded-[3px] ${
                    isBest ? "bg-[#E9F3E6] text-[#0B4F19]" : "text-[#52524C]"
                  }`}
                >
                  {w}
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((iso, i) => {
              const colIdx = i % 7;
              const isBestCol = bestUploadDay?.idx === colIdx;
              if (!iso) {
                return (
                  <div
                    key={`e-${i}`}
                    className={`min-h-[68px] sm:min-h-[96px] rounded-[3px] ${
                      isBestCol ? "bg-[#E9F3E6]/40" : "bg-[#F6F3EB]/50"
                    }`}
                  />
                );
              }
              const items = byDate[iso] || [];
              const covers = items.filter((en) => Boolean(en.metaPost?.thumbnailUrl));
              const nonCovers = items.filter((en) => !en.metaPost?.thumbnailUrl);
              const day = Number(iso.slice(8, 10));
              const active = iso === selectedIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedIso(iso)}
                  className={`min-h-[68px] sm:min-h-[96px] p-1 sm:p-1.5 border-2 border-[#161614] rounded-[3px] flex flex-col justify-between text-left cursor-pointer transition-transform active:scale-[0.97] ${
                    active
                      ? "bg-[#F6D658] ring-2 ring-[#0B4F19]"
                      : isBestCol
                        ? "bg-[#E9F3E6]/55"
                        : items.length > 0
                          ? "bg-[#FBF9F4]"
                          : "bg-[#FFFFFF]"
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className="text-[11px] font-black leading-none">{day}</span>
                    {items.length > 0 && (
                      <span className="text-[9px] font-black px-1 rounded-[2px] bg-[#161614] text-[#F6F3EB] tabular-nums leading-tight">
                        {items.length}
                      </span>
                    )}
                  </div>

                  {/* Cover thumbnails: 1 ringkas di HP agar tidak sesak, hingga 3 di desktop */}
                  {covers.length > 0 && (
                    <div
                      className={`mt-1 w-full grid gap-0.5 grid-cols-1 ${
                        covers.length === 1
                          ? "sm:grid-cols-1"
                          : covers.length === 2
                            ? "sm:grid-cols-2"
                            : "sm:grid-cols-3"
                      }`}
                    >
                      {covers.slice(0, 3).map((en, cIdx) => (
                        <div
                          key={en.id}
                          className={`relative h-8 sm:h-12 w-full overflow-hidden rounded-[2px] border border-[#161614] bg-[#161614] ${
                            cIdx > 0 ? "hidden sm:block" : ""
                          }`}
                        >
                          <img
                            src={en.metaPost?.thumbnailUrl}
                            alt={en.title}
                            width={64}
                            height={48}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Label rencana / batas produksi: titik warna ringkas di HP, teks penuh di desktop */}
                  {nonCovers.length > 0 && (
                    <>
                      <div className="sm:hidden mt-1 flex flex-wrap gap-1">
                        {nonCovers.slice(0, 4).map((en) => (
                          <span
                            key={en.id}
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full border border-[#161614]"
                            style={{ backgroundColor: entryBg(en.kind) }}
                          />
                        ))}
                      </div>
                      <div className="hidden sm:block mt-1 w-full space-y-0.5">
                        {nonCovers.slice(0, covers.length > 0 ? 1 : 2).map((en) => (
                          <div
                            key={en.id}
                            className="truncate text-[10px] font-black px-1 py-0.5 border border-[#161614] rounded-[2px] leading-tight"
                            style={{ backgroundColor: entryBg(en.kind) }}
                          >
                            {en.kind === "threads_live" ? `@ ${en.title}` : en.title}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {weekCells.map((iso, idx) => {
            const items = byDate[iso] || [];
            return (
              <div key={iso} className="ts-card-flat p-2.5 bg-[#FFFFFF] space-y-2 min-h-[140px] flex flex-col">
                <div className="border-b-2 border-[#161614] pb-1 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase">{WEEKDAYS[idx]}</span>
                  <span className="text-xs font-black tabular-nums">{Number(iso.slice(8, 10))}</span>
                </div>
                {items.length === 0 ? (
                  <div className="flex-1 flex flex-col items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#52524C]">Kosong</p>
                    <button
                      type="button"
                      onClick={() => onCreateContent(iso)}
                      className="ts-btn min-h-[36px] px-2.5 bg-[#F6F3EB] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} aria-hidden="true" />
                      <span>Tambah</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {items.map((en) => (
                      <button
                        key={en.id}
                        type="button"
                        onClick={() => handleOpenEntry(en)}
                        className="w-full min-h-[40px] p-1.5 border border-[#161614] rounded-[3px] text-left cursor-pointer flex items-center gap-1.5"
                        style={{ backgroundColor: entryBg(en.kind) }}
                      >
                        {en.metaPost?.thumbnailUrl && (
                          <img
                            src={en.metaPost.thumbnailUrl}
                            alt={en.title}
                            width={32}
                            height={32}
                            loading="lazy"
                            className="h-8 w-8 rounded-[2px] border border-[#161614] object-cover shrink-0 bg-[#161614]"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-black">
                            {en.kind === "publish" ? en.time || "Rencana" : entryLabel(en)}
                          </p>
                          <p className="text-[11px] font-black truncate">{en.title}</p>
                          {en.metaPost && (
                            <p className="text-[10px] font-extrabold text-[#0B4F19] tabular-nums">
                              {en.metaPost.views > 0
                                ? `${fmtCompact(en.metaPost.views)} views`
                                : `${fmtCompact(en.metaPost.likes)} likes`}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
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
            <div className="py-6 text-center space-y-3">
              <p className="text-xs font-semibold text-[#52524C]">
                Belum ada jadwal atau batas produksi yang cocok dengan filter.
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ts-btn min-h-[44px] px-4 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>
          ) : (
            entries
              .slice()
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((en) => (
                <button
                  key={en.id}
                  type="button"
                  onClick={() => handleOpenEntry(en)}
                  className="ts-card-flat w-full p-2.5 sm:p-3 flex items-center justify-between gap-2.5 text-left hover:bg-[#FBF9F4] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {en.metaPost?.thumbnailUrl && (
                      <img
                        src={en.metaPost.thumbnailUrl}
                        alt={en.title}
                        width={44}
                        height={44}
                        loading="lazy"
                        className="h-11 w-11 rounded-[3px] border border-[#161614] object-cover shrink-0 bg-[#161614]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className="ts-tag"
                          style={{ backgroundColor: entryBg(en.kind) }}
                        >
                          {entryLabel(en)}
                        </span>
                        {en.platform && <PlatformTag platform={en.platform} compact />}
                        <StatusTag status={en.status} />
                      </div>
                      <p className="text-xs sm:text-sm font-black truncate">{en.title}</p>
                      {en.metaPost && (
                        <p className="text-[11px] font-extrabold text-[#0B4F19] tabular-nums inline-flex items-center gap-1 mt-0.5">
                          <Eye size={11} aria-hidden="true" />
                          <span>{getPostMetricBadge(en.metaPost)}</span>
                        </p>
                      )}
                    </div>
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
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-[#161614]">
                Agenda {formatStudioDate(selectedIso)}
              </h3>
              {selectedDayLiveViews > 0 && (
                <span className="ts-tag bg-[#C8E6C3] text-[#161614] tabular-nums">
                  <Eye size={11} aria-hidden="true" />
                  <span>{fmtNum(selectedDayLiveViews)} views</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onScheduleIdea && schedulableIdeas.length > 0 && (
                <button
                  type="button"
                  aria-expanded={showIdeaPicker}
                  onClick={() => setShowIdeaPicker((prev) => !prev)}
                  className="ts-btn min-h-[44px] px-3.5 bg-[#F6D658] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>Dari Bank Ide ({schedulableIdeas.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onCreateContent(selectedIso)}
                className="ts-btn ts-btn-primary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                <span>Tambah di Tanggal Ini</span>
              </button>
            </div>
          </div>

          {showIdeaPicker && onScheduleIdea && schedulableIdeas.length > 0 && (
            <div className="ts-card-flat p-3 bg-[#FFFFFF] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-[#0B4F19]">
                  Pilih ide untuk langsung dijadwalkan ke {formatStudioDate(selectedIso)}
                </p>
                <button
                  type="button"
                  onClick={() => setShowIdeaPicker(false)}
                  className="text-xs font-bold text-[#52524C] hover:text-[#161614] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              <div className="divide-y divide-[#161614]/15">
                {schedulableIdeas.slice(0, 8).map((idea) => (
                  <div
                    key={idea.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 mb-0.5">
                        {idea.platforms.slice(0, 2).map((pid) => (
                          <PlatformTag key={pid} platform={pid} compact />
                        ))}
                        {idea.formats[0] && (
                          <span className="ts-tag bg-[#A5E8F5]">{idea.formats[0]}</span>
                        )}
                      </div>
                      <p className="text-xs font-black text-[#161614] truncate">{idea.title}</p>
                    </div>
                    <button
                      type="button"
                      disabled={schedulingIdeaId === idea.id}
                      onClick={async () => {
                        setSchedulingIdeaId(idea.id);
                        try {
                          await onScheduleIdea(idea, selectedIso);
                          setShowIdeaPicker(false);
                        } finally {
                          setSchedulingIdeaId(null);
                        }
                      }}
                      className="ts-btn ts-btn-primary min-h-[38px] px-3 text-xs cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {schedulingIdeaId === idea.id ? "Menjadwalkan..." : "Jadwalkan"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {selectedEntries.length === 0 ? (
            <p className="text-xs font-semibold text-[#52524C]">Belum ada agenda di tanggal ini.</p>
          ) : (
            <div className="divide-y divide-[#161614]/15 border-t-2 border-[#161614]/15 pt-1">
              {selectedEntries.map((en) => (
                <button
                  key={en.id}
                  type="button"
                  onClick={() => handleOpenEntry(en)}
                  className="w-full py-2.5 px-2 -mx-2 rounded-[3px] flex items-center justify-between gap-2.5 text-left cursor-pointer hover:bg-[#FFFFFF]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {en.metaPost?.thumbnailUrl && (
                      <img
                        src={en.metaPost.thumbnailUrl}
                        alt={en.title}
                        width={44}
                        height={44}
                        loading="lazy"
                        className="w-11 h-11 rounded-[3px] border border-[#161614] object-cover shrink-0 bg-[#161614]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap gap-1 mb-1">
                        <span
                          className="ts-tag"
                          style={{ backgroundColor: entryBg(en.kind) }}
                        >
                          {entryLabel(en)}
                        </span>
                        {en.platform && <PlatformTag platform={en.platform} compact />}
                        <StatusTag status={en.status} />
                      </div>
                      <p className="text-xs sm:text-sm font-black truncate">{en.title}</p>
                      {en.metaPost && (
                        <p className="text-[11px] font-extrabold text-[#0B4F19] tabular-nums inline-flex items-center gap-1 mt-0.5">
                          <Eye size={11} aria-hidden="true" />
                          <span>{getPostMetricBadge(en.metaPost)}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#52524C] shrink-0 tabular-nums">
                    {en.time || "-"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Strip Konten Belum Ada Tanggal Posting */}
      {unscheduledContents.length > 0 && (
        <section className="ts-card p-3.5 sm:p-4 bg-[#FFFFFF] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-black text-[#161614]">
              Belum ada tanggal posting ({unscheduledContents.length})
            </h3>
            <span className="text-[11px] font-bold text-[#52524C]">
              Ketuk judul untuk atur jadwal
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unscheduledContents.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenContent(c.id)}
                className="ts-btn min-h-[36px] px-3 py-1.5 bg-[#F6F3EB] hover:bg-[#F6D658] text-xs font-black text-[#161614] cursor-pointer"
              >
                {c.title}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
