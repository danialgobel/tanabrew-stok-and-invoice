import { useMemo, useState } from "react";
import { ExternalLink, Grid, List, Search } from "lucide-react";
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
import { PlatformTag, StatusTag } from "./StudioBadges";

interface StudioLibraryProps {
  contents: StudioContent[];
  variants: ContentVariant[];
  pillars: ContentPillar[];
  campaigns: StudioCampaign[];
  onOpenContent: (contentId: string) => void;
}

export const StudioLibrary = ({
  contents,
  variants,
  pillars,
  campaigns,
  onOpenContent,
}: StudioLibraryProps) => {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [filterCampaign, setFilterCampaign] = useState("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterStatus, setFilterStatus] = useState<"all" | ContentStatus>("all");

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

  return (
    <div className="space-y-4">
      <div className="ts-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52524C]" aria-hidden="true" />
            <input
              className="ts-input pl-9"
              placeholder="Cari arsip konten..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="inline-flex gap-1.5">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Tampilan grid"
              className={`ts-btn h-11 w-11 inline-flex items-center justify-center cursor-pointer ${
                view === "grid" ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
              }`}
            >
              <Grid size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label="Tampilan daftar"
              className={`ts-btn h-11 w-11 inline-flex items-center justify-center cursor-pointer ${
                view === "list" ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
              }`}
            >
              <List size={16} aria-hidden="true" />
            </button>
          </div>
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

      {filtered.length === 0 ? (
        <div className="ts-card p-10 text-center bg-[#FBF9F4]">
          <p className="text-base font-black">Arsip masih kosong</p>
          <p className="text-xs text-[#52524C] mt-1">Konten yang dibuat atau sudah tayang akan muncul di sini.</p>
        </div>
      ) : view === "grid" ? (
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
                  <p className="text-[11px] font-black uppercase text-[#0B4F19]">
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
      )}
    </div>
  );
};
