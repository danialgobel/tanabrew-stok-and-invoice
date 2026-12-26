import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { studioAuthFetch } from "@/lib/studioAuthFetch";
import { isDeveloperRole, isOwnerRole } from "@/lib/roleUtils";
import { sendTanabrewNotification, type TanabrewNotificationRole } from "@/lib/notificationSender";
import {
  buildDefaultAssignmentFromRoles,
  cleanupDuplicatePerformance,
  createContentVariant,
  createDefaultChecklist,
  createStudioCampaign,
  createStudioContent,
  createStudioIdea,
  deleteContentVariant,
  deleteStudioCampaign,
  deleteStudioContent,
  deleteStudioIdea,
  deleteStudioPerformance,
  loadStudioAiBrain,
  loadStudioCampaigns,
  loadStudioContents,
  loadStudioIdeas,
  loadStudioLogs,
  loadStudioMembers,
  loadStudioPerformance,
  loadStudioPostNotes,
  loadStudioRoles,
  loadStudioSettings,
  loadStudioVariants,
  normalizePerformanceUrl,
  resolveHandoffTargets,
  saveStudioAiBrain,
  saveStudioPerformance,
  saveStudioPostNote,
  saveStudioRoles,
  saveStudioSettings,
  updateContentVariant,
  updateStudioContent,
  updateStudioIdea,
  upsertStudioPerformanceById,
} from "@/lib/studioService";
import {
  DEFAULT_CONTENT_PILLARS,
  DEFAULT_STUDIO_AI_BRAIN,
  EMPTY_BRIEF,
  EMPTY_STUDIO_ROLES_CONFIG,
  PLATFORM_FORMATS,
  type ContentActivityLog,
  type ContentPerformance,
  type ContentPillar,
  type ContentStatus,
  type ContentVariant,
  type StudioAiBrainConfig,
  type StudioCampaign,
  type StudioContent,
  type StudioFunnel,
  type StudioIdea,
  type StudioMember,
  type StudioPlatform,
  type StudioPostNote,
  type StudioRolesConfig,
  type StudioSection,
  type StudioSettings as StudioSettingsType,
} from "@/types/studio";
import { StudioShell } from "@/components/studio/StudioShell";
import { StudioDashboard } from "@/components/studio/StudioDashboard";
import { StudioIdeaBank } from "@/components/studio/StudioIdeaBank";
import { ProductionWorkspace } from "@/components/studio/ProductionWorkspace";
import { StudioCalendar } from "@/components/studio/StudioCalendar";
import { StudioLibrary } from "@/components/studio/StudioLibrary";
import { StudioPerformance, type PerformanceAuditAction } from "@/components/studio/StudioPerformance";
import { StudioPerformanceModal } from "@/components/studio/StudioPerformanceModal";
import { StudioSettings } from "@/components/studio/StudioSettings";
import {
  StudioAiModal,
  type GeneratedIdeaResult,
  type StudioAiBrandContext,
} from "@/components/studio/StudioAiModal";
import { StudioPostDetailModal } from "@/components/studio/StudioPostDetailModal";
import { TabPillGlide } from "@/components/studio/StudioMotion";
import type { MetaLivePost, MetaLiveState } from "@/components/studio/StudioMetaLiveCard";

const DEFAULT_SETTINGS: StudioSettingsType = {
  id: "workspace",
  contentPillars: DEFAULT_CONTENT_PILLARS,
  metaIntegration: {
    status: "belum_terhubung",
    note: "Integrasi otomatis disiapkan untuk tahap berikutnya.",
  },
};

const SECTION_TITLES: Record<StudioSection, string> = {
  dashboard: "Beranda",
  content: "Konten",
  performance: "Performa & Arsip",
  settings: "Pengaturan",
};

const ContentPlanner = () => {
  const navigate = useNavigate();
  const { currentUser, userProfile } = useAuth();
  const { toast } = useToast();

  const actor = {
    uid: currentUser?.uid || "",
    name: userProfile?.name || currentUser?.displayName || currentUser?.email || "Tim Tanabrew",
  };

  const [section, setSection] = useState<StudioSection>("dashboard");
  const [contentSubTab, setContentSubTab] = useState<"ideas" | "calendar" | "workspace">("ideas");
  const [performanceSubTab, setPerformanceSubTab] = useState<"analytics" | "library">("analytics");
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  const [workspaceStatusFilter, setWorkspaceStatusFilter] = useState<"all" | ContentStatus>("all");
  const [workspaceQuickFilter, setWorkspaceQuickFilter] = useState<"all" | "overdue" | "unassigned">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [partialLoadWarning, setPartialLoadWarning] = useState("");

  const [settings, setSettings] = useState<StudioSettingsType>(DEFAULT_SETTINGS);
  const [rolesConfig, setRolesConfig] = useState<StudioRolesConfig>(EMPTY_STUDIO_ROLES_CONFIG);
  const [aiBrain, setAiBrain] = useState<StudioAiBrainConfig>(DEFAULT_STUDIO_AI_BRAIN);
  const [postNotes, setPostNotes] = useState<Record<string, StudioPostNote>>({});
  const [members, setMembers] = useState<StudioMember[]>([]);
  const [ideas, setIdeas] = useState<StudioIdea[]>([]);
  const [campaigns, setCampaigns] = useState<StudioCampaign[]>([]);
  const [contents, setContents] = useState<StudioContent[]>([]);
  const [variants, setVariants] = useState<ContentVariant[]>([]);
  const [logs, setLogs] = useState<ContentActivityLog[]>([]);
  const [performance, setPerformance] = useState<ContentPerformance[]>([]);

  const [aiModal, setAiModal] = useState<{
    open: boolean;
    mode: "idea" | "brief" | "caption";
    platform: StudioPlatform;
    topic: string;
    format?: string;
    targetContent?: StudioContent;
    targetVariant?: ContentVariant;
  }>({ open: false, mode: "idea", platform: "instagram", topic: "" });

  const [perfModal, setPerfModal] = useState<{
    open: boolean;
    editing: ContentPerformance | null;
  }>({ open: false, editing: null });

  const [metaLive, setMetaLive] = useState<MetaLiveState>({
    loading: true,
    connected: false,
    account: null,
    insightsAvailable: false,
    dailyInsights: [],
    posts: [],
  });
  const [threadsLive, setThreadsLive] = useState<MetaLiveState>({
    loading: true,
    connected: false,
    account: null,
    insightsAvailable: false,
    dailyInsights: [],
    posts: [],
  });
  const [tiktokLive, setTiktokLive] = useState<MetaLiveState>({
    loading: true,
    connected: false,
    authUrl: "",
    account: null,
    insightsAvailable: false,
    dailyInsights: [],
    posts: [],
  });
  const [metaPostLimit, setMetaPostLimit] = useState<12 | 24>(12);
  const [selectedMetaPost, setSelectedMetaPost] = useState<MetaLivePost | null>(null);
  const [syncProgress, setSyncProgress] = useState<number | null>(null);
  const [refreshingTokens, setRefreshingTokens] = useState(false);
  const exchangedTikTokCodeRef = useRef<string | null>(null);

  const META_SYNC_CACHE_TTL_MS = 3 * 60 * 1000;

  const applyMetaSyncPayload = useCallback((data: any, ok: boolean) => {
    if (ok && data?.connected) {
      setMetaLive({
        loading: false,
        connected: true,
        account: data.account || null,
        insightsAvailable: Boolean(data.insightsAvailable),
        tokenHealth: data.tokenHealth || null,
        dailyInsights: Array.isArray(data.dailyInsights) ? data.dailyInsights : [],
        posts: Array.isArray(data.posts) ? data.posts : [],
      });
    } else {
      setMetaLive({
        loading: false,
        connected: false,
        error: data?.error || data?.message,
        account: null,
        insightsAvailable: false,
        tokenHealth: data?.tokenHealth || null,
        dailyInsights: [],
        posts: [],
      });
    }

    const th = data?.threads;
    if (ok && th?.connected) {
      setThreadsLive({
        loading: false,
        connected: true,
        account: th.account || null,
        insightsAvailable: Boolean(th.insightsAvailable),
        tokenHealth: th.tokenHealth || null,
        dailyInsights: Array.isArray(th.dailyInsights) ? th.dailyInsights : [],
        posts: Array.isArray(th.posts) ? th.posts : [],
      });
    } else {
      setThreadsLive({
        loading: false,
        connected: false,
        error: th?.error,
        account: null,
        insightsAvailable: false,
        tokenHealth: th?.tokenHealth || null,
        dailyInsights: [],
        posts: [],
      });
    }

    const tt = data?.tiktok;
    if (ok && tt?.connected) {
      setTiktokLive({
        loading: false,
        connected: true,
        authUrl: typeof tt.authUrl === "string" ? tt.authUrl : "",
        account: tt.account || null,
        insightsAvailable: Boolean(tt.insightsAvailable),
        tokenHealth: tt.tokenHealth || null,
        dailyInsights: Array.isArray(tt.dailyInsights) ? tt.dailyInsights : [],
        posts: Array.isArray(tt.posts) ? tt.posts : [],
      });
    } else {
      setTiktokLive({
        loading: false,
        connected: false,
        authUrl: typeof tt?.authUrl === "string" ? tt.authUrl : "",
        error: tt?.error,
        account: null,
        insightsAvailable: false,
        tokenHealth: tt?.tokenHealth || null,
        dailyInsights: [],
        posts: [],
      });
    }
  }, []);

  const fetchMetaLive = useCallback(async (limitOverride?: 12 | 24, forceRefresh = false) => {
    const targetLimit = limitOverride ?? metaPostLimit;
    const cacheKey = `tanabrew_studio_meta_sync_${targetLimit}`;

    if (!forceRefresh && typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { savedAt: number; payload: any };
          if (parsed?.payload && Date.now() - parsed.savedAt < META_SYNC_CACHE_TTL_MS) {
            applyMetaSyncPayload(parsed.payload, true);
            return;
          }
        }
      } catch {
        // Abaikan cache rusak
      }
    }

    setMetaLive((prev) => ({ ...prev, loading: true, error: undefined }));
    setThreadsLive((prev) => ({ ...prev, loading: true, error: undefined }));
    setTiktokLive((prev) => ({ ...prev, loading: true, error: undefined }));
    try {
      const res = await studioAuthFetch(`/api/meta-sync?limit=${targetLimit}`);
      const data = await res.json().catch(() => ({}));
      applyMetaSyncPayload(data, res.ok);
      if (res.ok && typeof window !== "undefined") {
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), payload: data }));
        } catch {
          // Abaikan jika sessionStorage penuh
        }
      }
    } catch {
      const networkError =
        "Gagal menghubungi server sinkronisasi. Periksa koneksi internet lalu coba lagi.";
      setMetaLive({
        loading: false,
        connected: false,
        error: networkError,
        account: null,
        insightsAvailable: false,
        dailyInsights: [],
        posts: [],
      });
      setThreadsLive({
        loading: false,
        connected: false,
        error: networkError,
        account: null,
        insightsAvailable: false,
        dailyInsights: [],
        posts: [],
      });
      setTiktokLive((prev) => ({
        loading: false,
        connected: false,
        authUrl: prev.authUrl || "",
        error: networkError,
        account: null,
        insightsAvailable: false,
        dailyInsights: [],
        posts: [],
      }));
    }
  }, [metaPostLimit]);

  const notify = useCallback(
    (title: string, description?: string) => {
      toast({ title, description });
    },
    [toast]
  );

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setPartialLoadWarning("");
    try {
      const [sRes, rRes, brainRes, notesRes] = await Promise.all([
        loadStudioSettings(),
        loadStudioRoles().catch(() => EMPTY_STUDIO_ROLES_CONFIG),
        loadStudioAiBrain().catch(() => DEFAULT_STUDIO_AI_BRAIN),
        loadStudioPostNotes().catch(() => ({})),
      ]);
      setSettings(sRes);
      setRolesConfig(rRes);
      setAiBrain(brainRes);
      setPostNotes(notesRes);

      const loaders = [
        { name: "Tim", run: loadStudioMembers, optional: true },
        { name: "Bank Ide", run: loadStudioIdeas, optional: false },
        { name: "Kampanye", run: loadStudioCampaigns, optional: false },
        { name: "Produksi", run: loadStudioContents, optional: false },
        { name: "Variasi Platform", run: loadStudioVariants, optional: false },
        { name: "Aktivitas", run: loadStudioLogs, optional: false },
        { name: "Performa", run: loadStudioPerformance, optional: false },
      ] as const;

      const settled = await Promise.allSettled(loaders.map((item) => item.run()));
      const failedNames: string[] = [];

      const pick = <T,>(idx: number, fallback: T): T => {
        const res = settled[idx];
        if (res.status === "fulfilled") return res.value as T;
        if (!loaders[idx].optional) failedNames.push(loaders[idx].name);
        return fallback;
      };

      const rawMembers = pick<StudioMember[]>(0, []).filter(
        (m) => String(m.role || "").toLowerCase() !== "pending"
      );
      const roleFallbackMembers: StudioMember[] = Object.entries(rRes.roleAssignments || {}).map(
        ([uid, entry]) => ({
          uid,
          name: entry.name || "Anggota",
          email: "",
          role: "staff",
        })
      );
      const mergedMemberMap = new Map<string, StudioMember>();
      roleFallbackMembers.forEach((m) => mergedMemberMap.set(m.uid, m));
      rawMembers.forEach((m) => mergedMemberMap.set(m.uid, m));
      setMembers(Array.from(mergedMemberMap.values()));

      setIdeas(pick<StudioIdea[]>(1, []));
      setCampaigns(pick<StudioCampaign[]>(2, []));
      const loadedContents = pick<StudioContent[]>(3, []);
      setContents(loadedContents);
      setVariants(pick<ContentVariant[]>(4, []));
      setLogs(pick<ContentActivityLog[]>(5, []));
      setPerformance(pick<ContentPerformance[]>(6, []));

      // Deep-link dari notifikasi push (?content=<id>) langsung membuka kartu kontennya
      const deepContentId = new URLSearchParams(window.location.search).get("content");
      if (deepContentId && loadedContents.some((c) => c.id === deepContentId)) {
        setSelectedContentId(deepContentId);
        setContentSubTab("workspace");
        setSection("content");
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      const requiredCount = loaders.filter((l) => !l.optional).length;
      if (failedNames.length === requiredCount) {
        setLoadError(
          "Gagal memuat seluruh koleksi Tanabrew Studio dari Firestore. Periksa koneksi atau aturan akses akun."
        );
      } else if (failedNames.length > 0) {
        setPartialLoadWarning(
          `Sebagian data gagal dimuat (${failedNames.join(", ")}). Coba muat ulang agar data lengkap.`
        );
      }
    } catch (err) {
      console.error("[TanabrewStudio] Gagal memuat data:", err);
      setLoadError(
        "Gagal memuat data dari Firestore. Pastikan aturan keamanan (Security Rules) untuk koleksi studio_* sudah diizinkan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
    void fetchMetaLive();
  }, [fetchAll, fetchMetaLive]);

  // Tukar kode OAuth TikTok otomatis saat diarahkan kembali ke /content-planner?tiktok_code=...
  useEffect(() => {
    if (!currentUser?.uid) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("tiktok_code");
    if (!code || exchangedTikTokCodeRef.current === code) return;
    exchangedTikTokCodeRef.current = code;

    window.history.replaceState({}, document.title, window.location.pathname);

    void (async () => {
      try {
        notify("Menghubungkan TikTok...", "Menyimpan token akses secara aman di server.");
        const res = await studioAuthFetch("/api/meta-sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "tiktok-exchange",
            code,
            redirectUri: "https://tanabrew-stok-and-invoice.vercel.app/",
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
          notify(
            "Gagal menghubungkan TikTok",
            data?.error || "Kode otorisasi mungkin kedaluwarsa. Coba klik Hubungkan TikTok lagi."
          );
          return;
        }
        notify("TikTok berhasil dihubungkan!", "Data @tanabrew.tm sedang dimuat otomatis.");
        await fetchMetaLive();
      } catch {
        notify("Gagal menghubungkan TikTok", "Periksa koneksi internet lalu coba lagi.");
      }
    })();
  }, [currentUser?.uid, fetchMetaLive, notify]);

  const refreshLogs = async () => {
    const nextLogs = await loadStudioLogs().catch(() => logs);
    setLogs(nextLogs);
  };

  // === IDEA HANDLERS ===
  const handleCreateIdea = async (data: Omit<StudioIdea, "id" | "createdAt" | "updatedAt">) => {
    try {
      await createStudioIdea(data, actor);
      const next = await loadStudioIdeas();
      setIdeas(next);
      await refreshLogs();
      notify("Ide tersimpan");
    } catch (err) {
      notify("Gagal menyimpan ide", err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateIdea = async (id: string, patch: Partial<StudioIdea>) => {
    try {
      await updateStudioIdea(id, patch, actor);
      const next = await loadStudioIdeas();
      setIdeas(next);
      notify("Ide diperbarui");
    } catch (err) {
      notify("Gagal memperbarui ide", err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteIdea = async (idea: StudioIdea) => {
    try {
      await deleteStudioIdea(idea.id, idea.title, actor);
      setIdeas((prev) => prev.filter((i) => i.id !== idea.id));
      await refreshLogs();
      notify("Ide dihapus");
    } catch (err) {
      notify("Gagal menghapus ide", err instanceof Error ? err.message : undefined);
    }
  };

  const handleDuplicateIdea = async (idea: StudioIdea) => {
    const { id: _id, createdAt: _c, updatedAt: _u, convertedContentId: _cc, ...rest } = idea;
    await handleCreateIdea({
      ...rest,
      title: `${idea.title} (Salinan)`,
      status: "Baru",
      proposedByUid: actor.uid,
      proposedByName: actor.name,
      createdBy: actor.name,
      updatedBy: actor.name,
    });
  };

  const dispatchStudioHandoff = useCallback(
    (
      content: Pick<StudioContent, "id" | "title" | "assignment" | "status">,
      nextStatus?: ContentStatus,
      eventType: "status" | "comment" = "status"
    ) => {
      if (!currentUser) return;
      const resolved = resolveHandoffTargets({
        content,
        nextStatus,
        eventType,
        rolesConfig,
        actorUid: actor.uid,
        actorName: actor.name,
      });
      if (resolved.targetUids.length === 0) return;

      const actorRole: TanabrewNotificationRole = isDeveloperRole(
        userProfile?.role,
        currentUser.email
      )
        ? "webdev"
        : isOwnerRole(userProfile?.role, currentUser.email)
          ? "owner"
          : userProfile?.role === "admin"
            ? "admin"
            : "staff";

      void sendTanabrewNotification(
        {
          type: "STUDIO_WORKFLOW",
          actorName: actor.name,
          actorRole,
          title: resolved.title,
          message: resolved.message,
          targetUids: resolved.targetUids,
          contentId: content.id,
        },
        currentUser
      )
        .then(() => {
          notify(`Notif dikirim ke ${resolved.targetLabel}`);
        })
        .catch((err) => {
          console.warn("[TanabrewStudio] Notif estafet dilewati:", err);
        });
    },
    [currentUser, rolesConfig, actor.uid, actor.name, userProfile?.role, notify]
  );

  const handleConvertIdea = async (idea: StudioIdea, presetDate = "") => {
    try {
      const defaultAssignment = buildDefaultAssignmentFromRoles(rolesConfig);
      const nextStatus: ContentStatus = presetDate ? "Terjadwal" : "Ide";
      const contentId = await createStudioContent(
        {
          title: idea.title,
          description: idea.description,
          campaignId: "",
          campaignName: "",
          pillarId: idea.pillarId,
          pillarName: idea.pillarName,
          ...(idea.funnel ? { funnel: idea.funnel } : {}),
          objective: "",
          targetAudience: "",
          priority: idea.priority,
          status: nextStatus,
          productionDeadline: presetDate,
          thumbnailUrl: idea.referenceImageUrl || "",
          sourceIdeaId: idea.id,
          brief: {
            ...EMPTY_BRIEF,
            mainIdea: idea.mainIdea || idea.description,
            referenceLinks: idea.referenceLinks || [],
          },
          assignment: defaultAssignment,
          checklist: createDefaultChecklist(),
          createdByUid: actor.uid,
          createdByName: actor.name,
          createdBy: actor.name,
          updatedBy: actor.name,
        },
        actor
      );

      // Buat variasi platform otomatis sesuai pilihan platform & format di ide
      const targetPlatforms: StudioPlatform[] =
        idea.platforms && idea.platforms.length > 0 ? idea.platforms : ["instagram"];
      for (const plat of targetPlatforms) {
        await createContentVariant(
          {
            contentId,
            contentTitle: idea.title,
            platform: plat,
            format: idea.formats[0] || PLATFORM_FORMATS[plat][0],
            caption: "",
            hashtags: "",
            cta: "",
            relatedLink: "",
            publishNotes: "",
            finalAssetLink: "",
            publishingDate: presetDate,
            publishingTime: "",
            status: nextStatus,
            publishedUrl: "",
            createdBy: actor.name,
            updatedBy: actor.name,
          },
          actor
        );
      }

      await updateStudioIdea(idea.id, { status: "Direncanakan", convertedContentId: contentId }, actor);

      const [nIdeas, nContents, nVars] = await Promise.all([
        loadStudioIdeas(),
        loadStudioContents(),
        loadStudioVariants(),
      ]);
      setIdeas(nIdeas);
      setContents(nContents);
      setVariants(nVars);
      await refreshLogs();
      dispatchStudioHandoff(
        { id: contentId, title: idea.title, assignment: defaultAssignment, status: nextStatus },
        nextStatus,
        "status"
      );
      if (presetDate) {
        notify("Ide dijadwalkan di Kalender", `"${idea.title}" masuk jadwal ${presetDate} & Ruang Produksi.`);
      } else {
        setSelectedContentId(contentId);
        setContentSubTab("workspace");
        setSection("content");
        notify("Ide dipindahkan ke Ruang Produksi");
      }
    } catch (err) {
      notify("Gagal mengonversi ide", err instanceof Error ? err.message : undefined);
    }
  };

  // === CONTENT HANDLERS ===
  const handleCreateContent = async (title: string, presetDeadline = "") => {
    try {
      const defaultAssignment = buildDefaultAssignmentFromRoles(rolesConfig);
      const id = await createStudioContent(
        {
          title,
          description: "",
          campaignId: "",
          campaignName: "",
          pillarId: settings.contentPillars[0]?.id || "",
          pillarName: settings.contentPillars[0]?.name || "",
          objective: "",
          targetAudience: "",
          priority: "Sedang",
          status: presetDeadline ? "Terjadwal" : "Ide",
          productionDeadline: presetDeadline,
          brief: { ...EMPTY_BRIEF },
          assignment: defaultAssignment,
          checklist: createDefaultChecklist(),
          createdByUid: actor.uid,
          createdByName: actor.name,
          createdBy: actor.name,
          updatedBy: actor.name,
        },
        actor
      );
      const next = await loadStudioContents();
      setContents(next);
      await refreshLogs();
      setSelectedContentId(id);
      setContentSubTab("workspace");
      setSection("content");
      notify("Konten baru dibuat");
    } catch (err) {
      notify("Gagal membuat konten", err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateContent = async (
    id: string,
    title: string,
    patch: Partial<StudioContent>,
    logAction?: string,
    logDetail?: string
  ) => {
    try {
      const existing = contents.find((c) => c.id === id);
      const effectivePatch: Partial<StudioContent> = { ...patch };

      // Saat status diubah ke Tayang, otomatis selesaikan semua checklist (100%)
      if (
        patch.status === "Tayang" &&
        existing &&
        existing.checklist.some((item) => !item.done)
      ) {
        effectivePatch.checklist = existing.checklist.map((item) => ({ ...item, done: true }));
      }

      await updateStudioContent(id, title, effectivePatch, actor, logAction, logDetail);

      // Sinkron ke variasi platform: jika baru 1 platform atau belum ada satupun yang Tayang, ikut tandai Tayang
      if (patch.status === "Tayang") {
        const contentVars = variants.filter((v) => v.contentId === id);
        const anyPosted = contentVars.some(
          (v) => v.status === "Tayang" || Boolean(v.publishedUrl?.trim())
        );
        if (contentVars.length === 1 || (contentVars.length > 1 && !anyPosted)) {
          await Promise.all(
            contentVars
              .filter((v) => v.status !== "Tayang")
              .map((v) => updateContentVariant(v.id, { status: "Tayang" }, actor))
          );
          const refreshedVars = await loadStudioVariants();
          setVariants(refreshedVars);
        }
      }

      const next = await loadStudioContents();
      setContents(next);
      if (logAction) await refreshLogs();
      if (logAction) notify("Perubahan tersimpan");

      // Kirim notifikasi push estafet jika status berubah ke tahap baru
      if (patch.status && existing && patch.status !== existing.status) {
        const updated = next.find((c) => c.id === id) || { ...existing, ...effectivePatch };
        dispatchStudioHandoff(updated, patch.status, "status");
      }
    } catch (err) {
      notify("Gagal menyimpan perubahan", err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteContent = async (content: StudioContent) => {
    try {
      // Hapus juga semua variasi platform miliknya di Firestore agar tidak jadi data hantu di Kalender
      const orphanVars = variants.filter((v) => v.contentId === content.id);
      await Promise.all(
        orphanVars.map((v) =>
          deleteContentVariant(
            v.id,
            v.contentId,
            v.contentTitle,
            `${v.platform} (${v.format})`,
            actor
          ).catch(() => {})
        )
      );

      await deleteStudioContent(content.id, content.title, actor);

      // Jika berasal dari Bank Ide, buka kunci ide asalnya agar bisa dipakai lagi
      if (content.sourceIdeaId) {
        await updateStudioIdea(
          content.sourceIdeaId,
          { status: "Pilihan", convertedContentId: "" },
          actor
        ).catch(() => {});
        const refreshedIdeas = await loadStudioIdeas();
        setIdeas(refreshedIdeas);
      }

      setContents((prev) => prev.filter((c) => c.id !== content.id));
      setVariants((prev) => prev.filter((v) => v.contentId !== content.id));
      setSelectedContentId(null);
      await refreshLogs();
      notify("Konten dihapus");
    } catch (err) {
      notify("Gagal menghapus konten", err instanceof Error ? err.message : undefined);
    }
  };

  // === VARIANT HANDLERS ===
  const handleAddVariant = async (data: Omit<ContentVariant, "id" | "createdAt" | "updatedAt">) => {
    try {
      await createContentVariant(data, actor);
      const next = await loadStudioVariants();
      setVariants(next);
      await refreshLogs();
      notify("Variasi platform ditambahkan");
    } catch (err) {
      notify("Gagal menambah variasi", err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateVariant = async (
    id: string,
    patch: Partial<ContentVariant>,
    logAction?: string,
    logDetail?: string
  ) => {
    try {
      await updateContentVariant(id, patch, actor, logAction, logDetail);
      const next = await loadStudioVariants();
      setVariants(next);

      // Sinkron balik ke konten utama: jika SEMUA platform target sudah Tayang, otomatis naikkan konten ke Tayang (checklist 100%)
      const updatedVar = next.find((v) => v.id === id);
      const parentId = patch.contentId || updatedVar?.contentId;
      if (parentId && (patch.status === "Tayang" || Boolean(patch.publishedUrl?.trim()))) {
        const siblingVars = next.filter((v) => v.contentId === parentId);
        const allPosted =
          siblingVars.length > 0 &&
          siblingVars.every((v) => v.status === "Tayang" || Boolean(v.publishedUrl?.trim()));
        const parentContent = contents.find((c) => c.id === parentId);
        if (allPosted && parentContent && parentContent.status !== "Tayang") {
          const doneChecklist = parentContent.checklist.map((item) => ({ ...item, done: true }));
          await updateStudioContent(
            parentContent.id,
            parentContent.title,
            { status: "Tayang", checklist: doneChecklist },
            actor,
            "Konten otomatis Tayang",
            "Semua platform target sudah ditandai tayang."
          );
          const refreshedContents = await loadStudioContents();
          setContents(refreshedContents);
          if (logAction) await refreshLogs();
          notify("Semua platform sudah tayang", "Status konten utama & checklist otomatis selesai 100%.");
          return;
        }
      }

      if (logAction) await refreshLogs();
      notify("Variasi platform tersimpan");
    } catch (err) {
      notify("Gagal menyimpan variasi", err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteVariant = async (variant: ContentVariant) => {
    try {
      await deleteContentVariant(
        variant.id,
        variant.contentId,
        variant.contentTitle,
        `${variant.platform} (${variant.format})`,
        actor
      );
      setVariants((prev) => prev.filter((v) => v.id !== variant.id));
      await refreshLogs();
      notify("Variasi platform dihapus");
    } catch (err) {
      notify("Gagal menghapus variasi", err instanceof Error ? err.message : undefined);
    }
  };

  // === CAMPAIGN & SETTINGS HANDLERS ===
  const handleSavePillars = async (nextPillars: ContentPillar[]) => {
    try {
      await saveStudioSettings(
        { contentPillars: nextPillars, metaIntegration: settings.metaIntegration },
        actor.name
      );
      setSettings((prev) => ({ ...prev, contentPillars: nextPillars }));
      notify("Daftar kategori diperbarui");
    } catch (err) {
      notify("Gagal menyimpan kategori", err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveRoles = async (
    nextConfig: Pick<StudioRolesConfig, "roleAssignments" | "notifyEnabled">
  ) => {
    try {
      await saveStudioRoles(nextConfig, actor.name);
      const refreshed = await loadStudioRoles();
      setRolesConfig(refreshed);
      notify(
        "Role tim Studio tersimpan",
        nextConfig.notifyEnabled
          ? "Notifikasi estafet otomatis aktif untuk peran terpilih."
          : "Role diperbarui (notifikasi estafet sedang OFF)."
      );
    } catch (err) {
      notify("Gagal menyimpan role Studio", err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateCampaign = async (
    data: Omit<StudioCampaign, "id" | "createdAt" | "updatedAt">
  ) => {
    try {
      await createStudioCampaign(data, actor);
      const next = await loadStudioCampaigns();
      setCampaigns(next);
      await refreshLogs();
      notify("Kampanye dibuat");
    } catch (err) {
      notify("Gagal membuat kampanye", err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteCampaign = async (camp: StudioCampaign) => {
    try {
      await deleteStudioCampaign(camp.id, camp.name, actor);
      setCampaigns((prev) => prev.filter((c) => c.id !== camp.id));
      await refreshLogs();
      notify("Kampanye dihapus");
    } catch (err) {
      notify("Gagal menghapus kampanye", err instanceof Error ? err.message : undefined);
    }
  };

  // === PERFORMANCE HANDLERS ===
  const handleSavePerformance = async (
    data: Omit<ContentPerformance, "id" | "createdAt" | "updatedAt" | "engagementRate">,
    existingId?: string
  ) => {
    try {
      await saveStudioPerformance(data, actor, existingId);
      const next = await loadStudioPerformance();
      setPerformance(next);
      await refreshLogs();
      notify(existingId ? "Catatan performa diperbarui" : "Catatan postingan tersimpan");
    } catch (err) {
      notify("Gagal menyimpan performa", err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeletePerformance = async (record: ContentPerformance) => {
    try {
      await deleteStudioPerformance(record.id, record.contentTitle, actor);
      setPerformance((prev) => prev.filter((r) => r.id !== record.id));
      await refreshLogs();
      notify("Catatan performa dihapus");
    } catch (err) {
      notify("Gagal menghapus performa", err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveMetaPost = async (post: MetaLivePost) => {
    const plat = post.platform || "instagram";
    const prefix = plat === "threads" ? "th" : plat === "tiktok" ? "tt" : "ig";
    const defaultContentId =
      plat === "threads" ? "meta-threads" : plat === "tiktok" ? "tiktok-live" : "meta-ig";
    const freshRecords = await loadStudioPerformance().catch(() => performance);
    const targetId = `${prefix}_${post.id}`;
    const postUrlKey = normalizePerformanceUrl(post.permalink);
    const existing = freshRecords.find(
      (r) =>
        r.id === targetId ||
        (postUrlKey && normalizePerformanceUrl(r.publishedUrl) === postUrlKey) ||
        r.variantId === `${prefix}-${post.id}`
    );
    try {
      await upsertStudioPerformanceById(
        targetId,
        {
          variantId: `${prefix}-${post.id}`,
          contentId: existing?.contentId || defaultContentId,
          contentTitle: post.title,
          platform: plat,
          format: post.format,
          pillarId: existing?.pillarId || "",
          pillarName: existing?.pillarName || "",
          campaignId: existing?.campaignId || "",
          campaignName: existing?.campaignName || "",
          views: post.views || existing?.views || 0,
          reach: post.reach || post.views || existing?.reach || 0,
          likes: post.likes,
          comments: post.comments,
          shares: post.shares || existing?.shares || 0,
          saves: post.saves || existing?.saves || 0,
          publishedUrl: post.permalink,
          recordedAt: post.recordedAt,
          createdBy: existing?.createdBy || actor.name,
          updatedBy: actor.name,
        },
        actor
      );
      const afterUpsert = await loadStudioPerformance();
      await cleanupDuplicatePerformance(afterUpsert, actor, true);
      const next = await loadStudioPerformance();
      setPerformance(next);
      await refreshLogs();
      notify(
        plat === "threads"
          ? "Data utas Threads tersimpan"
          : plat === "tiktok"
            ? "Data video TikTok tersimpan"
            : "Data postingan IG tersimpan"
      );
    } catch (err) {
      notify("Gagal menyimpan performa", err instanceof Error ? err.message : undefined);
    }
  };

  const handleSyncAllMetaPosts = async () => {
    const allLivePosts: MetaLivePost[] = [
      ...metaLive.posts.map((p) => ({ ...p, platform: "instagram" as const })),
      ...threadsLive.posts.map((p) => ({ ...p, platform: "threads" as const })),
      ...tiktokLive.posts.map((p) => ({ ...p, platform: "tiktok" as const })),
    ];
    if (!allLivePosts.length || syncProgress !== null) return;
    setSyncProgress(5);
    try {
      const freshRecords = await loadStudioPerformance();
      const total = allLivePosts.length;
      for (let i = 0; i < total; i++) {
        const post = allLivePosts[i];
        const plat = post.platform || "instagram";
        const prefix = plat === "threads" ? "th" : plat === "tiktok" ? "tt" : "ig";
        const defaultContentId =
          plat === "threads" ? "meta-threads" : plat === "tiktok" ? "tiktok-live" : "meta-ig";
        const targetId = `${prefix}_${post.id}`;
        const postUrlKey = normalizePerformanceUrl(post.permalink);
        const existing = freshRecords.find(
          (r) =>
            r.id === targetId ||
            (postUrlKey && normalizePerformanceUrl(r.publishedUrl) === postUrlKey) ||
            r.variantId === `${prefix}-${post.id}`
        );
        await upsertStudioPerformanceById(
          targetId,
          {
            variantId: `${prefix}-${post.id}`,
            contentId: existing?.contentId || defaultContentId,
            contentTitle: post.title,
            platform: plat,
            format: post.format,
            pillarId: existing?.pillarId || "",
            pillarName: existing?.pillarName || "",
            campaignId: existing?.campaignId || "",
            campaignName: existing?.campaignName || "",
            views: post.views || existing?.views || 0,
            reach: post.reach || post.views || existing?.reach || 0,
            likes: post.likes,
            comments: post.comments,
            shares: post.shares || existing?.shares || 0,
            saves: post.saves || existing?.saves || 0,
            publishedUrl: post.permalink,
            recordedAt: post.recordedAt,
            createdBy: existing?.createdBy || actor.name,
            updatedBy: actor.name,
          },
          actor
        );
        setSyncProgress(Math.round(((i + 1) / total) * 90));
      }
      const afterUpsert = await loadStudioPerformance();
      const removed = await cleanupDuplicatePerformance(afterUpsert, actor, true);
      setSyncProgress(100);
      const next = await loadStudioPerformance();
      setPerformance(next);
      await refreshLogs();
      notify(
        removed > 0
          ? `${total} postingan live tersinkron (${removed} duplikat dibersihkan)`
          : `${total} postingan live tersinkron tanpa duplikat`
      );
    } catch (err) {
      notify("Gagal menyinkronkan postingan live", err instanceof Error ? err.message : undefined);
    } finally {
      window.setTimeout(() => setSyncProgress(null), 650);
    }
  };

  const handleRefreshTokens = async () => {
    setRefreshingTokens(true);
    try {
      const res = await studioAuthFetch("/api/meta-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh-tokens", force: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      const igStatus = json.tokens?.instagram?.status || "-";
      const thStatus = json.tokens?.threads?.status || "-";
      const ttStatus = json.tokens?.tiktok?.status || "-";
      notify(
        "Status token diperbarui",
        `IG: ${igStatus} · Threads: ${thStatus} · TikTok: ${ttStatus}`
      );
      await fetchMetaLive();
    } catch (err) {
      notify(
        "Gagal mengecek token",
        err instanceof Error ? err.message : "Terjadi kendala saat menghubungi server."
      );
    } finally {
      setRefreshingTokens(false);
    }
  };

  const handleCleanupDuplicates = async () => {
    try {
      const removed = await cleanupDuplicatePerformance(performance, actor);
      const next = await loadStudioPerformance();
      setPerformance(next);
      await refreshLogs();
      notify(
        removed > 0
          ? `${removed} data duplikat dibersihkan`
          : "Tidak ada data duplikat yang ditemukan"
      );
    } catch (err) {
      notify("Gagal membersihkan duplikat", err instanceof Error ? err.message : undefined);
    }
  };

  const openContent = (id: string) => {
    setSelectedContentId(id);
    setContentSubTab("workspace");
    setSection("content");
  };

  const aiBrandContext = useMemo<StudioAiBrandContext>(() => {
    const pickTop = (posts: MetaLivePost[]) =>
      [...posts]
        .sort((a, b) => b.views - a.views || b.likes - a.likes)
        .slice(0, 3)
        .map((p) => ({
          format: p.format || "Post",
          snippet: (p.caption || p.title || "").slice(0, 110),
          views: p.views,
          likes: p.likes,
        }));

    const recentTitles = [
      ...ideas.slice(0, 5).map((i) => i.title),
      ...contents.slice(0, 5).map((c) => c.title),
    ]
      .filter(Boolean)
      .slice(0, 8);

    const activeCampaigns = campaigns
      .filter((c) => c.status === "Berjalan")
      .map((c) => c.name)
      .slice(0, 3);

    const winningLearnings = Object.values(postNotes)
      .map((n) => n.learningNote?.trim())
      .filter(Boolean)
      .slice(0, 5);

    return {
      topPostsByPlatform: {
        instagram: pickTop(metaLive.posts),
        threads: pickTop(threadsLive.posts),
        tiktok: pickTop(tiktokLive.posts),
      },
      recentTitles,
      activeCampaigns,
      aiBrain,
      winningLearnings,
    };
  }, [metaLive.posts, threadsLive.posts, tiktokLive.posts, ideas, contents, campaigns, aiBrain, postNotes]);

  const handleSaveAiBrain = async (
    config: Omit<StudioAiBrainConfig, "updatedAt" | "updatedBy">
  ) => {
    try {
      await saveStudioAiBrain(config, actor.name);
      setAiBrain({ ...config, updatedBy: actor.name });
      notify("Otak Brand & AI tersimpan", "Semua fitur AI kini langsung mengikuti panduan terbaru.");
    } catch (err) {
      notify("Gagal menyimpan Otak Brand & AI", err instanceof Error ? err.message : undefined);
    }
  };

  const handleSavePostNote = async (
    noteKey: string,
    payload: {
      platform: StudioPlatform;
      funnelOverride?: StudioFunnel | "";
      learningNote: string;
    }
  ) => {
    try {
      await saveStudioPostNote(noteKey, payload, actor.name);
      setPostNotes((prev) => ({
        ...prev,
        [noteKey]: {
          id: noteKey,
          platform: payload.platform,
          funnelOverride: payload.funnelOverride || "",
          learningNote: payload.learningNote,
          updatedBy: actor.name,
        },
      }));
      notify("Catatan postingan tersimpan", "Meteran mingguan & konteks Audit AI ikut diperbarui.");
    } catch (err) {
      notify("Gagal menyimpan catatan", err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateSequelIdea = async (post: MetaLivePost, funnel: StudioFunnel) => {
    const plat = post.platform || "instagram";
    await handleCreateIdea({
      title: `Sekuel: ${post.title.slice(0, 64)}`,
      description: `Duplikasi pola postingan Unggulan (${post.views} views, ${post.likes} likes).`,
      mainIdea: `Referensi postingan menang:\n${post.caption || post.title}`,
      pillarId: settings.contentPillars[0]?.id || "",
      pillarName: settings.contentPillars[0]?.name || "Umum",
      funnel,
      referenceLinks: post.permalink ? [post.permalink] : [],
      platforms: [plat],
      formats: [post.format || PLATFORM_FORMATS[plat][0]],
      priority: "Tinggi",
      proposedByUid: actor.uid,
      proposedByName: actor.name,
      status: "Pilihan",
      createdBy: actor.name,
      updatedBy: actor.name,
    });
    setSelectedMetaPost(null);
    setSection("content");
    setContentSubTab("ideas");
  };

  const handleApplyAiIdea = async (idea: GeneratedIdeaResult, platform: StudioPlatform) => {
    const chosenFormat = idea.format || PLATFORM_FORMATS[platform][0];
    const mainIdeaText = idea.executionGuide
      ? `[Panduan ${chosenFormat}] ${idea.executionGuide}\n\n${idea.caption}`
      : idea.caption;
    await handleCreateIdea({
      title: idea.title,
      description: idea.whyFormat || idea.caption,
      mainIdea: mainIdeaText,
      pillarId: settings.contentPillars[0]?.id || "",
      pillarName: settings.contentPillars[0]?.name || "Umum",
      funnel: idea.funnel,
      referenceLinks: [],
      platforms: [platform],
      formats: [chosenFormat],
      priority: "Sedang",
      proposedByUid: actor.uid,
      proposedByName: actor.name,
      status: "Baru",
      createdBy: actor.name,
      updatedBy: actor.name,
    });
  };

  const handleSaveAuditIdea = async (act: PerformanceAuditAction) => {
    await handleCreateIdea({
      title: act.title,
      description: `Rekomendasi Audit AI: ${act.reason}`,
      mainIdea: `[Panduan ${act.format}] ${act.executionGuide}`,
      pillarId: settings.contentPillars[0]?.id || "",
      pillarName: settings.contentPillars[0]?.name || "Umum",
      referenceLinks: [],
      platforms: [act.platform],
      formats: [act.format || PLATFORM_FORMATS[act.platform][0]],
      priority: "Tinggi",
      proposedByUid: actor.uid,
      proposedByName: actor.name,
      status: "Pilihan",
      createdBy: actor.name,
      updatedBy: actor.name,
    });
  };

  const headerActions =
    section === "dashboard" ? (
      <>
        <button
          type="button"
          onClick={() => setPerfModal({ open: true, editing: null })}
          className="ts-btn min-h-[44px] px-3.5 bg-[#F6D658] text-[#161614] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>Catat Postingan</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectedContentId(null);
            setWorkspaceStatusFilter("all");
            setWorkspaceQuickFilter("all");
            setContentSubTab("workspace");
            setSection("content");
          }}
          className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>Buat Brief</span>
        </button>
      </>
    ) : undefined;

  return (
    <StudioShell
      activeSection={section}
      onSelectSection={(sec) => {
        setSection(sec);
        if (sec !== "content") {
          setSelectedContentId(null);
          setWorkspaceStatusFilter("all");
          setWorkspaceQuickFilter("all");
        }
      }}
      onBackToTools={() => navigate("/tools")}
      title={SECTION_TITLES[section]}
      headerActions={headerActions}
    >
      {loading ? (
        <div className="ts-card p-10 flex flex-col items-center justify-center gap-3 bg-[#FBF9F4]">
          <Loader2 size={24} className="animate-spin text-[#0B4F19]" aria-hidden="true" />
          <p className="text-sm font-black text-[#161614]">Memuat data Tanabrew Studio...</p>
        </div>
      ) : loadError ? (
        <div className="ts-card p-6 bg-[#F3C1C1] space-y-3" role="alert">
          <p className="text-sm font-black">{loadError}</p>
          <button
            type="button"
            onClick={() => void fetchAll()}
            className="ts-btn min-h-[44px] bg-[#FFFFFF] px-4 py-2 text-xs cursor-pointer"
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : (
        <>
          {partialLoadWarning && (
            <div
              role="alert"
              className="ts-card-flat mb-4 p-3 bg-[#F6D658] flex flex-wrap items-center justify-between gap-2"
            >
              <p className="text-xs font-black text-[#161614]">{partialLoadWarning}</p>
              <button
                type="button"
                onClick={() => void fetchAll()}
                className="ts-btn min-h-[36px] bg-[#FFFFFF] px-3 text-xs cursor-pointer"
              >
                Muat Ulang
              </button>
            </div>
          )}

          {section === "dashboard" && (
            <StudioDashboard
              currentUid={actor.uid}
              rolesConfig={rolesConfig}
              contents={contents}
              variants={variants}
              records={performance}
              logs={logs}
              metaLive={metaLive}
              threadsLive={threadsLive}
              tiktokLive={tiktokLive}
              postLimit={metaPostLimit}
              onChangePostLimit={(nextLimit) => {
                setMetaPostLimit(nextLimit);
                void fetchMetaLive(nextLimit);
              }}
              onRefreshMeta={() => void fetchMetaLive()}
              onSelectMetaPost={setSelectedMetaPost}
              onOpenContent={openContent}
              onOpenCalendar={() => {
                setSelectedContentId(null);
                setContentSubTab("calendar");
                setSection("content");
              }}
              onNavigateWorkspaceStatus={(status) => {
                setSelectedContentId(null);
                setWorkspaceQuickFilter("all");
                setWorkspaceStatusFilter(status);
                setContentSubTab("workspace");
                setSection("content");
              }}
              onNavigateWorkspaceQuickFilter={(quick) => {
                setSelectedContentId(null);
                setWorkspaceStatusFilter("all");
                setWorkspaceQuickFilter(quick);
                setContentSubTab("workspace");
                setSection("content");
              }}
              onCreateContent={() => {
                setSelectedContentId(null);
                setWorkspaceStatusFilter("all");
                setWorkspaceQuickFilter("all");
                setContentSubTab("workspace");
                setSection("content");
              }}
              onCreateIdea={() => {
                setSelectedContentId(null);
                setContentSubTab("ideas");
                setSection("content");
              }}
              onOpenQuickLog={() => setPerfModal({ open: true, editing: null })}
              onEditPerformance={(rec) => setPerfModal({ open: true, editing: rec })}
            />
          )}

          {section === "content" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TabPillGlide
                  size="md"
                  scrollable
                  ariaLabel="Pilih ruang kerja Konten: Bank Ide, Kalender, atau Produksi"
                  value={contentSubTab}
                  onChange={(next) => {
                    setContentSubTab(next);
                    if (next !== "workspace") setSelectedContentId(null);
                  }}
                  activeBg="#0B4F19"
                  activeText="#F6F3EB"
                  className="w-full sm:w-auto"
                  options={[
                    { id: "ideas" as const, label: `Bank Ide (${ideas.length})` },
                    { id: "calendar" as const, label: "Kalender" },
                    { id: "workspace" as const, label: `Produksi (${contents.length})` },
                  ]}
                />
              </div>

              {contentSubTab === "ideas" ? (
                <StudioIdeaBank
                  ideas={ideas}
                  pillars={settings.contentPillars}
                  currentUser={actor}
                  onCreateIdea={handleCreateIdea}
                  onUpdateIdea={handleUpdateIdea}
                  onDeleteIdea={handleDeleteIdea}
                  onDuplicateIdea={handleDuplicateIdea}
                  onConvertToContent={(idea) => handleConvertIdea(idea)}
                  onOpenAiIdea={() =>
                    setAiModal({ open: true, mode: "idea", platform: "instagram", topic: "" })
                  }
                />
              ) : contentSubTab === "calendar" ? (
                <StudioCalendar
                  contents={contents}
                  variants={variants}
                  ideas={ideas}
                  pillars={settings.contentPillars}
                  members={members}
                  metaPosts={metaLive.posts}
                  threadsPosts={threadsLive.posts}
                  tiktokPosts={tiktokLive.posts}
                  postNotes={postNotes}
                  weeklyTarget={aiBrain.weeklyTarget}
                  onOpenContent={openContent}
                  onSelectMetaPost={setSelectedMetaPost}
                  onCreateContent={(date) => void handleCreateContent("Konten Baru", date)}
                  onScheduleIdea={(idea, dateIso) => handleConvertIdea(idea, dateIso)}
                />
              ) : (
                <ProductionWorkspace
                  contents={contents}
                  variants={variants}
                  livePosts={[
                    ...metaLive.posts.map((p) => ({ ...p, platform: "instagram" as const })),
                    ...threadsLive.posts.map((p) => ({ ...p, platform: "threads" as const })),
                    ...tiktokLive.posts.map((p) => ({ ...p, platform: "tiktok" as const })),
                  ]}
                  logs={logs}
                  pillars={settings.contentPillars}
                  campaigns={campaigns}
                  members={members}
                  currentUser={actor}
                  selectedContentId={selectedContentId}
                  initialStatusFilter={workspaceStatusFilter}
                  quickFilter={workspaceQuickFilter}
                  onClearQuickFilter={() => setWorkspaceQuickFilter("all")}
                  onSelectContent={setSelectedContentId}
                  onCreateContent={(title) => handleCreateContent(title)}
                  onUpdateContent={handleUpdateContent}
                  onDeleteContent={handleDeleteContent}
                  onAddVariant={handleAddVariant}
                  onUpdateVariant={handleUpdateVariant}
                  onDeleteVariant={handleDeleteVariant}
                  onOpenAiBrief={(ct) => {
                    const primaryVar = variants.find((v) => v.contentId === ct.id);
                    setAiModal({
                      open: true,
                      mode: "brief",
                      platform: primaryVar?.platform || "instagram",
                      topic: ct.title,
                      format: primaryVar?.format || "",
                      targetContent: ct,
                    });
                  }}
                  onOpenAiCaption={(vr) =>
                    setAiModal({
                      open: true,
                      mode: "caption",
                      platform: vr.platform,
                      topic: vr.contentTitle,
                      format: vr.format,
                      targetVariant: vr,
                    })
                  }
                  onCommentAdded={(ct) => dispatchStudioHandoff(ct, ct.status, "comment")}
                  onNotify={notify}
                />
              )}
            </div>
          )}

          {section === "performance" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TabPillGlide
                  size="md"
                  ariaLabel="Pilih tampilan Performa atau Arsip Konten"
                  value={performanceSubTab}
                  onChange={(next) => setPerformanceSubTab(next)}
                  activeBg="#0B4F19"
                  activeText="#F6F3EB"
                  options={[
                    { id: "analytics" as const, label: "Performa Live" },
                    { id: "library" as const, label: "Arsip Konten" },
                  ]}
                />
              </div>

              {performanceSubTab === "analytics" ? (
                <StudioPerformance
                  records={performance}
                  metaPosts={metaLive.posts}
                  threadsPosts={threadsLive.posts}
                  tiktokPosts={tiktokLive.posts}
                  metaConnected={metaLive.connected}
                  threadsConnected={threadsLive.connected}
                  tiktokConnected={tiktokLive.connected}
                  threadsUsername={threadsLive.account?.username || "tanabrew.tm"}
                  threadsAvatarUrl={threadsLive.account?.profilePictureUrl || ""}
                  postNotes={postNotes}
                  aiBrain={aiBrain}
                  syncProgress={syncProgress}
                  onSyncAllMeta={handleSyncAllMetaPosts}
                  onCleanupDuplicates={handleCleanupDuplicates}
                  onSelectMetaPost={setSelectedMetaPost}
                  onOpenQuickLog={() => setPerfModal({ open: true, editing: null })}
                  onEditRecord={(rec) => setPerfModal({ open: true, editing: rec })}
                  onDeleteRecord={handleDeletePerformance}
                  onSaveAuditIdea={handleSaveAuditIdea}
                />
              ) : (
                <StudioLibrary
                  contents={contents}
                  variants={variants}
                  pillars={settings.contentPillars}
                  campaigns={campaigns}
                  metaPosts={metaLive.posts}
                  threadsPosts={threadsLive.posts}
                  tiktokPosts={tiktokLive.posts}
                  threadsUsername={threadsLive.account?.username || "tanabrew.tm"}
                  threadsAvatarUrl={threadsLive.account?.profilePictureUrl || ""}
                  onOpenContent={openContent}
                  onSelectMetaPost={setSelectedMetaPost}
                />
              )}
            </div>
          )}

          {section === "settings" && (
            <StudioSettings
              settings={settings}
              rolesConfig={rolesConfig}
              aiBrain={aiBrain}
              members={members}
              campaigns={campaigns}
              contents={contents}
              metaLive={metaLive}
              threadsLive={threadsLive}
              tiktokLive={tiktokLive}
              postLimit={metaPostLimit}
              canManageTokens={isDeveloperRole(userProfile?.role, currentUser?.email)}
              canManagePillars={isOwnerRole(userProfile?.role, currentUser?.email)}
              canManageRoles={isDeveloperRole(userProfile?.role, currentUser?.email)}
              canManageAiBrain={isDeveloperRole(userProfile?.role, currentUser?.email)}
              refreshingTokens={refreshingTokens}
              onChangePostLimit={(nextLimit) => {
                setMetaPostLimit(nextLimit);
                void fetchMetaLive(nextLimit, true);
              }}
              onRefreshMeta={() => void fetchMetaLive(undefined, true)}
              onRefreshTokens={handleRefreshTokens}
              onSavePillars={handleSavePillars}
              onSaveRoles={handleSaveRoles}
              onSaveAiBrain={handleSaveAiBrain}
              onCreateCampaign={handleCreateCampaign}
              onDeleteCampaign={handleDeleteCampaign}
              onOpenContent={openContent}
              currentUserName={actor.name}
            />
          )}
        </>
      )}

      <StudioAiModal
        open={aiModal.open}
        mode={aiModal.mode}
        defaultPlatform={aiModal.platform}
        defaultTopic={aiModal.topic}
        defaultFormat={aiModal.format}
        brandContext={aiBrandContext}
        onClose={() => setAiModal((prev) => ({ ...prev, open: false }))}
        onApplyIdea={(idea, platform) => void handleApplyAiIdea(idea, platform)}
        onApplyBrief={(brief) => {
          const target = aiModal.targetContent;
          if (!target) return;
          void handleUpdateContent(
            target.id,
            target.title,
            {
              brief: {
                ...target.brief,
                targetDuration: brief.targetDuration || target.brief.targetDuration,
                mainIdea: brief.mainIdea || target.brief.mainIdea,
                keyMessage: brief.keyMessage || target.brief.keyMessage,
                hook: brief.hook || target.brief.hook,
                tension: brief.tension || target.brief.tension,
                payoff: brief.payoff || target.brief.payoff,
                storyline: brief.storyline || target.brief.storyline,
                visualDirection: brief.visualDirection || target.brief.visualDirection,
                callToAction: brief.callToAction || target.brief.callToAction,
              },
            },
            "Brief dibantu AI",
            "Menambahkan saran AI ke creative brief."
          );
        }}
        onApplyCaption={(cap) => {
          const target = aiModal.targetVariant;
          if (!target) return;
          void handleUpdateVariant(
            target.id,
            {
              contentId: target.contentId,
              contentTitle: target.contentTitle,
              caption: cap.caption,
              hashtags: cap.hashtags || target.hashtags,
            },
            "Caption dibantu AI",
            `Memperbarui caption ${target.platform} dari saran AI.`
          );
        }}
      />
      <StudioPerformanceModal
        open={perfModal.open}
        editing={perfModal.editing}
        contents={contents}
        variants={variants}
        currentUserName={actor.name}
        onClose={() => setPerfModal({ open: false, editing: null })}
        onSave={handleSavePerformance}
      />

      <StudioPostDetailModal
        post={selectedMetaPost}
        platformPeers={
          selectedMetaPost?.platform === "threads"
            ? threadsLive.posts
            : selectedMetaPost?.platform === "tiktok"
              ? tiktokLive.posts
              : metaLive.posts
        }
        postNotes={postNotes}
        threadsUsername={threadsLive.account?.username || "tanabrew.tm"}
        threadsAvatarUrl={threadsLive.account?.profilePictureUrl || ""}
        alreadySaved={Boolean(
          selectedMetaPost &&
            performance.some(
              (r) =>
                normalizePerformanceUrl(r.publishedUrl) ===
                  normalizePerformanceUrl(selectedMetaPost.permalink) ||
                r.variantId === `ig-${selectedMetaPost.id}` ||
                r.variantId === `th-${selectedMetaPost.id}` ||
                r.variantId === `tt-${selectedMetaPost.id}` ||
                r.id === `ig_${selectedMetaPost.id}` ||
                r.id === `th_${selectedMetaPost.id}` ||
                r.id === `tt_${selectedMetaPost.id}`
            )
        )}
        onClose={() => setSelectedMetaPost(null)}
        onSaveToPerformance={handleSaveMetaPost}
        onSavePostNote={handleSavePostNote}
        onCreateSequelIdea={handleCreateSequelIdea}
      />
    </StudioShell>
  );
};

export default ContentPlanner;
