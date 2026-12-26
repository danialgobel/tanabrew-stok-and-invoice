import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Lightbulb, Loader2, PenLine, Plus, X } from "lucide-react";
import {
  PLATFORM_FORMATS,
  PLATFORM_META,
  STUDIO_FUNNEL_META,
  STUDIO_FUNNEL_ORDER,
  type StudioAiBrainConfig,
  type StudioFunnel,
  type StudioPlatform,
} from "@/types/studio";
import { PlatformTag, StudioPlatformIcon } from "./StudioBadges";
import { triggerHaptic } from "@/lib/haptics";
import { studioAuthFetch } from "@/lib/studioAuthFetch";
import { copyStudioText, formatReadyToPostText, formatStudioBriefText } from "@/lib/studioService";

export interface GeneratedIdeaResult {
  platform?: StudioPlatform;
  funnel?: StudioFunnel;
  tag: string;
  format?: string;
  whyFormat?: string;
  executionGuide?: string;
  title: string;
  caption: string;
}

export interface StudioAiBrandContext {
  topPostsByPlatform: Partial<
    Record<StudioPlatform, { format: string; snippet: string; views: number; likes: number }[]>
  >;
  recentTitles: string[];
  activeCampaigns: string[];
  aiBrain?: StudioAiBrainConfig;
  winningLearnings?: string[];
}

interface StudioAiModalProps {
  open: boolean;
  mode: "idea" | "brief" | "caption";
  defaultPlatform?: StudioPlatform;
  defaultTopic?: string;
  defaultFormat?: string;
  brandContext?: StudioAiBrandContext;
  onClose: () => void;
  onApplyIdea?: (idea: GeneratedIdeaResult, platform: StudioPlatform) => void;
  onApplyBrief?: (brief: {
    targetDuration?: string;
    mainIdea?: string;
    keyMessage?: string;
    hook?: string;
    tension?: string;
    payoff?: string;
    storyline?: string;
    visualDirection?: string;
    callToAction?: string;
  }) => void;
  onApplyCaption?: (data: { caption: string; hashtags: string }) => void;
}

const ALL_PLATFORMS: StudioPlatform[] = ["instagram", "tiktok", "threads", "facebook"];

const DEFAULT_FORMAT_MAP: Record<StudioPlatform, string> = {
  instagram: "auto",
  tiktok: "auto",
  threads: "auto",
  facebook: "auto",
};

export const StudioAiModal = ({
  open,
  mode,
  defaultPlatform = "instagram",
  defaultTopic = "",
  defaultFormat = "",
  brandContext,
  onClose,
  onApplyIdea,
  onApplyBrief,
  onApplyCaption,
}: StudioAiModalProps) => {
  const [platform, setPlatform] = useState<StudioPlatform>(defaultPlatform);
  const [selectedPlatforms, setSelectedPlatforms] = useState<StudioPlatform[]>([defaultPlatform]);
  const [formatByPlatform, setFormatByPlatform] = useState<Record<StudioPlatform, string>>({
    ...DEFAULT_FORMAT_MAP,
  });
  const [singleFormat, setSingleFormat] = useState<string>(defaultFormat || "");
  const [targetFunnel, setTargetFunnel] = useState<StudioFunnel | "">("");
  const [topic, setTopic] = useState(defaultTopic);
  const [tone, setTone] = useState("santai dan natural");
  const [loading, setLoading] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const lastSubmitAtRef = useRef(0);
  const [ideas, setIdeas] = useState<GeneratedIdeaResult[]>([]);
  const [briefResult, setBriefResult] = useState<{
    targetDuration?: string;
    mainIdea?: string;
    keyMessage?: string;
    hook?: string;
    tension?: string;
    payoff?: string;
    storyline?: string;
    visualDirection?: string;
    callToAction?: string;
  } | null>(null);
  const [captionResult, setCaptionResult] = useState<{ caption: string; hashtags: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlatform(defaultPlatform);
    setSelectedPlatforms([defaultPlatform]);
    setFormatByPlatform({ ...DEFAULT_FORMAT_MAP });
    setSingleFormat(defaultFormat || "");
    setTargetFunnel("");
    setTopic(defaultTopic);
    setErrorMsg("");
    setIdeas([]);
    setBriefResult(null);
    setCaptionResult(null);
  }, [open, defaultPlatform, defaultTopic, defaultFormat]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const titleLabel =
    mode === "idea"
      ? "Bantu Cari Ide Konten"
      : mode === "brief"
        ? "Bantu Susun Brief"
        : "Bantu Tulis Caption";

  const toggleIdeaPlatform = (pid: StudioPlatform) => {
    triggerHaptic(10);
    setSelectedPlatforms((prev) => {
      if (prev.includes(pid)) {
        if (prev.length === 1) return prev; // Minimal 1 platform selalu aktif
        return prev.filter((p) => p !== pid);
      }
      return ALL_PLATFORMS.filter((p) => prev.includes(p) || p === pid);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    const now = Date.now();
    if (now - lastSubmitAtRef.current < 3000) {
      setErrorMsg("Tunggu sebentar sebelum meminta saran AI lagi.");
      return;
    }
    lastSubmitAtRef.current = now;
    triggerHaptic(15);
    setLoading(true);
    setErrorMsg("");
    setIdeas([]);
    setBriefResult(null);
    setCaptionResult(null);

    try {
      const action =
        mode === "idea"
          ? "generate-idea"
          : mode === "brief"
            ? "generate-brief"
            : "generate-caption";

      const activePlatform = mode === "idea" ? selectedPlatforms[0] || "instagram" : platform;
      const targets =
        mode === "idea"
          ? selectedPlatforms.map((pid) => ({
              platform: pid,
              format: formatByPlatform[pid] === "auto" ? "" : formatByPlatform[pid],
            }))
          : undefined;

      const scopedBrandContext = brandContext
        ? {
            topPosts: brandContext.topPostsByPlatform[activePlatform] || [],
            topPostsByPlatform: mode === "idea" && selectedPlatforms.length > 1 ? brandContext.topPostsByPlatform : undefined,
            recentTitles: brandContext.recentTitles,
            activeCampaigns: brandContext.activeCampaigns,
            aiBrain: brandContext.aiBrain,
            winningLearnings: brandContext.winningLearnings,
          }
        : undefined;

      const res = await studioAuthFetch("/api/studio-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          platform: activePlatform,
          targets,
          funnel: targetFunnel || undefined,
          topic: topic.trim(),
          tone,
          format: mode !== "idea" && singleFormat ? singleFormat : undefined,
          brandContext: scopedBrandContext,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data?.error ||
            "Layanan AI belum aktif di lingkungan ini. Fitur utama tetap bisa dipakai normal."
        );
        return;
      }

      if (mode === "idea" && Array.isArray(data?.ideas)) {
        setIdeas(data.ideas);
      } else if (mode === "brief" && data?.brief) {
        setBriefResult(data.brief);
      } else if (mode === "caption" && data?.caption) {
        setCaptionResult({
          caption: String(data.caption),
          hashtags: String(data.hashtags || ""),
        });
      } else {
        setErrorMsg("Hasil AI belum terbaca. Coba ulangi dengan topik yang lebih spesifik.");
      }
    } catch {
      setErrorMsg(
        "Tidak bisa terhubung ke /api/studio-ai. Saat di Vercel, pastikan env GEMINI_API_KEY_CONTENT_PLANNER aktif."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyStudioText(text);
    if (!ok) return;
    triggerHaptic(10);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleSaveAllIdeas = async () => {
    if (!onApplyIdea || ideas.length === 0 || savingAll) return;
    setSavingAll(true);
    try {
      for (const idea of ideas) {
        const targetPlat = idea.platform || selectedPlatforms[0] || "instagram";
        await Promise.resolve(onApplyIdea(idea, targetPlat));
      }
      setIdeas([]);
    } finally {
      setSavingAll(false);
    }
  };

  const activeSingleIdeaPlatform = selectedPlatforms[0] || "instagram";

  return createPortal(
    <div
      className="fixed inset-0 z-[150] bg-[#161614]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={titleLabel}
    >
      <div
        className="ts-card w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-[#F6F3EB] p-5 space-y-4 rounded-b-none sm:rounded-[4px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#161614] pb-3">
          <div>
            <h2 className="text-lg font-black text-[#161614]">{titleLabel}</h2>
            <p className="text-xs font-medium text-[#52524C] mt-0.5">
              Hasil AI tidak otomatis menimpa datamu sebelum kamu tekan pakai.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Pemilihan Platform */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#161614]">
                {mode === "idea" ? "Pilih Platform (boleh lebih dari 1)" : "Pilih Platform"}
              </span>
              {mode === "idea" && (
                <span className="text-[11px] font-bold text-[#0B4F19]">
                  {selectedPlatforms.length === 1
                    ? "1 platform -> 3 variasi ide"
                    : `${selectedPlatforms.length} platform -> 1 ide/platform`}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Pilih platform">
              {ALL_PLATFORMS.map((pid) => {
                const isSelected = mode === "idea" ? selectedPlatforms.includes(pid) : platform === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (mode === "idea") {
                        toggleIdeaPlatform(pid);
                      } else {
                        setPlatform(pid);
                        setSingleFormat("");
                      }
                    }}
                    style={{ backgroundColor: isSelected ? PLATFORM_META[pid].bg : "#FFFFFF" }}
                    className={`ts-btn min-h-[44px] px-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      isSelected ? "ts-btn-active" : ""
                    }`}
                  >
                    <StudioPlatformIcon platform={pid} size={14} />
                    <span>{PLATFORM_META[pid].short}</span>
                    {mode === "idea" && isSelected && (
                      <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Opsi B: Pemilih Format per Platform sebelum generate */}
          {mode === "idea" ? (
            <div className="space-y-1.5">
              <span className="text-xs font-black text-[#161614] block">
                Format Konten
              </span>
              {selectedPlatforms.length === 1 ? (
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label={`Pilih format ${PLATFORM_META[activeSingleIdeaPlatform].label}`}
                >
                  <button
                    type="button"
                    aria-pressed={formatByPlatform[activeSingleIdeaPlatform] === "auto"}
                    onClick={() =>
                      setFormatByPlatform((prev) => ({
                        ...prev,
                        [activeSingleIdeaPlatform]: "auto",
                      }))
                    }
                    className={`ts-btn min-h-[38px] px-2.5 text-[11px] cursor-pointer ${
                      formatByPlatform[activeSingleIdeaPlatform] === "auto"
                        ? "bg-[#0B4F19] text-[#F6F3EB]"
                        : "bg-[#FFFFFF] text-[#161614]"
                    }`}
                  >
                    Otomatis (Campur)
                  </button>
                  {PLATFORM_FORMATS[activeSingleIdeaPlatform].map((fmt) => {
                    const active = formatByPlatform[activeSingleIdeaPlatform] === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setFormatByPlatform((prev) => ({
                            ...prev,
                            [activeSingleIdeaPlatform]: fmt,
                          }))
                        }
                        className={`ts-btn min-h-[38px] px-2.5 text-[11px] cursor-pointer ${
                          active
                            ? "bg-[#F6D658] text-[#161614] ts-btn-active"
                            : "bg-[#FFFFFF] text-[#161614]"
                        }`}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {selectedPlatforms.map((pid) => (
                    <div
                      key={pid}
                      className="flex items-center justify-between gap-2 bg-[#FFFFFF] border-2 border-[#161614] rounded-[4px] px-2.5 py-1.5"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#161614] shrink-0">
                        <span
                          className="h-6 w-6 rounded-full border border-[#161614] inline-flex items-center justify-center"
                          style={{ backgroundColor: PLATFORM_META[pid].bg }}
                        >
                          <StudioPlatformIcon platform={pid} size={12} />
                        </span>
                        <span>{PLATFORM_META[pid].label}</span>
                      </span>
                      <select
                        aria-label={`Pilih format untuk ${PLATFORM_META[pid].label}`}
                        value={formatByPlatform[pid]}
                        onChange={(e) =>
                          setFormatByPlatform((prev) => ({
                            ...prev,
                            [pid]: e.target.value,
                          }))
                        }
                        className="ts-input min-h-[38px] py-1 px-2 text-xs max-w-[190px]"
                      >
                        <option value="auto">Otomatis (AI pilihkan)</option>
                        {PLATFORM_FORMATS[pid].map((fmt) => (
                          <option key={fmt} value={fmt}>
                            {fmt}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <label className="block space-y-1 text-xs font-black text-[#161614]">
              <span>Format Konten ({PLATFORM_META[platform].label})</span>
              <select
                className="ts-input"
                value={singleFormat}
                onChange={(e) => setSingleFormat(e.target.value)}
              >
                <option value="">Otomatis</option>
                {PLATFORM_FORMATS[platform].map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === "idea" && (
            <div className="space-y-1">
              <span className="text-xs font-black text-[#161614] block">
                Tujuan Konten (Opsional)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTargetFunnel("")}
                  className={`ts-btn min-h-[38px] px-2 text-[11px] font-bold cursor-pointer ${
                    targetFunnel === "" ? "bg-[#C8E6C3] ts-btn-active" : "bg-[#FFFFFF]"
                  }`}
                >
                  Seimbang
                </button>
                {STUDIO_FUNNEL_ORDER.map((fKey) => {
                  const meta = STUDIO_FUNNEL_META[fKey];
                  const active = targetFunnel === fKey;
                  return (
                    <button
                      key={fKey}
                      type="button"
                      onClick={() => setTargetFunnel(fKey)}
                      style={{ backgroundColor: active ? meta.bg : "#FFFFFF" }}
                      className={`ts-btn min-h-[38px] px-2 text-[11px] font-bold cursor-pointer ${
                        active ? "ts-btn-active" : ""
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="block space-y-1 text-xs font-black text-[#161614]">
            <span>Topik atau Judul Konten</span>
            <input
              className="ts-input"
              placeholder="Contoh: kenalan sama biji kopi Gayo Wine batch baru"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
          </label>

          <label className="block space-y-1 text-xs font-black text-[#161614]">
            <span>Gaya Bahasa</span>
            <select className="ts-input" value={tone} onChange={(e) => setTone(e.target.value)}>
              <option value="santai dan natural">Santai dan natural</option>
              <option value="edukatif dan ringkas">Edukatif dan ringkas</option>
              <option value="hangat bercerita">Hangat bercerita</option>
              <option value="langsung ke inti untuk promo">Langsung ke inti (promo)</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="ts-btn w-full min-h-[44px] bg-[#F6D658] text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                <span>Sedang menyusun...</span>
              </>
            ) : (
              <>
                {mode === "idea" ? (
                  <Lightbulb size={15} strokeWidth={2.4} aria-hidden="true" />
                ) : (
                  <PenLine size={15} strokeWidth={2.4} aria-hidden="true" />
                )}
                <span>Buat Saran</span>
              </>
            )}
          </button>
        </form>

        {errorMsg && (
          <div role="alert" className="ts-card-flat bg-[#F3C1C1] p-3 text-xs font-bold text-[#161614]">
            {errorMsg}
          </div>
        )}

        {ideas.length > 0 && (
          <div className="space-y-2.5">
            {onApplyIdea && ideas.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-[#161614]">
                  {ideas.length} Ide Siap Dipakai
                </p>
                <button
                  type="button"
                  disabled={savingAll}
                  onClick={() => void handleSaveAllIdeas()}
                  className="ts-btn ts-btn-primary min-h-[40px] px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>{savingAll ? "Menyimpan..." : `Simpan Semua (${ideas.length})`}</span>
                </button>
              </div>
            )}

            {ideas.map((idea, idx) => {
              const ideaPlatform = idea.platform || selectedPlatforms[0] || "instagram";
              return (
                <article key={idx} className="ts-card-flat bg-[#FFFFFF] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <PlatformTag platform={ideaPlatform} compact />
                    {idea.format && (
                      <span className="ts-tag bg-[#A5E8F5] text-[#161614]">{idea.format}</span>
                    )}
                    <span className="ts-tag bg-[#F6D658]">{idea.tag}</span>
                  </div>
                  <p className="text-sm font-black text-[#161614]">{idea.title}</p>
                  {idea.whyFormat && (
                    <p className="text-[11px] font-bold text-[#0B4F19] leading-snug">
                      {idea.whyFormat}
                    </p>
                  )}
                  {idea.executionGuide && (
                    <div className="border-l-4 border-[#0B4F19] bg-[#FBF9F4] px-2.5 py-2 text-xs text-[#161614] leading-relaxed">
                      <p className="text-[10.5px] font-black text-[#0B4F19] mb-0.5">
                        Panduan Eksekusi ({idea.format || "Konten"})
                      </p>
                      <p>{idea.executionGuide}</p>
                    </div>
                  )}
                  <p className="text-xs text-[#42423D] leading-relaxed whitespace-pre-line">
                    {idea.caption}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {onApplyIdea && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyIdea(idea, ideaPlatform);
                          setIdeas((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="ts-btn min-h-[40px] px-3 bg-[#C8E6C3] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                        <span>Simpan ke Bank Ide</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopy(`idea-cap-${idx}`, idea.caption)}
                      className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                        copiedKey === `idea-cap-${idx}` ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                      }`}
                    >
                      {copiedKey === `idea-cap-${idx}` ? (
                        <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        <Copy size={13} aria-hidden="true" />
                      )}
                      <span>{copiedKey === `idea-cap-${idx}` ? "Tersalin" : "Salin Caption"}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Salin paket ide ${idea.title}`}
                      onClick={() =>
                        void handleCopy(
                          `idea-all-${idx}`,
                          [
                            `[${PLATFORM_META[ideaPlatform].label}${idea.format ? ` · ${idea.format}` : ""}] ${idea.title}`,
                            idea.executionGuide ? `Panduan Eksekusi:\n${idea.executionGuide}` : "",
                            idea.caption ? `Caption:\n${idea.caption}` : "",
                          ]
                            .filter(Boolean)
                            .join("\n\n")
                        )
                      }
                      className={`ts-btn min-h-[40px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer ${
                        copiedKey === `idea-all-${idx}` ? "bg-[#C8E6C3]" : "bg-[#F6F3EB]"
                      }`}
                    >
                      {copiedKey === `idea-all-${idx}` ? (
                        <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        <Copy size={13} aria-hidden="true" />
                      )}
                      <span>{copiedKey === `idea-all-${idx}` ? "Tersalin" : "Salin Ide"}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {briefResult && onApplyBrief && (
          <div className="ts-card-flat bg-[#FFFFFF] p-4 space-y-2.5 text-xs">
            {briefResult.targetDuration && (
              <div>
                <p className="font-black text-[#0B4F19]">Target Durasi / Bentuk</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.targetDuration}</p>
              </div>
            )}
            {briefResult.hook && (
              <div>
                <p className="font-black text-[#0B4F19]">1. Pembuka (3 Detik Awal)</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.hook}</p>
              </div>
            )}
            {briefResult.tension && (
              <div>
                <p className="font-black text-[#0B4F19]">2. Pancingan Masalah</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.tension}</p>
              </div>
            )}
            {briefResult.payoff && (
              <div>
                <p className="font-black text-[#0B4F19]">3. Isi Utama</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.payoff}</p>
              </div>
            )}
            {briefResult.callToAction && (
              <div>
                <p className="font-black text-[#0B4F19]">4. Ajakan + Alasan</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.callToAction}</p>
              </div>
            )}
            {briefResult.mainIdea && (
              <div>
                <p className="font-black text-[#0B4F19]">Ide Utama</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.mainIdea}</p>
              </div>
            )}
            {briefResult.storyline && (
              <div>
                <p className="font-black text-[#0B4F19]">Alur Visual</p>
                <p className="mt-0.5 text-[#161614] whitespace-pre-line">{briefResult.storyline}</p>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onApplyBrief(briefResult);
                  onClose();
                }}
                className="ts-btn w-full min-h-[44px] bg-[#C8E6C3] text-xs cursor-pointer"
              >
                Masukkan ke Brief Konten
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    "ai-brief",
                    formatStudioBriefText({
                      title: topic.trim(),
                      ...briefResult,
                    })
                  )
                }
                className={`ts-btn w-full min-h-[44px] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  copiedKey === "ai-brief" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                }`}
              >
                {copiedKey === "ai-brief" ? (
                  <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedKey === "ai-brief" ? "Brief Tersalin" : "Salin Brief"}</span>
              </button>
            </div>
          </div>
        )}

        {captionResult && onApplyCaption && (
          <div className="ts-card-flat bg-[#FFFFFF] p-4 space-y-2.5 text-xs">
            <div>
              <p className="font-black text-[#0B4F19]">Caption</p>
              <p className="mt-1 text-[#161614] whitespace-pre-line leading-relaxed">
                {captionResult.caption}
              </p>
            </div>
            {captionResult.hashtags && (
              <div>
                <p className="font-black text-[#0B4F19]">Hashtag</p>
                <p className="mt-0.5 text-[#42423D]">{captionResult.hashtags}</p>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onApplyCaption(captionResult);
                  onClose();
                }}
                className="ts-btn w-full min-h-[44px] bg-[#C8E6C3] text-xs cursor-pointer"
              >
                Pakai Caption Ini
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    "ai-caption",
                    formatReadyToPostText({
                      platform,
                      caption: captionResult.caption,
                      hashtags: captionResult.hashtags,
                    })
                  )
                }
                className={`ts-btn w-full min-h-[44px] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  copiedKey === "ai-caption" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                }`}
              >
                {copiedKey === "ai-caption" ? (
                  <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedKey === "ai-caption" ? "Tersalin" : "Salin Siap Posting"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
