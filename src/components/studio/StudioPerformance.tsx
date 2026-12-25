import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Edit2, ExternalLink, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  PLATFORM_META,
  type ContentPerformance,
  type StudioPlatform,
} from "@/types/studio";
import { calculateEngagementRate } from "@/lib/studioService";
import { PlatformTag } from "./StudioBadges";
import type { MetaLivePost } from "./StudioMetaLiveCard";

interface StudioPerformanceProps {
  records: ContentPerformance[];
  metaPosts: MetaLivePost[];
  metaConnected: boolean;
  onSyncAllMeta: () => Promise<void>;
  onOpenQuickLog: () => void;
  onEditRecord: (record: ContentPerformance) => void;
  onDeleteRecord: (record: ContentPerformance) => Promise<void>;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioPerformance = ({
  records,
  metaPosts,
  metaConnected,
  onSyncAllMeta,
  onOpenQuickLog,
  onEditRecord,
  onDeleteRecord,
}: StudioPerformanceProps) => {
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [sortBy, setSortBy] = useState<"latest" | "views" | "likes">("views");
  const [syncingAll, setSyncingAll] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ContentPerformance | null>(null);

  const thumbByUrl = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of metaPosts) {
      if (p.permalink && p.thumbnailUrl) map.set(p.permalink, p.thumbnailUrl);
    }
    return map;
  }, [metaPosts]);

  const filteredRecords = useMemo(() => {
    const base =
      filterPlatform === "all"
        ? records
        : records.filter((r) => r.platform === filterPlatform);
    if (sortBy === "views") return [...base].sort((a, b) => b.views - a.views || b.likes - a.likes);
    if (sortBy === "likes") return [...base].sort((a, b) => b.likes - a.likes || b.views - a.views);
    return base;
  }, [records, filterPlatform, sortBy]);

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

  return (
    <div className="space-y-4">
      {/* Bar Aksi & Filter */}
      <section className="ts-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter platform performa"
            className="ts-input w-40"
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
            className="ts-input w-40"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "latest" | "views" | "likes")}
          >
            <option value="views">Views Tertinggi</option>
            <option value="likes">Likes Terbanyak</option>
            <option value="latest">Terbaru Dicatat</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {metaConnected && metaPosts.length > 0 && (
            <button
              type="button"
              disabled={syncingAll}
              onClick={async () => {
                setSyncingAll(true);
                try {
                  await onSyncAllMeta();
                } finally {
                  setSyncingAll(false);
                }
              }}
              className="ts-btn h-10 px-3 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {syncingAll ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw size={13} aria-hidden="true" />
              )}
              <span>Sinkron IG ({metaPosts.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenQuickLog}
            className="ts-btn ts-btn-primary h-10 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Catat Manual</span>
          </button>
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

      {/* Daftar Rekaman: Kartu Ringkas di HP + Tabel Rapi di Desktop */}
      {filteredRecords.length === 0 ? (
        <div className="ts-card p-6 text-center bg-[#FBF9F4] space-y-3">
          <p className="text-sm font-black text-[#161614]">Belum ada catatan performa tersimpan</p>
          <p className="text-xs text-[#52524C]">
            {metaConnected && metaPosts.length > 0
              ? "Tekan Sinkron IG di atas untuk langsung menyalin semua postingan IG ke tabel ini, atau Catat Manual untuk TikTok/Threads."
              : "Tekan Catat Manual untuk memasukkan angka postingan."}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Compact List (tanpa horizontal scroll) */}
          <div className="md:hidden space-y-2">
            {filteredRecords.map((r) => {
              const thumb = r.publishedUrl ? thumbByUrl.get(r.publishedUrl) : undefined;
              return (
                <article key={r.id} className="ts-card p-2.5 bg-[#FFFFFF] flex items-center gap-2.5">
                  {thumb && (
                    <img
                      src={thumb}
                      alt={r.contentTitle}
                      loading="lazy"
                      className="h-12 w-10 object-cover border-2 border-[#161614] rounded-[3px] shrink-0 bg-[#E6E1D6]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <PlatformTag platform={r.platform} compact />
                      <span className="text-[10px] font-bold text-[#52524C]">{r.recordedAt}</span>
                    </div>
                    <p className="text-xs font-black text-[#161614] truncate mt-0.5">
                      {r.contentTitle}
                    </p>
                    <p className="text-[11px] font-extrabold text-[#161614] tabular-nums mt-0.5">
                      {fmt(r.views)} views · {fmt(r.likes)} likes
                      {r.engagementRate !== null ? ` · ER ${r.engagementRate}%` : ""}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditRecord(r)}
                      aria-label={`Edit ${r.contentTitle}`}
                      className="ts-btn h-8 w-8 bg-[#F6F3EB] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Edit2 size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(r)}
                      aria-label={`Hapus ${r.contentTitle}`}
                      className="ts-btn h-8 w-8 bg-[#F3C1C1] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <section className="hidden md:block ts-card overflow-x-auto">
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
                  const thumb = r.publishedUrl ? thumbByUrl.get(r.publishedUrl) : undefined;
                  return (
                    <tr key={r.id}>
                      <td className="p-2.5 font-extrabold text-[#161614]">
                        <div className="flex items-center gap-2.5">
                          {thumb && (
                            <img
                              src={thumb}
                              alt={r.contentTitle}
                              loading="lazy"
                              className="h-10 w-8 object-cover border border-[#161614] rounded-[2px] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate max-w-[260px]">{r.contentTitle}</span>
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
                            className="ts-btn h-8 w-8 bg-[#F6F3EB] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Edit2 size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(r)}
                            aria-label={`Hapus ${r.contentTitle}`}
                            className="ts-btn h-8 w-8 bg-[#F3C1C1] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}

      {/* Modal Konfirmasi Hapus Performa */}
      {confirmDelete &&
        createPortal(
          <div
            className="fixed inset-0 z-[160] bg-[#161614]/60 flex items-center justify-center p-4"
            onClick={() => setConfirmDelete(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus catatan performa"
          >
            <div
              className="ts-card w-full max-w-sm bg-[#F6F3EB] p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-black text-[#161614]">Hapus catatan ini?</h3>
              <p className="text-xs text-[#42423D]">
                Data performa &quot;{confirmDelete.contentTitle}&quot; akan dihapus permanen.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="ts-btn min-h-[42px] bg-[#FFFFFF] text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const target = confirmDelete;
                    setConfirmDelete(null);
                    await onDeleteRecord(target);
                  }}
                  className="ts-btn min-h-[42px] bg-[#F3C1C1] text-xs cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
