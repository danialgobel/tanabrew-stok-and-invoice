import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Lightbulb, Loader2, PenLine, Plus, X } from "lucide-react";
import { PLATFORM_META, type StudioPlatform } from "@/types/studio";
import { StudioPlatformIcon } from "./StudioBadges";
import { triggerHaptic } from "@/lib/haptics";
import { studioAuthFetch } from "@/lib/studioAuthFetch";

export interface GeneratedIdeaResult {
  tag: string;
  title: string;
  caption: string;
}

interface StudioAiModalProps {
  open: boolean;
  mode: "idea" | "brief" | "caption";
  defaultPlatform?: StudioPlatform;
  defaultTopic?: string;
  onClose: () => void;
  onApplyIdea?: (idea: GeneratedIdeaResult, platform: StudioPlatform) => void;
  onApplyBrief?: (brief: {
    mainIdea?: string;
    keyMessage?: string;
    hook?: string;
    storyline?: string;
    visualDirection?: string;
    callToAction?: string;
  }) => void;
  onApplyCaption?: (data: { caption: string; hashtags: string }) => void;
}

export const StudioAiModal = ({
  open,
  mode,
  defaultPlatform = "instagram",
  defaultTopic = "",
  onClose,
  onApplyIdea,
  onApplyBrief,
  onApplyCaption,
}: StudioAiModalProps) => {
  const [platform, setPlatform] = useState<StudioPlatform>(defaultPlatform);
  const [topic, setTopic] = useState(defaultTopic);
  const [tone, setTone] = useState("santai dan natural");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [ideas, setIdeas] = useState<GeneratedIdeaResult[]>([]);
  const [briefResult, setBriefResult] = useState<{
    mainIdea?: string;
    keyMessage?: string;
    hook?: string;
    storyline?: string;
    visualDirection?: string;
    callToAction?: string;
  } | null>(null);
  const [captionResult, setCaptionResult] = useState<{ caption: string; hashtags: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlatform(defaultPlatform);
    setTopic(defaultTopic);
    setErrorMsg("");
    setIdeas([]);
    setBriefResult(null);
    setCaptionResult(null);
  }, [open, defaultPlatform, defaultTopic]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    triggerHaptic(10);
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
      const res = await studioAuthFetch("/api/studio-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          platform,
          topic: topic.trim(),
          tone,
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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Pilih platform">
            {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => (
              <button
                key={pid}
                type="button"
                aria-pressed={platform === pid}
                onClick={() => setPlatform(pid)}
                style={{ backgroundColor: platform === pid ? PLATFORM_META[pid].bg : "#FFFFFF" }}
                className={`ts-btn min-h-[44px] px-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  platform === pid ? "ts-btn-active" : ""
                }`}
              >
                <StudioPlatformIcon platform={pid} size={14} />
                <span>{PLATFORM_META[pid].short}</span>
              </button>
            ))}
          </div>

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
            {ideas.map((idea, idx) => (
              <article key={idx} className="ts-card-flat bg-[#FFFFFF] p-3.5 space-y-2">
                <span className="ts-tag bg-[#F6D658]">{idea.tag}</span>
                <p className="text-sm font-black text-[#161614]">{idea.title}</p>
                <p className="text-xs text-[#42423D] leading-relaxed">{idea.caption}</p>
                {onApplyIdea && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyIdea(idea, platform);
                      setIdeas((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="ts-btn min-h-[44px] px-3.5 bg-[#C8E6C3] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                    <span>Simpan ke Bank Ide</span>
                  </button>
                )}
              </article>
            ))}
          </div>
        )}

        {briefResult && onApplyBrief && (
          <div className="ts-card-flat bg-[#FFFFFF] p-4 space-y-2.5 text-xs">
            {briefResult.hook && (
              <div>
                <p className="font-black text-[#0B4F19]">Hook</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.hook}</p>
              </div>
            )}
            {briefResult.mainIdea && (
              <div>
                <p className="font-black text-[#0B4F19]">Ide Utama</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.mainIdea}</p>
              </div>
            )}
            {briefResult.keyMessage && (
              <div>
                <p className="font-black text-[#0B4F19]">Pesan Utama</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.keyMessage}</p>
              </div>
            )}
            {briefResult.storyline && (
              <div>
                <p className="font-black text-[#0B4F19]">Alur Cerita</p>
                <p className="mt-0.5 text-[#161614] whitespace-pre-line">{briefResult.storyline}</p>
              </div>
            )}
            {briefResult.visualDirection && (
              <div>
                <p className="font-black text-[#0B4F19]">Arahan Visual</p>
                <p className="mt-0.5 text-[#161614]">{briefResult.visualDirection}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                onApplyBrief(briefResult);
                onClose();
              }}
              className="ts-btn w-full min-h-[44px] bg-[#C8E6C3] text-xs cursor-pointer mt-2"
            >
              Masukkan ke Brief Konten
            </button>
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
            <button
              type="button"
              onClick={() => {
                onApplyCaption(captionResult);
                onClose();
              }}
              className="ts-btn w-full min-h-[44px] bg-[#C8E6C3] text-xs cursor-pointer mt-2"
            >
              Pakai Caption Ini
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
