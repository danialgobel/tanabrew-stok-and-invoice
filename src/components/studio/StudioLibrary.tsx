import { useMemo, useState } from "react";
import { ExternalLink, Eye, Grid, Heart, List, RotateCcw } from "lucide-react";
import {
  CONTENT_STATUS_ORDER,
  PLATFORM_META,
  type ContentPillar,
  type ContentStatus,
  type ContentVariant,
  type StudioCampaign,
  type StudioContent,
  type StudioPlatform,
} from "@/types/studio";
import { formatStudioDate } from "@/lib/studioService";
import { PlatformTag, StatusTag, StudioPlatformIcon } from "./StudioBadges";
import {
  ThreadsPostCover,
  formatDurationSec,
  type MetaLivePost,
} from "./StudioMetaLiveCard";
import { SearchExpand, TabPillGlide } from "./StudioMotion";

interface StudioLibraryProps {
  contents: StudioContent[];
  variants: ContentVariant[];
  pillars: ContentPillar[];
  campaigns: StudioCampaign[];
  metaPosts: MetaLivePost[];
  threadsPosts: MetaLivePost[];
  tiktokPosts: MetaLivePost[];
  threadsUsername?: string;
  threadsAvatarUrl?: string;
  onOpenContent: (contentId: string) => void;
  onSelectMetaPost: (post: MetaLivePost) => void;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioLibrary = ({
  contents,
  variants,
  pillars,
  campaigns,
  metaPosts,
  threadsPosts,
  tiktokPosts,
  threadsUsername = "tanabrew.tm",
  threadsAvatarUrl = "",
  onOpenContent,
  onSelectMetaPost,
}: StudioLibraryProps) => {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [filterCampaign, setFilterCampaign] = useState("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterStatus, setFilterStatus] = useState<"all" | ContentStatus>("all");

  const hasActiveFilter =
    Boolean(search.trim()) ||
    filterPlatform !== "all" ||
    filterCampaign !== "all" ||
    filterPillar !== "all" ||
    filterStatus !== "all";

  const hasAnyArchiveData =
    contents.length > 0 ||
    metaPosts.length > 0 ||
    threadsPosts.length > 0 ||
    tiktokPosts.length > 0;

  const resetFilters = () => {
    setSearch("");
    setFilterPlatform("all");
    setFilterCampaign("all");
    setFilterPillar("all");
    setFilterStatus("all");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contents.filter((c) => {
      const vars = variants.filter((v) => v.contentId === c.id);
      if (filterPlatform !== "all" && !vars.some((v) => v.platform === filterPlatform)) return false;
      if (filterCampaign !== "all" && c.campaignId !== filterCampaign) return false;
      if (filterPillar !== "all" && c.pillarId !== filterPillar) return false;
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (q && !`${c.title} ${c.description} ${c.pillarName} ${c.campaignName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [contents, variants, search, filterPlatform, filterCampaign, filterPillar, filterStatus]);

  const filteredMetaPosts = useMemo(() => {
    if (filterStatus !== "all" && filterStatus !== "Tayang") return [];
    if (filterCampaign !== "all" || filterPillar !== "all") return [];
    const q = search.trim().toLowerCase();
    const allLive: MetaLivePost[] = [
      ...metaPosts.map((p) => ({ ...p, platform: "instagram" as const })),
      ...threadsPosts.map((p) => ({ ...p, platform: "threads" as const })),
      ...tiktokPosts.map((p) => ({ ...p, platform: "tiktok" as const })),
    ];
    return allLive
      .filter((p) => {
        if (filterPlatform !== "all" && (p.platform || "instagram") !== filterPlatform) return false;
        if (q && !`${p.title} ${p.caption} ${p.format}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.timestamp || b.recordedAt).localeCompare(a.timestamp || a.recordedAt));
  }, [metaPosts, threadsPosts, tiktokPosts, search, filterPlatform, filterStatus, filterCampaign, filterPillar]);

  return (
    <div className="space-y-4">
      <div className="ts-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SearchExpand
            value={search}
            onChange={setSearch}
            placeholder="Cari arsip konten, judul, atau caption..."
          />
          <TabPillGlide
            size="sm"
            ariaLabel="Tampilan arsip konten"
            value={view}
            onChange={(next) => setView(next)}
            options={[
              { id: "grid" as const, label: "Grid", icon: <Grid size={13} aria-hidden="true" /> },
              { id: "list" as const, label: "Daftar", icon: <List size={13} aria-hidden="true" /> },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <select aria-label="Filter platform arsip" className="ts-input" value={filterPlatform} onChange={(e) => setFilterPlatform(e.target.value as "all" | StudioPlatform)}>
            <option value="all">Semua Platform</option>
            {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((p) => (
              <option key={p} value={p}>{PLATFORM_META[p].label}</option>
            ))}
          </select>
          <select aria-label="Filter kampanye arsip" className="ts-input" value={filterCampaign} onChange={(e) => setFilterCampaign(e.target.value)}>
            <option value="all">Semua Kampanye</option>
            {campaigns.map((cp) => (
              <option key={cp.id} value={cp.id}>{cp.name}</option>
            ))}
          </select>
          <select aria-label="Filter pilar arsip" className="ts-input" value={filterPillar} onChange={(e) => setFilterPillar(e.target.value)}>
            <option value="all">Semua Pilar</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select aria-label="Filter status arsip" className="ts-input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as "all" | ContentStatus)}>
            <option value="all">Semua Status</option>
            {CONTENT_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredMetaPosts.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs sm:text-sm font-black text-[#161614]">
            Arsip Postingan Live ({filteredMetaPosts.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredMetaPosts.map((post) => {
              const plat = post.platform || "instagram";
              const isThreads = plat === "threads";
              const isTikTok = plat === "tiktok";
              const durLabel = isTikTok ? formatDurationSec(post.duration) : "";
              return (
                <button
                  key={`${plat}-${post.id}`}
                  type="button"
                  onClick={() => onSelectMetaPost(post)}
                  className="ts-card group overflow-hidden flex flex-col justify-between bg-[#FFFFFF] text-left hover:bg-[#FBF9F4] cursor-pointer"
                >
                  <div
                    className={`relative w-full border-b-2 border-[#161614] overflow-hidden ${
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
                        username={threadsUsername}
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
                          <div className="w-full h-full flex items-center justify-center text-[#52524C]">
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
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#161614]/85 text-[#F6F3EB] text-[9px] font-black tabular-nums">
                            {durLabel}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  {isThreads ? (
                    <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-[#FBF9F4] text-[10.5px] font-extrabold tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#0B4F19]">
                        <Eye size={11} aria-hidden="true" />
                        <span>{fmt(post.views)} views</span>
                      </span>
                      <span className="text-[10px] font-bold text-[#52524C]">
                        {post.recordedAt}
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 space-y-1">
                      <p className="text-xs font-black text-[#161614] line-clamp-1">
                        {post.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 text-[10.5px] font-extrabold text-[#161614] tabular-nums">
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
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {filtered.length === 0 && filteredMetaPosts.length === 0 ? (
        <div className="ts-card p-10 text-center bg-[#FBF9F4] space-y-3">
          <p className="text-base font-black text-[#161614]">
            {hasAnyArchiveData ? "Tidak ada arsip yang cocok dengan filter" : "Arsip masih kosong"}
          </p>
          <p className="text-xs text-[#52524C]">
            {hasAnyArchiveData
              ? "Ubah kata kunci pencarian atau hapus filter aktif untuk menampilkan kembali arsip."
              : "Konten yang dibuat atau sudah tayang akan muncul di sini."}
          </p>
          {hasActiveFilter && hasAnyArchiveData && (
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
      ) : filtered.length > 0 ? (
        view === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((c) => {
              const vars = variants.filter((v) => v.contentId === c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenContent(c.id)}
                  className="ts-card p-4 text-left space-y-2.5 hover:bg-[#FBF9F4] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusTag status={c.status} />
                    <span className="text-[11px] font-bold text-[#52524C]">
                      {formatStudioDate(c.productionDeadline)}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0B4F19]">
                      {c.pillarName || "Umum"}{c.campaignName ? ` · ${c.campaignName}` : ""}
                    </p>
                    <h3 className="text-base font-black text-[#161614] leading-snug mt-0.5">
                      {c.title}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {vars.map((v) => (
                      <PlatformTag key={v.id} platform={v.platform} compact />
                    ))}
                    {vars.some((v) => v.publishedUrl) && (
                      <span className="ts-tag bg-[#C8E6C3] text-[#161614] inline-flex items-center gap-1">
                        <ExternalLink size={10} aria-hidden="true" />
                        <span>Ada Link</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="ts-card divide-y-2 divide-[#161614]/15">
            {filtered.map((c) => {
              const vars = variants.filter((v) => v.contentId === c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenContent(c.id)}
                  className="w-full p-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#FBF9F4] cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-[#161614] truncate">{c.title}</p>
                    <p className="text-xs font-semibold text-[#52524C] mt-0.5">
                      {c.pillarName || "Umum"} · {c.campaignName || "Tanpa kampanye"} ·{" "}
                      {formatStudioDate(c.productionDeadline)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {vars.map((v) => (
                      <PlatformTag key={v.id} platform={v.platform} compact />
                    ))}
                    <StatusTag status={c.status} />
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : null}
    </div>
  );
};
