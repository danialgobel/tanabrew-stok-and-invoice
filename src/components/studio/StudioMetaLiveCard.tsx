import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Play,
  RefreshCw,
  Repeat2,
  Send,
  Share2,
} from "lucide-react";
import { PLATFORM_META } from "@/types/studio";
import { StudioPlatformIcon } from "./StudioBadges";

export interface MetaLiveAccount {
  id: string;
  username: string;
  name: string;
  followersCount: number;
  followsCount: number;
  mediaCount: number;
  totalLikes?: number;
  profilePictureUrl: string;
}

export interface MetaDailyInsightPoint {
  date: string;
  label: string;
  reach: number;
  views: number;
}

export interface MetaLivePost {
  id: string;
  platform?: "instagram" | "threads" | "tiktok";
  title: string;
  caption: string;
  mediaType: string;
  format: string;
  thumbnailUrl: string;
  permalink: string;
  timestamp: string;
  recordedAt: string;
  likes: number;
  comments: number;
  views: number;
  reach: number;
  saves: number;
  shares: number;
  reposts?: number;
  quotes?: number;
  duration?: number;
}

export interface PlatformTokenHealth {
  kind: string;
  autoRefresh: boolean;
  neverExpires?: boolean;
  expiresAt: number | null;
  expiresEstimated?: boolean;
  daysLeft: number | null;
  lastRefreshedAt: number | null;
  status: "healthy" | "expiring_soon" | "expired" | "wait_24h" | "unconfigured";
  note: string;
}

export interface MetaLiveState {
  loading: boolean;
  connected: boolean;
  error?: string;
  authUrl?: string;
  account: MetaLiveAccount | null;
  insightsAvailable: boolean;
  tokenHealth?: PlatformTokenHealth | null;
  dailyInsights: MetaDailyInsightPoint[];
  posts: MetaLivePost[];
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const formatDurationSec = (sec?: number): string => {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

export const formatRelativeThreadsTime = (timestamp?: string, fallbackDate?: string): string => {
  const raw = timestamp || (fallbackDate ? `${fallbackDate}T12:00:00` : "");
  if (!raw) return "";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return fallbackDate || "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Baru";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}j`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}h`;
  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek}mgg`;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(date);
};

/**
 * Kartu Postingan Threads Gaya Asli 1:1 (Ringan berbasis React/Tailwind tanpa iframe embed):
 * - Latar putih bersih (#FFFFFF) dengan foto profil bulat asli + garis konektor utas vertikal.
 * - Header handle username + waktu relatif singkat + logo @ Threads monokrom.
 * - Teks utas tampil utuh di atas, lampiran foto/carousel/video berada di bawah teks dalam sudut membulat.
 * - Baris ikon interaksi khas Threads (Hati, Balasan, Repost, Kirim) di bawah.
 */
export const ThreadsPostCover = ({
  text,
  thumbnailUrl,
  format,
  username = "tanabrew.tm",
  avatarUrl,
  timestamp,
  recordedAt,
  likes,
  comments,
  reposts,
  compact = false,
  full = false,
  showActions = false,
}: {
  text: string;
  thumbnailUrl?: string;
  format?: string;
  username?: string;
  avatarUrl?: string;
  timestamp?: string;
  recordedAt?: string;
  likes?: number;
  comments?: number;
  reposts?: number;
  compact?: boolean;
  full?: boolean;
  showActions?: boolean;
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);

  const cleanUsername = username.replace(/^@/, "") || "tanabrew.tm";
  const timeLabel = formatRelativeThreadsTime(timestamp, recordedAt);
  const hasMedia = Boolean(thumbnailUrl && !mediaFailed);
  const formatLower = (format || "").toLowerCase();
  const isCarousel = formatLower.includes("carousel");
  const isVideo = formatLower.includes("video") || formatLower.includes("reels");

  const avatarSizeClass = full
    ? "h-10 w-10"
    : compact
      ? "h-6 w-6"
      : "h-8 w-8";

  const avatarPx = full ? 40 : compact ? 24 : 32;

  return (
    <div
      className={`w-full h-full bg-[#FFFFFF] text-[#161614] flex flex-col font-sans ${
        full ? "p-4 sm:p-5" : compact ? "p-2" : "p-2.5 sm:p-3"
      }`}
    >
      <div className={`flex flex-1 min-h-0 ${full ? "gap-3" : compact ? "gap-2" : "gap-2.5"}`}>
        {/* Kolom kiri: Foto profil bulat + garis konektor khas utas Threads */}
        <div className="flex flex-col items-center shrink-0">
          {avatarUrl && !avatarFailed ? (
            <img
              src={avatarUrl}
              alt={`Foto profil ${cleanUsername}`}
              width={avatarPx}
              height={avatarPx}
              loading="lazy"
              onError={() => setAvatarFailed(true)}
              className={`${avatarSizeClass} rounded-full object-cover border border-[#E5E5E5] bg-[#F5F5F5] shrink-0`}
            />
          ) : (
            <span
              className={`${avatarSizeClass} rounded-full bg-[#161614] text-[#FFFFFF] inline-flex items-center justify-center shrink-0`}
            >
              <StudioPlatformIcon platform="threads" size={full ? 18 : compact ? 12 : 14} />
            </span>
          )}
          <span
            aria-hidden="true"
            className={`w-[1.5px] flex-1 bg-[#E2E2DF] rounded-full ${
              full ? "mt-2 min-h-[20px]" : "mt-1.5 min-h-[10px]"
            }`}
          />
        </div>

        {/* Kolom kanan: Header username + teks utas + lampiran media + ikon aksi */}
        <div className="min-w-0 flex-1 flex flex-col">
          {/* Baris atas: username, waktu relatif, logo Threads */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`font-bold text-[#161614] truncate leading-tight ${
                  full ? "text-[14px]" : compact ? "text-[10.5px]" : "text-[12px]"
                }`}
              >
                {cleanUsername}
              </span>
              {timeLabel && (
                <span
                  className={`font-normal text-[#595954] shrink-0 tabular-nums leading-tight ${
                    full ? "text-[12px]" : compact ? "text-[9.5px]" : "text-[10.5px]"
                  }`}
                >
                  {timeLabel}
                </span>
              )}
            </div>
            <StudioPlatformIcon
              platform="threads"
              size={full ? 16 : compact ? 11 : 13}
              className="text-[#161614] opacity-85"
            />
          </div>

          {/* Teks isi utas (selalu tampil di atas media, persis aplikasi Threads) */}
          <p
            className={`text-[#161614] font-normal whitespace-pre-line break-words ${
              full
                ? "text-[14px] leading-[1.5] mt-1.5"
                : compact
                  ? hasMedia
                    ? "text-[10.5px] leading-[1.32] line-clamp-2 mt-0.5"
                    : "text-[11px] leading-[1.36] line-clamp-4 mt-1"
                  : hasMedia
                    ? "text-[11.5px] leading-[1.35] line-clamp-2 mt-1"
                    : "text-[12px] leading-[1.42] line-clamp-5 mt-1"
            }`}
          >
            {text || "Utas Threads Tanabrew"}
          </p>

          {/* Lampiran foto / carousel / video di bawah teks dalam container sudut membulat */}
          {hasMedia && (
            <div
              className={`relative w-full rounded-[8px] border border-[#E5E5E5] overflow-hidden bg-[#F5F5F5] shrink-0 ${
                full ? "mt-2.5 aspect-[16/10] max-h-[300px]" : "mt-1.5"
              }`}
            >
              <img
                src={thumbnailUrl}
                alt={text || `Lampiran utas ${cleanUsername}`}
                width={480}
                height={full ? 300 : compact ? 56 : 78}
                loading="lazy"
                onError={() => setMediaFailed(true)}
                className={
                  full
                    ? "w-full h-full object-contain bg-[#F7F7F7]"
                    : compact
                      ? "w-full h-[50px] sm:h-[56px] object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      : "w-full h-[72px] sm:h-[78px] object-cover group-hover:scale-[1.03] transition-transform duration-200"
                }
              />
              {(isCarousel || isVideo) && (
                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-[4px] bg-[#161614]/80 text-[#FFFFFF] text-[9px] font-bold inline-flex items-center gap-0.5">
                  {isVideo && <Play size={9} fill="currentColor" aria-hidden="true" />}
                  <span>{isCarousel ? "Carousel" : "Video"}</span>
                </span>
              )}
            </div>
          )}

          {/* Baris ikon aksi khas Threads (Heart, Reply, Repost, Send) */}
          {(showActions || full) && (
            <div
              className={`mt-auto flex flex-wrap items-center text-[#4A4A46] tabular-nums ${
                full
                  ? "pt-3 gap-x-5 gap-y-1.5 text-[12px] font-semibold"
                  : compact
                    ? "pt-1.5 gap-x-2 gap-y-1 text-[9.5px] font-semibold"
                    : "pt-2 gap-x-3 gap-y-1 text-[10.5px] font-semibold"
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <Heart
                  size={full ? 16 : compact ? 11.5 : 13}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                {(likes ?? 0) > 0 && <span>{fmt(likes ?? 0)}</span>}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageCircle
                  size={full ? 16 : compact ? 11.5 : 13}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                {(comments ?? 0) > 0 && <span>{fmt(comments ?? 0)}</span>}
              </span>
              <span className="inline-flex items-center gap-1">
                <Repeat2
                  size={full ? 17 : compact ? 12 : 14}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                {(reposts ?? 0) > 0 && <span>{fmt(reposts ?? 0)}</span>}
              </span>
              <span className="inline-flex items-center">
                <Send
                  size={full ? 15 : compact ? 11 : 12.5}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface StudioMetaLiveCardProps {
  posts: MetaLivePost[];
  loading: boolean;
  connected: boolean;
  error?: string;
  onRetry?: () => void;
  insightsAvailable: boolean;
  title?: string;
  username?: string;
  threadsUsername?: string;
  threadsAvatarUrl?: string;
  postLimit: 12 | 24;
  onChangeLimit: (limit: 12 | 24) => void;
  onSelectPost: (post: MetaLivePost) => void;
}

export const StudioMetaLiveCard = ({
  posts,
  loading,
  connected,
  error,
  onRetry,
  insightsAvailable,
  title = "Galeri Postingan Live",
  username = "tanabrew.tm",
  threadsUsername,
  threadsAvatarUrl,
  postLimit,
  onChangeLimit,
  onSelectPost,
}: StudioMetaLiveCardProps) => {
  const [sortBy, setSortBy] = useState<"views" | "likes" | "latest">(
    insightsAvailable ? "views" : "likes"
  );
  const [expanded, setExpanded] = useState(false);

  if (!loading && !connected && posts.length === 0) {
    if (!error) return null;
    return (
      <section className="ts-card p-4 bg-[#F3C1C1] flex flex-wrap items-center justify-between gap-3" role="alert">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-xs sm:text-sm font-black text-[#161614]">{title}</h2>
          <p className="text-xs font-bold text-[#161614]">{error}</p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="ts-btn min-h-[40px] px-3.5 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        )}
      </section>
    );
  }

  const sorted =
    sortBy === "views"
      ? [...posts].sort((a, b) => b.views - a.views || b.likes - a.likes)
      : sortBy === "likes"
        ? [...posts].sort((a, b) => b.likes - a.likes || b.views - a.views)
        : [...posts].sort((a, b) => (b.timestamp || b.recordedAt).localeCompare(a.timestamp || a.recordedAt));

  const limitCount = expanded ? sorted.length : 4;
  const displayedPosts = sorted.slice(0, limitCount);

  return (
    <section className="ts-card p-3 sm:p-4 space-y-3 bg-[#FFFFFF]" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs sm:text-sm font-black text-[#161614]">
          {title} ({posts.length})
        </h2>

        <div className="flex flex-wrap items-center gap-1.5">
          {insightsAvailable && (
            <button
              type="button"
              aria-pressed={sortBy === "views"}
              onClick={() => setSortBy("views")}
              className={`ts-btn min-h-[36px] px-2.5 text-xs cursor-pointer ${
                sortBy === "views" ? "bg-[#A5E8F5] ts-btn-active" : "bg-[#FFFFFF]"
              }`}
            >
              Views
            </button>
          )}
          <button
            type="button"
            aria-pressed={sortBy === "likes"}
            onClick={() => setSortBy("likes")}
            className={`ts-btn min-h-[36px] px-2.5 text-xs cursor-pointer ${
              sortBy === "likes" ? "bg-[#F4B6C2] ts-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Likes
          </button>
          <button
            type="button"
            aria-pressed={sortBy === "latest"}
            onClick={() => setSortBy("latest")}
            className={`ts-btn min-h-[36px] px-2.5 text-xs cursor-pointer ${
              sortBy === "latest" ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Terbaru
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onChangeLimit(postLimit === 12 ? 24 : 12)}
            className="ts-btn min-h-[36px] px-2.5 text-xs bg-[#F6F3EB] cursor-pointer disabled:opacity-60"
          >
            {postLimit === 12 ? "Muat 24" : "12 Post"}
          </button>
        </div>
      </div>

      {loading && posts.length === 0 ? (
        <div className="py-5 flex items-center justify-center gap-2 text-xs font-bold text-[#52524C]">
          <Loader2 size={14} className="animate-spin text-[#0B4F19]" aria-hidden="true" />
          <span>Menarik postingan live...</span>
        </div>
      ) : displayedPosts.length === 0 ? (
        <p className="text-xs font-semibold text-[#52524C] py-2">
          Belum ada postingan live yang terbaca.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {displayedPosts.map((post) => {
              const plat = post.platform || "instagram";
              const isThreads = plat === "threads";
              const isTikTok = plat === "tiktok";
              const durLabel = isTikTok ? formatDurationSec(post.duration) : "";
              return (
                <button
                  key={`${plat}-${post.id}`}
                  type="button"
                  onClick={() => onSelectPost(post)}
                  className="ts-card-flat group overflow-hidden flex flex-col justify-between bg-[#FBF9F4] text-left hover:bg-[#F6F3EB] cursor-pointer"
                >
                  <div
                    className={`relative w-full overflow-hidden border-b-2 border-[#161614] ${
                      isThreads
                        ? "min-h-[184px] sm:min-h-[192px] bg-[#FFFFFF]"
                        : "h-[184px] sm:h-[192px] bg-[#E6E1D6]"
                    }`}
                  >
                    {isThreads ? (
                      <ThreadsPostCover
                        text={post.caption || post.title}
                        thumbnailUrl={post.thumbnailUrl}
                        format={post.format}
                        username={threadsUsername || username}
                        avatarUrl={threadsAvatarUrl}
                        timestamp={post.timestamp}
                        recordedAt={post.recordedAt}
                        likes={post.likes}
                        comments={post.comments}
                        reposts={post.reposts ?? post.shares}
                        showActions
                      />
                    ) : (
                      <>
                        {post.thumbnailUrl ? (
                          <img
                            src={post.thumbnailUrl}
                            alt={post.title}
                            width={260}
                            height={192}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-[#52524C]"
                            style={{ backgroundColor: PLATFORM_META[plat].soft }}
                          >
                            <StudioPlatformIcon platform={plat} size={24} />
                          </div>
                        )}
                        <span
                          className="absolute top-1.5 left-1.5 ts-tag text-[9px] py-0.5 px-1.5 inline-flex items-center gap-1"
                          style={{ backgroundColor: PLATFORM_META[plat].bg }}
                        >
                          <StudioPlatformIcon platform={plat} size={9} />
                          <span>{isTikTok ? "TikTok" : post.format}</span>
                        </span>
                        {durLabel && (
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#161614]/90 text-[#F6F3EB] text-[9px] font-black tabular-nums">
                            {durLabel}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {isThreads ? (
                    <div className="px-2.5 py-2 flex items-center justify-between gap-2 w-full bg-[#FBF9F4] text-[10.5px] font-extrabold tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#0B4F19]">
                        <Eye size={11} aria-hidden="true" />
                        <span>{fmt(post.views)} views</span>
                      </span>
                      <span className="text-[10px] font-bold text-[#52524C]">
                        {post.format || "Utas"} · {post.recordedAt}
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 space-y-1 w-full">
                      <p className="text-xs font-black text-[#161614] line-clamp-1">
                        {post.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] font-extrabold text-[#161614] tabular-nums">
                        {post.views > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#0B4F19]">
                            <Eye size={11} aria-hidden="true" />
                            {fmt(post.views)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5">
                          <Heart size={11} className="text-[#B91C1C]" aria-hidden="true" />
                          {fmt(post.likes)}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                          <MessageCircle size={11} aria-hidden="true" />
                          {fmt(post.comments)}
                        </span>
                        {isTikTok && post.shares > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                            <Share2 size={11} aria-hidden="true" />
                            {fmt(post.shares)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {sorted.length > 4 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="ts-btn min-h-[44px] px-4 bg-[#F6F3EB] text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                {expanded ? (
                  <>
                    <ChevronUp size={14} aria-hidden="true" />
                    <span>Ringkas</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} aria-hidden="true" />
                    <span>Lihat Semua ({sorted.length})</span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
