import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bookmark,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Quote,
  Repeat2,
  Save,
  Share2,
  Users,
  X,
} from "lucide-react";
import {
  PLATFORM_META,
  STUDIO_FUNNEL_META,
  STUDIO_FUNNEL_ORDER,
  type StudioFunnel,
  type StudioPostNote,
} from "@/types/studio";
import { calculateEngagementRate, copyStudioText } from "@/lib/studioService";
import {
  computePostVerdict,
  getPostNoteKey,
  resolvePostFunnel,
} from "@/lib/studioStrategy";
import { triggerHaptic } from "@/lib/haptics";
import { PlatformTag, StudioPlatformIcon } from "./StudioBadges";
import { formatDurationSec, ThreadsPostCover, type MetaLivePost } from "./StudioMetaLiveCard";

interface StudioPostDetailModalProps {
  post: MetaLivePost | null;
  platformPeers?: MetaLivePost[];
  postNotes?: Record<string, StudioPostNote>;
  alreadySaved?: boolean;
  threadsUsername?: string;
  threadsAvatarUrl?: string;
  onClose: () => void;
  onSaveToPerformance?: (post: MetaLivePost) => Promise<void>;
  onSavePostNote?: (
    noteKey: string,
    payload: { platform: "instagram" | "threads" | "tiktok" | "facebook"; funnelOverride?: StudioFunnel | ""; learningNote: string }
  ) => Promise<void>;
  onCreateSequelIdea?: (post: MetaLivePost, funnel: StudioFunnel) => Promise<void>;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioPostDetailModal = ({
  post,
  platformPeers = [],
  postNotes = {},
  alreadySaved = false,
  threadsUsername = "tanabrew.tm",
  threadsAvatarUrl = "",
  onClose,
  onSaveToPerformance,
  onSavePostNote,
  onCreateSequelIdea,
}: StudioPostDetailModalProps) => {
  const [saving, setSaving] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [creatingSequel, setCreatingSequel] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draftLearning, setDraftLearning] = useState("");
  const [draftFunnelOverride, setDraftFunnelOverride] = useState<StudioFunnel | "">("");

  useEffect(() => {
    if (!post) return;
    const key = getPostNoteKey(post.platform || "instagram", post.id);
    const existing = postNotes[key];
    setDraftLearning(existing?.learningNote || "");
    setDraftFunnelOverride(existing?.funnelOverride || "");
  }, [post, postNotes]);

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyStudioText(value);
    if (!ok) return;
    triggerHaptic(10);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [post, onClose]);

  if (!post) return null;

  const plat = post.platform || "instagram";
  const isThreads = plat === "threads";
  const isTikTok = plat === "tiktok";
  const noteKey = getPostNoteKey(plat, post.id);
  const verdictInfo = computePostVerdict(
    post,
    platformPeers.length > 0 ? platformPeers : [post]
  );
  const resolvedFunnel = resolvePostFunnel(post, postNotes);
  const activeFunnel: StudioFunnel = draftFunnelOverride || resolvedFunnel.funnel;
  const er = calculateEngagementRate({
    reach: isThreads || isTikTok ? 0 : post.reach,
    views: post.views,
    likes: post.likes,
    comments: post.comments,
    shares: post.shares,
    saves: post.saves,
  });

  const metrics: { label: string; value: string; icon: typeof Eye; bg: string }[] = isThreads
    ? [
        { label: "Views", value: fmt(post.views), icon: Eye, bg: "#A5E8F5" },
        { label: "Likes", value: fmt(post.likes), icon: Heart, bg: "#F4B6C2" },
        { label: "Replies", value: fmt(post.comments), icon: MessageCircle, bg: "#FFFFFF" },
        { label: "Reposts", value: fmt(post.reposts ?? post.shares), icon: Repeat2, bg: "#E9F3E6" },
        { label: "Quotes", value: fmt(post.quotes ?? 0), icon: Quote, bg: "#F0EBFE" },
        {
          label: "Interaksi",
          value: fmt(post.likes + post.comments + post.shares),
          icon: Users,
          bg: "#F6D658",
        },
      ]
    : isTikTok
      ? [
          { label: "Views", value: fmt(post.views), icon: Eye, bg: "#A5E8F5" },
          { label: "Likes", value: fmt(post.likes), icon: Heart, bg: "#F4B6C2" },
          { label: "Komentar", value: fmt(post.comments), icon: MessageCircle, bg: "#FFFFFF" },
          { label: "Shares", value: fmt(post.shares), icon: Share2, bg: "#F0EBFE" },
          {
            label: "Durasi",
            value: formatDurationSec(post.duration) || "-",
            icon: Clock,
            bg: "#E9F3E6",
          },
          {
            label: "Interaksi",
            value: fmt(post.likes + post.comments + post.shares),
            icon: Users,
            bg: "#F6D658",
          },
        ]
      : [
          { label: "Views", value: fmt(post.views), icon: Eye, bg: "#A5E8F5" },
          { label: "Reach", value: fmt(post.reach), icon: Users, bg: "#F6D658" },
          { label: "Likes", value: fmt(post.likes), icon: Heart, bg: "#F4B6C2" },
          { label: "Komentar", value: fmt(post.comments), icon: MessageCircle, bg: "#FFFFFF" },
          { label: "Simpan", value: fmt(post.saves), icon: Bookmark, bg: "#E9F3E6" },
          { label: "Bagikan", value: fmt(post.shares), icon: Share2, bg: "#F0EBFE" },
        ];

  return createPortal(
    <div
      className="fixed inset-0 z-[155] bg-[#161614]/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail postingan ${post.title}`}
    >
      <div
        className="ts-card w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-[#F6F3EB] p-4 sm:p-5 space-y-3.5 rounded-b-none sm:rounded-[4px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#161614] pb-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <PlatformTag platform={plat} compact />
              <span className="ts-tag bg-[#FFFFFF] text-[10px]">{post.format}</span>
              <span className="text-[11px] font-bold text-[#52524C]">{post.recordedAt}</span>
            </div>
            <h2 className="text-base font-black text-[#161614] leading-snug mt-1">
              {post.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail postingan"
            className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        {/* Pratinjau Konten: Untuk Threads pakai tampilan kartu asli 1:1 lengkap */}
        {isThreads ? (
          <div className="border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] overflow-hidden">
            <ThreadsPostCover
              text={post.caption || post.title}
              thumbnailUrl={post.thumbnailUrl}
              format={post.format}
              username={threadsUsername}
              avatarUrl={threadsAvatarUrl}
              timestamp={post.timestamp}
              recordedAt={post.recordedAt}
              likes={post.likes}
              comments={post.comments}
              reposts={post.reposts ?? post.shares}
              full
              showActions
            />
          </div>
        ) : (
          <div className="aspect-video w-full max-h-[280px] border-2 border-[#161614] rounded-[4px] bg-[#161614] overflow-hidden flex items-center justify-center">
            {post.thumbnailUrl ? (
              <img
                src={post.thumbnailUrl}
                alt={post.title}
                width={480}
                height={270}
                className="w-full h-full object-contain bg-[#161614]"
              />
            ) : (
              <div
                className="h-full w-full flex items-center justify-center text-[#161614]"
                style={{ backgroundColor: PLATFORM_META[plat].soft }}
              >
                <StudioPlatformIcon platform={plat} size={32} />
              </div>
            )}
          </div>
        )}

        {/* 6 Metrik + ER */}
        <div className="grid grid-cols-3 gap-2">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-[3px] border border-[#161614] p-2.5"
              style={{ backgroundColor: m.bg }}
            >
              <p className="text-[10.5px] font-black text-[#42423D] inline-flex items-center gap-1">
                <m.icon size={11} aria-hidden="true" />
                <span>{m.label}</span>
              </p>
              <p className="text-base font-black tabular-nums text-[#161614] mt-0.5">
                {m.value}
              </p>
            </div>
          ))}
        </div>

        <div
          className="rounded-[4px] border-2 border-[#161614] px-3 py-2 flex items-center justify-between text-xs"
          style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
        >
          <span className="font-bold text-[#D4E8CE]">Engagement Rate</span>
          <span className="font-black tabular-nums text-[#F6F3EB]">
            {er === null ? "-" : `${er}%`}
          </span>
        </div>

        {/* Status Otomatis + Koreksi Tujuan 1-Klik + Catatan Belajar */}
        <div className="rounded-[4px] border-2 border-[#161614] bg-[#FFFFFF] p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-[#161614]">Status Otomatis Performa</span>
            <span
              className="ts-tag text-[11px] font-black"
              style={{ backgroundColor: verdictInfo.bg }}
            >
              {verdictInfo.label}
            </span>
          </div>
          <p className="text-xs text-[#161614] leading-relaxed">{verdictInfo.reason}</p>

          {onSavePostNote && (
            <>
              <div className="border-t border-[#161614]/15 pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-black text-[#161614]">
                    Tujuan Konten ({draftFunnelOverride || resolvedFunnel.isManual ? "Dikoreksi" : "Otomatis"})
                  </span>
                  <span className="text-[#52524C]">Klik jika ingin koreksi</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {STUDIO_FUNNEL_ORDER.map((fKey) => {
                    const meta = STUDIO_FUNNEL_META[fKey];
                    const selected = activeFunnel === fKey;
                    return (
                      <button
                        key={fKey}
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setDraftFunnelOverride(fKey);
                        }}
                        style={{ backgroundColor: selected ? meta.bg : "#FFFFFF" }}
                        className="ts-btn min-h-[38px] px-2 text-xs font-bold cursor-pointer"
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-[#161614] block">
                  Catatan Belajar (Ikut dibaca Audit AI)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={draftLearning}
                  onChange={(e) => setDraftLearning(e.target.value)}
                  placeholder="Misal: Pertanyaan terbuka soal green beans mancing banyak balasan roaster & pemilik kafe."
                  className="ts-input w-full p-2 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  {verdictInfo.verdict === "unggulan" && onCreateSequelIdea ? (
                    <button
                      type="button"
                      disabled={creatingSequel}
                      onClick={async () => {
                        setCreatingSequel(true);
                        try {
                          await onCreateSequelIdea(post, activeFunnel);
                        } finally {
                          setCreatingSequel(false);
                        }
                      }}
                      className="ts-btn min-h-[38px] px-3 text-xs font-black bg-[#F6D658] cursor-pointer disabled:opacity-60"
                    >
                      {creatingSequel ? "Menyimpan..." : "+ Jadikan Ide Sekuel"}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={async () => {
                      setSavingNote(true);
                      try {
                        await onSavePostNote(noteKey, {
                          platform: plat,
                          funnelOverride: draftFunnelOverride,
                          learningNote: draftLearning,
                        });
                      } finally {
                        setSavingNote(false);
                      }
                    }}
                    className="ts-btn ts-btn-primary min-h-[38px] px-3 text-xs cursor-pointer disabled:opacity-60"
                  >
                    {savingNote ? "Menyimpan..." : "Simpan Catatan"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Caption untuk Instagram / TikTok (tanpa nested scroll) */}
        {post.caption && !isThreads && (
          <div className="border-t-2 border-[#161614]/15 pt-3 space-y-1">
            <p className="text-[11px] font-black text-[#0B4F19]">Caption</p>
            <p className="text-xs text-[#161614] whitespace-pre-line leading-relaxed">
              {post.caption}
            </p>
          </div>
        )}

        {/* Aksi Salin Cepat */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(post.caption || post.title) && (
            <button
              type="button"
              onClick={() => void handleCopy("caption", post.caption || post.title)}
              className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                copiedKey === "caption" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
              }`}
            >
              {copiedKey === "caption" ? (
                <Check size={13} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              <span>
                {copiedKey === "caption"
                  ? "Tersalin"
                  : isThreads
                    ? "Salin Teks Utas"
                    : "Salin Caption"}
              </span>
            </button>
          )}
          {post.permalink && (
            <button
              type="button"
              onClick={() => void handleCopy("link", post.permalink)}
              className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                copiedKey === "link" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
              }`}
            >
              {copiedKey === "link" ? (
                <Check size={13} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              <span>{copiedKey === "link" ? "Link Tersalin" : "Salin Link"}</span>
            </button>
          )}
        </div>

        {/* Aksi */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {onSaveToPerformance && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSaveToPerformance(post);
                } finally {
                  setSaving(false);
                }
              }}
              className={`ts-btn min-h-[44px] px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                alreadySaved ? "bg-[#C8E6C3]" : "bg-[#F6D658]"
              }`}
            >
              {saving ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : alreadySaved ? (
                <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Save size={14} strokeWidth={2.4} aria-hidden="true" />
              )}
              <span>{alreadySaved ? "Perbarui Performa" : "Simpan ke Performa"}</span>
            </button>
          )}
          <a
            href={post.permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="ts-btn ts-btn-primary min-h-[44px] px-3 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <span>
              {isThreads ? "Buka di Threads" : isTikTok ? "Buka di TikTok" : "Buka di Instagram"}
            </span>
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
};
