import { useState } from "react";
import { Check, ExternalLink, Heart, Loader2, MessageCircle, RefreshCw, Save } from "lucide-react";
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
  posts: MetaLivePost[];
}

interface StudioMetaLiveCardProps {
  meta: MetaLiveState;
  savedUrls: Set<string>;
  onRefresh: () => void;
  onSavePost: (post: MetaLivePost) => Promise<void>;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioMetaLiveCard = ({
  meta,
  savedUrls,
  onRefresh,
  onSavePost,
}: StudioMetaLiveCardProps) => {
  const [savingId, setSavingId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"latest" | "likes">("likes");

  if (!meta.loading && !meta.connected) {
    return null;
  }

  const displayedPosts =
    sortBy === "likes"
      ? [...meta.posts].sort((a, b) => b.likes - a.likes || b.comments - a.comments).slice(0, 8)
      : meta.posts.slice(0, 8);

  return (
    <section className="ts-card p-3.5 sm:p-4 space-y-3 bg-[#FFFFFF]" aria-label="Instagram Live">
      {/* Header Profil Live */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#161614]/15 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {meta.account?.profilePictureUrl ? (
            <img
              src={meta.account.profilePictureUrl}
              alt={meta.account.username}
              className="h-10 w-10 rounded-full border-2 border-[#161614] object-cover shrink-0 bg-[#FCE8EC]"
            />
          ) : (
            <span className="h-10 w-10 rounded-full border-2 border-[#161614] bg-[#F4B6C2] inline-flex items-center justify-center shrink-0">
              <StudioPlatformIcon platform="instagram" size={18} />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="ts-tag bg-[#C8E6C3] text-[10px] py-0.5 px-1.5">IG Live</span>
              <h2 className="text-sm sm:text-base font-black text-[#161614] truncate">
                @{meta.account?.username || "instagram"}
              </h2>
            </div>
            {meta.account && (
              <p className="text-[11px] font-bold text-[#52524C] tabular-nums mt-0.5">
                {fmt(meta.account.followersCount)} pengikut · {fmt(meta.account.mediaCount)} postingan
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSortBy("likes")}
            className={`ts-btn h-8 px-2.5 text-[11px] cursor-pointer ${
              sortBy === "likes" ? "bg-[#F4B6C2] ts-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Likes Terbanyak
          </button>
          <button
            type="button"
            onClick={() => setSortBy("latest")}
            className={`ts-btn h-8 px-2.5 text-[11px] cursor-pointer ${
              sortBy === "latest" ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Terbaru
          </button>
          <button
            type="button"
            disabled={meta.loading}
            onClick={onRefresh}
            aria-label="Muat ulang data Instagram"
            className="ts-btn h-8 px-2.5 bg-[#F6F3EB] text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={12} className={meta.loading ? "animate-spin" : ""} aria-hidden="true" />
            <span className="hidden sm:inline">Sinkron</span>
          </button>
        </div>
      </div>

      {/* Grid Postingan Live (2 kolom HP, 4 kolom Desktop) */}
      {meta.loading && meta.posts.length === 0 ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs font-bold text-[#52524C]">
          <Loader2 size={15} className="animate-spin text-[#0B4F19]" aria-hidden="true" />
          <span>Menarik data postingan Instagram...</span>
        </div>
      ) : displayedPosts.length === 0 ? (
        <p className="text-xs font-semibold text-[#52524C] py-3">
          Belum ada postingan yang terbaca dari akun Instagram ini.
        </p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {displayedPosts.map((post) => {
            const alreadySaved = savedUrls.has(post.permalink);
            const isSaving = savingId === post.id;
            return (
              <article
                key={post.id}
                className="ts-card-flat overflow-hidden flex flex-col justify-between bg-[#FBF9F4]"
              >
                <a
                  href={post.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block relative aspect-[4/5] max-h-[175px] w-full bg-[#E6E1D6] overflow-hidden border-b-2 border-[#161614]"
                >
                  {post.thumbnailUrl ? (
                    <img
                      src={post.thumbnailUrl}
                      alt={post.title}
                      loading="lazy"
                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#52524C]">
                      <StudioPlatformIcon platform="instagram" size={24} />
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 ts-tag bg-[#FFFFFF]/95 text-[9px] py-0.5 px-1.5">
                    {post.format}
                  </span>
                </a>

                <div className="p-2 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-black text-[#161614] line-clamp-1">
                      {post.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px] font-extrabold text-[#161614] tabular-nums">
                      <span className="inline-flex items-center gap-0.5">
                        <Heart size={11} className="text-[#B91C1C]" aria-hidden="true" />
                        {fmt(post.likes)}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#52524C]">
                        <MessageCircle size={11} aria-hidden="true" />
                        {fmt(post.comments)}
                      </span>
                      {meta.insightsAvailable && post.views > 0 && (
                        <span className="text-[#0B4F19]">{fmt(post.views)} views</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 pt-1">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={async () => {
                        setSavingId(post.id);
                        try {
                          await onSavePost(post);
                        } finally {
                          setSavingId(null);
                        }
                      }}
                      className={`ts-btn flex-1 h-7 px-1.5 text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 ${
                        alreadySaved ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                      }`}
                    >
                      {isSaving ? (
                        <Loader2 size={10} className="animate-spin" aria-hidden="true" />
                      ) : alreadySaved ? (
                        <Check size={10} strokeWidth={3} aria-hidden="true" />
                      ) : (
                        <Save size={10} aria-hidden="true" />
                      )}
                      <span className="truncate">{alreadySaved ? "Tersimpan" : "Simpan"}</span>
                    </button>
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka ${post.title} di Instagram`}
                      className="ts-btn h-7 w-7 bg-[#FCE8EC] inline-flex items-center justify-center shrink-0"
                    >
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
