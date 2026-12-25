import { AlertCircle, ArrowRight, Calendar, Edit2, Eye, Heart, Plus } from "lucide-react";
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

interface StudioDashboardProps {
  currentUid: string;
  contents: StudioContent[];
  variants: ContentVariant[];
  records: ContentPerformance[];
  logs: ContentActivityLog[];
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

  // Sorotan performa: Views tertinggi & Likes terbanyak
  const topByViews =
    records.length > 0
      ? [...records].sort((a, b) => b.views - a.views || b.likes - a.likes)[0]
      : null;
  const topByLikes =
    records.length > 0
      ? [...records].sort((a, b) => b.likes - a.likes || b.views - a.views)[0]
      : null;

  return (
    <div className="space-y-6">
      {/* Sorotan Postingan Terbaik (Top Views & Top Likes) */}
      <section className="space-y-3" aria-label="Sorotan postingan terbaik">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#161614]">
              Sorotan Postingan Terbaik
            </h2>
            <p className="text-xs font-medium text-[#52524C]">
              Postingan dengan views dan likes tertinggi dari data yang sudah dicatat.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn ts-btn-primary min-h-[40px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Catat Postingan</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("performance")}
              className="ts-btn min-h-[40px] px-3 bg-[#FFFFFF] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Semua Performa</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <div
            className="ts-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
          >
            <div>
              <p className="text-base font-black text-[#F6F3EB]">
                Belum ada postingan yang dicatat
              </p>
              <p className="text-xs text-[#D4E8CE] mt-1">
                Tempel link IG atau TikTok + angka views dan likes lewat tombol Catat Postingan supaya cover dan peringkatnya langsung tampil di sini.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn min-h-[44px] px-4 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Catat Postingan Pertama</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {topByViews && (
              <article className="ts-card p-4 space-y-3 bg-[#FFFFFF]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="ts-tag bg-[#A5E8F5] text-[#161614]">
                      <Eye size={12} aria-hidden="true" />
                      <span>Views Tertinggi</span>
                    </span>
                    <PlatformTag platform={topByViews.platform} compact />
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditPerformance(topByViews)}
                    className="ts-btn h-8 px-2.5 bg-[#F6F3EB] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 size={11} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>

                <div>
                  <h3 className="text-base font-black text-[#161614] leading-snug">
                    {topByViews.contentTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs font-extrabold text-[#161614] tabular-nums">
                    <span>{fmtNum(topByViews.views)} views</span>
                    <span className="text-[#52524C]">·</span>
                    <span>{fmtNum(topByViews.likes)} likes</span>
                    <span className="text-[#52524C]">·</span>
                    <span className="text-[#0B4F19]">
                      ER {topByViews.engagementRate === null ? "-" : `${topByViews.engagementRate}%`}
                    </span>
                  </div>
                </div>

                {topByViews.publishedUrl && (
                  <StudioPostPreview
                    url={topByViews.publishedUrl}
                    title={topByViews.contentTitle}
                    compact
                  />
                )}
              </article>
            )}

            {topByLikes && (
              <article className="ts-card p-4 space-y-3 bg-[#FFFFFF]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="ts-tag bg-[#F4B6C2] text-[#161614]">
                      <Heart size={12} aria-hidden="true" />
                      <span>Likes Terbanyak</span>
                    </span>
                    <PlatformTag platform={topByLikes.platform} compact />
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditPerformance(topByLikes)}
                    className="ts-btn h-8 px-2.5 bg-[#F6F3EB] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 size={11} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>

                <div>
                  <h3 className="text-base font-black text-[#161614] leading-snug">
                    {topByLikes.contentTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs font-extrabold text-[#161614] tabular-nums">
                    <span>{fmtNum(topByLikes.likes)} likes</span>
                    <span className="text-[#52524C]">·</span>
                    <span>{fmtNum(topByLikes.views)} views</span>
                    <span className="text-[#52524C]">·</span>
                    <span className="text-[#0B4F19]">
                      ER {topByLikes.engagementRate === null ? "-" : `${topByLikes.engagementRate}%`}
                    </span>
                  </div>
                </div>

                {topByLikes.publishedUrl && (
                  <StudioPostPreview
                    url={topByLikes.publishedUrl}
                    title={topByLikes.contentTitle}
                    compact
                  />
                )}
              </article>
            )}
          </div>
        )}
      </section>

      {/* Editorial Intro Band (if production workspace still empty) */}
      {contents.length === 0 && (
        <section className="ts-card bg-[#FBF9F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-black tracking-tight text-[#161614]">
              Rencana produksi masih kosong
            </h2>
            <p className="text-xs text-[#52524C] mt-1">
              Catat ide konten di Bank Ide atau buat brief baru di Ruang Produksi untuk mengatur jadwal dan PIC tim.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onCreateIdea}
              className="ts-btn min-h-[42px] px-4 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Tulis Ide</span>
            </button>
            <button
              type="button"
              onClick={onCreateContent}
              className="ts-btn min-h-[42px] px-4 bg-[#FFFFFF] text-[#161614] text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Buat Brief</span>
            </button>
          </div>
        </section>
      )}

      {/* Overview Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3" aria-label="Ringkasan status konten">
        {overviewCards.map((card) => (
          <div
            key={card.label}
            className="ts-card p-4 flex flex-col justify-between min-h-[96px]"
            style={{ backgroundColor: card.bg, color: card.text }}
          >
            <p className="text-[11px] font-black uppercase tracking-wider opacity-90">
              {card.label}
            </p>
            <p className="text-3xl font-black tabular-nums leading-none mt-3">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      {/* Main 12-Col Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 cols */}
        <div className="lg:col-span-7 space-y-5">
          {/* Pipeline Status */}
          <section className="ts-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#161614]">Sebaran Tahapan Konten</h2>
              <button
                type="button"
                onClick={() => onNavigate("workspace")}
                className="ts-btn px-3 py-1.5 text-xs bg-[#F6F3EB] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Buka Produksi</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2.5">
              {CONTENT_STATUS_ORDER.map((status) => {
                const count = countByStatus(status);
                const widthPct = count > 0 ? Math.max(6, Math.round((count / activePipelineMax) * 100)) : 0;
                return (
                  <div key={status} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-4 sm:col-span-3 font-extrabold text-[#161614] truncate">
                      {status}
                    </span>
                    <div className="col-span-6 sm:col-span-7 h-5 border-2 border-[#161614] rounded-[3px] bg-[#F6F3EB] overflow-hidden">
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
          <section className="ts-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#161614]">Jadwal Tayang Terdekat</h2>
              <button
                type="button"
                onClick={() => onNavigate("calendar")}
                className="ts-btn px-3 py-1.5 text-xs bg-[#F6F3EB] inline-flex items-center gap-1 cursor-pointer"
              >
                <Calendar size={13} aria-hidden="true" />
                <span>Kalender</span>
              </button>
            </div>
            {upcomingVariants.length === 0 ? (
              <p className="text-xs font-semibold text-[#52524C] py-3">
                Belum ada variasi platform yang diberi tanggal tayang mendatang.
              </p>
            ) : (
              <div className="divide-y-2 divide-[#161614]/15">
                {upcomingVariants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onOpenContent(v.contentId)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F6F3EB] px-2 -mx-2 rounded-[3px] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <PlatformTag platform={v.platform} compact />
                        <StatusTag status={v.status} />
                      </div>
                      <p className="text-sm font-black text-[#161614] truncate">{v.contentTitle}</p>
                      <p className="text-xs font-semibold text-[#52524C]">{v.format}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-black text-[#0B4F19] tabular-nums">
                        {formatStudioShortDate(v.publishingDate)}
                      </p>
                      <p className="text-[11px] font-bold text-[#52524C]">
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
        <div className="lg:col-span-5 space-y-5">
          {/* Tugas Saya */}
          <section className="ts-card p-5 space-y-3 bg-[#FBF9F4]">
            <h2 className="text-base font-black text-[#161614]">Tugas Saya ({myTasks.length})</h2>
            {myTasks.length === 0 ? (
              <p className="text-xs font-semibold text-[#52524C]">
                Belum ada konten yang ditugaskan ke akunmu saat ini.
              </p>
            ) : (
              <div className="space-y-2">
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
                      className="ts-card-flat w-full p-3 text-left hover:bg-[#F6D658]/30 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <StatusTag status={c.status} />
                        <span className="text-[11px] font-bold text-[#0B4F19]">
                          {roles.join(", ")}
                        </span>
                      </div>
                      <p className="text-sm font-black text-[#161614] truncate">{c.title}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Perlu Perhatian */}
          <section className="ts-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <AlertCircle size={17} strokeWidth={2.4} className="text-[#0B4F19]" aria-hidden="true" />
              <h2 className="text-base font-black text-[#161614]">Perlu Perhatian</h2>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="ts-card-flat p-2.5 bg-[#F3C1C1]">
                <p className="text-xl font-black tabular-nums">{overdueContents.length}</p>
                <p className="text-[10px] font-extrabold uppercase mt-0.5">Lewat Batas</p>
              </div>
              <div className="ts-card-flat p-2.5 bg-[#F6D658]">
                <p className="text-xl font-black tabular-nums">{unassignedContents.length}</p>
                <p className="text-[10px] font-extrabold uppercase mt-0.5">Tanpa PIC</p>
              </div>
              <div className="ts-card-flat p-2.5 bg-[#E6E1D6]">
                <p className="text-xl font-black tabular-nums">{unscheduledContents.length}</p>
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
          <section className="ts-card p-5 space-y-3">
            <h2 className="text-base font-black text-[#161614]">Aktivitas Tim Terbaru</h2>
            {logs.length === 0 ? (
              <p className="text-xs font-semibold text-[#52524C]">Belum ada catatan aktivitas.</p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {logs.slice(0, 10).map((log) => (
                  <div key={log.id} className="border-l-2 border-[#0B4F19] pl-2.5 text-xs">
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
