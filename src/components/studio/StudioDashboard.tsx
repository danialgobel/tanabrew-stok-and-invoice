import { AlertCircle, ArrowRight, Calendar, Clock, Edit2, Eye, Heart, Plus, TrendingUp } from "lucide-react";
import {
  CONTENT_STATUS_ORDER,
  type ContentActivityLog,
  type ContentPerformance,
  type ContentVariant,
  type StudioContent,
  type StudioSection,
} from "@/types/studio";
import { formatStudioShortDate, formatTimestampLabel } from "@/lib/studioService";
import { PlatformTag, StatusTag, contentStatusColor } from "./StudioBadges";
import { StudioPostPreview } from "./StudioPostPreview";
import {
  StudioMetaLiveCard,
  type MetaLivePost,
  type MetaLiveState,
} from "./StudioMetaLiveCard";

interface StudioDashboardProps {
  currentUid: string;
  contents: StudioContent[];
  variants: ContentVariant[];
  records: ContentPerformance[];
  logs: ContentActivityLog[];
  metaLive: MetaLiveState;
  onRefreshMeta: () => void;
  onSaveMetaPost: (post: MetaLivePost) => Promise<void>;
  onOpenContent: (contentId: string) => void;
  onNavigate: (section: StudioSection) => void;
  onCreateContent: () => void;
  onCreateIdea: () => void;
  onOpenQuickLog: () => void;
  onEditPerformance: (record: ContentPerformance) => void;
}

const fmtNum = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioDashboard = ({
  currentUid,
  contents,
  variants,
  records,
  logs,
  metaLive,
  onRefreshMeta,
  onSaveMetaPost,
  onOpenContent,
  onNavigate,
  onCreateContent,
  onCreateIdea,
  onOpenQuickLog,
  onEditPerformance,
}: StudioDashboardProps) => {
  const todayIso = new Date().toISOString().slice(0, 10);

  const countByStatus = (status: StudioContent["status"]) =>
    contents.filter((c) => c.status === status).length;

  const overviewCards = [
    { label: "Total Konten", value: contents.length, bg: "#FFFFFF", text: "#161614" },
    { label: "Produksi", value: countByStatus("Produksi"), bg: "#F4B6C2", text: "#161614" },
    { label: "Editing", value: countByStatus("Editing"), bg: "#D4C6FA", text: "#161614" },
    { label: "Siap Tayang", value: countByStatus("Siap Tayang"), bg: "#F6D658", text: "#161614" },
    { label: "Terjadwal", value: countByStatus("Terjadwal"), bg: "#A5E8F5", text: "#161614" },
    { label: "Tayang", value: countByStatus("Tayang"), bg: "#0B4F19", text: "#F6F3EB" },
  ];

  // Konten yang ditugaskan ke user yang sedang login (Planner/Creator/Editor/Publisher)
  const myTasks = contents.filter((c) => {
    if (c.status === "Tayang" || c.status === "Batal") return false;
    const a = c.assignment;
    return (
      a.plannerUid === currentUid ||
      a.creatorUid === currentUid ||
      a.editorUid === currentUid ||
      a.publisherUid === currentUid
    );
  });

  // Jadwal tayang terdekat dari variasi platform
  const upcomingVariants = variants
    .filter((v) => v.publishingDate && v.publishingDate >= todayIso && v.status !== "Tayang" && v.status !== "Batal")
    .sort((a, b) => a.publishingDate.localeCompare(b.publishingDate))
    .slice(0, 6);

  // Perlu perhatian: deadline lewat, belum ada PIC, belum ada jadwal tayang
  const overdueContents = contents.filter(
    (c) =>
      c.productionDeadline &&
      c.productionDeadline < todayIso &&
      c.status !== "Tayang" &&
      c.status !== "Batal"
  );
  const unassignedContents = contents.filter((c) => {
    if (c.status === "Tayang" || c.status === "Batal") return false;
    const a = c.assignment;
    return !a.plannerUid && !a.creatorUid && !a.editorUid && !a.publisherUid;
  });
  const unscheduledContents = contents.filter((c) => {
    if (c.status === "Tayang" || c.status === "Batal" || c.status === "Ide") return false;
    return !variants.some((v) => v.contentId === c.id && v.publishingDate);
  });

  const activePipelineMax = Math.max(
    ...CONTENT_STATUS_ORDER.map((s) => countByStatus(s)),
    1
  );

  // Sorotan performa: Views tertinggi, Likes terbanyak, ER tertinggi, & Terbaru
  const topByViews =
    records.length > 0
      ? [...records].sort((a, b) => b.views - a.views || b.likes - a.likes)[0]
      : null;
  const topByLikes =
    records.length > 0
      ? [...records].sort((a, b) => b.likes - a.likes || b.views - a.views)[0]
      : null;
  const topByEr =
    records.some((r) => r.engagementRate !== null)
      ? [...records]
          .filter((r) => r.engagementRate !== null)
          .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0))[0]
      : null;
  const latestPost = records.length > 0 ? records[0] : null;

  const highlightCards = [
    topByViews && {
      key: "views",
      label: "Top Views",
      badgeBg: "#A5E8F5",
      icon: Eye,
      record: topByViews,
    },
    topByLikes && {
      key: "likes",
      label: "Top Likes",
      badgeBg: "#F4B6C2",
      icon: Heart,
      record: topByLikes,
    },
    topByEr && {
      key: "er",
      label: "Top ER",
      badgeBg: "#C8E6C3",
      icon: TrendingUp,
      record: topByEr,
    },
    latestPost && records.length > 2 && {
      key: "latest",
      label: "Terbaru",
      badgeBg: "#F6D658",
      icon: Clock,
      record: latestPost,
    },
  ].filter(Boolean) as {
    key: string;
    label: string;
    badgeBg: string;
    icon: typeof Eye;
    record: ContentPerformance;
  }[];

  const savedUrls = new Set(records.map((r) => r.publishedUrl).filter(Boolean));

  return (
    <div className="space-y-4">
      {/* Instagram Live Feed (otomatis dari Meta Graph API bila terhubung) */}
      <StudioMetaLiveCard
        meta={metaLive}
        savedUrls={savedUrls}
        onRefresh={onRefreshMeta}
        onSavePost={onSaveMetaPost}
      />

      {/* Sorotan Postingan Terbaik (Compact 2-col Mobile / 4-col Desktop) */}
      <section className="space-y-2.5" aria-label="Sorotan postingan terbaik">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-black text-[#161614]">
            Sorotan Postingan Terbaik
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn ts-btn-primary h-9 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Catat Postingan</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("performance")}
              className="ts-btn h-9 px-2.5 bg-[#FFFFFF] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Performa</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <div
            className="ts-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
          >
            <div className="min-w-0">
              <p className="text-sm font-black text-[#F6F3EB]">
                Belum ada postingan yang dicatat
              </p>
              <p className="text-xs text-[#D4E8CE] mt-0.5">
                Tempel link IG/TikTok + angka views dan likes supaya cover dan peringkatnya tampil di sini.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn h-10 px-3.5 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Catat Pertama</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {highlightCards.map(({ key, label, badgeBg, icon: Icon, record }) => (
              <article
                key={key}
                className="ts-card p-2.5 sm:p-3 flex flex-col justify-between gap-2 bg-[#FFFFFF]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="ts-tag text-[10px] px-1.5 py-0.5 text-[#161614]"
                    style={{ backgroundColor: badgeBg }}
                  >
                    <Icon size={10} aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditPerformance(record)}
                    aria-label={`Edit ${record.contentTitle}`}
                    className="ts-btn h-7 w-7 bg-[#F6F3EB] inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Edit2 size={11} aria-hidden="true" />
                  </button>
                </div>

                {record.publishedUrl && (
                  <StudioPostPreview
                    url={record.publishedUrl}
                    title={record.contentTitle}
                    size="mini"
                  />
                )}

                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <PlatformTag platform={record.platform} compact />
                    <span className="text-[10px] font-bold text-[#52524C] truncate">
                      {record.format}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-black text-[#161614] leading-snug line-clamp-1">
                    {record.contentTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-extrabold text-[#161614] tabular-nums">
                    <span>{fmtNum(record.views)} views</span>
                    <span>{fmtNum(record.likes)} likes</span>
                    {record.engagementRate !== null && (
                      <span className="text-[#0B4F19]">ER {record.engagementRate}%</span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Editorial Intro Strip (if production workspace still empty) */}
      {contents.length === 0 && (
        <section className="ts-card bg-[#FBF9F4] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs font-bold text-[#42423D]">
            <span className="font-black text-[#161614]">Rencana produksi kosong.</span> Catat ide di Bank Ide atau buat brief baru.
          </p>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onCreateIdea}
              className="ts-btn h-9 px-3 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Tulis Ide</span>
            </button>
            <button
              type="button"
              onClick={onCreateContent}
              className="ts-btn h-9 px-3 bg-[#FFFFFF] text-[#161614] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Buat Brief</span>
            </button>
          </div>
        </section>
      )}

      {/* Overview Cards (Compact 3x2 Mobile / 6x1 Desktop) */}
      <section className="grid grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5" aria-label="Ringkasan status konten">
        {overviewCards.map((card) => (
          <div
            key={card.label}
            className="ts-card p-2.5 sm:p-3 flex flex-col justify-between min-h-[68px]"
            style={{ backgroundColor: card.bg, color: card.text }}
          >
            <p className="text-[10px] font-black uppercase tracking-wider opacity-90 truncate">
              {card.label}
            </p>
            <p className="text-xl sm:text-2xl font-black tabular-nums leading-none mt-2">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      {/* Main 12-Col Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 cols */}
        <div className="lg:col-span-7 space-y-4">
          {/* Pipeline Status */}
          <section className="ts-card p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-black text-[#161614]">Sebaran Tahapan Konten</h2>
              <button
                type="button"
                onClick={() => onNavigate("workspace")}
                className="ts-btn px-2.5 py-1 text-[11px] bg-[#F6F3EB] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Produksi</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1.5">
              {CONTENT_STATUS_ORDER.map((status) => {
                const count = countByStatus(status);
                const widthPct = count > 0 ? Math.max(6, Math.round((count / activePipelineMax) * 100)) : 0;
                return (
                  <div key={status} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                    <span className="col-span-4 sm:col-span-3 font-extrabold text-[#161614] truncate">
                      {status}
                    </span>
                    <div className="col-span-6 sm:col-span-7 h-4 border-2 border-[#161614] rounded-[3px] bg-[#F6F3EB] overflow-hidden">
                      {widthPct > 0 && (
                        <div
                          className="h-full border-r-2 border-[#161614] transition-all duration-300"
                          style={{ width: `${widthPct}%`, backgroundColor: contentStatusColor(status) }}
                        />
                      )}
                    </div>
                    <span className="col-span-2 text-right font-black tabular-nums text-[#161614]">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Upcoming Content */}
          <section className="ts-card p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-black text-[#161614]">Jadwal Tayang Terdekat</h2>
              <button
                type="button"
                onClick={() => onNavigate("calendar")}
                className="ts-btn px-2.5 py-1 text-[11px] bg-[#F6F3EB] inline-flex items-center gap-1 cursor-pointer"
              >
                <Calendar size={12} aria-hidden="true" />
                <span>Kalender</span>
              </button>
            </div>
            {upcomingVariants.length === 0 ? (
              <p className="text-xs font-semibold text-[#52524C] py-2">
                Belum ada variasi platform yang diberi tanggal tayang mendatang.
              </p>
            ) : (
              <div className="divide-y-2 divide-[#161614]/15">
                {upcomingVariants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onOpenContent(v.contentId)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F6F3EB] px-2 -mx-2 rounded-[3px] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <PlatformTag platform={v.platform} compact />
                        <StatusTag status={v.status} />
                      </div>
                      <p className="text-xs sm:text-sm font-black text-[#161614] truncate">{v.contentTitle}</p>
                      <p className="text-[11px] font-semibold text-[#52524C]">{v.format}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-black text-[#0B4F19] tabular-nums">
                        {formatStudioShortDate(v.publishingDate)}
                      </p>
                      <p className="text-[10px] font-bold text-[#52524C]">
                        {v.publishingTime || "-"}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 cols */}
        <div className="lg:col-span-5 space-y-4">
          {/* Tugas Saya */}
          <section className="ts-card p-3.5 sm:p-4 space-y-2.5 bg-[#FBF9F4]">
            <h2 className="text-sm sm:text-base font-black text-[#161614]">Tugas Saya ({myTasks.length})</h2>
            {myTasks.length === 0 ? (
              <p className="text-xs font-semibold text-[#52524C]">
                Belum ada konten yang ditugaskan ke akunmu saat ini.
              </p>
            ) : (
              <div className="space-y-1.5">
                {myTasks.slice(0, 5).map((c) => {
                  const roles = [
                    c.assignment.plannerUid === currentUid && "Planner",
                    c.assignment.creatorUid === currentUid && "Creator",
                    c.assignment.editorUid === currentUid && "Editor",
                    c.assignment.publisherUid === currentUid && "Publisher",
                  ].filter(Boolean) as string[];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenContent(c.id)}
                      className="ts-card-flat w-full p-2.5 text-left hover:bg-[#F6D658]/30 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <StatusTag status={c.status} />
                        <span className="text-[10px] font-bold text-[#0B4F19]">
                          {roles.join(", ")}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-black text-[#161614] truncate">{c.title}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Perlu Perhatian */}
          <section className="ts-card p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <AlertCircle size={15} strokeWidth={2.4} className="text-[#0B4F19]" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-black text-[#161614]">Perlu Perhatian</h2>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="ts-card-flat p-2 bg-[#F3C1C1]">
                <p className="text-lg font-black tabular-nums">{overdueContents.length}</p>
                <p className="text-[10px] font-extrabold uppercase mt-0.5">Lewat Batas</p>
              </div>
              <div className="ts-card-flat p-2 bg-[#F6D658]">
                <p className="text-lg font-black tabular-nums">{unassignedContents.length}</p>
                <p className="text-[10px] font-extrabold uppercase mt-0.5">Tanpa PIC</p>
              </div>
              <div className="ts-card-flat p-2 bg-[#E6E1D6]">
                <p className="text-lg font-black tabular-nums">{unscheduledContents.length}</p>
                <p className="text-[10px] font-extrabold uppercase mt-0.5">Tanpa Jadwal</p>
              </div>
            </div>
            {overdueContents.slice(0, 3).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenContent(c.id)}
                className="w-full flex items-center justify-between gap-2 text-left text-xs border-t border-[#161614]/15 pt-2 hover:underline cursor-pointer"
              >
                <span className="font-bold text-[#161614] truncate">{c.title}</span>
                <span className="font-black text-[#991B1B] shrink-0">
                  {formatStudioShortDate(c.productionDeadline)}
                </span>
              </button>
            ))}
          </section>

          {/* Aktivitas Tim */}
          <section className="ts-card p-3.5 sm:p-4 space-y-2.5">
            <h2 className="text-sm sm:text-base font-black text-[#161614]">Aktivitas Tim Terbaru</h2>
            {logs.length === 0 ? (
              <p className="text-xs font-semibold text-[#52524C]">Belum ada catatan aktivitas.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {logs.slice(0, 10).map((log) => (
                  <div key={log.id} className="border-l-2 border-[#0B4F19] pl-2 text-xs">
                    <p className="font-black text-[#161614]">
                      {log.actorName}{" "}
                      <span className="font-semibold text-[#52524C]">({log.action})</span>
                    </p>
                    <p className="text-[#42423D] mt-0.5">{log.detail}</p>
                    <p className="text-[10px] font-bold text-[#52524C] mt-0.5">
                      {formatTimestampLabel(log.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
