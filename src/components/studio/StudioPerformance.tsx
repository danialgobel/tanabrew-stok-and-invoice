import { useMemo, useState } from "react";
import {
  Edit2,
  ExternalLink,
  Eye,
  Grid,
  Heart,
  List,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  PLATFORM_META,
  type ContentPerformance,
  type StudioPlatform,
} from "@/types/studio";
import { calculateEngagementRate } from "@/lib/studioService";
import { PlatformTag, StudioPlatformIcon } from "./StudioBadges";
import { ThreadsPostCover, type MetaLivePost } from "./StudioMetaLiveCard";
import {
  ButtonToProgress,
  HoldToConfirmButton,
  MagneticButton,
  TabPillGlide,
} from "./StudioMotion";

interface StudioPerformanceProps {
  records: ContentPerformance[];
  metaPosts: MetaLivePost[];
  threadsPosts: MetaLivePost[];
  metaConnected: boolean;
  threadsConnected: boolean;
  syncProgress: number | null;
  onSyncAllMeta: () => Promise<void>;
  onCleanupDuplicates: () => Promise<void>;
  onSelectMetaPost: (post: MetaLivePost) => void;
  onOpenQuickLog: () => void;
  onEditRecord: (record: ContentPerformance) => void;
  onDeleteRecord: (record: ContentPerformance) => Promise<void>;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioPerformance = ({
  records,
  metaPosts,
  threadsPosts,
  metaConnected,
  threadsConnected,
  syncProgress,
  onSyncAllMeta,
  onCleanupDuplicates,
  onSelectMetaPost,
  onOpenQuickLog,
  onEditRecord,
  onDeleteRecord,
}: StudioPerformanceProps) => {
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [sortBy, setSortBy] = useState<"latest" | "views" | "likes">("views");
  const [cleaning, setCleaning] = useState(false);

  const normalizeUrlKey = (url?: string) =>
    (url || "").trim().split("?")[0].replace(/\/+$/, "").toLowerCase();

  const metaByUrl = useMemo(() => {
    const map = new Map<string, MetaLivePost>();
    for (const p of metaPosts) {
      const k = normalizeUrlKey(p.permalink);
      if (k) map.set(k, { ...p, platform: "instagram" });
    }
    for (const p of threadsPosts) {
      const k = normalizeUrlKey(p.permalink);
      if (k) map.set(k, { ...p, platform: "threads" });
    }
    return map;
  }, [metaPosts, threadsPosts]);

  const totalLiveSyncCount = metaPosts.length + threadsPosts.length;
  const anyLiveConnected = (metaConnected && metaPosts.length > 0) || (threadsConnected && threadsPosts.length > 0);

  // Deteksi jumlah duplikat yang tersisa di Firestore (dari sinkronisasi lama)
  const duplicateCount = useMemo(() => {
    const seen = new Set<string>();
    let dups = 0;
    for (const r of records) {
      const key = normalizeUrlKey(r.publishedUrl) || r.variantId;
      if (!key) continue;
      if (seen.has(key)) dups += 1;
      else seen.add(key);
    }
    return dups;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const base =
      filterPlatform === "all"
        ? records
        : records.filter((r) => r.platform === filterPlatform);
    if (sortBy === "views") return [...base].sort((a, b) => b.views - a.views || b.likes - a.likes);
    if (sortBy === "likes") return [...base].sort((a, b) => b.likes - a.likes || b.views - a.views);
    return base;
  }, [records, filterPlatform, sortBy]);

  const avgViews = useMemo(() => {
    if (!filteredRecords.length) return 0;
    return filteredRecords.reduce((s, r) => s + r.views, 0) / filteredRecords.length;
  }, [filteredRecords]);

  const totals = useMemo(() => {
    const tViews = filteredRecords.reduce((s, r) => s + r.views, 0);
    const tReach = filteredRecords.reduce((s, r) => s + r.reach, 0);
    const tLikes = filteredRecords.reduce((s, r) => s + r.likes, 0);
    const tComments = filteredRecords.reduce((s, r) => s + r.comments, 0);
    const tShares = filteredRecords.reduce((s, r) => s + r.shares, 0);
    const tSaves = filteredRecords.reduce((s, r) => s + r.saves, 0);
    const er = calculateEngagementRate({
      reach: tReach,
      likes: tLikes,
      comments: tComments,
      shares: tShares,
      saves: tSaves,
    });
    return { tViews, tReach, tLikes, er };
  }, [filteredRecords]);

  const byPlatform = useMemo(() => {
    return (["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => {
      const list = records.filter((r) => r.platform === pid);
      const v = list.reduce((s, r) => s + r.views, 0);
      const l = list.reduce((s, r) => s + r.likes, 0);
      const rc = list.reduce((s, r) => s + r.reach, 0);
      const er = calculateEngagementRate({
        reach: rc,
        likes: l,
        comments: list.reduce((s, r) => s + r.comments, 0),
        shares: list.reduce((s, r) => s + r.shares, 0),
        saves: list.reduce((s, r) => s + r.saves, 0),
      });
      return { pid, count: list.length, views: v, likes: l, reach: rc, er };
    });
  }, [records]);

  const openCardDetail = (r: ContentPerformance) => {
    const liveMatch = r.publishedUrl ? metaByUrl.get(normalizeUrlKey(r.publishedUrl)) : undefined;
    if (liveMatch) {
      onSelectMetaPost(liveMatch);
    } else {
      onEditRecord(r);
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner Pembersih Duplikat (muncul otomatis jika ada data dobel dari sinkron lama) */}
      {duplicateCount > 0 && (
        <section className="ts-card p-3 bg-[#F6D658] flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-black text-[#161614]">
            Terdeteksi {duplicateCount} data postingan duplikat. Klik untuk bersihkan otomatis.
          </p>
          <button
            type="button"
            disabled={cleaning}
            onClick={async () => {
              setCleaning(true);
              try {
                await onCleanupDuplicates();
              } finally {
                setCleaning(false);
              }
            }}
            className="ts-btn h-8 px-3 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>{cleaning ? "Membersihkan..." : "Bersihkan Duplikat"}</span>
          </button>
        </section>
      )}

      {/* Bar Aksi & Filter */}
      <section className="ts-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter platform performa"
            className="ts-input w-36 sm:w-40"
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value as "all" | StudioPlatform)}
          >
            <option value="all">Semua Platform</option>
            {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => (
              <option key={pid} value={pid}>{PLATFORM_META[pid].label}</option>
            ))}
          </select>
          <select
            aria-label="Urutkan performa"
            className="ts-input w-36 sm:w-40"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "latest" | "views" | "likes")}
          >
            <option value="views">Views Tertinggi</option>
            <option value="likes">Likes Terbanyak</option>
            <option value="latest">Terbaru Dicatat</option>
          </select>
          <TabPillGlide
            ariaLabel="Mode tampilan performa"
            value={viewMode}
            onChange={(next) => setViewMode(next)}
            options={[
              { id: "cards" as const, label: "Kartu", icon: <Grid size={12} aria-hidden="true" /> },
              { id: "table" as const, label: "Tabel", icon: <List size={12} aria-hidden="true" /> },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {anyLiveConnected && (
            <ButtonToProgress
              progress={syncProgress}
              label={`Sinkron Live (${totalLiveSyncCount})`}
              icon={<RefreshCw size={13} aria-hidden="true" />}
              onClick={() => void onSyncAllMeta()}
            />
          )}
          <MagneticButton
            onClick={onOpenQuickLog}
            className="ts-btn ts-btn-primary h-10 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Catat Manual</span>
          </MagneticButton>
        </div>
      </section>

      {/* Ringkasan Aktual */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="ts-card p-3 bg-[#FFFFFF]">
          <p className="text-[10px] font-black uppercase text-[#52524C]">Postingan Tercatat</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#161614]">{filteredRecords.length}</p>
        </div>
        <div className="ts-card p-3 bg-[#A5E8F5]">
          <p className="text-[10px] font-black uppercase text-[#161614]">Total Views</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#161614]">{fmt(totals.tViews)}</p>
        </div>
        <div className="ts-card p-3 bg-[#F4B6C2]">
          <p className="text-[10px] font-black uppercase text-[#161614]">Total Likes</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#161614]">{fmt(totals.tLikes)}</p>
        </div>
        <div
          className="ts-card p-3"
          style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
        >
          <p className="text-[10px] font-black uppercase text-[#D4E8CE]">Engagement Rate</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#F6F3EB]">
            {totals.er === null ? "-" : `${totals.er}%`}
          </p>
        </div>
      </section>

      {/* Rekap per Platform */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {byPlatform.map((item) => (
          <div key={item.pid} className="ts-card-flat p-2.5 space-y-1" style={{ backgroundColor: PLATFORM_META[item.pid].soft }}>
            <PlatformTag platform={item.pid} compact />
            <p className="text-sm sm:text-base font-black tabular-nums text-[#161614]">{fmt(item.views)} views</p>
            <p className="text-[11px] font-bold text-[#42423D] tabular-nums">
              Likes: {fmt(item.likes)} · ER: {item.er === null ? "-" : `${item.er}%`}
            </p>
          </div>
        ))}
      </section>

      {/* Daftar Rekaman: Default Grid Kartu 2-3 col HP / 5-6 col Desktop, atau Tabel */}
      {filteredRecords.length === 0 ? (
        <div className="ts-card p-6 text-center bg-[#FBF9F4] space-y-2">
          <p className="text-sm font-black text-[#161614]">Belum ada catatan performa tersimpan</p>
          <p className="text-xs text-[#52524C]">
            {metaConnected && metaPosts.length > 0
              ? "Tekan Sinkron IG di atas untuk menyalin semua postingan IG otomatis, atau Catat Manual untuk TikTok/Threads."
              : "Tekan Catat Manual untuk memasukkan angka postingan."}
          </p>
        </div>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
          {filteredRecords.map((r, idx) => {
            const livePost = r.publishedUrl ? metaByUrl.get(normalizeUrlKey(r.publishedUrl)) : undefined;
            const thumb = livePost?.thumbnailUrl;
            const ratio = avgViews > 0 && r.views > 0 ? r.views / avgViews : 0;
            const multiplier = ratio >= 1.2 ? `${ratio.toFixed(1).replace(".", ",")}×` : null;

            return (
              <article
                key={r.id}
                style={{ animationDelay: `${Math.min(idx, 8) * 50}ms` }}
                className="ts-card ts-stagger overflow-hidden flex flex-col justify-between bg-[#FFFFFF]"
              >
                <button
                  type="button"
                  onClick={() => openCardDetail(r)}
                  className="text-left block w-full cursor-pointer group"
                >
                  <div className="relative aspect-[4/5] max-h-[150px] w-full bg-[#E6E1D6] border-b-2 border-[#161614] overflow-hidden">
                    {r.platform === "threads" ? (
                      <ThreadsPostCover
                        text={livePost?.caption || r.contentTitle}
                        thumbnailUrl={thumb}
                        format={r.format}
                        compact
                      />
                    ) : thumb ? (
                      <img
                        src={thumb}
                        alt={r.contentTitle}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex flex-col items-center justify-center gap-1"
                        style={{ backgroundColor: PLATFORM_META[r.platform].soft }}
                      >
                        <StudioPlatformIcon platform={r.platform} size={24} />
                        <span className="text-[10px] font-black text-[#161614]">{r.format}</span>
                      </div>
                    )}
                    {r.platform !== "threads" && (
                      <span
                        className="absolute top-1.5 left-1.5 ts-tag text-[9px] py-0.5 px-1"
                        style={{ backgroundColor: PLATFORM_META[r.platform].bg }}
                      >
                        {PLATFORM_META[r.platform].short}
                      </span>
                    )}
                    {multiplier && (
                      <span
                        className="absolute top-1.5 right-1.5 ts-tag text-[9px] py-0.5 px-1 bg-[#161614] tabular-nums"
                        style={{ color: "#F6D658" }}
                      >
                        {multiplier}
                      </span>
                    )}
                  </div>

                  <div className="p-2 space-y-1">
                    <p className="text-[11px] font-black text-[#161614] leading-snug line-clamp-2 min-h-[2.4em]">
                      {r.contentTitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-extrabold text-[#161614] tabular-nums">
                      <span className="inline-flex items-center gap-0.5 text-[#0B4F19]">
                        <Eye size={10} aria-hidden="true" />
                        {fmt(r.views)}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Heart size={10} className="text-[#B91C1C]" aria-hidden="true" />
                        {fmt(r.likes)}
                      </span>
                    </div>
                    <p className="text-[9px] font-bold text-[#52524C] tabular-nums">
                      {r.recordedAt || "-"}
                      {r.engagementRate !== null ? ` · ER ${r.engagementRate}%` : ""}
                    </p>
                  </div>
                </button>

                <div className="border-t-2 border-[#161614]/15 bg-[#FBF9F4] p-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditRecord(r)}
                    className="ts-btn h-7 flex-1 bg-[#FFFFFF] text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Edit2 size={10} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <HoldToConfirmButton
                    compact
                    label="Hapus"
                    icon={<Trash2 size={10} aria-hidden="true" />}
                    onConfirm={() => onDeleteRecord(r)}
                  />
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="ts-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}>
              <tr>
                <th className="p-3 text-left font-black text-[#F6F3EB]">Postingan</th>
                <th className="p-3 text-left font-black text-[#F6F3EB]">Platform</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Views</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Reach</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Likes</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">ER</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#161614]/15 bg-[#FFFFFF]">
              {filteredRecords.map((r) => {
                const thumb = r.publishedUrl ? metaByUrl.get(normalizeUrlKey(r.publishedUrl))?.thumbnailUrl : undefined;
                return (
                  <tr key={r.id}>
                    <td className="p-2.5 font-extrabold text-[#161614]">
                      <div className="flex items-center gap-2">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={r.contentTitle}
                            loading="lazy"
                            className="h-9 w-7 object-cover border border-[#161614] rounded-[2px] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCardDetail(r)}
                              className="truncate max-w-[220px] hover:underline text-left cursor-pointer"
                            >
                              {r.contentTitle}
                            </button>
                            {r.publishedUrl && (
                              <a
                                href={r.publishedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Buka postingan ${r.contentTitle}`}
                                className="text-[#0B4F19] hover:opacity-75 shrink-0"
                              >
                                <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            )}
                          </div>
                          <p className="text-[10px] font-semibold text-[#52524C]">
                            {r.format} · {r.recordedAt || "-"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-2.5"><PlatformTag platform={r.platform} compact /></td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-[#161614]">{fmt(r.views)}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-[#161614]">{fmt(r.reach)}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-[#161614]">{fmt(r.likes)}</td>
                    <td className="p-2.5 text-right font-black tabular-nums text-[#161614]">
                      {r.engagementRate === null ? "-" : `${r.engagementRate}%`}
                    </td>
                    <td className="p-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditRecord(r)}
                          aria-label={`Edit ${r.contentTitle}`}
                          className="ts-btn h-7 w-7 bg-[#F6F3EB] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Edit2 size={11} aria-hidden="true" />
                        </button>
                        <HoldToConfirmButton
                          compact
                          label=""
                          ariaLabel={`Tahan hapus ${r.contentTitle}`}
                          icon={<Trash2 size={11} aria-hidden="true" />}
                          onConfirm={() => onDeleteRecord(r)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};
