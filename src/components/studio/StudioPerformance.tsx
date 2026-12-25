import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Edit2, ExternalLink, Plus, Trash2 } from "lucide-react";
import {
  PLATFORM_META,
  type ContentPerformance,
  type StudioPlatform,
} from "@/types/studio";
import { calculateEngagementRate } from "@/lib/studioService";
import { PlatformTag } from "./StudioBadges";

interface StudioPerformanceProps {
  records: ContentPerformance[];
  onOpenQuickLog: () => void;
  onEditRecord: (record: ContentPerformance) => void;
  onDeleteRecord: (record: ContentPerformance) => Promise<void>;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioPerformance = ({
  records,
  onOpenQuickLog,
  onEditRecord,
  onDeleteRecord,
}: StudioPerformanceProps) => {
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [sortBy, setSortBy] = useState<"latest" | "views" | "likes">("latest");
  const [confirmDelete, setConfirmDelete] = useState<ContentPerformance | null>(null);

  const filteredRecords = useMemo(() => {
    const base =
      filterPlatform === "all"
        ? records
        : records.filter((r) => r.platform === filterPlatform);
    if (sortBy === "views") return [...base].sort((a, b) => b.views - a.views);
    if (sortBy === "likes") return [...base].sort((a, b) => b.likes - a.likes);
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
    <div className="space-y-5">
      {/* Bar Aksi & Filter */}
      <section className="ts-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter platform performa"
            className="ts-input w-44"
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
            className="ts-input w-44"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "latest" | "views" | "likes")}
          >
            <option value="latest">Terbaru Dicatat</option>
            <option value="views">Views Tertinggi</option>
            <option value="likes">Likes Terbanyak</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenQuickLog}
          className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>Catat Postingan</span>
        </button>
      </section>

      {/* Ringkasan Aktual */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="ts-card p-3 sm:p-3.5 bg-[#FFFFFF]">
          <p className="text-[10px] font-black uppercase text-[#52524C]">Postingan Tercatat</p>
          <p className="text-2xl font-black tabular-nums mt-1.5 text-[#161614]">{filteredRecords.length}</p>
        </div>
        <div className="ts-card p-3 sm:p-3.5 bg-[#A5E8F5]">
          <p className="text-[10px] font-black uppercase text-[#161614]">Total Views</p>
          <p className="text-2xl font-black tabular-nums mt-1.5 text-[#161614]">{fmt(totals.tViews)}</p>
        </div>
        <div className="ts-card p-3 sm:p-3.5 bg-[#F4B6C2]">
          <p className="text-[10px] font-black uppercase text-[#161614]">Total Likes</p>
          <p className="text-2xl font-black tabular-nums mt-1.5 text-[#161614]">{fmt(totals.tLikes)}</p>
        </div>
        <div
          className="ts-card p-3 sm:p-3.5"
          style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
        >
          <p className="text-[10px] font-black uppercase text-[#D4E8CE]">Engagement Rate</p>
          <p className="text-2xl font-black tabular-nums mt-1.5 text-[#F6F3EB]">
            {totals.er === null ? "-" : `${totals.er}%`}
          </p>
        </div>
      </section>

      <p className="text-[11px] font-semibold text-[#52524C]">
        Rumus Engagement Rate: (Likes + Comments + Shares + Saves) / Reach x 100%. Jika Reach 0, nilai ditampilkan sebagai tanda strip (-).
      </p>

      {/* Rekap per Platform */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {byPlatform.map((item) => (
          <div key={item.pid} className="ts-card-flat p-3 space-y-1" style={{ backgroundColor: PLATFORM_META[item.pid].soft }}>
            <PlatformTag platform={item.pid} compact />
            <p className="text-base font-black tabular-nums text-[#161614]">{fmt(item.views)} views</p>
            <p className="text-[11px] font-bold text-[#42423D] tabular-nums">
              Likes: {fmt(item.likes)} · ER: {item.er === null ? "-" : `${item.er}%`}
            </p>
            <p className="text-[10px] font-semibold text-[#52524C]">{item.count} data</p>
          </div>
        ))}
      </section>

      {/* Daftar Rekaman */}
      {filteredRecords.length === 0 ? (
        <div className="ts-card p-8 text-center bg-[#FBF9F4] space-y-3">
          <p className="text-sm font-black text-[#161614]">Belum ada catatan performa</p>
          <p className="text-xs text-[#52524C]">
            Tekan Catat Postingan untuk langsung memasukkan link IG/TikTok beserta views dan likes tanpa harus bikin brief dulu.
          </p>
          <button
            type="button"
            onClick={onOpenQuickLog}
            className="ts-btn ts-btn-primary min-h-[42px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Catat Postingan Pertama</span>
          </button>
        </div>
      ) : (
        <section className="ts-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}>
              <tr>
                <th className="p-3 text-left font-black text-[#F6F3EB]">Postingan</th>
                <th className="p-3 text-left font-black text-[#F6F3EB]">Platform</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Views</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Likes</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">ER</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#161614]/15 bg-[#FFFFFF]">
              {filteredRecords.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-extrabold text-[#161614]">
                    <div className="flex items-center gap-1.5">
                      <span>{r.contentTitle}</span>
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
                    <p className="text-[10px] font-semibold text-[#52524C] mt-0.5">
                      {r.format} · {r.recordedAt || "-"}
                    </p>
                  </td>
                  <td className="p-3"><PlatformTag platform={r.platform} compact /></td>
                  <td className="p-3 text-right font-bold tabular-nums text-[#161614]">{fmt(r.views)}</td>
                  <td className="p-3 text-right font-bold tabular-nums text-[#161614]">{fmt(r.likes)}</td>
                  <td className="p-3 text-right font-black tabular-nums text-[#161614]">
                    {r.engagementRate === null ? "-" : `${r.engagementRate}%`}
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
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
              ))}
            </tbody>
          </table>
        </section>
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
