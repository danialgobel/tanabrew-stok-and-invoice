import { useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  Plus,
  RefreshCw,
  Repeat2,
  Share2,
  Users,
} from "lucide-react";
import {
  EMPTY_STUDIO_ROLES_CONFIG,
  PLATFORM_META,
  STUDIO_ROLE_META,
  type ContentActivityLog,
  type ContentPerformance,
  type ContentStatus,
  type ContentVariant,
  type StudioContent,
  type StudioRolesConfig,
} from "@/types/studio";
import {
  calculateEngagementRate,
  formatStudioShortDate,
  formatTimestampLabel,
  getMyTurnContents,
} from "@/lib/studioService";
import { PlatformTag, StatusTag, StudioPlatformIcon } from "./StudioBadges";
import {
  StudioMetaLiveCard,
  ThreadsPostCover,
  formatDurationSec,
  type MetaDailyInsightPoint,
  type MetaLivePost,
  type MetaLiveState,
} from "./StudioMetaLiveCard";
import { StudioDailyChart } from "./StudioDailyChart";
import { MagneticButton, TabPillGlide } from "./StudioMotion";

interface StudioDashboardProps {
  currentUid: string;
  rolesConfig?: StudioRolesConfig;
  contents: StudioContent[];
  variants: ContentVariant[];
  records: ContentPerformance[];
  logs: ContentActivityLog[];
  metaLive: MetaLiveState;
  threadsLive: MetaLiveState;
  tiktokLive: MetaLiveState;
  postLimit: 12 | 24;
  onChangePostLimit: (limit: 12 | 24) => void;
  onRefreshMeta: () => void;
  onSelectMetaPost: (post: MetaLivePost) => void;
  onOpenContent: (contentId: string) => void;
  onOpenCalendar: () => void;
  onNavigateWorkspaceStatus: (status: "all" | ContentStatus) => void;
  onNavigateWorkspaceQuickFilter: (filter: "overdue" | "unassigned") => void;
  onCreateContent: () => void;
  onCreateIdea: () => void;
  onOpenQuickLog: () => void;
  onEditPerformance: (record: ContentPerformance) => void;
}

type DashboardPlatformTab = "all" | "instagram" | "threads" | "tiktok";

const fmtNum = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

const AccountAvatar = ({
  platform,
  src,
  username,
  large = false,
}: {
  platform: "instagram" | "threads" | "tiktok";
  src?: string;
  username: string;
  large?: boolean;
}) => {
  const [failed, setFailed] = useState(false);
  const avatarClass = large ? "h-14 w-14 sm:h-16 sm:w-16" : "h-12 w-12 sm:h-14 sm:w-14";
  const badgeClass = large ? "h-7 w-7 -bottom-1 -right-1" : "h-6 w-6 -bottom-1 -right-1";
  const px = large ? 64 : 56;

  return (
    <div className="relative shrink-0">
      {src && !failed ? (
        <img
          src={src}
          alt={`Foto profil @${username}`}
          width={px}
          height={px}
          onError={() => setFailed(true)}
          className={`${avatarClass} rounded-full border-2 border-[#161614] object-cover bg-[#FFFFFF]`}
        />
      ) : (
        <span
          className={`${avatarClass} rounded-full border-2 border-[#161614] inline-flex items-center justify-center`}
          style={{ backgroundColor: PLATFORM_META[platform].bg }}
        >
          <StudioPlatformIcon platform={platform} size={large ? 26 : 22} />
        </span>
      )}
      <span
        className={`absolute ${badgeClass} rounded-full border-2 border-[#161614] inline-flex items-center justify-center shadow-[1px_1px_0px_#161614]`}
        style={{ backgroundColor: PLATFORM_META[platform].bg }}
      >
        <StudioPlatformIcon platform={platform} size={large ? 14 : 12} />
      </span>
    </div>
  );
};

export const StudioDashboard = ({
  currentUid,
  rolesConfig = EMPTY_STUDIO_ROLES_CONFIG,
  contents,
  variants,
  records,
  logs,
  metaLive,
  threadsLive,
  tiktokLive,
  postLimit,
  onChangePostLimit,
  onRefreshMeta,
  onSelectMetaPost,
  onOpenContent,
  onOpenCalendar,
  onNavigateWorkspaceStatus,
  onNavigateWorkspaceQuickFilter,
  onCreateContent,
  onCreateIdea,
  onOpenQuickLog,
  onEditPerformance,
}: StudioDashboardProps) => {
  const [platformTab, setPlatformTab] = useState<DashboardPlatformTab>("all");
  const todayIso = new Date().toISOString().slice(0, 10);

  const countByStatus = (status: ContentStatus) =>
    contents.filter((c) =>
      status === "Terjadwal"
        ? c.status === "Terjadwal" || c.status === "Direncanakan"
        : c.status === status
    ).length;

  const overviewCards: {
    label: string;
    filterStatus: "all" | ContentStatus;
    value: number;
    bg: string;
    text: string;
  }[] = [
    { label: "Total", filterStatus: "all", value: contents.length, bg: "#FFFFFF", text: "#161614" },
    { label: "Terjadwal", filterStatus: "Terjadwal", value: countByStatus("Terjadwal"), bg: "#A5E8F5", text: "#161614" },
    { label: "Produksi", filterStatus: "Produksi", value: countByStatus("Produksi"), bg: "#F4B6C2", text: "#161614" },
    { label: "Editing", filterStatus: "Editing", value: countByStatus("Editing"), bg: "#D4C6FA", text: "#161614" },
    { label: "Siap", filterStatus: "Siap Tayang", value: countByStatus("Siap Tayang"), bg: "#F6D658", text: "#161614" },
    { label: "Tayang", filterStatus: "Tayang", value: countByStatus("Tayang"), bg: "#0B4F19", text: "#F6F3EB" },
  ];

  // Gabungan semua postingan live (IG + Threads + TikTok)
  const combinedLivePosts = useMemo<MetaLivePost[]>(() => {
    const ig = metaLive.posts.map((p) => ({ ...p, platform: "instagram" as const }));
    const th = threadsLive.posts.map((p) => ({ ...p, platform: "threads" as const }));
    const tt = tiktokLive.posts.map((p) => ({ ...p, platform: "tiktok" as const }));
    return [...ig, ...th, ...tt];
  }, [metaLive.posts, threadsLive.posts, tiktokLive.posts]);

  const tiktokManualRecords = useMemo(
    () => records.filter((r) => r.platform === "tiktok"),
    [records]
  );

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
    if (platformTab === "instagram")
      return metaLive.posts.map((p) => ({ ...p, platform: "instagram" as const }));
    if (platformTab === "threads")
      return threadsLive.posts.map((p) => ({ ...p, platform: "threads" as const }));
    if (platformTab === "tiktok")
      return tiktokLive.posts.map((p) => ({ ...p, platform: "tiktok" as const }));
    return combinedLivePosts;
  }, [platformTab, metaLive.posts, threadsLive.posts, tiktokLive.posts, combinedLivePosts]);

  const activeDailyInsights = useMemo(() => {
    if (platformTab === "instagram") return metaLive.dailyInsights;
    if (platformTab === "threads") return threadsLive.dailyInsights;
    if (platformTab === "tiktok") return []; // TikTok otomatis tampil grafik per video terbaru
    return combinedDailyInsights;
  }, [platformTab, metaLive.dailyInsights, threadsLive.dailyInsights, combinedDailyInsights]);

  // KPI sesuai tab platform aktif
  const kpi = useMemo(() => {
    const basePosts = activeLivePosts;
    // Tambahkan catatan manual TikTok hanya bila TikTok Live belum tersambung
    const extraTt =
      !tiktokLive.connected && (platformTab === "all" || platformTab === "tiktok")
        ? tiktokManualRecords
        : [];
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
    const er = calculateEngagementRate({ reach, views, likes, comments, shares, saves });
    return { views, reach, likes, comments, shares, er, count: basePosts.length + extraTt.length };
  }, [platformTab, activeLivePosts, tiktokLive.connected, tiktokManualRecords]);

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
    timestamp?: string;
    recordedAt?: string;
    likes?: number;
    comments?: number;
    reposts?: number;
    duration?: number;
    metricText: string;
    multiplier?: string | null;
    onClick: () => void;
  };

  const highlights = useMemo<HighlightItem[]>(() => {
    if (activeLivePosts.length === 0) {
      if (platformTab === "tiktok" && tiktokManualRecords.length > 0) {
        const topV = [...tiktokManualRecords].sort((a, b) => b.views - a.views)[0];
        const topL = [...tiktokManualRecords].sort((a, b) => b.likes - a.likes)[0];
        return [
          {
            key: "ttm-v",
            label: "Top Views",
            badgeBg: "#A5E8F5",
            icon: Eye,
            platform: "tiktok",
            title: topV.contentTitle,
            format: topV.format,
            metricText: `${fmtNum(topV.views)} views`,
            onClick: () => onEditPerformance(topV),
          },
          {
            key: "ttm-l",
            label: "Top Likes",
            badgeBg: "#F4B6C2",
            icon: Heart,
            platform: "tiktok",
            title: topL.contentTitle,
            format: topL.format,
            metricText: `${fmtNum(topL.likes)} likes`,
            onClick: () => onEditPerformance(topL),
          },
        ];
      }
      return [];
    }

    const avg = activeLivePosts.reduce((s, p) => s + p.views, 0) / activeLivePosts.length;
    const mult = (v: number) =>
      avg > 0 && v / avg >= 1.1 ? `${(v / avg).toFixed(1).replace(".", ",")}×` : null;

    const topViews = [...activeLivePosts].sort((a, b) => b.views - a.views || b.likes - a.likes)[0];
    const topLikes = [...activeLivePosts].sort((a, b) => b.likes - a.likes || b.views - a.views)[0];

    let thirdCard = [...activeLivePosts].sort((a, b) => b.reach - a.reach || b.views - a.views)[0];
    let thirdLabel = "Top Reach";
    let thirdBg = "#F6D658";
    let thirdIcon = Users;
    let thirdMetric = `${fmtNum(thirdCard.reach)} reach`;

    if (platformTab === "all" && tiktokLive.posts.length > 0) {
      thirdCard = [...tiktokLive.posts].sort((a, b) => b.views - a.views)[0];
      thirdLabel = "Top TikTok";
      thirdBg = "#A5E8F5";
      thirdIcon = Eye;
      thirdMetric = `${fmtNum(thirdCard.views)} views`;
    } else if (platformTab === "all" && threadsLive.posts.length > 0) {
      thirdCard = [...threadsLive.posts].sort((a, b) => b.views - a.views)[0];
      thirdLabel = "Top Threads";
      thirdBg = "#D4C6FA";
      thirdIcon = Eye;
      thirdMetric = `${fmtNum(thirdCard.views)} views`;
    } else if (platformTab === "threads") {
      thirdCard = [...activeLivePosts].sort((a, b) => b.shares - a.shares || b.views - a.views)[0];
      thirdLabel = "Top Repost";
      thirdBg = "#D4C6FA";
      thirdIcon = Repeat2;
      thirdMetric = `${fmtNum(thirdCard.shares)} repost`;
    } else if (platformTab === "tiktok") {
      thirdCard = [...activeLivePosts].sort((a, b) => b.shares - a.shares || b.views - a.views)[0];
      thirdLabel = "Top Share";
      thirdBg = "#F6D658";
      thirdIcon = Share2;
      thirdMetric = `${fmtNum(thirdCard.shares)} share`;
    }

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
        timestamp: topViews.timestamp,
        recordedAt: topViews.recordedAt,
        likes: topViews.likes,
        comments: topViews.comments,
        reposts: topViews.reposts ?? topViews.shares,
        duration: topViews.duration,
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
        timestamp: topLikes.timestamp,
        recordedAt: topLikes.recordedAt,
        likes: topLikes.likes,
        comments: topLikes.comments,
        reposts: topLikes.reposts ?? topLikes.shares,
        duration: topLikes.duration,
        metricText: `${fmtNum(topLikes.likes)} likes`,
        multiplier: mult(topLikes.views),
        onClick: () => onSelectMetaPost(topLikes),
      },
      {
        key: "third",
        label: thirdLabel,
        badgeBg: thirdBg,
        icon: thirdIcon,
        platform: thirdCard.platform || "instagram",
        title: thirdCard.title,
        caption: thirdCard.caption,
        format: thirdCard.format,
        thumbnailUrl: thirdCard.thumbnailUrl,
        timestamp: thirdCard.timestamp,
        recordedAt: thirdCard.recordedAt,
        likes: thirdCard.likes,
        comments: thirdCard.comments,
        reposts: thirdCard.reposts ?? thirdCard.shares,
        duration: thirdCard.duration,
        metricText: thirdMetric,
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
        timestamp: latest.timestamp,
        recordedAt: latest.recordedAt,
        likes: latest.likes,
        comments: latest.comments,
        reposts: latest.reposts ?? latest.shares,
        duration: latest.duration,
        metricText: latest.views > 0 ? `${fmtNum(latest.views)} views` : `${fmtNum(latest.likes)} likes`,
        multiplier: mult(latest.views),
        onClick: () => onSelectMetaPost(latest),
      },
    ];
  }, [platformTab, activeLivePosts, threadsLive.posts, tiktokLive.posts, tiktokManualRecords, onSelectMetaPost, onEditPerformance]);

  const myStudioRoles = rolesConfig.roleAssignments?.[currentUid]?.roles || [];
  const myTurnTasks = useMemo(
    () => getMyTurnContents(contents, currentUid, rolesConfig),
    [contents, currentUid, rolesConfig]
  );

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

  const isAnyLiveLoading = metaLive.loading || threadsLive.loading || tiktokLive.loading;
  const connectedCount = [metaLive.connected, threadsLive.connected, tiktokLive.connected].filter(Boolean).length;

  const igTotalViews = useMemo(
    () => metaLive.posts.reduce((s, p) => s + p.views, 0),
    [metaLive.posts]
  );
  const threadsTotalViews = useMemo(
    () => threadsLive.posts.reduce((s, p) => s + p.views, 0),
    [threadsLive.posts]
  );
  const tiktokTotalLikes = useMemo(
    () =>
      tiktokLive.account?.totalLikes ??
      tiktokLive.posts.reduce((s, p) => s + p.likes, 0),
    [tiktokLive.account, tiktokLive.posts]
  );

  const accountCards = useMemo(
    () => [
      {
        id: "instagram" as const,
        label: "Instagram",
        bg: "#FCE8EC",
        state: metaLive,
        stats: metaLive.account
          ? [
              { label: "Pengikut", value: fmtNum(metaLive.account.followersCount) },
              { label: "Postingan", value: fmtNum(metaLive.account.mediaCount) },
              { label: "Views Live", value: fmtNum(igTotalViews) },
            ]
          : [],
      },
      {
        id: "threads" as const,
        label: "Threads",
        bg: "#F0EBFE",
        state: threadsLive,
        stats: threadsLive.account
          ? [
              { label: "Pengikut", value: fmtNum(threadsLive.account.followersCount) },
              { label: "Utas Live", value: fmtNum(threadsLive.posts.length) },
              { label: "Views Live", value: fmtNum(threadsTotalViews) },
            ]
          : [],
      },
      {
        id: "tiktok" as const,
        label: "TikTok",
        bg: PLATFORM_META.tiktok.soft,
        state: tiktokLive,
        stats: tiktokLive.account
          ? [
              { label: "Pengikut", value: fmtNum(tiktokLive.account.followersCount) },
              { label: "Video", value: fmtNum(tiktokLive.account.mediaCount) },
              { label: "Total Likes", value: fmtNum(tiktokTotalLikes) },
            ]
          : [],
      },
    ],
    [metaLive, threadsLive, tiktokLive, igTotalViews, threadsTotalViews, tiktokTotalLikes]
  );

  const visibleAccounts =
    platformTab === "all"
      ? accountCards
      : accountCards.filter((acc) => acc.id === platformTab);

  return (
    <div className="space-y-4">
      {/* ZONA 0: Switcher Platform Global (bebas potong teks di HP maupun Desktop) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <TabPillGlide
          size="lg"
          scrollable
          ariaLabel="Pilih platform dashboard"
          value={platformTab}
          onChange={(next) => setPlatformTab(next)}
          activeBg="#0B4F19"
          activeText="#F6F3EB"
          className="w-full sm:w-auto"
          options={[
            { id: "all" as const, label: "Semua" },
            {
              id: "instagram" as const,
              label: "Instagram",
              icon: <StudioPlatformIcon platform="instagram" size={15} />,
            },
            {
              id: "threads" as const,
              label: "Threads",
              icon: <StudioPlatformIcon platform="threads" size={15} />,
            },
            {
              id: "tiktok" as const,
              label: "TikTok",
              icon: <StudioPlatformIcon platform="tiktok" size={15} />,
            },
          ]}
        />

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <span className="sm:hidden text-xs font-extrabold text-[#42423D] tabular-nums">
            {isAnyLiveLoading
              ? "Menyinkronkan akun..."
              : `${connectedCount} dari 3 akun tersambung`}
          </span>
          <MagneticButton
            disabled={isAnyLiveLoading}
            onClick={onRefreshMeta}
            className="ts-btn min-h-[44px] h-11 px-4 bg-[#FFFFFF] text-xs sm:text-[13px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw size={14} className={isAnyLiveLoading ? "animate-spin" : ""} aria-hidden="true" />
            <span>Sinkron</span>
          </MagneticButton>
        </div>
      </div>

      {/* ZONA 1: Kartu Profil 3 Akun (Legible & Proporsional di HP & Desktop) + 4 KPI Adaptif */}
      <section className="ts-card p-3.5 sm:p-4 bg-[#FFFFFF] space-y-3.5" aria-label="Ringkasan akun dan KPI">
        {platformTab === "all" ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {visibleAccounts.map((acc) => {
              const connected = acc.state.connected && acc.state.account;
              return connected && acc.state.account ? (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setPlatformTab(acc.id)}
                  className="ts-card-flat p-3.5 sm:p-4 text-left flex flex-col justify-between gap-3 cursor-pointer hover:translate-y-[-1px] transition-transform"
                  style={{ backgroundColor: acc.bg }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AccountAvatar
                      platform={acc.id}
                      src={acc.state.account.profilePictureUrl}
                      username={acc.state.account.username}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-extrabold text-[#42423D]">
                        {acc.label}
                      </p>
                      <p className="text-base sm:text-[17px] font-black text-[#161614] leading-tight truncate mt-0.5">
                        @{acc.state.account.username}
                      </p>
                      {acc.state.account.name &&
                        acc.state.account.name.toLowerCase() !==
                          acc.state.account.username.toLowerCase() && (
                          <p className="text-xs font-semibold text-[#42423D] truncate mt-0.5">
                            {acc.state.account.name}
                          </p>
                        )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t-2 border-[#161614]/15 pt-2.5">
                    {acc.stats.map((st) => (
                      <div key={st.label} className="min-w-0">
                        <p className="text-[10px] sm:text-[11px] font-bold uppercase text-[#52524C] truncate">
                          {st.label}
                        </p>
                        <p className="text-sm sm:text-base font-black text-[#161614] tabular-nums leading-tight mt-0.5">
                          {st.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </button>
              ) : (
                <div
                  key={acc.id}
                  className="ts-card-flat p-3.5 sm:p-4 flex flex-col justify-between gap-3"
                  style={{ backgroundColor: acc.bg }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AccountAvatar platform={acc.id} username={acc.label} />
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-black text-[#161614] leading-tight">
                        {acc.label}
                      </p>
                      <p className="text-xs font-bold text-[#42423D] mt-0.5">
                        {acc.state.loading
                          ? "Mengecek koneksi..."
                          : acc.state.error
                            ? acc.state.error
                            : "Belum dihubungkan"}
                      </p>
                    </div>
                  </div>
                  {acc.state.error && !acc.state.loading && (
                    <button
                      type="button"
                      onClick={onRefreshMeta}
                      className="ts-btn min-h-[40px] px-3 bg-[#FFFFFF] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      <span>Coba Lagi</span>
                    </button>
                  )}
                  {acc.id === "tiktok" && acc.state.authUrl && !acc.state.loading && (
                    <a
                      href={acc.state.authUrl}
                      className="ts-btn min-h-[44px] px-3 bg-[#F6D658] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Hubungkan TikTok</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          visibleAccounts.map((acc) => {
            const connected = acc.state.connected && acc.state.account;
            return connected && acc.state.account ? (
              <div
                key={acc.id}
                className="ts-card-flat p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                style={{ backgroundColor: acc.bg }}
              >
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <AccountAvatar
                    platform={acc.id}
                    src={acc.state.account.profilePictureUrl}
                    username={acc.state.account.username}
                    large
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="ts-tag text-[11px] py-0.5 px-2 inline-flex items-center gap-1"
                        style={{ backgroundColor: PLATFORM_META[acc.id].bg }}
                      >
                        <StudioPlatformIcon platform={acc.id} size={12} />
                        <span>{acc.label}</span>
                      </span>
                      <span className="ts-tag text-[10.5px] py-0.5 px-2 bg-[#C8E6C3]">
                        Tersambung Live
                      </span>
                    </div>
                    <p className="text-xl sm:text-2xl font-black text-[#161614] leading-tight truncate mt-1">
                      @{acc.state.account.username}
                    </p>
                    {acc.state.account.name &&
                      acc.state.account.name.toLowerCase() !==
                        acc.state.account.username.toLowerCase() && (
                        <p className="text-xs sm:text-sm font-bold text-[#42423D] truncate mt-0.5">
                          {acc.state.account.name}
                        </p>
                      )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-2.5 shrink-0">
                  {acc.stats.map((st) => (
                    <div
                      key={st.label}
                      className="border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] px-2.5 py-2 sm:px-4 sm:py-2.5 min-w-0 sm:min-w-[104px]"
                    >
                      <p className="text-[10px] sm:text-[11px] font-bold uppercase text-[#52524C] truncate">
                        {st.label}
                      </p>
                      <p className="text-base sm:text-xl font-black text-[#161614] tabular-nums leading-tight mt-0.5 truncate">
                        {st.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                key={acc.id}
                className="ts-card-flat p-4 flex flex-wrap items-center justify-between gap-3"
                style={{ backgroundColor: acc.bg }}
              >
                <div className="flex items-center gap-3">
                  <AccountAvatar platform={acc.id} username={acc.label} large />
                  <div>
                    <p className="text-lg font-black text-[#161614]">{acc.label}</p>
                    <p className="text-xs font-bold text-[#42423D]">
                      {acc.state.loading
                        ? "Mengecek koneksi..."
                        : acc.state.error
                          ? acc.state.error
                          : "Belum dihubungkan"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {acc.state.error && !acc.state.loading && (
                    <button
                      type="button"
                      onClick={onRefreshMeta}
                      className="ts-btn min-h-[44px] px-4 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      <span>Coba Lagi</span>
                    </button>
                  )}
                  {acc.id === "tiktok" && acc.state.authUrl && !acc.state.loading && (
                    <a
                      href={acc.state.authUrl}
                      className="ts-btn min-h-[44px] px-4 bg-[#F6D658] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Hubungkan TikTok</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* 4 Kotak KPI Adaptif */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="ts-card-flat px-3 py-2.5 bg-[#A5E8F5]">
            <p className="text-[10.5px] sm:text-[11px] font-black uppercase text-[#161614]">
              Views ({kpi.count} Post)
            </p>
            <p className="text-xl sm:text-2xl font-black tabular-nums text-[#161614] mt-0.5">
              {fmtNum(kpi.views)}
            </p>
          </div>

          {platformTab === "threads" ? (
            <div className="ts-card-flat px-3 py-2.5 bg-[#D4C6FA]">
              <p className="text-[10.5px] sm:text-[11px] font-black uppercase text-[#161614]">
                Replies & Repost
              </p>
              <p className="text-xl sm:text-2xl font-black tabular-nums text-[#161614] mt-0.5">
                {fmtNum(kpi.comments + kpi.shares)}
              </p>
            </div>
          ) : platformTab === "tiktok" ? (
            <div className="ts-card-flat px-3 py-2.5 bg-[#F6D658]">
              <p className="text-[10.5px] sm:text-[11px] font-black uppercase text-[#161614]">
                Komen & Share
              </p>
              <p className="text-xl sm:text-2xl font-black tabular-nums text-[#161614] mt-0.5">
                {fmtNum(kpi.comments + kpi.shares)}
              </p>
            </div>
          ) : (
            <div className="ts-card-flat px-3 py-2.5 bg-[#F6D658]">
              <p className="text-[10.5px] sm:text-[11px] font-black uppercase text-[#161614]">
                Reach
              </p>
              <p className="text-xl sm:text-2xl font-black tabular-nums text-[#161614] mt-0.5">
                {fmtNum(kpi.reach)}
              </p>
            </div>
          )}

          <div className="ts-card-flat px-3 py-2.5 bg-[#F4B6C2]">
            <p className="text-[10.5px] sm:text-[11px] font-black uppercase text-[#161614]">
              Likes
            </p>
            <p className="text-xl sm:text-2xl font-black tabular-nums text-[#161614] mt-0.5">
              {fmtNum(kpi.likes)}
            </p>
          </div>

          <div
            className="ts-card-flat px-3 py-2.5"
            style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
          >
            <p className="text-[10.5px] sm:text-[11px] font-black uppercase text-[#D4E8CE]">
              Avg ER
            </p>
            <p className="text-xl sm:text-2xl font-black tabular-nums text-[#F6F3EB] mt-0.5">
              {kpi.er === null ? "-" : `${kpi.er}%`}
            </p>
          </div>
        </div>
      </section>

      {/* ZONA 2: Grafik Tren / Per Video (7 col) + 4 Kartu Sorotan Mini 2x2 (5 col) */}
      {(activeDailyInsights.length > 0 || activeLivePosts.length > 0 || highlights.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <StudioDailyChart
              dailyInsights={activeDailyInsights}
              posts={activeLivePosts}
            />
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
            {highlights.map((item, idx) => {
              const dur = item.platform === "tiktok" ? formatDurationSec(item.duration) : "";
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  style={{ animationDelay: `${idx * 50}ms` }}
                  className="ts-card ts-stagger group p-2 bg-[#FFFFFF] hover:bg-[#FBF9F4] text-left flex flex-col justify-between gap-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className="ts-tag text-[10.5px] py-0.5 px-1.5 text-[#161614]"
                      style={{ backgroundColor: item.badgeBg }}
                    >
                      <item.icon size={10} aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.multiplier && (
                      <span
                        title="Dibanding rata-rata views"
                        className="ts-tag text-[10.5px] py-0.5 px-1.5 bg-[#161614] tabular-nums"
                        style={{ color: "#F6D658" }}
                      >
                        {item.multiplier}
                      </span>
                    )}
                  </div>

                  <div
                    className={`relative w-full border-2 border-[#161614] rounded-[3px] overflow-hidden ${
                      item.platform === "threads"
                        ? "min-h-[156px] bg-[#FFFFFF]"
                        : "h-[124px] sm:h-[136px] bg-[#E6E1D6]"
                    }`}
                  >
                    {item.platform === "threads" ? (
                      <ThreadsPostCover
                        text={item.caption || item.title}
                        thumbnailUrl={item.thumbnailUrl}
                        format={item.format}
                        username={threadsLive.account?.username || "tanabrew.tm"}
                        avatarUrl={threadsLive.account?.profilePictureUrl}
                        timestamp={item.timestamp}
                        recordedAt={item.recordedAt}
                        likes={item.likes}
                        comments={item.comments}
                        reposts={item.reposts}
                        compact
                      />
                    ) : item.thumbnailUrl ? (
                      <>
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          width={240}
                          height={136}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                        {dur && (
                          <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded-[2px] bg-[#161614]/85 text-[#F6F3EB] text-[10px] font-black tabular-nums">
                            {dur}
                          </span>
                        )}
                      </>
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
              );
            })}
          </div>
        </div>
      )}

      {/* Jika tab TikTok dipilih tapi belum dihubungkan & belum ada video live */}
      {platformTab === "tiktok" && !tiktokLive.connected && !tiktokLive.loading && (
        <section
          className="ts-card p-4 flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: PLATFORM_META.tiktok.soft }}
        >
          <div className="space-y-0.5">
            <p className="text-sm font-black text-[#161614]">Hubungkan Akun TikTok @tanabrew.tm</p>
            <p className="text-xs font-semibold text-[#42423D]">
              Login 1 kali untuk menarik profil, cover video, views, likes, komentar, dan share otomatis seterusnya.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {tiktokLive.authUrl && (
              <a
                href={tiktokLive.authUrl}
                className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
              >
                <span>Hubungkan TikTok Sekarang</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn min-h-[44px] px-3.5 bg-[#FFFFFF] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} aria-hidden="true" />
              <span>Catat Manual</span>
            </button>
          </div>
        </section>
      )}

      {/* ZONA 3: Galeri Postingan Live (IG / Threads / TikTok / Gabungan) */}
      <StudioMetaLiveCard
        posts={activeLivePosts}
        loading={isAnyLiveLoading}
        error={
          platformTab === "threads"
            ? threadsLive.error
            : platformTab === "instagram"
              ? metaLive.error
              : platformTab === "tiktok"
                ? tiktokLive.error
                : !metaLive.connected && !threadsLive.connected && !tiktokLive.connected
                  ? metaLive.error || threadsLive.error || tiktokLive.error
                  : undefined
        }
        onRetry={onRefreshMeta}
        connected={
          platformTab === "threads"
            ? threadsLive.connected
            : platformTab === "instagram"
              ? metaLive.connected
              : platformTab === "tiktok"
                ? tiktokLive.connected
                : metaLive.connected || threadsLive.connected || tiktokLive.connected
        }
        insightsAvailable={
          platformTab === "threads"
            ? threadsLive.insightsAvailable
            : platformTab === "instagram"
              ? metaLive.insightsAvailable
              : platformTab === "tiktok"
                ? tiktokLive.insightsAvailable
                : metaLive.insightsAvailable || threadsLive.insightsAvailable || tiktokLive.insightsAvailable
        }
        title={
          platformTab === "threads"
            ? "Galeri Utas Threads Live"
            : platformTab === "instagram"
              ? "Galeri Instagram Live"
              : platformTab === "tiktok"
                ? "Galeri Video TikTok Live"
                : "Galeri Postingan Live (IG · Threads · TikTok)"
        }
        username={threadsLive.account?.username || metaLive.account?.username || "tanabrew.tm"}
        threadsUsername={threadsLive.account?.username || "tanabrew.tm"}
        threadsAvatarUrl={threadsLive.account?.profilePictureUrl || ""}
        postLimit={postLimit}
        onChangeLimit={onChangePostLimit}
        onSelectPost={onSelectMetaPost}
      />

      {/* ZONA 4: Operasional Produksi Ringkas (semua kartu bisa diklik langsung!) */}
      <section className="space-y-2.5" aria-label="Ringkasan produksi konten">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-black text-[#161614]">Status Produksi Tim</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCreateIdea}
              className="ts-btn min-h-[40px] px-3 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Ide</span>
            </button>
            <button
              type="button"
              onClick={onCreateContent}
              className="ts-btn min-h-[40px] px-3 bg-[#FFFFFF] text-[#161614] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>Brief</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">
          {overviewCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateWorkspaceStatus(card.filterStatus)}
              className="ts-card p-2.5 flex flex-col justify-between min-h-[64px] text-left cursor-pointer hover:opacity-95"
              style={{ backgroundColor: card.bg, color: card.text }}
            >
              <p className="text-[11px] font-black opacity-90 truncate">
                {card.label}
              </p>
              <p className="text-xl font-black tabular-nums leading-none mt-1.5">
                {card.value}
              </p>
            </button>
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
                  onClick={onOpenCalendar}
                  className="ts-btn min-h-[36px] px-2.5 text-xs bg-[#F6F3EB] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Calendar size={12} aria-hidden="true" />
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
                      className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F6F3EB] px-1.5 -mx-1.5 rounded-[3px] cursor-pointer"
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

            <section
              className={`ts-card p-3.5 space-y-2 ${
                myTurnTasks.length > 0 ? "bg-[#FEF9E7]" : "bg-[#FBF9F4]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="text-xs sm:text-sm font-black text-[#161614]">
                  Giliran Kamu ({myTurnTasks.length})
                </h3>
                {myStudioRoles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {myStudioRoles.map((rk) => (
                      <span
                        key={rk}
                        style={{ backgroundColor: STUDIO_ROLE_META[rk].bg }}
                        className="ts-tag text-[10px] text-[#161614]"
                      >
                        {STUDIO_ROLE_META[rk].label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {myTurnTasks.length === 0 ? (
                <p className="text-xs font-semibold text-[#52524C]">
                  {myStudioRoles.length > 0
                    ? "Belum ada konten yang sedang menunggu tahap peranmu."
                    : "Belum ada konten yang ditugaskan ke akunmu."}
                </p>
              ) : (
                <div className="divide-y divide-[#161614]/15">
                  {myTurnTasks.slice(0, 5).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenContent(c.id)}
                      className="w-full min-h-[44px] py-2 px-1.5 -mx-1.5 rounded-[3px] text-left hover:bg-[#F6D658]/35 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-black text-[#161614] truncate">{c.title}</p>
                        {c.productionDeadline && (
                          <p className="text-[10.5px] font-semibold text-[#52524C]">
                            Batas: {formatStudioShortDate(c.productionDeadline)}
                          </p>
                        )}
                      </div>
                      <StatusTag status={c.status} />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Kanan: Perlu Perhatian (terhubung ke filter nyata!) & Aktivitas Tim */}
          <div className="space-y-3">
            <section className="ts-card p-3.5 space-y-2">
              <div className="flex items-center gap-1.5">
                <AlertCircle size={14} strokeWidth={2.4} className="text-[#0B4F19]" aria-hidden="true" />
                <h3 className="text-xs sm:text-sm font-black text-[#161614]">Perlu Perhatian</h3>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <button
                  type="button"
                  onClick={() => onNavigateWorkspaceQuickFilter("overdue")}
                  className="ts-card-flat min-h-[60px] p-2 bg-[#F3C1C1] hover:opacity-90 cursor-pointer flex flex-col justify-center"
                >
                  <p className="text-base font-black tabular-nums">{overdueContents.length}</p>
                  <p className="text-[10.5px] font-extrabold leading-tight mt-0.5">Lewat Batas</p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateWorkspaceQuickFilter("unassigned")}
                  className="ts-card-flat min-h-[60px] p-2 bg-[#F6D658] hover:opacity-90 cursor-pointer flex flex-col justify-center"
                >
                  <p className="text-base font-black tabular-nums">{unassignedContents.length}</p>
                  <p className="text-[10.5px] font-extrabold leading-tight mt-0.5">Belum Ada Petugas</p>
                </button>
                <button
                  type="button"
                  onClick={onOpenCalendar}
                  className="ts-card-flat min-h-[60px] p-2 bg-[#E6E1D6] hover:opacity-90 cursor-pointer flex flex-col justify-center"
                >
                  <p className="text-base font-black tabular-nums">{unscheduledContents.length}</p>
                  <p className="text-[10.5px] font-extrabold leading-tight mt-0.5">Tanpa Jadwal</p>
                </button>
              </div>
            </section>

            <section className="ts-card p-3.5 space-y-2">
              <h3 className="text-xs sm:text-sm font-black text-[#161614]">Aktivitas Tim Terbaru</h3>
              {logs.length === 0 ? (
                <p className="text-xs font-semibold text-[#52524C]">Belum ada catatan aktivitas.</p>
              ) : (
                <div className="space-y-2">
                  {logs.slice(0, 5).map((log) => (
                    <div key={log.id} className="border-l-2 border-[#0B4F19] pl-2.5 text-[11px]">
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
