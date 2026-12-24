import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Upload, Check, Sparkles, Trash2, Loader2, Calendar, Plus } from "lucide-react";
import {
  PLATFORM_FORMATS,
  PLATFORM_META,
  fmtNum,
  summarizeAllTargets,
  type ContentScheduleItem,
  type ContentStatus,
  type IdeaItem,
  type MonthlyTargets,
  type PlatformKey,
  type PlatformNumericMetrics,
} from "./mockData";
import { PlatformIcon } from "./PlatformIcon";
import { triggerHaptic } from "@/lib/haptics";

const inputCls =
  "w-full min-h-[44px] rounded-[6px] border-2 border-[#111111] bg-[#FFFFFF] px-3 py-2 text-base sm:text-sm font-bold text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]";

const PlatformPicker = ({
  platform,
  onChange,
}: {
  platform: PlatformKey;
  onChange: (p: PlatformKey) => void;
}) => (
  <div className="grid grid-cols-3 gap-2">
    {(["instagram", "tiktok", "threads"] as const).map((pid) => (
      <button
        key={pid}
        type="button"
        onClick={() => {
          triggerHaptic(8);
          onChange(pid);
        }}
        style={{ backgroundColor: platform === pid ? PLATFORM_META[pid].bg : "#FFFFFF" }}
        className={`nb-btn min-h-[42px] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
          platform === pid ? "nb-btn-active" : ""
        }`}
      >
        <PlatformIcon platform={pid} size={17} />
        <span>{PLATFORM_META[pid].label}</span>
      </button>
    ))}
  </div>
);

interface ScanModalProps {
  open: boolean;
  onClose: () => void;
  defaultPlatform: PlatformKey;
  onApplyMetrics: (platform: PlatformKey, patch: Partial<PlatformNumericMetrics>) => void;
}

export const ScanScreenshotModal = ({
  open,
  onClose,
  defaultPlatform,
  onApplyMetrics,
}: ScanModalProps) => {
  const [platform, setPlatform] = useState<PlatformKey>(defaultPlatform);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("image/jpeg");
  const [fileName, setFileName] = useState<string>("");
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<Partial<PlatformNumericMetrics> | null>(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setPlatform(defaultPlatform);
    setErrorMsg("");
    setResult(null);
    setNotes("");
  }, [defaultPlatform, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setMimeType(file.type || "image/jpeg");
    setErrorMsg("");
    setResult(null);
    setNotes("");
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(typeof reader.result === "string" ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const handleScanWithAi = async () => {
    if (!previewUrl) {
      setErrorMsg("Pilih screenshot Insight terlebih dahulu.");
      return;
    }
    triggerHaptic(12);
    setScanning(true);
    setErrorMsg("");
    setResult(null);
    try {
      const response = await fetch("/api/studio-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "scan-insight",
          platform,
          imageBase64: previewUrl,
          mimeType,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.metrics) {
        setErrorMsg(
          data?.error ||
            "Endpoint AI belum aktif di lingkungan ini. Coba langsung di versi Vercel yang sudah ter-deploy."
        );
        return;
      }
      setResult(data.metrics);
      setNotes(data.notes || "");
    } catch {
      setErrorMsg(
        "Tidak bisa terhubung ke /api/studio-ai. Gunakan versi Vercel untuk scan Gemini AI langsung."
      );
    } finally {
      setScanning(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-[#111111]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Scan Screenshot Insight"
    >
      <div
        className="nb-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-[6px] p-5 space-y-4 bg-[#FFFDF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#111111] pb-3">
          <div>
            <h2 className="text-lg font-black text-[#111111]">Scan Screenshot AI</h2>
            <p className="text-xs font-medium text-[#525252]">
              Upload screenshot Insight untuk membaca angka otomatis via Gemini.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="nb-btn min-h-[40px] min-w-[40px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <PlatformPicker
          platform={platform}
          onChange={(pid) => {
            setPlatform(pid);
            setResult(null);
            setErrorMsg("");
          }}
        />

        <label className="nb-card-sm bg-[#FFFFFF] flex flex-col items-center justify-center gap-2 p-4 cursor-pointer hover:bg-[#F3F4F6] transition-colors">
          <Upload size={22} strokeWidth={2.5} aria-hidden="true" />
          <span className="text-xs font-extrabold text-[#111111] text-center">
            {fileName || "Pilih screenshot Insight (PNG / JPG)"}
          </span>
          <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
        </label>

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Preview screenshot insight"
            className="w-full max-h-48 object-contain border-2 border-[#111111] rounded-[6px] bg-[#FFFFFF]"
          />
        )}

        <button
          type="button"
          disabled={scanning || !previewUrl}
          onClick={handleScanWithAi}
          className="nb-btn w-full min-h-[44px] bg-[#FDE047] px-4 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {scanning ? (
            <>
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              <span>Membaca Screenshot...</span>
            </>
          ) : (
            <>
              <Sparkles size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Baca Angka dengan Gemini AI</span>
            </>
          )}
        </button>

        {errorMsg && (
          <div className="nb-card-sm bg-[#FEE2E2] p-3 text-xs font-bold text-[#991B1B]">
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="nb-card-sm bg-[#86EFAC]/40 p-3.5 space-y-2.5">
            <p className="text-xs font-black uppercase text-[#111111]">
              Hasil Bacaan ({PLATFORM_META[platform].label})
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-bold text-[#111111] tabular-nums">
              <span>Followers: {(result.followers || 0).toLocaleString("id-ID")}</span>
              <span>Views: {(result.views || 0).toLocaleString("id-ID")}</span>
              <span>Likes: {(result.likes || 0).toLocaleString("id-ID")}</span>
              <span>Komentar: {(result.comments || 0).toLocaleString("id-ID")}</span>
              <span>Share: {(result.shares || 0).toLocaleString("id-ID")}</span>
              <span>Saves: {(result.saves || 0).toLocaleString("id-ID")}</span>
            </div>
            {notes && <p className="text-[11px] font-medium text-[#111111]">{notes}</p>}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                const patch: Partial<PlatformNumericMetrics> = {};
                if ((result.followers || 0) > 0) patch.followers = result.followers;
                if ((result.views || 0) > 0) patch.views = result.views;
                if ((result.likes || 0) > 0) patch.likes = result.likes;
                if ((result.comments || 0) > 0) patch.comments = result.comments;
                if ((result.shares || 0) > 0) patch.shares = result.shares;
                if ((result.saves || 0) > 0) patch.saves = result.saves;
                onApplyMetrics(platform, patch);
                onClose();
              }}
              className="nb-btn w-full min-h-[44px] bg-[#86EFAC] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Terapkan Angka ke Dashboard</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface AiIdeaModalProps {
  open: boolean;
  onClose: () => void;
  defaultPlatform: PlatformKey;
  onSaveIdea: (idea: Omit<IdeaItem, "id">) => void;
  onScheduleIdea: (idea: Omit<IdeaItem, "id">) => void;
}

export const AiIdeaModal = ({
  open,
  onClose,
  defaultPlatform,
  onSaveIdea,
  onScheduleIdea,
}: AiIdeaModalProps) => {
  const [platform, setPlatform] = useState<PlatformKey>(defaultPlatform);
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState("santai & natural");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [generated, setGenerated] = useState<{ tag: string; title: string; caption: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    setPlatform(defaultPlatform);
    setErrorMsg("");
    setGenerated([]);
  }, [open, defaultPlatform]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    triggerHaptic(12);
    setLoading(true);
    setErrorMsg("");
    setGenerated([]);
    try {
      const response = await fetch("/api/studio-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate-idea",
          platform,
          topic: topic.trim(),
          tone,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(data?.ideas)) {
        setErrorMsg(
          data?.error ||
            "Endpoint AI belum aktif di lingkungan ini. Coba langsung di versi Vercel yang sudah ter-deploy."
        );
        return;
      }
      setGenerated(data.ideas);
    } catch {
      setErrorMsg(
        "Tidak bisa terhubung ke /api/studio-ai. Gunakan versi Vercel untuk membuat ide dengan Gemini AI."
      );
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-[#111111]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Buat Ide Konten dengan Gemini AI"
    >
      <div
        className="nb-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-[6px] p-5 space-y-4 bg-[#FFFDF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#111111] pb-3">
          <div>
            <h2 className="text-lg font-black text-[#111111]">Buat Ide pakai AI</h2>
            <p className="text-xs font-medium text-[#525252]">
              Tulis topik singkat, Gemini langsung siapkan 3 ide & caption.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="nb-btn min-h-[40px] min-w-[40px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleGenerate} className="space-y-3">
          <PlatformPicker platform={platform} onChange={setPlatform} />

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Topik / Promo / Produk</span>
            <input
              className={inputCls}
              placeholder="Contoh: promo roast baru Gayo Wine akhir tahun"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
          </label>

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Gaya Bahasa</span>
            <select className={inputCls} value={tone} onChange={(e) => setTone(e.target.value)}>
              <option value="santai & natural">Santai & natural</option>
              <option value="edukatif & jelas">Edukatif & jelas</option>
              <option value="singkat & punchy">Singkat & langsung ke inti</option>
              <option value="storytelling hangat">Storytelling hangat</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="nb-btn w-full min-h-[44px] bg-[#FDE047] text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                <span>Membuat Ide...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>Buat 3 Ide & Caption</span>
              </>
            )}
          </button>
        </form>

        {errorMsg && (
          <div className="nb-card-sm bg-[#FEE2E2] p-3 text-xs font-bold text-[#991B1B]">
            {errorMsg}
          </div>
        )}

        {generated.length > 0 && (
          <div className="space-y-3 pt-1">
            {generated.map((idea, idx) => (
              <article key={idx} className="nb-card-sm bg-[#FFFFFF] p-3.5 space-y-2">
                <span className="nb-badge bg-[#FDE047]">{idea.tag}</span>
                <p className="text-sm font-black text-[#111111]">{idea.title}</p>
                <p className="text-xs text-[#404040] leading-relaxed">{idea.caption}</p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveIdea({ ...idea, platform });
                      setGenerated((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="nb-btn min-h-[38px] bg-[#FFFFFF] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
                    <span>Simpan ke Ide</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onScheduleIdea({ ...idea, platform });
                      onClose();
                    }}
                    className="nb-btn min-h-[38px] bg-[#86EFAC] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Calendar size={12} strokeWidth={2.5} aria-hidden="true" />
                    <span>Jadwalkan</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface InputDataModalProps {
  open: boolean;
  initialTab: "stats" | "target";
  onClose: () => void;
  defaultPlatform: PlatformKey;
  monthLabel: string;
  currentMetrics: Record<PlatformKey, PlatformNumericMetrics>;
  currentTargets: MonthlyTargets;
  onUpdateMetrics: (platform: PlatformKey, patch: Partial<PlatformNumericMetrics>) => void;
  onUpdateTargets: (targets: MonthlyTargets) => void;
}

export const InputDataModal = ({
  open,
  initialTab,
  onClose,
  defaultPlatform,
  monthLabel,
  currentMetrics,
  currentTargets,
  onUpdateMetrics,
  onUpdateTargets,
}: InputDataModalProps) => {
  const [tab, setTab] = useState<"stats" | "target">(initialTab);
  const [platform, setPlatform] = useState<PlatformKey>(defaultPlatform);

  const [followers, setFollowers] = useState("");
  const [followersDelta, setFollowersDelta] = useState("");
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [comments, setComments] = useState("");
  const [shares, setShares] = useState("");
  const [saves, setSaves] = useState("");

  const [draftTargets, setDraftTargets] = useState<MonthlyTargets>(currentTargets);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setPlatform(defaultPlatform);
    setDraftTargets({
      instagram: { ...currentTargets.instagram },
      tiktok: { ...currentTargets.tiktok },
      threads: { ...currentTargets.threads },
    });
  }, [open, initialTab, defaultPlatform, currentTargets]);

  useEffect(() => {
    const m = currentMetrics[platform];
    setFollowers(String(m.followers));
    setFollowersDelta(String(m.followersDelta));
    setViews(String(m.views));
    setLikes(String(m.likes));
    setComments(String(m.comments));
    setShares(String(m.shares));
    setSaves(String(m.saves));
  }, [platform, currentMetrics, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toNum = (v: string, fallback: number) => {
    const n = Number(v.replace(/[^0-9]/g, ""));
    return Number.isFinite(n) ? n : fallback;
  };

  const handleSaveStats = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(12);
    const prev = currentMetrics[platform];
    onUpdateMetrics(platform, {
      followers: toNum(followers, prev.followers),
      followersDelta: toNum(followersDelta, prev.followersDelta),
      views: toNum(views, prev.views),
      likes: toNum(likes, prev.likes),
      comments: toNum(comments, prev.comments),
      shares: toNum(shares, prev.shares),
      saves: toNum(saves, prev.saves),
    });
    onClose();
  };

  const handleTargetField = (
    pid: PlatformKey,
    field: "targetFollowers" | "targetViews" | "targetPosts",
    raw: string
  ) => {
    const clean = Number(raw.replace(/[^0-9]/g, ""));
    setDraftTargets((prev) => ({
      ...prev,
      [pid]: { ...prev[pid], [field]: Number.isFinite(clean) ? clean : 0 },
    }));
  };

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(12);
    onUpdateTargets({
      instagram: {
        targetFollowers: Math.max(1, draftTargets.instagram.targetFollowers),
        targetViews: Math.max(1, draftTargets.instagram.targetViews),
        targetPosts: Math.max(1, draftTargets.instagram.targetPosts),
      },
      tiktok: {
        targetFollowers: Math.max(1, draftTargets.tiktok.targetFollowers),
        targetViews: Math.max(1, draftTargets.tiktok.targetViews),
        targetPosts: Math.max(1, draftTargets.tiktok.targetPosts),
      },
      threads: {
        targetFollowers: Math.max(1, draftTargets.threads.targetFollowers),
        targetViews: Math.max(1, draftTargets.threads.targetViews),
        targetPosts: Math.max(1, draftTargets.threads.targetPosts),
      },
    });
    onClose();
  };

  const combinedDraftTarget = summarizeAllTargets(draftTargets);

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-[#111111]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Update Statistik dan Target"
    >
      <div
        className="nb-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-[6px] p-5 space-y-4 bg-[#FFFDF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#111111] pb-3">
          <h2 className="text-lg font-black text-[#111111]">
            {tab === "stats" ? "Update Statistik" : "Target Bulanan"} ({monthLabel})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="nb-btn min-h-[40px] min-w-[40px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab("stats")}
            className={`nb-btn min-h-[42px] text-xs cursor-pointer ${
              tab === "stats" ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Statistik
          </button>
          <button
            type="button"
            onClick={() => setTab("target")}
            className={`nb-btn min-h-[42px] text-xs cursor-pointer ${
              tab === "target" ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
            }`}
          >
            Target
          </button>
        </div>

        {tab === "stats" ? (
          <form onSubmit={handleSaveStats} className="space-y-3">
            <PlatformPicker platform={platform} onChange={setPlatform} />
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Total Followers</span>
                <input className={inputCls} value={followers} onChange={(e) => setFollowers(e.target.value)} inputMode="numeric" />
              </label>
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Naik Bulan Ini (+)</span>
                <input className={inputCls} value={followersDelta} onChange={(e) => setFollowersDelta(e.target.value)} inputMode="numeric" />
              </label>
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Views Bln Ini</span>
                <input className={inputCls} value={views} onChange={(e) => setViews(e.target.value)} inputMode="numeric" />
              </label>
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Likes</span>
                <input className={inputCls} value={likes} onChange={(e) => setLikes(e.target.value)} inputMode="numeric" />
              </label>
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Komentar</span>
                <input className={inputCls} value={comments} onChange={(e) => setComments(e.target.value)} inputMode="numeric" />
              </label>
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Share</span>
                <input className={inputCls} value={shares} onChange={(e) => setShares(e.target.value)} inputMode="numeric" />
              </label>
              <label className="col-span-2 space-y-1 text-xs font-black text-[#111111]">
                <span>Saves</span>
                <input className={inputCls} value={saves} onChange={(e) => setSaves(e.target.value)} inputMode="numeric" />
              </label>
            </div>
            <button type="submit" className="nb-btn w-full min-h-[46px] bg-[#86EFAC] text-xs cursor-pointer">
              Simpan Statistik
            </button>
          </form>
        ) : (
          <form onSubmit={handleSaveTarget} className="space-y-3">
            <PlatformPicker platform={platform} onChange={setPlatform} />
            <div className="nb-card-sm p-3.5 space-y-3" style={{ backgroundColor: PLATFORM_META[platform].soft }}>
              <p className="text-xs font-black uppercase text-[#111111]">
                Target {PLATFORM_META[platform].label}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1 text-xs font-black text-[#111111]">
                  <span>Followers</span>
                  <input
                    className={inputCls}
                    value={String(draftTargets[platform].targetFollowers)}
                    onChange={(e) => handleTargetField(platform, "targetFollowers", e.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <label className="space-y-1 text-xs font-black text-[#111111]">
                  <span>Views Bln Ini</span>
                  <input
                    className={inputCls}
                    value={String(draftTargets[platform].targetViews)}
                    onChange={(e) => handleTargetField(platform, "targetViews", e.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <label className="space-y-1 text-xs font-black text-[#111111]">
                  <span>Konten Tayang</span>
                  <input
                    className={inputCls}
                    value={String(draftTargets[platform].targetPosts)}
                    onChange={(e) => handleTargetField(platform, "targetPosts", e.target.value)}
                    inputMode="numeric"
                  />
                </label>
              </div>
            </div>

            <div className="nb-card-sm bg-[#FFFFFF] p-3.5 space-y-2">
              <p className="text-[11px] font-black uppercase text-[#111111]">
                Total Gabungan Otomatis
              </p>
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="border-2 border-[#111111] rounded-[5px] bg-[#86EFAC]/50 p-2">
                  <p className="text-[10px] font-bold text-[#111111]">Followers</p>
                  <p className="text-sm font-black text-[#111111]">{fmtNum(combinedDraftTarget.targetFollowers)}</p>
                </div>
                <div className="border-2 border-[#111111] rounded-[5px] bg-[#67E8F9]/50 p-2">
                  <p className="text-[10px] font-bold text-[#111111]">Views</p>
                  <p className="text-sm font-black text-[#111111]">{fmtNum(combinedDraftTarget.targetViews)}</p>
                </div>
                <div className="border-2 border-[#111111] rounded-[5px] bg-[#C4B5FD]/50 p-2">
                  <p className="text-[10px] font-bold text-[#111111]">Konten</p>
                  <p className="text-sm font-black text-[#111111]">{fmtNum(combinedDraftTarget.targetPosts)}</p>
                </div>
              </div>
            </div>

            <button type="submit" className="nb-btn w-full min-h-[46px] bg-[#86EFAC] text-xs cursor-pointer">
              Simpan Target
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

interface ScheduleModalProps {
  open: boolean;
  onClose: () => void;
  defaultPlatform: PlatformKey;
  defaultDate: string; // YYYY-MM-DD
  editingItem?: ContentScheduleItem | null;
  onSave: (data: Omit<ContentScheduleItem, "id">, editId?: string) => void;
  onDelete?: (id: string) => void;
}

export const ScheduleModal = ({
  open,
  onClose,
  defaultPlatform,
  defaultDate,
  editingItem,
  onSave,
  onDelete,
}: ScheduleModalProps) => {
  const [platform, setPlatform] = useState<PlatformKey>(defaultPlatform);
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState(PLATFORM_FORMATS[defaultPlatform][0]);
  const [date, setDate] = useState(defaultDate);
  const [status, setStatus] = useState<ContentStatus>("IDE");
  const [views, setViews] = useState("");
  const [caption, setCaption] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setPlatform(editingItem.platform);
      setTitle(editingItem.title);
      setFormat(editingItem.format);
      setDate(editingItem.date);
      setStatus(editingItem.status);
      setViews(editingItem.views ? String(editingItem.views) : "");
      setCaption(editingItem.caption || "");
    } else {
      setPlatform(defaultPlatform);
      setTitle("");
      setFormat(PLATFORM_FORMATS[defaultPlatform][0]);
      setDate(defaultDate);
      setStatus("IDE");
      setViews("");
      setCaption("");
    }
  }, [open, editingItem, defaultPlatform, defaultDate]);

  useEffect(() => {
    setFormat((prev) =>
      PLATFORM_FORMATS[platform].includes(prev) ? prev : PLATFORM_FORMATS[platform][0]
    );
  }, [platform]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    triggerHaptic(12);
    const parsedViews = Number(views.replace(/[^0-9]/g, ""));
    onSave(
      {
        platform,
        title: title.trim(),
        format,
        date,
        status,
        views: parsedViews > 0 ? parsedViews : undefined,
        caption: caption.trim() || undefined,
      },
      editingItem?.id
    );
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-[#111111]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingItem?.id ? "Edit Konten" : "Tambah Konten"}
    >
      <div
        className="nb-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-[6px] p-5 space-y-4 bg-[#FFFDF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#111111] pb-3">
          <h2 className="text-lg font-black text-[#111111]">
            {editingItem?.id ? "Edit Konten" : "Jadwalkan Konten"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="nb-btn min-h-[40px] min-w-[40px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <PlatformPicker platform={platform} onChange={setPlatform} />

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Judul Konten</span>
            <input
              className={inputCls}
              placeholder={`Contoh: ${PLATFORM_FORMATS[platform][0]} Roasting Toraja`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs font-black text-[#111111]">
              <span>Format ({PLATFORM_META[platform].short})</span>
              <select className={inputCls} value={format} onChange={(e) => setFormat(e.target.value)}>
                {PLATFORM_FORMATS[platform].map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-black text-[#111111]">
              <span>Tanggal Tayang</span>
              <input
                type="date"
                className={inputCls}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs font-black text-[#111111]">
              <span>Status</span>
              <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as ContentStatus)}>
                <option value="IDE">IDE</option>
                <option value="REKAM">REKAM</option>
                <option value="EDIT">EDIT</option>
                <option value="SIAP UPLOAD">SIAP UPLOAD</option>
                <option value="TAYANG">TAYANG</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-black text-[#111111]">
              <span>Views Aktual</span>
              <input
                className={inputCls}
                placeholder="Isi jika tayang"
                value={views}
                onChange={(e) => setViews(e.target.value)}
                inputMode="numeric"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Caption (opsional)</span>
            <textarea
              rows={2}
              className={inputCls}
              placeholder="Draft caption & hashtag..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>

          <div className="flex items-center gap-2 pt-1">
            {editingItem?.id && onDelete && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  onDelete(editingItem.id);
                  onClose();
                }}
                aria-label="Hapus konten"
                className="nb-btn min-h-[46px] min-w-[46px] bg-[#FEE2E2] inline-flex items-center justify-center cursor-pointer"
              >
                <Trash2 size={16} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
            <button type="submit" className="nb-btn flex-1 min-h-[46px] bg-[#86EFAC] text-xs cursor-pointer">
              {editingItem?.id ? "Simpan Perubahan" : "Simpan ke Jadwal"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

interface IdeaModalProps {
  open: boolean;
  onClose: () => void;
  defaultPlatform: PlatformKey;
  onSave: (idea: Omit<IdeaItem, "id">) => void;
}

export const IdeaModal = ({ open, onClose, defaultPlatform, onSave }: IdeaModalProps) => {
  const [platform, setPlatform] = useState<PlatformKey>(defaultPlatform);
  const [tag, setTag] = useState("EDUKASI");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");

  useEffect(() => {
    if (!open) return;
    setPlatform(defaultPlatform);
    setTag("EDUKASI");
    setTitle("");
    setCaption("");
  }, [open, defaultPlatform]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    triggerHaptic(12);
    onSave({
      platform,
      tag: tag.trim().toUpperCase() || "IDE",
      title: title.trim(),
      caption: caption.trim() || title.trim(),
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-[#111111]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tambah Ide Konten"
    >
      <div
        className="nb-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-[6px] p-5 space-y-4 bg-[#FFFDF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#111111] pb-3">
          <h2 className="text-lg font-black text-[#111111]">Tulis Ide Manual</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="nb-btn min-h-[40px] min-w-[40px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <PlatformPicker platform={platform} onChange={setPlatform} />

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Kategori</span>
            <select className={inputCls} value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="EDUKASI">EDUKASI</option>
              <option value="PROMO">PROMO</option>
              <option value="BEHIND THE SCENES">BEHIND THE SCENES</option>
              <option value="DISKUSI">DISKUSI</option>
              <option value="TESTIMONI">TESTIMONI</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Judul Ide</span>
            <input
              className={inputCls}
              placeholder="Contoh: Perbedaan Arabika Gayo & Toraja"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>

          <label className="block space-y-1 text-xs font-black text-[#111111]">
            <span>Draft Caption</span>
            <textarea
              rows={3}
              className={inputCls}
              placeholder="Tulis draft caption siap salin..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>

          <button type="submit" className="nb-btn w-full min-h-[46px] bg-[#86EFAC] text-xs cursor-pointer">
            Simpan ke Ide
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
};
