import { useState } from "react";
import { Archive, ExternalLink, Plus, RefreshCw, Trash2 } from "lucide-react";
import type {
  CampaignStatus,
  ContentPillar,
  StudioCampaign,
  StudioContent,
  StudioSettings as StudioSettingsData,
} from "@/types/studio";
import type { MetaLiveState } from "./StudioMetaLiveCard";

interface StudioSettingsProps {
  settings: StudioSettingsData;
  campaigns: StudioCampaign[];
  contents: StudioContent[];
  metaLive: MetaLiveState;
  threadsLive: MetaLiveState;
  tiktokLive: MetaLiveState;
  postLimit?: 12 | 24;
  onChangePostLimit?: (limit: 12 | 24) => void;
  onRefreshMeta: () => void;
  onSavePillars: (pillars: ContentPillar[]) => Promise<void>;
  onCreateCampaign: (data: Omit<StudioCampaign, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  onDeleteCampaign: (campaign: StudioCampaign) => Promise<void>;
  onOpenContent: (contentId: string) => void;
  currentUserName: string;
}

const PILLAR_COLORS = ["#D4E8CE", "#F6D658", "#A5E8F5", "#F4B6C2", "#D4C6FA", "#F9D5A7"];

export const StudioSettings = ({
  settings,
  campaigns,
  contents,
  metaLive,
  threadsLive,
  tiktokLive,
  postLimit = 12,
  onChangePostLimit,
  onRefreshMeta,
  onSavePillars,
  onCreateCampaign,
  onDeleteCampaign,
  onOpenContent,
  currentUserName,
}: StudioSettingsProps) => {
  const [newPillarName, setNewPillarName] = useState("");
  const [newPillarColor, setNewPillarColor] = useState(PILLAR_COLORS[0]);

  const [campName, setCampName] = useState("");
  const [campDesc, setCampDesc] = useState("");
  const [campStart, setCampStart] = useState("");
  const [campEnd, setCampEnd] = useState("");
  const [campStatus, setCampStatus] = useState<CampaignStatus>("Rencana");

  const handleAddPillar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPillarName.trim()) return;
    const id = newPillarName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const next: ContentPillar[] = [
      ...settings.contentPillars,
      { id: `${id}-${Date.now()}`, name: newPillarName.trim(), color: newPillarColor },
    ];
    await onSavePillars(next);
    setNewPillarName("");
  };

  const handleToggleArchivePillar = async (id: string) => {
    const next = settings.contentPillars.map((p) =>
      p.id === id ? { ...p, archived: !p.archived } : p
    );
    await onSavePillars(next);
  };

  const handleAddCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    await onCreateCampaign({
      name: campName.trim(),
      description: campDesc.trim(),
      startDate: campStart,
      endDate: campEnd,
      status: campStatus,
      createdBy: currentUserName,
      updatedBy: currentUserName,
    });
    setCampName("");
    setCampDesc("");
    setCampStart("");
    setCampEnd("");
    setCampStatus("Rencana");
  };

  return (
    <div className="space-y-6">
      {/* Content Pillars */}
      <section className="ts-card p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#161614]">Content Pillars</h2>
          <p className="text-xs font-medium text-[#52524C] mt-0.5">
            Kategori ini langsung dipakai di Bank Ide, Produksi, Kalender, dan Performa.
          </p>
        </div>

        <form onSubmit={handleAddPillar} className="flex flex-col sm:flex-row gap-2">
          <input
            className="ts-input flex-1"
            placeholder="Tambah kategori baru..."
            value={newPillarName}
            onChange={(e) => setNewPillarName(e.target.value)}
          />
          <div className="flex items-center gap-1.5">
            {PILLAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Pilih warna ${c}`}
                onClick={() => setNewPillarColor(c)}
                style={{ backgroundColor: c }}
                className={`h-9 w-9 rounded-[4px] border-2 border-[#161614] cursor-pointer ${
                  newPillarColor === c ? "ring-2 ring-[#0B4F19] ring-offset-1" : ""
                }`}
              />
            ))}
          </div>
          <button
            type="submit"
            className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Tambah</span>
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {settings.contentPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="ts-card-flat p-3 flex items-center justify-between gap-2"
              style={{ backgroundColor: pillar.archived ? "#E2DFD7" : pillar.color }}
            >
              <span className={`text-xs font-black ${pillar.archived ? "line-through opacity-70" : ""}`}>
                {pillar.name}
              </span>
              <button
                type="button"
                onClick={() => void handleToggleArchivePillar(pillar.id)}
                className="ts-btn px-2 py-1 text-[10px] bg-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer"
              >
                <Archive size={11} aria-hidden="true" />
                <span>{pillar.archived ? "Aktifkan" : "Arsip"}</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Campaign Management */}
      <section className="ts-card p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#161614]">Kampanye Konten</h2>
          <p className="text-xs font-medium text-[#52524C] mt-0.5">
            Kelompokkan beberapa konten ke dalam satu kampanye.
          </p>
        </div>

        <form onSubmit={handleAddCampaign} className="ts-card-soft p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              className="ts-input"
              placeholder="Nama kampanye (contoh: Rilis Gayo Wine)"
              value={campName}
              onChange={(e) => setCampName(e.target.value)}
              required
            />
            <select
              className="ts-input"
              value={campStatus}
              onChange={(e) => setCampStatus(e.target.value as CampaignStatus)}
            >
              <option value="Rencana">Rencana</option>
              <option value="Berjalan">Berjalan</option>
              <option value="Selesai">Selesai</option>
              <option value="Arsip">Arsip</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] font-black">
              <span>Tanggal Mulai</span>
              <input type="date" className="ts-input" value={campStart} onChange={(e) => setCampStart(e.target.value)} />
            </label>
            <label className="space-y-1 text-[11px] font-black">
              <span>Tanggal Selesai</span>
              <input type="date" className="ts-input" value={campEnd} onChange={(e) => setCampEnd(e.target.value)} />
            </label>
          </div>
          <textarea
            rows={2}
            className="ts-input"
            placeholder="Deskripsi singkat kampanye..."
            value={campDesc}
            onChange={(e) => setCampDesc(e.target.value)}
          />
          <button
            type="submit"
            className="ts-btn ts-btn-primary min-h-[42px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Simpan Kampanye</span>
          </button>
        </form>

        {campaigns.length === 0 ? (
          <p className="text-xs font-semibold text-[#52524C]">Belum ada kampanye.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {campaigns.map((camp) => {
              const linked = contents.filter((c) => c.campaignId === camp.id);
              return (
                <article key={camp.id} className="ts-card-flat p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="ts-tag bg-[#F6D658]">{camp.status}</span>
                      <h3 className="text-base font-black text-[#161614] mt-1.5">{camp.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteCampaign(camp)}
                      aria-label={`Hapus kampanye ${camp.name}`}
                      className="ts-btn h-8 w-8 bg-[#F3C1C1] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                  {camp.description && (
                    <p className="text-xs text-[#42423D]">{camp.description}</p>
                  )}
                  <p className="text-[11px] font-bold text-[#52524C]">
                    {camp.startDate || "-"} s/d {camp.endDate || "-"} · {linked.length} konten
                  </p>
                  {linked.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {linked.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onOpenContent(c.id)}
                          className="ts-tag bg-[#F6F3EB] hover:bg-[#D4E8CE] cursor-pointer"
                        >
                          {c.title}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Status Integrasi Media Sosial (Live dari /api/meta-sync) */}
      <section className="ts-card p-5 space-y-3.5 bg-[#FBF9F4]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black text-[#161614]">Integrasi Media Sosial (Live API)</h2>
          <div className="flex flex-wrap items-center gap-2">
            {onChangePostLimit && (
              <button
                type="button"
                onClick={() => onChangePostLimit(postLimit === 12 ? 24 : 12)}
                className="ts-btn h-8 px-2.5 bg-[#F6D658] text-[11px] cursor-pointer"
              >
                Muat: {postLimit} Post
              </button>
            )}
            <button
              type="button"
              onClick={onRefreshMeta}
              className="ts-btn h-8 px-2.5 bg-[#FFFFFF] text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw
                size={12}
                className={
                  metaLive.loading || threadsLive.loading || tiktokLive.loading
                    ? "animate-spin"
                    : ""
                }
                aria-hidden="true"
              />
              <span>Cek Semua</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Instagram */}
          <div className="ts-card-flat p-3.5 bg-[#FFFFFF] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-sm font-black text-[#161614]">Instagram API</span>
              <div className="flex items-center gap-1.5">
                <span
                  className="ts-tag"
                  style={{ backgroundColor: metaLive.connected ? "#C8E6C3" : "#E2DFD7" }}
                >
                  {metaLive.connected
                    ? `@${metaLive.account?.username || "instagram"}`
                    : "Belum Terhubung"}
                </span>
                {metaLive.connected && (
                  <span
                    className="ts-tag"
                    style={{ backgroundColor: metaLive.insightsAvailable ? "#A5E8F5" : "#F6D658" }}
                  >
                    {metaLive.insightsAvailable ? "Insights: Aktif" : "Dasar"}
                  </span>
                )}
              </div>
            </div>
            <p className="text-xs text-[#42423D] leading-relaxed">
              {metaLive.connected && metaLive.account
                ? `${metaLive.account.followersCount.toLocaleString("id-ID")} pengikut · ${metaLive.account.mediaCount} postingan tersambung via META_IG_ACCESS_TOKEN.`
                : "Atur META_IG_ACCESS_TOKEN dan META_IG_USER_ID di Vercel Environment Variables."}
            </p>
          </div>

          {/* Threads */}
          <div className="ts-card-flat p-3.5 bg-[#FFFFFF] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-sm font-black text-[#161614]">Threads API</span>
              <div className="flex items-center gap-1.5">
                <span
                  className="ts-tag"
                  style={{ backgroundColor: threadsLive.connected ? "#D4C6FA" : "#E2DFD7" }}
                >
                  {threadsLive.connected
                    ? `@${threadsLive.account?.username || "threads"}`
                    : "Belum Terhubung"}
                </span>
                {threadsLive.connected && (
                  <span
                    className="ts-tag"
                    style={{ backgroundColor: threadsLive.insightsAvailable ? "#A5E8F5" : "#F6D658" }}
                  >
                    {threadsLive.insightsAvailable ? "Insights: Aktif" : "Dasar"}
                  </span>
                )}
              </div>
            </div>
            <p className="text-xs text-[#42423D] leading-relaxed">
              {threadsLive.connected && threadsLive.account
                ? `${threadsLive.account.followersCount.toLocaleString("id-ID")} pengikut · ${threadsLive.posts.length} utas live tersambung via META_THREADS_ACCESS_TOKEN.`
                : "Atur META_THREADS_ACCESS_TOKEN dan META_THREADS_USER_ID di Vercel Environment Variables."}
            </p>
          </div>

          {/* TikTok */}
          <div className="ts-card-flat p-3.5 bg-[#FFFFFF] space-y-2 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-sm font-black text-[#161614]">TikTok API</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className="ts-tag"
                    style={{ backgroundColor: tiktokLive.connected ? "#A5E8F5" : "#E2DFD7" }}
                  >
                    {tiktokLive.connected
                      ? `@${tiktokLive.account?.username || "tiktok"}`
                      : "Belum Terhubung"}
                  </span>
                  {tiktokLive.connected && (
                    <span className="ts-tag bg-[#C8E6C3]">Auto-Refresh</span>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#42423D] leading-relaxed">
                {tiktokLive.connected && tiktokLive.account
                  ? `${tiktokLive.account.followersCount.toLocaleString("id-ID")} pengikut · ${tiktokLive.account.mediaCount} video · ${(tiktokLive.account.totalLikes || 0).toLocaleString("id-ID")} likes tersambung langsung via TikTok Display API v2.`
                  : "Hubungkan akun TikTok @tanabrew.tm dalam 1 klik untuk menarik data video, views, likes, komentar, dan shares secara otomatis."}
              </p>
            </div>
            {tiktokLive.authUrl && (
              <div className="pt-1">
                <a
                  href={tiktokLive.authUrl}
                  className={`ts-btn h-8 px-3 text-[11px] inline-flex items-center gap-1.5 cursor-pointer ${
                    tiktokLive.connected ? "bg-[#F6F3EB]" : "bg-[#A5E8F5]"
                  }`}
                >
                  <ExternalLink size={12} aria-hidden="true" />
                  <span>{tiktokLive.connected ? "Perbarui Koneksi" : "Hubungkan TikTok"}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
