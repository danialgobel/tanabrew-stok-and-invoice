import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Repeat2,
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

export interface MetaLiveState {
  loading: boolean;
  connected: boolean;
  error?: string;
  authUrl?: string;
  account: MetaLiveAccount | null;
  insightsAvailable: boolean;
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

/**
 * Cover khas Threads (Editorial Thread Card):
 * - Jika utas memiliki foto/carousel/video: tampilkan foto bersih + badge @ Threads.
 * - Jika utas murni teks (TEXT_POST): tampilkan kartu kutipan khas Threads berlatar
 *   lavender lembut (#F4F0FF) dengan header @tanabrew.tm dan tipografi teks utas tegas.
 */
export const ThreadsPostCover = ({
  text,
  thumbnailUrl,
  format,
  username = "tanabrew.tm",
  compact = false,
}: {
  text: string;
  thumbnailUrl?: string;
  format?: string;
  username?: string;
  compact?: boolean;
}) => {
  if (thumbnailUrl) {
    return (
      <div className="relative w-full h-full bg-[#161614] overflow-hidden">
        <img
          src={thumbnailUrl}
          alt={text || "Utas Threads"}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
        />
        <span
          className="absolute top-1.5 left-1.5 ts-tag text-[9px] py-0.5 px-1.5 inline-flex items-center gap-1"
          style={{ backgroundColor: PLATFORM_META.threads.bg }}
        >
          <StudioPlatformIcon platform="threads" size={9} />
          <span>{format || "Threads"}</span>
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between bg-[#F4F0FF] text-[#161614] ${
        compact ? "p-2" : "p-2.5"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 text-[9px] font-black text-[#161614] truncate">
          <span className="h-4 w-4 rounded-full border border-[#161614] bg-[#D4C6FA] inline-flex items-center justify-center shrink-0">
            <StudioPlatformIcon platform="threads" size={9} />
          </span>
          <span className="truncate">@{username}</span>
        </span>
        <span className="text-[8px] font-black uppercase px-1 py-0.5 border border-[#161614] rounded-[2px] bg-[#FFFFFF] shrink-0">
          {format || "Utas"}
        </span>
      </div>

      <p
        className={`font-extrabold text-[#161614] leading-snug ${
          compact ? "text-[10px] line-clamp-3" : "text-[11px] line-clamp-4"
        }`}
      >
        {text || "Utas Threads Tanabrew"}
      </p>

      <div className="h-0.5 w-8 bg-[#161614]/30 rounded-full" />
    </div>
  );
};

interface StudioMetaLiveCardProps {
  posts: MetaLivePost[];
  loading: boolean;
  connected: boolean;
  insightsAvailable: boolean;
  title?: string;
  username?: string;
  postLimit: 12 | 24;
  onChangeLimit: (limit: 12 | 24) => void;
  onSelectPost: (post: MetaLivePost) => void;
}

export const StudioMetaLiveCard = ({
  posts,
  loading,
  connected,
  insightsAvailable,
  title = "Galeri Postingan Live",
  username = "tanabrew.tm",
  postLimit,
  onChangeLimit,
  onSelectPost,
}: StudioMetaLiveCardProps) => {
  const [sortBy, setSortBy] = useState<"views" | "likes" | "latest">(
    insightsAvailable ? "views" : "likes"
  );
  const [expanded, setExpanded] = useState(false);

  if (!loading && !connected && posts.length === 0) {
    return null;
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

        <div className="flex flex-wrap items-center gap-1">
          {insightsAvailable && (
            <button
              type="button"
              onClick={() => setSortBy("views")}
              className={`ts-btn h-7 px-2 text-[10px] cursor-pointer ${
                sortBy === "views" ? "bg-[#A5E8F5] ts-btn-active" : "bg-[#FFFFFF]"
              }`}
            >
              Views
            </button>
          )}
          <button
            type="button"
            onClick={() => setSortBy("likes")}
            className={`ts-btn h-7 px-2 text-[10px] cursor-pointer ${
              sortBy === "likes" ? "bg-[#F4B6C2] ts-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Likes
          </button>
          <button
            type="button"
            onClick={() => setSortBy("latest")}
            className={`ts-btn h-7 px-2 text-[10px] cursor-pointer ${
              sortBy === "latest" ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Terbaru
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onChangeLimit(postLimit === 12 ? 24 : 12)}
            className="ts-btn h-7 px-2 text-[10px] bg-[#F6F3EB] cursor-pointer disabled:opacity-60"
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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                  <div className="relative aspect-[4/5] max-h-[145px] w-full bg-[#E6E1D6] overflow-hidden border-b-2 border-[#161614]">
                    {isThreads ? (
                      <ThreadsPostCover
                        text={post.caption || post.title}
                        thumbnailUrl={post.thumbnailUrl}
                        format={post.format}
                        username={username}
                      />
                    ) : (
                      <>
                        {post.thumbnailUrl ? (
                          <img
                            src={post.thumbnailUrl}
                            alt={post.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-[#52524C]"
                            style={{ backgroundColor: PLATFORM_META[plat].soft }}
                          >
                            <StudioPlatformIcon platform={plat} size={22} />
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

                  <div className="p-2 space-y-1 w-full">
                    <p className="text-[11px] sm:text-xs font-black text-[#161614] line-clamp-1">
                      {post.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-extrabold text-[#161614] tabular-nums">
                      {post.views > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#0B4F19]">
                          <Eye size={10} aria-hidden="true" />
                          {fmt(post.views)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5">
                        <Heart size={10} className="text-[#B91C1C]" aria-hidden="true" />
                        {fmt(post.likes)}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                        <MessageCircle size={10} aria-hidden="true" />
                        {fmt(post.comments)}
                      </span>
                      {isThreads && (post.reposts || 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                          <Repeat2 size={10} aria-hidden="true" />
                          {fmt(post.reposts || 0)}
                        </span>
                      )}
                      {isTikTok && post.shares > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                          <Share2 size={10} aria-hidden="true" />
                          {fmt(post.shares)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {sorted.length > 4 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="ts-btn h-8 px-3.5 bg-[#F6F3EB] text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                {expanded ? (
                  <>
                    <ChevronUp size={13} aria-hidden="true" />
                    <span>Ringkas</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={13} aria-hidden="true" />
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
