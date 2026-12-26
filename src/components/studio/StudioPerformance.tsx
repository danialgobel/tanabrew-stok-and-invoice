import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCheck,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  Grid,
  Heart,
  List,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  PLATFORM_META,
  STUDIO_FUNNEL_META,
  type ContentPerformance,
  type StudioAiBrainConfig,
  type StudioPlatform,
  type StudioPostNote,
} from "@/types/studio";
import { calculateEngagementRate, copyStudioText, normalizePerformanceUrl } from "@/lib/studioService";
import { computePostVerdict, resolvePostFunnel } from "@/lib/studioStrategy";
import { triggerHaptic } from "@/lib/haptics";
import { studioAuthFetch } from "@/lib/studioAuthFetch";
import { PlatformTag, StudioPlatformIcon } from "./StudioBadges";
import { ThreadsPostCover, formatDurationSec, type MetaLivePost } from "./StudioMetaLiveCard";
import {
  ButtonToProgress,
  HoldToConfirmButton,
  MagneticButton,
  TabPillGlide,
} from "./StudioMotion";

export interface PerformanceAuditAction {
  platform: StudioPlatform;
  format: string;
  title: string;
  executionGuide: string;
  reason: string;
}

interface PerformanceAuditResult {
  summary: string;
  winningFormat: string;
  bestPattern: string;
  nextWeekActions: PerformanceAuditAction[];
  generatedAt: number;
}

const AUDIT_CACHE_KEY = "tanabrew_studio_ai_audit_v1";
const AUDIT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

interface StudioPerformanceProps {
  records: ContentPerformance[];
  metaPosts: MetaLivePost[];
  threadsPosts: MetaLivePost[];
  tiktokPosts: MetaLivePost[];
  metaConnected: boolean;
  threadsConnected: boolean;
  tiktokConnected: boolean;
  threadsUsername?: string;
  threadsAvatarUrl?: string;
  postNotes?: Record<string, StudioPostNote>;
  aiBrain?: StudioAiBrainConfig;
  syncProgress: number | null;
  onSyncAllMeta: () => Promise<void>;
  onCleanupDuplicates: () => Promise<void>;
  onSelectMetaPost: (post: MetaLivePost) => void;
  onOpenQuickLog: () => void;
  onEditRecord: (record: ContentPerformance) => void;
  onDeleteRecord: (record: ContentPerformance) => Promise<void>;
  onSaveAuditIdea?: (action: PerformanceAuditAction) => Promise<void>;
}

interface UnifiedPerformanceRow extends ContentPerformance {
  isLiveOnly?: boolean;
  livePost?: MetaLivePost;
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const StudioPerformance = ({
  records,
  metaPosts,
  threadsPosts,
  tiktokPosts,
  metaConnected,
  threadsConnected,
  tiktokConnected,
  threadsUsername = "tanabrew.tm",
  threadsAvatarUrl = "",
  postNotes = {},
  aiBrain,
  syncProgress,
  onSyncAllMeta,
  onCleanupDuplicates,
  onSelectMetaPost,
  onOpenQuickLog,
  onEditRecord,
  onDeleteRecord,
  onSaveAuditIdea,
}: StudioPerformanceProps) => {
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [sortBy, setSortBy] = useState<"latest" | "views" | "likes">("views");
  const [cleaning, setCleaning] = useState(false);

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditResult, setAuditResult] = useState<PerformanceAuditResult | null>(null);
  const [savedActionIdx, setSavedActionIdx] = useState<number[]>([]);
  const [auditCopied, setAuditCopied] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUDIT_CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PerformanceAuditResult;
      if (
        parsed?.summary &&
        typeof parsed.generatedAt === "number" &&
        Date.now() - parsed.generatedAt < AUDIT_CACHE_TTL_MS
      ) {
        setAuditResult(parsed);
      }
    } catch {
      // Abaikan cache korup
    }
  }, []);

  const allLivePosts = useMemo<MetaLivePost[]>(
    () => [
      ...metaPosts.map((p) => ({ ...p, platform: "instagram" as const })),
      ...threadsPosts.map((p) => ({ ...p, platform: "threads" as const })),
      ...tiktokPosts.map((p) => ({ ...p, platform: "tiktok" as const })),
    ],
    [metaPosts, threadsPosts, tiktokPosts]
  );

  const liveByKey = useMemo(() => {
    const map = new Map<string, MetaLivePost>();
    for (const p of allLivePosts) {
      const plat = p.platform || "instagram";
      const prefix = plat === "threads" ? "th" : plat === "tiktok" ? "tt" : "ig";
      map.set(`${prefix}_${p.id}`, p);
      map.set(`${prefix}-${p.id}`, p);
      const urlKey = normalizePerformanceUrl(p.permalink);
      if (urlKey) map.set(urlKey, p);
    }
    return map;
  }, [allLivePosts]);

  // Deteksi jumlah duplikat di Firestore (dari sinkronisasi lama)
  const duplicateCount = useMemo(() => {
    const seen = new Set<string>();
    let dups = 0;
    for (const r of records) {
      const key = normalizePerformanceUrl(r.publishedUrl) || (r.variantId || "").trim().toLowerCase();
      if (!key) continue;
      if (seen.has(key)) dups += 1;
      else seen.add(key);
    }
    return dups;
  }, [records]);

  /**
   * Gabungkan data Live API (IG + Threads + TikTok) dengan catatan Firestore secara real-time
   * agar angka di Dashboard & Performa selalu 100% sinkron meskipun user belum menekan Simpan Live.
   */
  const unifiedRecords = useMemo<UnifiedPerformanceRow[]>(() => {
    const matchedLiveIds = new Set<string>();
    const merged: UnifiedPerformanceRow[] = records.map((r) => {
      const urlKey = normalizePerformanceUrl(r.publishedUrl);
      const liveMatch =
        liveByKey.get(r.id) ||
        liveByKey.get(r.variantId) ||
        (urlKey ? liveByKey.get(urlKey) : undefined);

      if (liveMatch) {
        matchedLiveIds.add(`${liveMatch.platform || "instagram"}_${liveMatch.id}`);
        const views = liveMatch.views || r.views;
        const reach = liveMatch.reach || r.reach;
        const likes = Math.max(liveMatch.likes, r.likes);
        const comments = Math.max(liveMatch.comments, r.comments);
        const shares = Math.max(liveMatch.shares, r.shares);
        const saves = Math.max(liveMatch.saves, r.saves);
        return {
          ...r,
          contentTitle: liveMatch.title || r.contentTitle,
          views,
          reach,
          likes,
          comments,
          shares,
          saves,
          engagementRate: calculateEngagementRate({ reach, views, likes, comments, shares, saves }),
          livePost: liveMatch,
        };
      }

      return {
        ...r,
        engagementRate: calculateEngagementRate({
          reach: r.reach,
          views: r.views,
          likes: r.likes,
          comments: r.comments,
          shares: r.shares,
          saves: r.saves,
        }),
      };
    });

    // Tambahkan postingan Live (IG / Threads / TikTok) yang belum disimpan ke Firestore
    for (const p of allLivePosts) {
      const plat = p.platform || "instagram";
      const liveKey = `${plat}_${p.id}`;
      if (matchedLiveIds.has(liveKey)) continue;
      const prefix = plat === "threads" ? "th" : plat === "tiktok" ? "tt" : "ig";
      merged.push({
        id: `live-${liveKey}`,
        variantId: `${prefix}-${p.id}`,
        contentId: `meta-${plat}`,
        contentTitle: p.title,
        platform: plat,
        format: p.format,
        pillarId: "",
        pillarName: "",
        campaignId: "",
        campaignName: "",
        views: p.views,
        reach: p.reach,
        likes: p.likes,
        comments: p.comments,
        shares: p.shares,
        saves: p.saves,
        engagementRate: calculateEngagementRate({
          reach: plat === "instagram" ? p.reach : 0,
          views: p.views,
          likes: p.likes,
          comments: p.comments,
          shares: p.shares,
          saves: p.saves,
        }),
        publishedUrl: p.permalink,
        recordedAt: p.recordedAt,
        createdBy: "Live API",
        updatedBy: "Live API",
        isLiveOnly: true,
        livePost: p,
      });
    }

    return merged;
  }, [records, allLivePosts, liveByKey]);

  const totalLiveSyncCount = allLivePosts.length;
  const anyLiveConnected =
    (metaConnected && metaPosts.length > 0) ||
    (threadsConnected && threadsPosts.length > 0) ||
    (tiktokConnected && tiktokPosts.length > 0);

  const filteredRecords = useMemo(() => {
    const base =
      filterPlatform === "all"
        ? unifiedRecords
        : unifiedRecords.filter((r) => r.platform === filterPlatform);
    if (sortBy === "views") return [...base].sort((a, b) => b.views - a.views || b.likes - a.likes);
    if (sortBy === "likes") return [...base].sort((a, b) => b.likes - a.likes || b.views - a.views);
    return [...base].sort((a, b) => (b.recordedAt || "").localeCompare(a.recordedAt || ""));
  }, [unifiedRecords, filterPlatform, sortBy]);

  const avgViews = useMemo(() => {
    if (!filteredRecords.length) return 0;
    return filteredRecords.reduce((s, r) => s + r.views, 0) / filteredRecords.length;
  }, [filteredRecords]);

  const totals = useMemo(() => {
    const tViews = filteredRecords.reduce((s, r) => s + r.views, 0);
    const tReach = filteredRecords.reduce((s, r) => s + r.reach, 0);
    const tLikes = filteredRecords.reduce((s, r) => s + r.likes, 0);
    const tComments = filteredRecords.reduce((s, r) => s + r.comments, 0);
    const tShares = filteredRecords.reduce((s, r) => s + r.shares, 0);
    const tSaves = filteredRecords.reduce((s, r) => s + r.saves, 0);
    const er = calculateEngagementRate({
      reach: tReach,
      views: tViews,
      likes: tLikes,
      comments: tComments,
      shares: tShares,
      saves: tSaves,
    });
    return { tViews, tReach, tLikes, er };
  }, [filteredRecords]);

  const byPlatform = useMemo(() => {
    return (["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => {
      const list = unifiedRecords.filter((r) => r.platform === pid);
      const v = list.reduce((s, r) => s + r.views, 0);
      const l = list.reduce((s, r) => s + r.likes, 0);
      const rc = list.reduce((s, r) => s + r.reach, 0);
      const er = calculateEngagementRate({
        reach: pid === "instagram" ? rc : 0,
        views: v,
        likes: l,
        comments: list.reduce((s, r) => s + r.comments, 0),
        shares: list.reduce((s, r) => s + r.shares, 0),
        saves: list.reduce((s, r) => s + r.saves, 0),
      });
      return { pid, count: list.length, views: v, likes: l, reach: rc, er };
    });
  }, [unifiedRecords]);

  const openCardDetail = (r: UnifiedPerformanceRow) => {
    if (r.livePost) {
      onSelectMetaPost(r.livePost);
    } else {
      onEditRecord(r);
    }
  };

  const handleRunAudit = async (forceRefresh = false) => {
    if (unifiedRecords.length === 0 || auditing) return;
    setAuditOpen(true);
    setAuditError("");
    if (
      !forceRefresh &&
      auditResult &&
      Date.now() - auditResult.generatedAt < AUDIT_CACHE_TTL_MS
    ) {
      return;
    }

    setAuditing(true);
    setSavedActionIdx([]);
    try {
      const top24 = [...unifiedRecords]
        .sort((a, b) => (b.recordedAt || "").localeCompare(a.recordedAt || ""))
        .slice(0, 24)
        .map((r) => ({
          platform: r.platform,
          format: r.format,
          recordedAt: r.recordedAt || "-",
          views: r.views,
          likes: r.likes,
          comments: r.comments,
          shares: r.shares,
          title: r.contentTitle,
        }));

      const winningLearnings = Object.values(postNotes)
        .map((n) => n.learningNote?.trim())
        .filter(Boolean)
        .slice(0, 6);

      const res = await studioAuthFetch("/api/studio-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "audit-performance",
          posts: top24,
          brandContext: {
            aiBrain,
            winningLearnings,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.audit?.summary) {
        setAuditError(
          data?.error || "Gagal menjalankan Audit Performa AI. Coba beberapa saat lagi."
        );
        return;
      }

      const fresh: PerformanceAuditResult = {
        summary: data.audit.summary,
        winningFormat: data.audit.winningFormat || "",
        bestPattern: data.audit.bestPattern || "",
        nextWeekActions: Array.isArray(data.audit.nextWeekActions)
          ? data.audit.nextWeekActions
          : [],
        generatedAt: Date.now(),
      };
      setAuditResult(fresh);
      try {
        localStorage.setItem(AUDIT_CACHE_KEY, JSON.stringify(fresh));
      } catch {
        // Abaikan jika storage penuh
      }
    } catch {
      setAuditError("Tidak dapat menghubungi server Audit AI saat ini.");
    } finally {
      setAuditing(false);
    }
  };

  const auditAgeLabel = auditResult
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(auditResult.generatedAt))
    : "";

  return (
    <div className="space-y-4">
      {/* Banner Pembersih Duplikat */}
      {duplicateCount > 0 && (
        <section className="ts-card p-3 bg-[#F6D658] flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-black text-[#161614]">
            Terdeteksi {duplicateCount} data postingan duplikat di Firestore. Klik untuk bersihkan otomatis.
          </p>
          <button
            type="button"
            disabled={cleaning}
            onClick={async () => {
              setCleaning(true);
              try {
                await onCleanupDuplicates();
              } finally {
                setCleaning(false);
              }
            }}
            className="ts-btn min-h-[40px] px-3.5 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <CheckCheck size={14} aria-hidden="true" />
            <span>{cleaning ? "Membersihkan..." : "Bersihkan Duplikat"}</span>
          </button>
        </section>
      )}

      {/* Bar Aksi & Filter */}
      <section className="ts-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter platform performa"
            className="ts-input w-36 sm:w-40"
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
            className="ts-input w-36 sm:w-40"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "latest" | "views" | "likes")}
          >
            <option value="views">Views Tertinggi</option>
            <option value="likes">Likes Terbanyak</option>
            <option value="latest">Terbaru</option>
          </select>
          <TabPillGlide
            ariaLabel="Mode tampilan performa"
            value={viewMode}
            onChange={(next) => setViewMode(next)}
            options={[
              { id: "cards" as const, label: "Kartu", icon: <Grid size={12} aria-hidden="true" /> },
              { id: "table" as const, label: "Tabel", icon: <List size={12} aria-hidden="true" /> },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={unifiedRecords.length === 0 || auditing}
            onClick={() => void handleRunAudit(false)}
            className="ts-btn min-h-[44px] px-3.5 bg-[#D4C6FA] text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {auditing ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <TrendingUp size={14} strokeWidth={2.5} aria-hidden="true" />
            )}
            <span>{auditing ? "Menganalisis..." : "Audit Performa AI"}</span>
          </button>
          {anyLiveConnected && (
            <ButtonToProgress
              progress={syncProgress}
              label={`Simpan Live (${totalLiveSyncCount})`}
              icon={<RefreshCw size={13} aria-hidden="true" />}
              onClick={() => void onSyncAllMeta()}
            />
          )}
          <MagneticButton
            onClick={onOpenQuickLog}
            className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Catat Manual</span>
          </MagneticButton>
        </div>
      </section>

      {/* Panel Hasil Audit Performa AI (ter-cache 6 jam agar hemat kuota Gemini) */}
      {auditOpen && (
        <section
          aria-label="Hasil Audit Performa AI"
          className="ts-card p-4 bg-[#FBF9F4] space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#161614] pb-2.5">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#161614]">
                Audit Performa & Rekomendasi Minggu Depan
              </h2>
              <p className="text-[11px] font-semibold text-[#52524C]">
                {auditAgeLabel
                  ? `Berdasarkan data live terbaru (disimpan ${auditAgeLabel}, cache 6 jam).`
                  : "Membaca data performa live IG, Threads, dan TikTok kamu."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {auditResult && !auditing && (
                <button
                  type="button"
                  onClick={async () => {
                    const text = [
                      "LAPORAN AUDIT PERFORMA TANABREW STUDIO",
                      `Ringkasan Performa:\n${auditResult.summary}`,
                      `Format Terkuat:\n${auditResult.winningFormat}`,
                      `Pola Audiens:\n${auditResult.bestPattern}`,
                      auditResult.nextWeekActions.length > 0
                        ? `Rekomendasi Konten Minggu Depan:\n${auditResult.nextWeekActions
                            .map(
                              (a, i) =>
                                `${i + 1}. [${PLATFORM_META[a.platform].label} · ${a.format}] ${a.title}\nPanduan: ${a.executionGuide}\nAlasan: ${a.reason}`
                            )
                            .join("\n\n")}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join("\n\n");
                    const ok = await copyStudioText(text);
                    if (!ok) return;
                    triggerHaptic(10);
                    setAuditCopied(true);
                    window.setTimeout(() => setAuditCopied(false), 1800);
                  }}
                  className={`ts-btn min-h-[38px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer ${
                    auditCopied ? "bg-[#C8E6C3]" : "bg-[#F6D658]"
                  }`}
                >
                  {auditCopied ? (
                    <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                  <span>{auditCopied ? "Laporan Tersalin" : "Salin Laporan"}</span>
                </button>
              )}
              <button
                type="button"
                disabled={auditing}
                onClick={() => void handleRunAudit(true)}
                className="ts-btn min-h-[38px] px-3 bg-[#FFFFFF] text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw size={12} className={auditing ? "animate-spin" : ""} aria-hidden="true" />
                <span>Audit Ulang</span>
              </button>
              <button
                type="button"
                onClick={() => setAuditOpen(false)}
                aria-label="Tutup panel audit AI"
                className="ts-btn h-10 w-10 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
              >
                <X size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          {auditing && (
            <div className="py-6 flex items-center justify-center gap-2 text-xs font-black text-[#161614]">
              <Loader2 size={16} className="animate-spin text-[#0B4F19]" aria-hidden="true" />
              <span>Sedang membedah pola performa postingan Tanabrew...</span>
            </div>
          )}

          {auditError && !auditing && (
            <p
              role="alert"
              className="ts-card-flat p-3 bg-[#F3C1C1] text-xs font-black text-[#161614]"
            >
              {auditError}
            </p>
          )}

          {auditResult && !auditing && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="ts-card-flat p-3 bg-[#FFFFFF] space-y-1">
                  <p className="text-[11px] font-black text-[#0B4F19]">Ringkasan Performa</p>
                  <p className="text-xs text-[#161614] leading-relaxed">{auditResult.summary}</p>
                </div>
                <div className="ts-card-flat p-3 bg-[#E9F3E6] space-y-1">
                  <p className="text-[11px] font-black text-[#0B4F19]">Format Terkuat</p>
                  <p className="text-xs text-[#161614] leading-relaxed">
                    {auditResult.winningFormat}
                  </p>
                </div>
                <div className="ts-card-flat p-3 bg-[#F6D658]/40 space-y-1">
                  <p className="text-[11px] font-black text-[#161614]">Pola Audiens</p>
                  <p className="text-xs text-[#161614] leading-relaxed">
                    {auditResult.bestPattern}
                  </p>
                </div>
              </div>

              {auditResult.nextWeekActions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-black text-[#161614]">
                    3 Rekomendasi Konten Minggu Depan
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {auditResult.nextWeekActions.map((act, idx) => {
                      const saved = savedActionIdx.includes(idx);
                      return (
                        <article
                          key={idx}
                          className="ts-card-flat p-3 bg-[#FFFFFF] flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <PlatformTag platform={act.platform} compact />
                              <span className="ts-tag bg-[#A5E8F5]">{act.format}</span>
                            </div>
                            <p className="text-xs sm:text-sm font-black text-[#161614] leading-snug">
                              {act.title}
                            </p>
                            <p className="text-xs text-[#42423D] leading-relaxed">
                              {act.executionGuide}
                            </p>
                            <p className="text-[11px] font-bold text-[#0B4F19] leading-snug">
                              Alasan: {act.reason}
                            </p>
                          </div>
                          {onSaveAuditIdea && (
                            <button
                              type="button"
                              disabled={saved}
                              onClick={async () => {
                                await onSaveAuditIdea(act);
                                setSavedActionIdx((prev) => [...prev, idx]);
                              }}
                              className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-75 ${
                                saved ? "bg-[#E9F3E6]" : "bg-[#C8E6C3]"
                              }`}
                            >
                              {saved ? (
                                <>
                                  <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                                  <span>Tersimpan di Bank Ide</span>
                                </>
                              ) : (
                                <>
                                  <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
                                  <span>Simpan ke Bank Ide</span>
                                </>
                              )}
                            </button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Ringkasan Aktual */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="ts-card p-3 bg-[#FFFFFF]">
          <p className="text-[10px] font-black uppercase text-[#52524C]">Total Postingan</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#161614]">{filteredRecords.length}</p>
        </div>
        <div className="ts-card p-3 bg-[#A5E8F5]">
          <p className="text-[10px] font-black uppercase text-[#161614]">Total Views</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#161614]">{fmt(totals.tViews)}</p>
        </div>
        <div className="ts-card p-3 bg-[#F4B6C2]">
          <p className="text-[10px] font-black uppercase text-[#161614]">Total Likes</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#161614]">{fmt(totals.tLikes)}</p>
        </div>
        <div
          className="ts-card p-3"
          style={{ backgroundColor: "#0B4F19", color: "#F6F3EB" }}
        >
          <p className="text-[10px] font-black uppercase text-[#D4E8CE]">Engagement Rate</p>
          <p className="text-2xl font-black tabular-nums mt-1 text-[#F6F3EB]">
            {totals.er === null ? "-" : `${totals.er}%`}
          </p>
        </div>
      </section>

      {/* Rekap per Platform (bisa diklik untuk filter langsung!) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {byPlatform.map((item) => {
          const isSelected = filterPlatform === item.pid;
          return (
            <button
              key={item.pid}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setFilterPlatform(isSelected ? "all" : item.pid)}
              className={`ts-card-flat p-2.5 space-y-1 text-left cursor-pointer transition-transform active:scale-[0.98] ${
                isSelected ? "ring-2 ring-[#0B4F19]" : ""
              }`}
              style={{ backgroundColor: PLATFORM_META[item.pid].soft }}
            >
              <div className="flex items-center justify-between gap-1">
                <PlatformTag platform={item.pid} compact />
                <div className="inline-flex items-center gap-1">
                  {isSelected && (
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#0B4F19] text-[#F6F3EB] text-[9.5px] font-black">
                      Aktif
                    </span>
                  )}
                  <span className="text-[10px] font-black text-[#42423D] tabular-nums">
                    {item.count} post
                  </span>
                </div>
              </div>
              <p className="text-sm sm:text-base font-black tabular-nums text-[#161614]">
                {fmt(item.views)} views
              </p>
              <p className="text-[11px] font-bold text-[#42423D] tabular-nums">
                Likes: {fmt(item.likes)} · ER: {item.er === null ? "-" : `${item.er}%`}
              </p>
            </button>
          );
        })}
      </section>

      {/* Daftar Rekaman: Default Grid Kartu 2-3 col HP / 5-6 col Desktop, atau Tabel */}
      {filteredRecords.length === 0 ? (
        <div className="ts-card p-6 text-center bg-[#FBF9F4] space-y-3">
          <p className="text-sm font-black text-[#161614]">Belum ada catatan performa di platform ini</p>
          <p className="text-xs text-[#52524C]">
            Tekan Catat Manual untuk memasukkan angka postingan, atau tampilkan semua platform.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {filterPlatform !== "all" && (
              <button
                type="button"
                onClick={() => setFilterPlatform("all")}
                className="ts-btn min-h-[44px] px-4 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Tampilkan Semua Platform</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Catat Manual</span>
            </button>
          </div>
        </div>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
          {filteredRecords.map((r, idx) => {
            const thumb = r.livePost?.thumbnailUrl;
            const dur = r.platform === "tiktok" ? formatDurationSec(r.livePost?.duration) : "";
            const peers = allLivePosts.filter((p) => (p.platform || "instagram") === r.platform);
            const verdict = r.livePost
              ? computePostVerdict(r.livePost, peers.length > 0 ? peers : [r.livePost])
              : null;
            const resolvedFunnel = r.livePost
              ? resolvePostFunnel(r.livePost, postNotes)
              : null;
            const funnelMeta = resolvedFunnel ? STUDIO_FUNNEL_META[resolvedFunnel.funnel] : null;

            return (
              <article
                key={r.id}
                style={{ animationDelay: `${Math.min(idx, 8) * 50}ms` }}
                className="ts-card ts-stagger overflow-hidden flex flex-col justify-between bg-[#FFFFFF]"
              >
                <button
                  type="button"
                  onClick={() => openCardDetail(r)}
                  className="text-left block w-full cursor-pointer group"
                >
                  <div
                    className={`relative w-full border-b-2 border-[#161614] overflow-hidden ${
                      r.platform === "threads"
                        ? "min-h-[172px] sm:min-h-[180px] bg-[#FFFFFF]"
                        : "h-[172px] sm:h-[180px] bg-[#E6E1D6]"
                    }`}
                  >
                    {r.platform === "threads" ? (
                      <ThreadsPostCover
                        text={r.livePost?.caption || r.contentTitle}
                        thumbnailUrl={thumb}
                        format={r.format}
                        username={threadsUsername}
                        avatarUrl={threadsAvatarUrl}
                        timestamp={r.livePost?.timestamp}
                        recordedAt={r.recordedAt}
                        likes={r.likes}
                        comments={r.comments}
                        reposts={r.livePost?.reposts ?? r.shares}
                        compact
                        showActions
                      />
                    ) : thumb ? (
                      <img
                        src={thumb}
                        alt={r.contentTitle}
                        width={240}
                        height={180}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex flex-col items-center justify-center gap-1"
                        style={{ backgroundColor: PLATFORM_META[r.platform].soft }}
                      >
                        <StudioPlatformIcon platform={r.platform} size={24} />
                        <span className="text-[10px] font-black text-[#161614]">{r.format}</span>
                      </div>
                    )}
                    {r.platform !== "threads" && (
                      <span
                        className="absolute top-1.5 left-1.5 ts-tag text-[9px] py-0.5 px-1"
                        style={{ backgroundColor: PLATFORM_META[r.platform].bg }}
                      >
                        {PLATFORM_META[r.platform].short}
                      </span>
                    )}
                    {verdict && (
                      <span
                        className="absolute top-1.5 right-1.5 ts-tag text-[9px] py-0.5 px-1.5 font-black text-[#161614]"
                        style={{ backgroundColor: verdict.bg }}
                      >
                        {verdict.label}
                      </span>
                    )}
                    {funnelMeta && (
                      <span
                        className="absolute bottom-1.5 left-1.5 ts-tag text-[8.5px] py-0.5 px-1 font-bold text-[#161614]"
                        style={{ backgroundColor: funnelMeta.bg }}
                      >
                        {funnelMeta.label}
                      </span>
                    )}
                    {dur && (
                      <span className="absolute bottom-1.5 right-1.5 px-1 py-0.5 rounded-[2px] bg-[#161614]/85 text-[#F6F3EB] text-[8px] font-black tabular-nums">
                        {dur}
                      </span>
                    )}
                  </div>

                  {r.platform === "threads" ? (
                    <div className="p-2 space-y-1 bg-[#FBF9F4]">
                      <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold tabular-nums">
                        <span className="inline-flex items-center gap-0.5 text-[#0B4F19]">
                          <Eye size={10} aria-hidden="true" />
                          {fmt(r.views)} views
                        </span>
                        <span className="text-[9.5px] font-bold text-[#52524C]">
                          {r.engagementRate !== null ? `ER ${r.engagementRate}%` : r.format}
                        </span>
                      </div>
                      <p className="text-[9px] font-bold text-[#52524C] tabular-nums">
                        {r.recordedAt || "-"}
                      </p>
                    </div>
                  ) : (
                    <div className="p-2 space-y-1">
                      <p className="text-[11px] font-black text-[#161614] leading-snug line-clamp-2 min-h-[2.4em]">
                        {r.contentTitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-extrabold text-[#161614] tabular-nums">
                        <span className="inline-flex items-center gap-0.5 text-[#0B4F19]">
                          <Eye size={10} aria-hidden="true" />
                          {fmt(r.views)}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Heart size={10} className="text-[#B91C1C]" aria-hidden="true" />
                          {fmt(r.likes)}
                        </span>
                      </div>
                      <p className="text-[9px] font-bold text-[#52524C] tabular-nums">
                        {r.recordedAt || "-"}
                        {r.engagementRate !== null ? ` · ER ${r.engagementRate}%` : ""}
                      </p>
                    </div>
                  )}
                </button>

                <div className="border-t-2 border-[#161614]/15 bg-[#FBF9F4] p-1.5 flex items-center gap-1.5">
                  {r.isLiveOnly ? (
                    <button
                      type="button"
                      onClick={() => openCardDetail(r)}
                      className="ts-btn min-h-[36px] flex-1 bg-[#C8E6C3] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>Detail Live</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditRecord(r)}
                        className="ts-btn min-h-[36px] flex-1 bg-[#FFFFFF] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Edit2 size={11} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <HoldToConfirmButton
                        compact
                        label="Hapus"
                        icon={<Trash2 size={11} aria-hidden="true" />}
                        onConfirm={() => onDeleteRecord(r)}
                      />
                    </>
                  )}
                </div>
              </article>
            );
          })}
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
                <th className="p-3 text-right font-black text-[#F6F3EB]">Komen</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">ER</th>
                <th className="p-3 text-right font-black text-[#F6F3EB]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#161614]/15 bg-[#FFFFFF]">
              {filteredRecords.map((r) => {
                const thumb = r.livePost?.thumbnailUrl;
                return (
                  <tr key={r.id}>
                    <td className="p-2.5 font-extrabold text-[#161614]">
                      <div className="flex items-center gap-2">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={r.contentTitle}
                            width={28}
                            height={36}
                            loading="lazy"
                            className="h-9 w-7 object-cover border border-[#161614] rounded-[2px] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCardDetail(r)}
                              className="truncate max-w-[220px] min-h-[32px] hover:underline text-left cursor-pointer"
                            >
                              {r.contentTitle}
                            </button>
                            {r.publishedUrl && (
                              <a
                                href={r.publishedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Buka postingan ${r.contentTitle}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-[3px] border border-[#161614]/25 bg-[#F6F3EB] text-[#0B4F19] hover:bg-[#D4E8CE] shrink-0"
                              >
                                <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            )}
                          </div>
                          <p className="text-[10.5px] font-semibold text-[#52524C]">
                            {r.format} · {r.recordedAt || "-"}
                            {r.isLiveOnly ? " · Live" : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-2.5"><PlatformTag platform={r.platform} compact /></td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-[#161614]">{fmt(r.views)}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-[#161614]">{fmt(r.likes)}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-[#161614]">{fmt(r.comments)}</td>
                    <td className="p-2.5 text-right font-black tabular-nums text-[#161614]">
                      {r.engagementRate === null ? "-" : `${r.engagementRate}%`}
                    </td>
                    <td className="p-2.5 text-right">
                      {r.isLiveOnly ? (
                        <button
                          type="button"
                          onClick={() => openCardDetail(r)}
                          className="ts-btn min-h-[36px] px-3 bg-[#C8E6C3] text-[11px] cursor-pointer"
                        >
                          Detail
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditRecord(r)}
                            aria-label={`Edit ${r.contentTitle}`}
                            className="ts-btn h-9 w-9 bg-[#F6F3EB] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Edit2 size={13} aria-hidden="true" />
                          </button>
                          <HoldToConfirmButton
                            compact
                            label=""
                            ariaLabel={`Tahan hapus ${r.contentTitle}`}
                            icon={<Trash2 size={13} aria-hidden="true" />}
                            onConfirm={() => onDeleteRecord(r)}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};
