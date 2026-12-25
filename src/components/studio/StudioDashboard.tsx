import {
  AlertCircle,
  Calendar,
  Clock,
  Eye,
  Heart,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  type ContentActivityLog,
  type ContentPerformance,
  type ContentVariant,
  type StudioContent,
  type StudioSection,
} from "@/types/studio";
import {
  calculateEngagementRate,
  formatStudioShortDate,
  formatTimestampLabel,
} from "@/lib/studioService";
import { PlatformTag, StatusTag, StudioPlatformIcon } from "./StudioBadges";
import {
  StudioMetaLiveCard,
  type MetaLivePost,
  type MetaLiveState,
} from "./StudioMetaLiveCard";
import { StudioDailyChart } from "./StudioDailyChart";
import { MagneticButton } from "./StudioMotion";

interface StudioDashboardProps {
  currentUid: string;
  contents: StudioContent[];
  variants: ContentVariant[];
  records: ContentPerformance[];
  logs: ContentActivityLog[];
  metaLive: MetaLiveState;
  postLimit: 12 | 24;
  onChangePostLimit: (limit: 12 | 24) => void;
  onRefreshMeta: () => void;
  onSelectMetaPost: (post: MetaLivePost) => void;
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
  postLimit,
  onChangePostLimit,
  onRefreshMeta,
  onSelectMetaPost,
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
    { label: "Total", value: contents.length, bg: "#FFFFFF", text: "#161614" },
    { label: "Produksi", value: countByStatus("Produksi"), bg: "#F4B6C2", text: "#161614" },
    { label: "Editing", value: countByStatus("Editing"), bg: "#D4C6FA", text: "#161614" },
    { label: "Siap", value: countByStatus("Siap Tayang"), bg: "#F6D658", text: "#161614" },
    { label: "Terjadwal", value: countByStatus("Terjadwal"), bg: "#A5E8F5", text: "#161614" },
    { label: "Tayang", value: countByStatus("Tayang"), bg: "#0B4F19", text: "#F6F3EB" },
  ];

  // Ringkasan KPI Live Instagram
  const liveTotals = {
    views: metaLive.posts.reduce((s, p) => s + p.views, 0),
    reach: metaLive.posts.reduce((s, p) => s + p.reach, 0),
    likes: metaLive.posts.reduce((s, p) => s + p.likes, 0),
    comments: metaLive.posts.reduce((s, p) => s + p.comments, 0),
    shares: metaLive.posts.reduce((s, p) => s + p.shares, 0),
    saves: metaLive.posts.reduce((s, p) => s + p.saves, 0),
  };
  const liveEr = calculateEngagementRate(liveTotals);

  // Gabungan sorotan terbaik: prioritas IG Live (kalau terhubung), fallback ke manual Firestore
  const avgViews =
    metaLive.posts.length > 0
      ? metaLive.posts.reduce((s, p) => s + p.views, 0) / metaLive.posts.length
      : 0;
  const formatMultiplier = (views: number): string | null => {
    if (avgViews <= 0 || views <= 0) return null;
    const ratio = views / avgViews;
    if (ratio < 1.05) return null;
    return `${ratio.toFixed(1).replace(".", ",")}×`;
  };

  type HighlightItem = {
    key: string;
    label: string;
    badgeBg: string;
    icon: typeof Eye;
    title: string;
    thumbnailUrl?: string;
    views: number;
    likes: number;
    reach: number;
    multiplier?: string | null;
    onClick: () => void;
  };

  const highlights: HighlightItem[] = (() => {
    if (metaLive.connected && metaLive.posts.length > 0) {
      const posts = metaLive.posts;
      const topViews = [...posts].sort((a, b) => b.views - a.views || b.likes - a.likes)[0];
      const topLikes = [...posts].sort((a, b) => b.likes - a.likes || b.views - a.views)[0];
      const topReach = [...posts].sort((a, b) => b.reach - a.reach || b.views - a.views)[0];
      const latest = posts[0];
      return [
        {
          key: "views",
          label: "Top Views",
          badgeBg: "#A5E8F5",
          icon: Eye,
          title: topViews.title,
          thumbnailUrl: topViews.thumbnailUrl,
          views: topViews.views,
          likes: topViews.likes,
          reach: topViews.reach,
          multiplier: formatMultiplier(topViews.views),
          onClick: () => onSelectMetaPost(topViews),
        },
        {
          key: "likes",
          label: "Top Likes",
          badgeBg: "#F4B6C2",
          icon: Heart,
          title: topLikes.title,
          thumbnailUrl: topLikes.thumbnailUrl,
          views: topLikes.views,
          likes: topLikes.likes,
          reach: topLikes.reach,
          multiplier: formatMultiplier(topLikes.views),
          onClick: () => onSelectMetaPost(topLikes),
        },
        {
          key: "reach",
          label: "Top Reach",
          badgeBg: "#F6D658",
          icon: Users,
          title: topReach.title,
          thumbnailUrl: topReach.thumbnailUrl,
          views: topReach.views,
          likes: topReach.likes,
          reach: topReach.reach,
          multiplier: formatMultiplier(topReach.views),
          onClick: () => onSelectMetaPost(topReach),
        },
        {
          key: "latest",
          label: "Terbaru",
          badgeBg: "#C8E6C3",
          icon: Clock,
          title: latest.title,
          thumbnailUrl: latest.thumbnailUrl,
          views: latest.views,
          likes: latest.likes,
          reach: latest.reach,
          multiplier: formatMultiplier(latest.views),
          onClick: () => onSelectMetaPost(latest),
        },
      ];
    }

    if (records.length > 0) {
      const topViews = [...records].sort((a, b) => b.views - a.views)[0];
      const topLikes = [...records].sort((a, b) => b.likes - a.likes)[0];
      return [
        {
          key: "views",
          label: "Top Views",
          badgeBg: "#A5E8F5",
          icon: Eye,
          title: topViews.contentTitle,
          views: topViews.views,
          likes: topViews.likes,
          reach: topViews.reach,
          onClick: () => onEditPerformance(topViews),
        },
        {
          key: "likes",
          label: "Top Likes",
          badgeBg: "#F4B6C2",
          icon: Heart,
          title: topLikes.contentTitle,
          views: topLikes.views,
          likes: topLikes.likes,
          reach: topLikes.reach,
          onClick: () => onEditPerformance(topLikes),
        },
      ];
    }

    return [];
  })();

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

  const upcomingVariants = variants
    .filter((v) => v.publishingDate && v.publishingDate >= todayIso && v.status !== "Tayang" && v.status !== "Batal")
    .sort((a, b) => a.publishingDate.localeCompare(b.publishingDate))
    .slice(0, 5);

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

  return (
    <div className="space-y-4">
      {/* ZONA 1: Strip Profil & KPI Akun IG Live */}
      {metaLive.connected && metaLive.account ? (
        <section className="ts-card p-3 sm:p-3.5 bg-[#FFFFFF] space-y-2.5" aria-label="Ringkasan akun Instagram">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {metaLive.account.profilePictureUrl ? (
                <img
                  src={metaLive.account.profilePictureUrl}
                  alt={metaLive.account.username}
                  className="h-9 w-9 rounded-full border-2 border-[#161614] object-cover shrink-0 bg-[#FCE8EC]"
                />
              ) : (
                <span className="h-9 w-9 rounded-full border-2 border-[#161614] bg-[#F4B6C2] inline-flex items-center justify-center shrink-0">
                  <StudioPlatformIcon platform="instagram" size={16} />
                </span>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="ts-tag bg-[#C8E6C3] text-[9px] py-0.5 px-1.5">IG Live</span>
                  <span className="text-sm font-black text-[#161614] truncate">
                    @{metaLive.account.username}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-[#52524C] tabular-nums">
                  {fmtNum(metaLive.account.followersCount)} pengikut · {fmtNum(metaLive.account.mediaCount)} postingan
                </p>
              </div>
            </div>

            <MagneticButton
              disabled={metaLive.loading}
              onClick={onRefreshMeta}
              className="ts-btn h-8 px-2.5 bg-[#F6F3EB] text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={12} className={metaLive.loading ? "animate-spin" : ""} aria-hidden="true" />
              <span>Sinkron</span>
            </MagneticButton>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="ts-card-flat px-2.5 py-2 bg-[#A5E8F5]">
              <p className="text-[10px] font-black uppercase text-[#161614]">Views ({metaLive.posts.length} Post)</p>
              <p className="text-lg font-black tabular-nums text-[#161614]">{fmtNum(liveTotals.views)}</p>
            </div>
            <div className="ts-card-flat px-2.5 py-2 bg-[#F6D658]">
              <p className="text-[10px] font-black uppercase text-[#161614]">Reach ({metaLive.posts.length} Post)</p>
              <p className="text-lg font-black tabular-nums text-[#161614]">{fmtNum(liveTotals.reach)}</p>
            </div>
            <div className="ts-card-flat px-2.5 py-2 bg-[#F4B6C2]">
              <p className="text-[10px] font-black uppercase text-[#161614]">Likes</p>
              <p className="text-lg font-black tabular-nums text-[#161614]">{fmtNum(liveTotals.likes)}</p>
            </div>
            <div
              className="ts-card-flat px-2.5 py-2"
              style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
            >
              <p className="text-[10px] font-black uppercase text-[#D4E8CE]">Avg ER</p>
              <p className="text-lg font-black tabular-nums text-[#F6F3EB]">
                {liveEr === null ? "-" : `${liveEr}%`}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section
          className="ts-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
        >
          <p className="text-xs font-bold text-[#F6F3EB]">
            Catat postingan IG/TikTok atau hubungkan Meta API untuk melihat grafik dan sorotan performa.
          </p>
          <button
            type="button"
            onClick={onOpenQuickLog}
            className="ts-btn h-9 px-3 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
            <span>Catat Postingan</span>
          </button>
        </section>
      )}

      {/* ZONA 2: Grafik Tren Harian (7 col) + 4 Kartu Sorotan Mini 2x2 (5 col) */}
      {(metaLive.connected || highlights.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <StudioDailyChart
              dailyInsights={metaLive.dailyInsights}
              posts={metaLive.posts}
            />
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
            {highlights.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                style={{ animationDelay: `${idx * 50}ms` }}
                className="ts-card ts-stagger p-2 bg-[#FFFFFF] hover:bg-[#FBF9F4] text-left flex flex-col justify-between gap-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    className="ts-tag text-[9px] py-0.5 px-1.5 text-[#161614]"
                    style={{ backgroundColor: item.badgeBg }}
                  >
                    <item.icon size={10} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.multiplier && (
                    <span
                      title="Dibanding rata-rata views akun"
                      className="ts-tag text-[9px] py-0.5 px-1 bg-[#161614] text-[#F6D658] tabular-nums"
                      style={{ color: "#F6D658" }}
                    >
                      {item.multiplier}
                    </span>
                  )}
                </div>

                {item.thumbnailUrl && (
                  <div className="w-full h-[96px] sm:h-[104px] border-2 border-[#161614] rounded-[3px] overflow-hidden bg-[#E6E1D6]">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-[11px] font-black text-[#161614] line-clamp-1">
                    {item.title}
                  </p>
                  <p className="text-[10px] font-extrabold text-[#0B4F19] tabular-nums mt-0.5">
                    {item.key === "likes"
                      ? `${fmtNum(item.likes)} likes`
                      : item.key === "reach"
                        ? `${fmtNum(item.reach)} reach`
                        : item.views > 0
                          ? `${fmtNum(item.views)} views`
                          : `${fmtNum(item.likes)} likes`}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ZONA 3: Galeri Postingan Live Ringkas */}
      <StudioMetaLiveCard
        meta={metaLive}
        postLimit={postLimit}
        onChangeLimit={onChangePostLimit}
        onSelectPost={onSelectMetaPost}
      />

      {/* ZONA 4: Operasional Produksi Ringkas */}
      <section className="space-y-2.5" aria-label="Ringkasan produksi konten">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-black text-[#161614]">Status Produksi Tim</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCreateIdea}
              className="ts-btn h-8 px-2.5 bg-[#F6D658] text-[#161614] text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
              <span>Ide</span>
            </button>
            <button
              type="button"
              onClick={onCreateContent}
              className="ts-btn h-8 px-2.5 bg-[#FFFFFF] text-[#161614] text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
              <span>Brief</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">
          {overviewCards.map((card) => (
            <div
              key={card.label}
              className="ts-card p-2.5 flex flex-col justify-between min-h-[60px]"
              style={{ backgroundColor: card.bg, color: card.text }}
            >
              <p className="text-[10px] font-black uppercase tracking-wider opacity-90 truncate">
                {card.label}
              </p>
              <p className="text-xl font-black tabular-nums leading-none mt-1.5">
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
          {/* Kiri: Jadwal Terdekat & Tugas Saya */}
          <div className="space-y-3">
            <section className="ts-card p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-black text-[#161614]">Jadwal Tayang Terdekat</h3>
                <button
                  type="button"
                  onClick={() => onNavigate("calendar")}
                  className="ts-btn px-2 py-1 text-[10px] bg-[#F6F3EB] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Calendar size={11} aria-hidden="true" />
                  <span>Kalender</span>
                </button>
              </div>
              {upcomingVariants.length === 0 ? (
                <p className="text-xs font-semibold text-[#52524C]">
                  Belum ada jadwal rencana mendatang.
                </p>
              ) : (
                <div className="divide-y divide-[#161614]/15">
                  {upcomingVariants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onOpenContent(v.contentId)}
                      className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-[#F6F3EB] px-1.5 -mx-1.5 rounded-[3px] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 mb-0.5">
                          <PlatformTag platform={v.platform} compact />
                          <StatusTag status={v.status} />
                        </div>
                        <p className="text-xs font-black text-[#161614] truncate">{v.contentTitle}</p>
                      </div>
                      <span className="text-[11px] font-black text-[#0B4F19] tabular-nums shrink-0">
                        {formatStudioShortDate(v.publishingDate)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="ts-card p-3.5 space-y-2 bg-[#FBF9F4]">
              <h3 className="text-xs sm:text-sm font-black text-[#161614]">Tugas Saya ({myTasks.length})</h3>
              {myTasks.length === 0 ? (
                <p className="text-xs font-semibold text-[#52524C]">
                  Belum ada konten yang ditugaskan ke akunmu.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {myTasks.slice(0, 4).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenContent(c.id)}
                      className="ts-card-flat w-full p-2 text-left hover:bg-[#F6D658]/30 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-xs font-black text-[#161614] truncate">{c.title}</span>
                      <StatusTag status={c.status} />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Kanan: Perlu Perhatian & Aktivitas Tim */}
          <div className="space-y-3">
            <section className="ts-card p-3.5 space-y-2">
              <div className="flex items-center gap-1.5">
                <AlertCircle size={14} strokeWidth={2.4} className="text-[#0B4F19]" aria-hidden="true" />
                <h3 className="text-xs sm:text-sm font-black text-[#161614]">Perlu Perhatian</h3>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="ts-card-flat p-2 bg-[#F3C1C1]">
                  <p className="text-base font-black tabular-nums">{overdueContents.length}</p>
                  <p className="text-[9px] font-extrabold uppercase">Lewat Batas</p>
                </div>
                <div className="ts-card-flat p-2 bg-[#F6D658]">
                  <p className="text-base font-black tabular-nums">{unassignedContents.length}</p>
                  <p className="text-[9px] font-extrabold uppercase">Belum Ada Petugas</p>
                </div>
                <div className="ts-card-flat p-2 bg-[#E6E1D6]">
                  <p className="text-base font-black tabular-nums">{unscheduledContents.length}</p>
                  <p className="text-[9px] font-extrabold uppercase">Tanpa Jadwal</p>
                </div>
              </div>
            </section>

            <section className="ts-card p-3.5 space-y-2">
              <h3 className="text-xs sm:text-sm font-black text-[#161614]">Aktivitas Tim Terbaru</h3>
              {logs.length === 0 ? (
                <p className="text-xs font-semibold text-[#52524C]">Belum ada catatan aktivitas.</p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {logs.slice(0, 6).map((log) => (
                    <div key={log.id} className="border-l-2 border-[#0B4F19] pl-2 text-[11px]">
                      <p className="font-black text-[#161614]">
                        {log.actorName}{" "}
                        <span className="font-semibold text-[#52524C]">({log.action})</span>
                      </p>
                      <p className="text-[#42423D] truncate">{log.detail}</p>
                      <p className="text-[10px] font-bold text-[#52524C]">
                        {formatTimestampLabel(log.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </section>
    </div>
  );
};
