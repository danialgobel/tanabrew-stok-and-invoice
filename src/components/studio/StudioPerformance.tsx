import { useMemo, useState } from "react";
import { ExternalLink, Plus } from "lucide-react";
import {
  PLATFORM_META,
  type ContentPerformance,
  type ContentVariant,
  type StudioContent,
  type StudioPlatform,
} from "@/types/studio";
import { calculateEngagementRate } from "@/lib/studioService";
import { PlatformTag } from "./StudioBadges";
import { StudioPostPreview } from "./StudioPostPreview";

interface StudioPerformanceProps {
  contents: StudioContent[];
  variants: ContentVariant[];
  records: ContentPerformance[];
  onSaveRecord: (
    data: Omit<ContentPerformance, "id" | "createdAt" | "updatedAt" | "engagementRate">,
    existingId?: string
  ) => Promise<void>;
  currentUserName: string;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioPerformance = ({
  contents,
  variants,
  records,
  onSaveRecord,
  currentUserName,
}: StudioPerformanceProps) => {
  const [selectedVariantId, setSelectedVariantId] = useState(variants[0]?.id || "");
  const [views, setViews] = useState("0");
  const [reach, setReach] = useState("0");
  const [likes, setLikes] = useState("0");
  const [comments, setComments] = useState("0");
  const [shares, setShares] = useState("0");
  const [saves, setSaves] = useState("0");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [recordedAt, setRecordedAt] = useState(() => new Date().toISOString().slice(0, 10));

  const totals = useMemo(() => {
    const tViews = records.reduce((s, r) => s + r.views, 0);
    const tReach = records.reduce((s, r) => s + r.reach, 0);
    const tLikes = records.reduce((s, r) => s + r.likes, 0);
    const tComments = records.reduce((s, r) => s + r.comments, 0);
    const tShares = records.reduce((s, r) => s + r.shares, 0);
    const tSaves = records.reduce((s, r) => s + r.saves, 0);
    const er = calculateEngagementRate({
      reach: tReach,
      likes: tLikes,
      comments: tComments,
      shares: tShares,
      saves: tSaves,
    });
    return { tViews, tReach, tEng: tLikes + tComments + tShares + tSaves, er };
  }, [records]);

  const byPlatform = useMemo(() => {
    return (["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => {
      const list = records.filter((r) => r.platform === pid);
      const v = list.reduce((s, r) => s + r.views, 0);
      const rc = list.reduce((s, r) => s + r.reach, 0);
      const er = calculateEngagementRate({
        reach: rc,
        likes: list.reduce((s, r) => s + r.likes, 0),
        comments: list.reduce((s, r) => s + r.comments, 0),
        shares: list.reduce((s, r) => s + r.shares, 0),
        saves: list.reduce((s, r) => s + r.saves, 0),
      });
      return { pid, count: list.length, views: v, reach: rc, er };
    });
  }, [records]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const variant = variants.find((v) => v.id === selectedVariantId);
    if (!variant) return;
    const parent = contents.find((c) => c.id === variant.contentId);
    const existing = records.find((r) => r.variantId === variant.id);
    const toNum = (s: string) => Math.max(0, Number(s.replace(/[^0-9]/g, "")) || 0);

    await onSaveRecord(
      {
        variantId: variant.id,
        contentId: variant.contentId,
        contentTitle: variant.contentTitle,
        platform: variant.platform,
        format: variant.format,
        pillarId: parent?.pillarId || "",
        pillarName: parent?.pillarName || "",
        campaignId: parent?.campaignId || "",
        campaignName: parent?.campaignName || "",
        views: toNum(views),
        reach: toNum(reach),
        likes: toNum(likes),
        comments: toNum(comments),
        shares: toNum(shares),
        saves: toNum(saves),
        publishedUrl: publishedUrl.trim() || variant.publishedUrl || "",
        recordedAt,
        createdBy: existing?.createdBy || currentUserName,
        updatedBy: currentUserName,
      },
      existing?.id
    );
  };

  return (
    <div className="space-y-5">
      {/* Ringkasan Aktual */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ts-card p-4 bg-[#FFFFFF]">
          <p className="text-[11px] font-black uppercase text-[#52524C]">Data Tercatat</p>
          <p className="text-3xl font-black tabular-nums mt-2">{records.length}</p>
        </div>
        <div className="ts-card p-4 bg-[#A5E8F5]">
          <p className="text-[11px] font-black uppercase">Total Views</p>
          <p className="text-3xl font-black tabular-nums mt-2">{fmt(totals.tViews)}</p>
        </div>
        <div className="ts-card p-4 bg-[#F6D658]">
          <p className="text-[11px] font-black uppercase">Total Reach</p>
          <p className="text-3xl font-black tabular-nums mt-2">{fmt(totals.tReach)}</p>
        </div>
        <div
          className="ts-card p-4"
          style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
        >
          <p className="text-[11px] font-black uppercase text-[#D4E8CE]">Engagement Rate</p>
          <p className="text-3xl font-black tabular-nums mt-2 text-[#F6F3EB]">
            {totals.er === null ? "-" : `${totals.er}%`}
          </p>
        </div>
      </section>

      <p className="text-xs font-semibold text-[#52524C]">
        Rumus Engagement Rate: (Likes + Comments + Shares + Saves) / Reach x 100%. Jika Reach 0, nilai ditampilkan sebagai tanda strip (-).
      </p>

      {/* Form Input Manual */}
      <section className="ts-card p-5 space-y-4">
        <h2 className="text-base font-black text-[#161614]">Catat Performa Manual</h2>
        {variants.length === 0 ? (
          <p className="text-xs font-semibold text-[#52524C]">
            Tambahkan variasi platform di Ruang Produksi terlebih dahulu sebelum mencatat performa.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs font-black">
                <span>Pilih Variasi Konten</span>
                <select
                  className="ts-input"
                  value={selectedVariantId}
                  onChange={(e) => setSelectedVariantId(e.target.value)}
                >
                  <option value="">Pilih konten...</option>
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      [{PLATFORM_META[v.platform].short}] {v.contentTitle} ({v.format})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-black">
                <span>Tanggal Pencatatan</span>
                <input type="date" className="ts-input" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} />
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <label className="space-y-1 text-xs font-black"><span>Views</span><input className="ts-input" inputMode="numeric" value={views} onChange={(e) => setViews(e.target.value)} /></label>
              <label className="space-y-1 text-xs font-black"><span>Reach</span><input className="ts-input" inputMode="numeric" value={reach} onChange={(e) => setReach(e.target.value)} /></label>
              <label className="space-y-1 text-xs font-black"><span>Likes</span><input className="ts-input" inputMode="numeric" value={likes} onChange={(e) => setLikes(e.target.value)} /></label>
              <label className="space-y-1 text-xs font-black"><span>Comments</span><input className="ts-input" inputMode="numeric" value={comments} onChange={(e) => setComments(e.target.value)} /></label>
              <label className="space-y-1 text-xs font-black"><span>Shares</span><input className="ts-input" inputMode="numeric" value={shares} onChange={(e) => setShares(e.target.value)} /></label>
              <label className="space-y-1 text-xs font-black"><span>Saves</span><input className="ts-input" inputMode="numeric" value={saves} onChange={(e) => setSaves(e.target.value)} /></label>
            </div>
            <input
              className="ts-input"
              placeholder="Link postingan (opsional, IG/TikTok otomatis tampil preview)"
              value={publishedUrl}
              onChange={(e) => setPublishedUrl(e.target.value)}
            />
            {(publishedUrl.trim() || variants.find((v) => v.id === selectedVariantId)?.publishedUrl) && (
              <StudioPostPreview
                url={publishedUrl.trim() || variants.find((v) => v.id === selectedVariantId)?.publishedUrl}
                compact
              />
            )}
            <button
              type="submit"
              disabled={!selectedVariantId}
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Simpan Catatan Performa</span>
            </button>
          </form>
        )}
      </section>

      {/* Rekap per Platform */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {byPlatform.map((item) => (
          <div key={item.pid} className="ts-card-flat p-4 space-y-2" style={{ backgroundColor: PLATFORM_META[item.pid].soft }}>
            <PlatformTag platform={item.pid} />
            <p className="text-lg font-black tabular-nums">{fmt(item.views)} views</p>
            <p className="text-xs font-bold text-[#42423D] tabular-nums">
              Reach: {fmt(item.reach)} · ER: {item.er === null ? "-" : `${item.er}%`}
            </p>
            <p className="text-[11px] font-semibold text-[#52524C]">{item.count} data tercatat</p>
          </div>
        ))}
      </section>

      {/* Daftar Rekaman */}
      {records.length === 0 ? (
        <div className="ts-card p-8 text-center bg-[#FBF9F4]">
          <p className="text-sm font-black">Belum ada catatan performa</p>
          <p className="text-xs text-[#52524C] mt-1">
            Isi angka hasil postingan di form di atas untuk mulai membandingkan performa.
          </p>
        </div>
      ) : (
        <section className="ts-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}>
              <tr>
                <th className="p-3 text-left font-black text-[#F6F3EB]">Konten</th>
                <th className="p-3 text-left font-black text-[#F6F3EB]">Platform</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Views</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Reach</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">ER</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#161614]/15 bg-[#FFFFFF]">
              {records.map((r) => (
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
                  </td>
                  <td className="p-3"><PlatformTag platform={r.platform} compact /></td>
                  <td className="p-3 text-right font-bold tabular-nums">{fmt(r.views)}</td>
                  <td className="p-3 text-right font-bold tabular-nums">{fmt(r.reach)}</td>
                  <td className="p-3 text-right font-black tabular-nums">
                    {r.engagementRate === null ? "-" : `${r.engagementRate}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};
