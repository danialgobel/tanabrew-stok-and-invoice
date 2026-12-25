import { useState } from "react";
import { ChevronDown, ChevronUp, Eye, Heart, Loader2, MessageCircle } from "lucide-react";
import { StudioPlatformIcon } from "./StudioBadges";

export interface MetaLiveAccount {
  id: string;
  username: string;
  name: string;
  followersCount: number;
  followsCount: number;
  mediaCount: number;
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
}

export interface MetaLiveState {
  loading: boolean;
  connected: boolean;
  error?: string;
  account: MetaLiveAccount | null;
  insightsAvailable: boolean;
  dailyInsights: MetaDailyInsightPoint[];
  posts: MetaLivePost[];
}

interface StudioMetaLiveCardProps {
  meta: MetaLiveState;
  postLimit: 12 | 24;
  onChangeLimit: (limit: 12 | 24) => void;
  onSelectPost: (post: MetaLivePost) => void;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioMetaLiveCard = ({
  meta,
  postLimit,
  onChangeLimit,
  onSelectPost,
}: StudioMetaLiveCardProps) => {
  const [sortBy, setSortBy] = useState<"views" | "likes" | "latest">(
    meta.insightsAvailable ? "views" : "likes"
  );
  const [expanded, setExpanded] = useState(false);

  if (!meta.loading && !meta.connected) {
    return null;
  }

  const sorted =
    sortBy === "views"
      ? [...meta.posts].sort((a, b) => b.views - a.views || b.likes - a.likes)
      : sortBy === "likes"
        ? [...meta.posts].sort((a, b) => b.likes - a.likes || b.views - a.views)
        : meta.posts;

  const limitCount = expanded ? sorted.length : 4;
  const displayedPosts = sorted.slice(0, limitCount);

  return (
    <section className="ts-card p-3 sm:p-4 space-y-3 bg-[#FFFFFF]" aria-label="Galeri Instagram Live">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs sm:text-sm font-black text-[#161614]">
          Galeri Postingan Live ({meta.posts.length})
        </h2>

        <div className="flex flex-wrap items-center gap-1">
          {meta.insightsAvailable && (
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
            disabled={meta.loading}
            onClick={() => onChangeLimit(postLimit === 12 ? 24 : 12)}
            className="ts-btn h-7 px-2 text-[10px] bg-[#F6F3EB] cursor-pointer disabled:opacity-60"
          >
            {postLimit === 12 ? "Muat 24" : "12 Post"}
          </button>
        </div>
      </div>

      {meta.loading && meta.posts.length === 0 ? (
        <div className="py-5 flex items-center justify-center gap-2 text-xs font-bold text-[#52524C]">
          <Loader2 size={14} className="animate-spin text-[#0B4F19]" aria-hidden="true" />
          <span>Menarik postingan Instagram...</span>
        </div>
      ) : displayedPosts.length === 0 ? (
        <p className="text-xs font-semibold text-[#52524C] py-2">
          Belum ada postingan yang terbaca dari akun Instagram ini.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {displayedPosts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onSelectPost(post)}
                className="ts-card-flat overflow-hidden flex flex-col justify-between bg-[#FBF9F4] text-left hover:bg-[#F6F3EB] cursor-pointer"
              >
                <div className="relative aspect-[4/5] max-h-[145px] w-full bg-[#E6E1D6] overflow-hidden border-b-2 border-[#161614]">
                  {post.thumbnailUrl ? (
                    <img
                      src={post.thumbnailUrl}
                      alt={post.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#52524C]">
                      <StudioPlatformIcon platform="instagram" size={22} />
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 ts-tag bg-[#FFFFFF]/95 text-[9px] py-0.5 px-1.5">
                    {post.format}
                  </span>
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
                  </div>
                </div>
              </button>
            ))}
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
