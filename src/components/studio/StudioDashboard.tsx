import { useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Clock,
  Eye,
  Heart,
  MessageCircle,
  Plus,
  RefreshCw,
  Repeat2,
  Users,
} from "lucide-react";
import {
  PLATFORM_META,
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
  ThreadsPostCover,
  type MetaDailyInsightPoint,
  type MetaLivePost,
  type MetaLiveState,
} from "./StudioMetaLiveCard";
import { StudioDailyChart } from "./StudioDailyChart";
import { MagneticButton, TabPillGlide } from "./StudioMotion";

interface StudioDashboardProps {
  currentUid: string;
  contents: StudioContent[];
  variants: ContentVariant[];
  records: ContentPerformance[];
  logs: ContentActivityLog[];
  metaLive: MetaLiveState;
  threadsLive: MetaLiveState;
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

type DashboardPlatformTab = "all" | "instagram" | "threads" | "tiktok";

const fmtNum = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioDashboard = ({
  currentUid,
  contents,
  variants,
  records,
  logs,
  metaLive,
  threadsLive,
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
  const [platformTab, setPlatformTab] = useState<DashboardPlatformTab>("all");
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

  const tiktokRecords = useMemo(
    () => records.filter((r) => r.platform === "tiktok"),
    [records]
  );

  // Gabungan semua postingan live (IG + Threads)
  const combinedLivePosts = useMemo<MetaLivePost[]>(() => {
    const ig = metaLive.posts.map((p) => ({ ...p, platform: "instagram" as const }));
    const th = threadsLive.posts.map((p) => ({ ...p, platform: "threads" as const }));
    return [...ig, ...th];
  }, [metaLive.posts, threadsLive.posts]);

  // Gabungan daily insights (IG + Threads) per tanggal
  const combinedDailyInsights = useMemo<MetaDailyInsightPoint[]>(() => {
    const map = new Map<string, MetaDailyInsightPoint>();
    for (const pt of metaLive.dailyInsights) {
      map.set(pt.date, { ...pt });
    }
    for (const pt of threadsLive.dailyInsights) {
      const cur = map.get(pt.date);
      if (cur) {
        cur.views += pt.views;
        cur.reach += pt.reach;
      } else {
        map.set(pt.date, { ...pt });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [metaLive.dailyInsights, threadsLive.dailyInsights]);

  // Data aktif sesuai tab platform yang dipilih
  const activeLivePosts = useMemo(() => {
    if (platformTab === "instagram") return metaLive.posts.map((p) => ({ ...p, platform: "instagram" as const }));
    if (platformTab === "threads") return threadsLive.posts.map((p) => ({ ...p, platform: "threads" as const }));
    if (platformTab === "all") return combinedLivePosts;
    return [];
  }, [platformTab, metaLive.posts, threadsLive.posts, combinedLivePosts]);

  const activeDailyInsights = useMemo(() => {
    if (platformTab === "instagram") return metaLive.dailyInsights;
    if (platformTab === "threads") return threadsLive.dailyInsights;
    if (platformTab === "all") return combinedDailyInsights;
    return [];
  }, [platformTab, metaLive.dailyInsights, threadsLive.dailyInsights, combinedDailyInsights]);

  // KPI sesuai tab platform aktif
  const kpi = useMemo(() => {
    if (platformTab === "tiktok") {
      const views = tiktokRecords.reduce((s, r) => s + r.views, 0);
      const reach = tiktokRecords.reduce((s, r) => s + r.reach, 0);
      const likes = tiktokRecords.reduce((s, r) => s + r.likes, 0);
      const comments = tiktokRecords.reduce((s, r) => s + r.comments, 0);
      const shares = tiktokRecords.reduce((s, r) => s + r.shares, 0);
      const saves = tiktokRecords.reduce((s, r) => s + r.saves, 0);
      const er = calculateEngagementRate({ reach: reach || views, likes, comments, shares, saves });
      return { views, reach, likes, comments, shares, er, count: tiktokRecords.length };
    }
    const basePosts = activeLivePosts;
    const extraTt = platformTab === "all" ? tiktokRecords : [];
    const views =
      basePosts.reduce((s, p) => s + p.views, 0) + extraTt.reduce((s, r) => s + r.views, 0);
    const reach =
      basePosts.reduce((s, p) => s + p.reach, 0) + extraTt.reduce((s, r) => s + r.reach, 0);
    const likes =
      basePosts.reduce((s, p) => s + p.likes, 0) + extraTt.reduce((s, r) => s + r.likes, 0);
    const comments =
      basePosts.reduce((s, p) => s + p.comments, 0) + extraTt.reduce((s, r) => s + r.comments, 0);
    const shares =
      basePosts.reduce((s, p) => s + p.shares, 0) + extraTt.reduce((s, r) => s + r.shares, 0);
    const saves =
      basePosts.reduce((s, p) => s + p.saves, 0) + extraTt.reduce((s, r) => s + r.saves, 0);
    const er = calculateEngagementRate({ reach: reach || views, likes, comments, shares, saves });
    return { views, reach, likes, comments, shares, er, count: basePosts.length + extraTt.length };
  }, [platformTab, activeLivePosts, tiktokRecords]);

  // 4 Kartu Sorotan adaptif per platform
  type HighlightItem = {
    key: string;
    label: string;
    badgeBg: string;
    icon: typeof Eye;
    platform: "instagram" | "threads" | "tiktok";
    title: string;
    caption?: string;
    format?: string;
    thumbnailUrl?: string;
    views: number;
    likes: number;
    reach: number;
    metricText: string;
    multiplier?: string | null;
    onClick: () => void;
  };

  const highlights = useMemo<HighlightItem[]>(() => {
    if (platformTab === "tiktok") {
      if (tiktokRecords.length === 0) return [];
      const avg = tiktokRecords.reduce((s, r) => s + r.views, 0) / tiktokRecords.length;
      const mult = (v: number) =>
        avg > 0 && v / avg >= 1.15 ? `${(v / avg).toFixed(1).replace(".", ",")}×` : null;
      const topViews = [...tiktokRecords].sort((a, b) => b.views - a.views)[0];
      const topLikes = [...tiktokRecords].sort((a, b) => b.likes - a.likes)[0];
      return [
        {
          key: "tt-views",
          label: "Top Views",
          badgeBg: "#A5E8F5",
          icon: Eye,
          platform: "tiktok",
          title: topViews.contentTitle,
          format: topViews.format,
          views: topViews.views,
          likes: topViews.likes,
          reach: topViews.reach,
          metricText: `${fmtNum(topViews.views)} views`,
          multiplier: mult(topViews.views),
          onClick: () => onEditPerformance(topViews),
        },
        {
          key: "tt-likes",
          label: "Top Likes",
          badgeBg: "#F4B6C2",
          icon: Heart,
          platform: "tiktok",
          title: topLikes.contentTitle,
          format: topLikes.format,
          views: topLikes.views,
          likes: topLikes.likes,
          reach: topLikes.reach,
          metricText: `${fmtNum(topLikes.likes)} likes`,
          multiplier: mult(topLikes.views),
          onClick: () => onEditPerformance(topLikes),
        },
      ];
    }

    if (activeLivePosts.length === 0) return [];
    const avg = activeLivePosts.reduce((s, p) => s + p.views, 0) / activeLivePosts.length;
    const mult = (v: number) =>
      avg > 0 && v / avg >= 1.1 ? `${(v / avg).toFixed(1).replace(".", ",")}×` : null;

    const topViews = [...activeLivePosts].sort((a, b) => b.views - a.views || b.likes - a.likes)[0];
    const topLikes = [...activeLivePosts].sort((a, b) => b.likes - a.likes || b.views - a.views)[0];
    const thirdCard =
      platformTab === "all" && threadsLive.posts.length > 0
        ? [...threadsLive.posts].sort((a, b) => b.views - a.views)[0]
        : platformTab === "threads"
          ? [...activeLivePosts].sort((a, b) => b.shares - a.shares || b.views - a.views)[0]
          : [...activeLivePosts].sort((a, b) => b.reach - a.reach || b.views - a.views)[0];
    const latest = [...activeLivePosts].sort((a, b) =>
      (b.timestamp || b.recordedAt).localeCompare(a.timestamp || a.recordedAt)
    )[0];

    return [
      {
        key: "views",
        label: "Top Views",
        badgeBg: "#A5E8F5",
        icon: Eye,
        platform: topViews.platform || "instagram",
        title: topViews.title,
        caption: topViews.caption,
        format: topViews.format,
        thumbnailUrl: topViews.thumbnailUrl,
        views: topViews.views,
        likes: topViews.likes,
        reach: topViews.reach,
        metricText: topViews.views > 0 ? `${fmtNum(topViews.views)} views` : `${fmtNum(topViews.likes)} likes`,
        multiplier: mult(topViews.views),
        onClick: () => onSelectMetaPost(topViews),
      },
      {
        key: "likes",
        label: "Top Likes",
        badgeBg: "#F4B6C2",
        icon: Heart,
        platform: topLikes.platform || "instagram",
        title: topLikes.title,
        caption: topLikes.caption,
        format: topLikes.format,
        thumbnailUrl: topLikes.thumbnailUrl,
        views: topLikes.views,
        likes: topLikes.likes,
        reach: topLikes.reach,
        metricText: `${fmtNum(topLikes.likes)} likes`,
        multiplier: mult(topLikes.views),
        onClick: () => onSelectMetaPost(topLikes),
      },
      {
        key: "third",
        label:
          platformTab === "all" && threadsLive.posts.length > 0
            ? "Top Threads"
            : platformTab === "threads"
              ? "Top Repost"
              : "Top Reach",
        badgeBg:
          platformTab === "all" && threadsLive.posts.length > 0 ? "#D4C6FA" : "#F6D658",
        icon: platformTab === "threads" ? Repeat2 : Users,
        platform: thirdCard.platform || "instagram",
        title: thirdCard.title,
        caption: thirdCard.caption,
        format: thirdCard.format,
        thumbnailUrl: thirdCard.thumbnailUrl,
        views: thirdCard.views,
        likes: thirdCard.likes,
        reach: thirdCard.reach,
        metricText:
          platformTab === "threads"
            ? `${fmtNum(thirdCard.shares)} repost`
            : thirdCard.platform === "threads"
              ? `${fmtNum(thirdCard.views)} views`
              : `${fmtNum(thirdCard.reach)} reach`,
        multiplier: mult(thirdCard.views),
        onClick: () => onSelectMetaPost(thirdCard),
      },
      {
        key: "latest",
        label: "Terbaru",
        badgeBg: "#C8E6C3",
        icon: Clock,
        platform: latest.platform || "instagram",
        title: latest.title,
        caption: latest.caption,
        format: latest.format,
        thumbnailUrl: latest.thumbnailUrl,
        views: latest.views,
        likes: latest.likes,
        reach: latest.reach,
        metricText: latest.views > 0 ? `${fmtNum(latest.views)} views` : `${fmtNum(latest.likes)} likes`,
        multiplier: mult(latest.views),
        onClick: () => onSelectMetaPost(latest),
      },
    ];
  }, [platformTab, activeLivePosts, threadsLive.posts, tiktokRecords, onSelectMetaPost, onEditPerformance]);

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

  const isAnyLiveLoading = metaLive.loading || threadsLive.loading;

  return (
    <div className="space-y-4">
      {/* ZONA 0: Switcher Platform Global (Semua | IG | Threads | TikTok) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabPillGlide
          size="sm"
          ariaLabel="Pilih platform dashboard"
          value={platformTab}
          onChange={(next) => setPlatformTab(next)}
          activeBg="#0B4F19"
          activeText="#F6F3EB"
          options={[
            { id: "all" as const, label: "Semua" },
            {
              id: "instagram" as const,
              label: "Instagram",
              icon: <StudioPlatformIcon platform="instagram" size={11} />,
            },
            {
              id: "threads" as const,
              label: "Threads",
              icon: <StudioPlatformIcon platform="threads" size={11} />,
            },
            {
              id: "tiktok" as const,
              label: "TikTok",
              icon: <StudioPlatformIcon platform="tiktok" size={11} />,
            },
          ]}
        />

        <MagneticButton
          disabled={isAnyLiveLoading}
          onClick={onRefreshMeta}
          className="ts-btn h-9 px-3 bg-[#FFFFFF] text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={12} className={isAnyLiveLoading ? "animate-spin" : ""} aria-hidden="true" />
          <span>Sinkron Live</span>
        </MagneticButton>
      </div>

      {/* ZONA 1: Strip Akun & KPI Multi-Platform */}
      <section className="ts-card p-3 sm:p-3.5 bg-[#FFFFFF] space-y-2.5" aria-label="Ringkasan akun dan KPI">
        {/* Strip status akun terhubung */}
        <div className="flex flex-wrap items-center gap-2">
          {(platformTab === "all" || platformTab === "instagram") && metaLive.connected && metaLive.account && (
            <div className="ts-card-flat px-2.5 py-1.5 bg-[#FCE8EC] inline-flex items-center gap-2 min-w-0">
              {metaLive.account.profilePictureUrl ? (
                <img
                  src={metaLive.account.profilePictureUrl}
                  alt={metaLive.account.username}
                  className="h-7 w-7 rounded-full border border-[#161614] object-cover shrink-0"
                />
              ) : (
                <StudioPlatformIcon platform="instagram" size={14} />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-black text-[#161614] leading-tight truncate">
                  IG · @{metaLive.account.username}
                </p>
                <p className="text-[10px] font-bold text-[#42423D] tabular-nums">
                  {fmtNum(metaLive.account.followersCount)} pengikut · {fmtNum(metaLive.account.mediaCount)} post
                </p>
              </div>
            </div>
          )}

          {(platformTab === "all" || platformTab === "threads") && threadsLive.connected && threadsLive.account && (
            <div className="ts-card-flat px-2.5 py-1.5 bg-[#F0EBFE] inline-flex items-center gap-2 min-w-0">
              {threadsLive.account.profilePictureUrl ? (
                <img
                  src={threadsLive.account.profilePictureUrl}
                  alt={threadsLive.account.username}
                  className="h-7 w-7 rounded-full border border-[#161614] object-cover shrink-0"
                />
              ) : (
                <StudioPlatformIcon platform="threads" size={14} />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-black text-[#161614] leading-tight truncate">
                  Threads · @{threadsLive.account.username}
                </p>
                <p className="text-[10px] font-bold text-[#42423D] tabular-nums">
                  {fmtNum(threadsLive.account.followersCount)} pengikut · {threadsLive.posts.length} utas
                </p>
              </div>
            </div>
          )}

          {(platformTab === "all" || platformTab === "tiktok") && (
            <div className="ts-card-flat px-2.5 py-1.5 bg-[#E6F9FD] inline-flex items-center gap-2">
              <span className="h-7 w-7 rounded-full border border-[#161614] bg-[#A5E8F5] inline-flex items-center justify-center shrink-0">
                <StudioPlatformIcon platform="tiktok" size={13} />
              </span>
              <div>
                <p className="text-[11px] font-black text-[#161614] leading-tight">TikTok</p>
                <p className="text-[10px] font-bold text-[#42423D] tabular-nums">
                  {tiktokRecords.length} postingan tercatat
                </p>
              </div>
              {platformTab === "tiktok" && (
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="ts-btn h-7 px-2 bg-[#F6D658] text-[10px] inline-flex items-center gap-1 ml-1 cursor-pointer"
                >
                  <Plus size={11} strokeWidth={2.5} aria-hidden="true" />
                  <span>Catat / Scan AI</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 4 Kotak KPI Adaptif */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="ts-card-flat px-2.5 py-2 bg-[#A5E8F5]">
            <p className="text-[10px] font-black uppercase text-[#161614]">
              Views ({kpi.count} Post)
            </p>
            <p className="text-lg font-black tabular-nums text-[#161614]">{fmtNum(kpi.views)}</p>
          </div>

          {platformTab === "threads" ? (
            <div className="ts-card-flat px-2.5 py-2 bg-[#D4C6FA]">
              <p className="text-[10px] font-black uppercase text-[#161614]">Replies & Repost</p>
              <p className="text-lg font-black tabular-nums text-[#161614]">
                {fmtNum(kpi.comments + kpi.shares)}
              </p>
            </div>
          ) : (
            <div className="ts-card-flat px-2.5 py-2 bg-[#F6D658]">
              <p className="text-[10px] font-black uppercase text-[#161614]">Reach</p>
              <p className="text-lg font-black tabular-nums text-[#161614]">{fmtNum(kpi.reach)}</p>
            </div>
          )}

          <div className="ts-card-flat px-2.5 py-2 bg-[#F4B6C2]">
            <p className="text-[10px] font-black uppercase text-[#161614]">Likes</p>
            <p className="text-lg font-black tabular-nums text-[#161614]">{fmtNum(kpi.likes)}</p>
          </div>

          <div
            className="ts-card-flat px-2.5 py-2"
            style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
          >
            <p className="text-[10px] font-black uppercase text-[#D4E8CE]">Avg ER</p>
            <p className="text-lg font-black tabular-nums text-[#F6F3EB]">
              {kpi.er === null ? "-" : `${kpi.er}%`}
            </p>
          </div>
        </div>
      </section>

      {/* ZONA 2: Grafik Tren Harian (7 col) + 4 Kartu Sorotan Mini 2x2 (5 col) */}
      {platformTab !== "tiktok" ? (
        (activeDailyInsights.length > 0 || highlights.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
            <div className="lg:col-span-7 flex flex-col">
              <StudioDailyChart
                dailyInsights={activeDailyInsights}
                posts={activeLivePosts}
              />
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
              {highlights.map((item, idx) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  style={{ animationDelay: `${idx * 50}ms` }}
                  className="ts-card ts-stagger group p-2 bg-[#FFFFFF] hover:bg-[#FBF9F4] text-left flex flex-col justify-between gap-1.5 cursor-pointer"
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
                        title="Dibanding rata-rata views"
                        className="ts-tag text-[9px] py-0.5 px-1 bg-[#161614] tabular-nums"
                        style={{ color: "#F6D658" }}
                      >
                        {item.multiplier}
                      </span>
                    )}
                  </div>

                  <div className="w-full h-[98px] sm:h-[106px] border-2 border-[#161614] rounded-[3px] overflow-hidden bg-[#E6E1D6]">
                    {item.platform === "threads" ? (
                      <ThreadsPostCover
                        text={item.caption || item.title}
                        thumbnailUrl={item.thumbnailUrl}
                        format={item.format}
                        username={threadsLive.account?.username || "tanabrew.tm"}
                        compact
                      />
                    ) : item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ backgroundColor: PLATFORM_META[item.platform].soft }}
                      >
                        <StudioPlatformIcon platform={item.platform} size={22} />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-[#161614] line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-[10px] font-extrabold text-[#0B4F19] tabular-nums mt-0.5">
                      {item.metricText}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )
      ) : (
        /* Mode Fokus TikTok */
        <section className="ts-card p-3.5 sm:p-4 bg-[#FFFFFF] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-black text-[#161614]">
                Postingan TikTok Tercatat ({tiktokRecords.length})
              </h2>
              <p className="text-[11px] font-semibold text-[#52524C]">
                Masukkan lewat Catat Manual atau Scan Screenshot AI untuk rekap performa TikTok.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn ts-btn-primary h-9 px-3 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Catat TikTok</span>
            </button>
          </div>

          {tiktokRecords.length === 0 ? (
            <div className="ts-card-flat p-6 bg-[#E6F9FD] text-center space-y-2">
              <p className="text-xs font-black text-[#161614]">Belum ada catatan postingan TikTok</p>
              <p className="text-[11px] font-semibold text-[#42423D]">
                Klik Catat TikTok di atas — bisa upload screenshot analitik TikTok supaya AI otomatis isi semua angkanya.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {tiktokRecords.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onEditPerformance(r)}
                  className="ts-card-flat p-2.5 bg-[#E6F9FD] hover:bg-[#A5E8F5]/50 text-left space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1">
                    <PlatformTag platform="tiktok" compact />
                    <span className="text-[10px] font-bold text-[#42423D]">{r.recordedAt}</span>
                  </div>
                  <p className="text-xs font-black text-[#161614] line-clamp-2">{r.contentTitle}</p>
                  <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-extrabold tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-[#0B4F19]">
                      <Eye size={10} aria-hidden="true" />
                      {fmtNum(r.views)}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Heart size={10} className="text-[#B91C1C]" aria-hidden="true" />
                      {fmtNum(r.likes)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                      <MessageCircle size={10} aria-hidden="true" />
                      {fmtNum(r.comments)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ZONA 3: Galeri Postingan Live (IG / Threads / Gabungan) */}
      {platformTab !== "tiktok" && (
        <StudioMetaLiveCard
          posts={activeLivePosts}
          loading={isAnyLiveLoading}
          connected={
            platformTab === "threads"
              ? threadsLive.connected
              : platformTab === "instagram"
                ? metaLive.connected
                : metaLive.connected || threadsLive.connected
          }
          insightsAvailable={
            platformTab === "threads"
              ? threadsLive.insightsAvailable
              : platformTab === "instagram"
                ? metaLive.insightsAvailable
                : metaLive.insightsAvailable || threadsLive.insightsAvailable
          }
          title={
            platformTab === "threads"
              ? "Galeri Utas Threads Live"
              : platformTab === "instagram"
                ? "Galeri Instagram Live"
                : "Galeri Postingan Live (IG & Threads)"
          }
          username={threadsLive.account?.username || metaLive.account?.username || "tanabrew.tm"}
          postLimit={postLimit}
          onChangeLimit={onChangePostLimit}
          onSelectPost={onSelectMetaPost}
        />
      )}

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
