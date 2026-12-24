import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Upload, Check, Sparkles } from "lucide-react";
import {
  PLATFORM_FORMATS,
  PLATFORM_META,
  fmtNum,
  summarizeAllTargets,
  type ContentScheduleItem,
  type ContentStatus,
  type MonthlyTargets,
  type PlatformKey,
  type PlatformNumericMetrics,
} from "./mockData";
import { PlatformIcon } from "./PlatformIcon";
import { triggerHaptic } from "@/lib/haptics";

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
  const [fileName, setFileName] = useState<string>("");
  const [simulated, setSimulated] = useState<Partial<PlatformNumericMetrics> | null>(null);

  useEffect(() => {
    setPlatform(defaultPlatform);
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
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(typeof reader.result === "string" ? reader.result : null);
      setSimulated(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSimulateScan = () => {
    triggerHaptic(12);
    const sampleByPlatform: Record<PlatformKey, Partial<PlatformNumericMetrics>> = {
      instagram: { followers: 12950, followersDelta: 1110, views: 158400, likes: 12800, comments: 940, saves: 860, shares: 640 },
      tiktok: { followers: 9380, followersDelta: 870, views: 104200, likes: 7850, comments: 610, saves: 540, shares: 620 },
      threads: { followers: 2610, followersDelta: 460, views: 21500, likes: 1690, comments: 280, saves: 95, shares: 130 },
    };
    setSimulated(sampleByPlatform[platform]);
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
            <h2 className="text-lg font-black text-[#111111]">Scan Screenshot Insight</h2>
            <p className="text-xs font-medium text-[#525252]">
              Mode simulasi lokal: nantinya membaca screenshot via Gemini Vision di server.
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

        <div className="space-y-2">
          <p className="text-xs font-black uppercase text-[#111111]">1. Pilih Platform</p>
          <div className="grid grid-cols-3 gap-2">
            {(["instagram", "tiktok", "threads"] as const).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setPlatform(pid);
                  setSimulated(null);
                }}
                style={{ backgroundColor: platform === pid ? PLATFORM_META[pid].bg : "#FFFFFF" }}
                className={`nb-btn min-h-[42px] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${platform === pid ? "nb-btn-active" : ""}`}
              >
                <PlatformIcon platform={pid} size={17} />
                <span>{PLATFORM_META[pid].label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-black uppercase text-[#111111]">2. Upload Screenshot</p>
          <label className="nb-card-sm bg-[#FFFFFF] flex flex-col items-center justify-center gap-2 p-4 cursor-pointer hover:bg-[#F3F4F6] transition-colors">
            <Upload size={22} strokeWidth={2.5} aria-hidden="true" />
            <span className="text-xs font-extrabold text-[#111111] text-center">
              {fileName || "Pilih gambar screenshot Insight (PNG / JPG)"}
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
        </div>

        <button
          type="button"
          onClick={handleSimulateScan}
          className="nb-btn w-full min-h-[44px] bg-[#FDE047] px-4 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>Simulasikan Baca Angka</span>
        </button>

        {simulated && (
          <div className="nb-card-sm bg-[#86EFAC]/40 p-3.5 space-y-2">
            <p className="text-xs font-black uppercase text-[#111111]">
              Hasil Simulasi ({PLATFORM_META[platform].label})
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-bold text-[#111111] tabular-nums">
              <span>Followers: {simulated.followers?.toLocaleString("id-ID")}</span>
              <span>Views: {simulated.views?.toLocaleString("id-ID")}</span>
              <span>Likes: {simulated.likes?.toLocaleString("id-ID")}</span>
              <span>Komentar: {simulated.comments?.toLocaleString("id-ID")}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onApplyMetrics(platform, simulated);
                onClose();
              }}
              className="nb-btn w-full min-h-[44px] bg-[#86EFAC] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Terapkan ke Dashboard (Sementara)</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface InputDataModalProps {
  open: boolean;
  onClose: () => void;
  defaultPlatform: PlatformKey;
  monthKey: string;
  monthLabel: string;
  currentMetrics: Record<PlatformKey, PlatformNumericMetrics>;
  currentTargets: MonthlyTargets;
  onUpdateMetrics: (platform: PlatformKey, patch: Partial<PlatformNumericMetrics>) => void;
  onAddSchedule: (item: Omit<ContentScheduleItem, "id">) => void;
  onUpdateTargets: (targets: MonthlyTargets) => void;
}

export const InputDataModal = ({
  open,
  onClose,
  defaultPlatform,
  monthKey,
  monthLabel,
  currentMetrics,
  currentTargets,
  onUpdateMetrics,
  onAddSchedule,
  onUpdateTargets,
}: InputDataModalProps) => {
  const [tab, setTab] = useState<"stats" | "schedule" | "target">("stats");
  const [platform, setPlatform] = useState<PlatformKey>(defaultPlatform);

  const [followers, setFollowers] = useState("");
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [comments, setComments] = useState("");
  const [shares, setShares] = useState("");
  const [saves, setSaves] = useState("");

  const [title, setTitle] = useState("");
  const [format, setFormat] = useState(PLATFORM_FORMATS[defaultPlatform][0]);
  const [date, setDate] = useState("28 Des");
  const [status, setStatus] = useState<ContentStatus>("IDE");
  const [caption, setCaption] = useState("");

  const [draftTargets, setDraftTargets] = useState<MonthlyTargets>(currentTargets);

  useEffect(() => {
    if (!open) return;
    setPlatform(defaultPlatform);
    setFormat(PLATFORM_FORMATS[defaultPlatform][0]);
    setDraftTargets({
      instagram: { ...currentTargets.instagram },
      tiktok: { ...currentTargets.tiktok },
      threads: { ...currentTargets.threads },
    });
  }, [open, defaultPlatform, currentTargets]);

  useEffect(() => {
    const m = currentMetrics[platform];
    setFollowers(String(m.followers));
    setViews(String(m.views));
    setLikes(String(m.likes));
    setComments(String(m.comments));
    setShares(String(m.shares));
    setSaves(String(m.saves));
    setFormat((prev) =>
      PLATFORM_FORMATS[platform].includes(prev) ? prev : PLATFORM_FORMATS[platform][0]
    );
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
    const nextFollowers = toNum(followers, prev.followers);
    onUpdateMetrics(platform, {
      followers: nextFollowers,
      followersDelta: prev.followersDelta + (nextFollowers - prev.followers),
      views: toNum(views, prev.views),
      likes: toNum(likes, prev.likes),
      comments: toNum(comments, prev.comments),
      shares: toNum(shares, prev.shares),
      saves: toNum(saves, prev.saves),
    });
    onClose();
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    triggerHaptic(12);
    onAddSchedule({
      month: monthKey,
      platform,
      title: title.trim(),
      format,
      date: date.trim() || "28 Des",
      status,
      caption: caption.trim() || undefined,
    });
    setTitle("");
    setCaption("");
    onClose();
  };

  const handleTargetField = (
    pid: PlatformKey,
    field: "targetFollowers" | "targetViews" | "targetPosts",
    raw: string
  ) => {
    const clean = Number(raw.replace(/[^0-9]/g, ""));
    const val = Number.isFinite(clean) ? clean : 0;
    setDraftTargets((prev) => ({
      ...prev,
      [pid]: {
        ...prev[pid],
        [field]: val,
      },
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

  // text-base (16px) di mobile mencegah auto-zoom browser HP saat fokus input
  const inputCls =
    "w-full min-h-[44px] rounded-[6px] border-2 border-[#111111] bg-[#FFFFFF] px-3 py-2 text-base sm:text-sm font-bold text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]";

  const PlatformPicker = () => (
    <div className="grid grid-cols-3 gap-2">
      {(["instagram", "tiktok", "threads"] as const).map((pid) => (
        <button
          key={pid}
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setPlatform(pid);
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

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-[#111111]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Input Data Content Planner"
    >
      <div
        className="nb-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-[6px] p-5 space-y-4 bg-[#FFFDF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#111111] pb-3">
          <div>
            <h2 className="text-lg font-black text-[#111111]">Input Data ({monthLabel})</h2>
            <p className="text-xs font-medium text-[#525252]">
              Testing sementara: data reset saat halaman di-refresh.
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

        {/* 3 Tab */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "stats", label: "Statistik" },
              { id: "schedule", label: "Jadwal" },
              { id: "target", label: "Target" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setTab(t.id);
              }}
              className={`nb-btn min-h-[42px] text-xs cursor-pointer ${
                tab === t.id ? "bg-[#FDE047] nb-btn-active" : "bg-[#FFFFFF]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "stats" && (
          <form onSubmit={handleSaveStats} className="space-y-3">
            <p className="text-xs font-medium text-[#404040] bg-[#FFFFFF] border-2 border-[#111111] rounded-[6px] p-2.5">
              Isi angka performa dari halaman Insight akun {PLATFORM_META[platform].label} bulan ini.
              Dashboard, Engagement Rate, dan Rekap WA otomatis menyesuaikan.
            </p>
            <PlatformPicker />
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Followers</span>
                <input className={inputCls} value={followers} onChange={(e) => setFollowers(e.target.value)} inputMode="numeric" />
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
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Saves</span>
                <input className={inputCls} value={saves} onChange={(e) => setSaves(e.target.value)} inputMode="numeric" />
              </label>
            </div>
            <button type="submit" className="nb-btn w-full min-h-[46px] bg-[#86EFAC] text-xs cursor-pointer">
              Simpan Statistik Sementara
            </button>
          </form>
        )}

        {tab === "schedule" && (
          <form onSubmit={handleSaveSchedule} className="space-y-3">
            <PlatformPicker />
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Format ({PLATFORM_META[platform].short})</span>
                <select className={inputCls} value={format} onChange={(e) => setFormat(e.target.value)}>
                  {PLATFORM_FORMATS[platform].map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-black text-[#111111]">
                <span>Tanggal</span>
                <input className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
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
            </div>
            <label className="block space-y-1 text-xs font-black text-[#111111]">
              <span>Caption (opsional)</span>
              <textarea
                rows={2}
                className={inputCls}
                placeholder="Tulis draft caption & hashtag..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </label>
            <button type="submit" className="nb-btn w-full min-h-[46px] bg-[#86EFAC] text-xs cursor-pointer">
              Tambah ke Jadwal Konten
            </button>
          </form>
        )}

        {tab === "target" && (
          <form onSubmit={handleSaveTarget} className="space-y-3">
            <p className="text-xs font-medium text-[#404040] bg-[#FFFFFF] border-2 border-[#111111] rounded-[6px] p-2.5">
              Atur target untuk masing-masing platform. Total gabungan di bawah otomatis dihitung.
            </p>
            <PlatformPicker />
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
                Total Gabungan Otomatis (IG + TikTok + Threads)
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
              Update Target Bulanan
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
