import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Loader2, Save, X } from "lucide-react";
import {
  PLATFORM_FORMATS,
  PLATFORM_META,
  type ContentPerformance,
  type ContentVariant,
  type StudioContent,
  type StudioPlatform,
} from "@/types/studio";
import { StudioPlatformIcon } from "./StudioBadges";
import { StudioPostPreview } from "./StudioPostPreview";
import { triggerHaptic } from "@/lib/haptics";
import { studioAuthFetch } from "@/lib/studioAuthFetch";

interface StudioPerformanceModalProps {
  open: boolean;
  editing?: ContentPerformance | null;
  contents: StudioContent[];
  variants: ContentVariant[];
  currentUserName: string;
  onClose: () => void;
  onSave: (
    data: Omit<ContentPerformance, "id" | "createdAt" | "updatedAt" | "engagementRate">,
    existingId?: string
  ) => Promise<void>;
}

const toNonNeg = (val: string) => Math.max(0, Number(val.replace(/[^0-9]/g, "")) || 0);

export const StudioPerformanceModal = ({
  open,
  editing = null,
  contents,
  variants,
  currentUserName,
  onClose,
  onSave,
}: StudioPerformanceModalProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [linkedVariantId, setLinkedVariantId] = useState("");
  const [platform, setPlatform] = useState<StudioPlatform>("instagram");
  const [format, setFormat] = useState(PLATFORM_FORMATS.instagram[0]);
  const [title, setTitle] = useState("");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [recordedAt, setRecordedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [views, setViews] = useState("0");
  const [reach, setReach] = useState("0");
  const [likes, setLikes] = useState("0");
  const [comments, setComments] = useState("0");
  const [shares, setShares] = useState("0");
  const [saves, setSaves] = useState("0");

  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (!open) return;
    setScanFeedback(null);
    if (editing) {
      setLinkedVariantId(
        editing.variantId && !editing.variantId.startsWith("standalone-") ? editing.variantId : ""
      );
      setPlatform(editing.platform);
      setFormat(editing.format || PLATFORM_FORMATS[editing.platform][0]);
      setTitle(editing.contentTitle || "");
      setPublishedUrl(editing.publishedUrl || "");
      setRecordedAt(editing.recordedAt || new Date().toISOString().slice(0, 10));
      setViews(String(editing.views ?? 0));
      setReach(String(editing.reach ?? 0));
      setLikes(String(editing.likes ?? 0));
      setComments(String(editing.comments ?? 0));
      setShares(String(editing.shares ?? 0));
      setSaves(String(editing.saves ?? 0));
    } else {
      setLinkedVariantId("");
      setPlatform("instagram");
      setFormat(PLATFORM_FORMATS.instagram[0]);
      setTitle("");
      setPublishedUrl("");
      setRecordedAt(new Date().toISOString().slice(0, 10));
      setViews("0");
      setReach("0");
      setLikes("0");
      setComments("0");
      setShares("0");
      setSaves("0");
    }
  }, [open, editing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handlePlatformChange = (next: StudioPlatform) => {
    setPlatform(next);
    if (!PLATFORM_FORMATS[next].includes(format)) {
      setFormat(PLATFORM_FORMATS[next][0]);
    }
  };

  const handleLinkVariant = (vid: string) => {
    setLinkedVariantId(vid);
    const v = variants.find((item) => item.id === vid);
    if (!v) return;
    setPlatform(v.platform);
    setFormat(v.format || PLATFORM_FORMATS[v.platform][0]);
    if (!title.trim()) setTitle(v.contentTitle);
    if (!publishedUrl.trim() && v.publishedUrl) setPublishedUrl(v.publishedUrl);
  };

  const handleScanScreenshot = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setScanFeedback({ text: "Pilih file gambar screenshot (PNG/JPG/WEBP).", isError: true });
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setScanFeedback({ text: "Ukuran gambar maksimal 6 MB.", isError: true });
      return;
    }

    setScanning(true);
    setScanFeedback(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
        reader.readAsDataURL(file);
      });

      const res = await studioAuthFetch("/api/studio-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "scan-insight",
          platform,
          imageBase64: base64,
          mimeType: file.type,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.metrics) {
        setScanFeedback({
          text: data?.error || "Gagal membaca angka dari screenshot. Kamu tetap bisa isi manual.",
          isError: true,
        });
        return;
      }

      const m = data.metrics;
      if (typeof m.views === "number") setViews(String(m.views));
      if (typeof m.likes === "number") setLikes(String(m.likes));
      if (typeof m.comments === "number") setComments(String(m.comments));
      if (typeof m.shares === "number") setShares(String(m.shares));
      if (typeof m.saves === "number") setSaves(String(m.saves));
      setScanFeedback({
        text: data.notes
          ? `Terbaca AI: ${data.notes} (cek lagi sebelum simpan)`
          : "Angka berhasil diisi dari screenshot. Cek kembali sebelum simpan.",
        isError: false,
      });
      triggerHaptic(10);
    } catch {
      setScanFeedback({
        text: "Tidak bisa menghubungi layanan Scan AI. Silakan isi manual.",
        isError: true,
      });
    } finally {
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    setSaving(true);
    try {
      const linkedVariant = variants.find((v) => v.id === linkedVariantId);
      const linkedParent = linkedVariant
        ? contents.find((c) => c.id === linkedVariant.contentId)
        : undefined;

      const stamp = Date.now();
      const variantId = linkedVariant
        ? linkedVariant.id
        : editing?.variantId || `standalone-${stamp}`;
      const contentId = linkedVariant
        ? linkedVariant.contentId
        : editing?.contentId || "standalone";

      await onSave(
        {
          variantId,
          contentId,
          contentTitle: cleanTitle,
          platform,
          format,
          pillarId: linkedParent?.pillarId || editing?.pillarId || "",
          pillarName: linkedParent?.pillarName || editing?.pillarName || "",
          campaignId: linkedParent?.campaignId || editing?.campaignId || "",
          campaignName: linkedParent?.campaignName || editing?.campaignName || "",
          views: toNonNeg(views),
          reach: toNonNeg(reach),
          likes: toNonNeg(likes),
          comments: toNonNeg(comments),
          shares: toNonNeg(shares),
          saves: toNonNeg(saves),
          publishedUrl: publishedUrl.trim(),
          recordedAt,
          createdBy: editing?.createdBy || currentUserName,
          updatedBy: currentUserName,
        },
        editing?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[150] bg-[#161614]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "Edit Catatan Postingan" : "Catat Postingan & Performa"}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ts-card w-full sm:max-w-xl max-h-[90dvh] overflow-y-auto bg-[#F6F3EB] p-5 space-y-4 rounded-b-none sm:rounded-[4px]"
      >
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#161614] pb-3">
          <div>
            <h2 className="text-lg font-black text-[#161614]">
              {editing ? "Edit Catatan Postingan" : "Catat Postingan & Performa"}
            </h2>
            <p className="text-xs font-medium text-[#52524C] mt-0.5">
              Tempel link IG/TikTok untuk preview otomatis, lalu isi angkanya atau scan screenshot Insight.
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

        {/* Pilih Platform */}
        <div className="space-y-1.5">
          <span className="text-xs font-black text-[#161614] block">Platform</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Pilih platform">
            {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => {
              const active = platform === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handlePlatformChange(pid)}
                  style={{ backgroundColor: active ? PLATFORM_META[pid].bg : "#FFFFFF" }}
                  className={`ts-btn min-h-[44px] px-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    active ? "ts-btn-active" : ""
                  }`}
                >
                  <StudioPlatformIcon platform={pid} size={14} />
                  <span>{PLATFORM_META[pid].short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Link Postingan + Preview Otomatis */}
        <label className="block space-y-1 text-xs font-black text-[#161614]">
          <span>Link Postingan (IG / TikTok otomatis tampil preview)</span>
          <input
            className="ts-input"
            placeholder="https://www.instagram.com/reel/... atau https://www.tiktok.com/..."
            value={publishedUrl}
            onChange={(e) => setPublishedUrl(e.target.value)}
          />
        </label>

        {publishedUrl.trim() && (
          <StudioPostPreview url={publishedUrl} title={title || "Postingan"} compact />
        )}

        {/* Judul, Format, Tanggal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 text-xs font-black text-[#161614] sm:col-span-2">
            <span>Judul Singkat Postingan</span>
            <input
              className="ts-input"
              placeholder="Contoh: Behind The Scenes Roasting Gayo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Format</span>
            <select className="ts-input" value={format} onChange={(e) => setFormat(e.target.value)}>
              {PLATFORM_FORMATS[platform].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Tanggal Pencatatan</span>
            <input
              type="date"
              className="ts-input"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
            />
          </label>
        </div>

        {/* Opsional: hubungkan ke konten Ruang Produksi jika ada */}
        {variants.length > 0 && (
          <label className="block space-y-1 text-xs font-black text-[#161614]">
            <span>Hubungkan ke Konten Produksi (opsional)</span>
            <select
              className="ts-input"
              value={linkedVariantId}
              onChange={(e) => handleLinkVariant(e.target.value)}
            >
              <option value="">Tanpa hubungan (catat langsung)</option>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  [{PLATFORM_META[v.platform].short}] {v.contentTitle} ({v.format})
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Scan Screenshot AI */}
        <div className="ts-card-flat p-3 bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-black text-[#161614]">Isi Angka Otomatis dari Screenshot</p>
            <p className="text-[11px] font-medium text-[#52524C]">
              Upload screenshot Insight IG/TikTok, AI langsung baca angkanya.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleScanScreenshot(file);
            }}
          />
          <button
            type="button"
            disabled={scanning}
            onClick={() => fileInputRef.current?.click()}
            className="ts-btn min-h-[44px] px-3.5 bg-[#F6D658] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
          >
            {scanning ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                <span>Membaca...</span>
              </>
            ) : (
              <>
                <Camera size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Scan Screenshot AI</span>
              </>
            )}
          </button>
        </div>

        {scanFeedback && (
          <p
            role={scanFeedback.isError ? "alert" : "status"}
            className={`text-xs font-bold border-2 border-[#161614] rounded-[4px] px-3 py-2 ${
              scanFeedback.isError
                ? "text-[#161614] bg-[#F3C1C1]"
                : "text-[#0B4F19] bg-[#E9F3E6]"
            }`}
          >
            {scanFeedback.text}
          </p>
        )}

        {/* Angka Performa */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Views</span>
            <input className="ts-input" inputMode="numeric" value={views} onChange={(e) => setViews(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Reach</span>
            <input className="ts-input" inputMode="numeric" value={reach} onChange={(e) => setReach(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Likes</span>
            <input className="ts-input" inputMode="numeric" value={likes} onChange={(e) => setLikes(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Comments</span>
            <input className="ts-input" inputMode="numeric" value={comments} onChange={(e) => setComments(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Shares</span>
            <input className="ts-input" inputMode="numeric" value={shares} onChange={(e) => setShares(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-black text-[#161614]">
            <span>Saves</span>
            <input className="ts-input" inputMode="numeric" value={saves} onChange={(e) => setSaves(e.target.value)} />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving || !title.trim()}
          className="ts-btn ts-btn-primary w-full min-h-[46px] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Save size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>{saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Catatan Postingan"}</span>
        </button>
      </form>
    </div>,
    document.body
  );
};
