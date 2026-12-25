import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  DEFAULT_CHECKLIST_LABELS,
  DEFAULT_CONTENT_PILLARS,
  EMPTY_ASSIGNMENT,
  EMPTY_BRIEF,
  type ContentActivityLog,
  type ContentAssetLink,
  type ContentComment,
  type ContentPerformance,
  type ContentVariant,
  type StudioCampaign,
  type StudioChecklistItem,
  type StudioContent,
  type StudioIdea,
  type StudioMember,
  type StudioSettings,
} from "@/types/studio";

export const STUDIO_COLLECTIONS = {
  ideas: "studio_ideas",
  campaigns: "studio_campaigns",
  contents: "studio_contents",
  variants: "content_variants",
  assets: "content_assets",
  comments: "content_comments",
  logs: "content_activity_logs",
  performance: "content_performance",
  settings: "studio_settings",
} as const;

export const createDefaultChecklist = (): StudioChecklistItem[] =>
  DEFAULT_CHECKLIST_LABELS.map((label, idx) => ({
    id: `chk-${Date.now()}-${idx}`,
    label,
    done: false,
  }));

/**
 * Rumus Engagement Rate konsisten: (Likes + Comments + Shares + Saves) / Basis * 100
 * Basis menggunakan Reach jika tersedia, atau fallback ke Views (untuk TikTok/Threads).
 * Mengembalikan null bila reach dan views sama-sama 0.
 */
export const calculateEngagementRate = (input: {
  reach: number;
  views?: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}): number | null => {
  const denom = input.reach > 0 ? input.reach : input.views || 0;
  if (!denom || denom <= 0) return null;
  const total = input.likes + input.comments + input.shares + input.saves;
  return Number(((total / denom) * 100).toFixed(2));
};

export const checklistCompletionPercent = (items: StudioChecklistItem[]): number => {
  if (!items || items.length === 0) return 0;
  const done = items.filter((item) => item.done).length;
  return Math.round((done / items.length) * 100);
};

export const sanitizeLinks = (raw: string): string[] =>
  raw
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);

export const logStudioActivity = async (params: {
  contentId?: string;
  contentTitle?: string;
  action: string;
  detail: string;
  actorUid: string;
  actorName: string;
}) => {
  try {
    await addDoc(collection(db, STUDIO_COLLECTIONS.logs), {
      contentId: params.contentId || "",
      contentTitle: params.contentTitle || "",
      action: params.action,
      detail: params.detail,
      actorUid: params.actorUid,
      actorName: params.actorName,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("[studioService] Gagal mencatat aktivitas:", err);
  }
};

// === SETTINGS (Content Pillars & status Meta API placeholder) ===
export const loadStudioSettings = async (): Promise<StudioSettings> => {
  const ref = doc(db, STUDIO_COLLECTIONS.settings, "workspace");
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data() as Partial<StudioSettings>;
    return {
      id: "workspace",
      contentPillars:
        Array.isArray(data.contentPillars) && data.contentPillars.length > 0
          ? data.contentPillars
          : DEFAULT_CONTENT_PILLARS,
      metaIntegration: data.metaIntegration || {
        status: "belum_terhubung",
        note: "Integrasi otomatis disiapkan untuk tahap berikutnya.",
      },
      updatedAt: data.updatedAt,
      updatedBy: data.updatedBy,
    };
  }
  return {
    id: "workspace",
    contentPillars: DEFAULT_CONTENT_PILLARS,
    metaIntegration: {
      status: "belum_terhubung",
      note: "Integrasi otomatis disiapkan untuk tahap berikutnya.",
    },
  };
};

export const saveStudioSettings = async (
  settings: Pick<StudioSettings, "contentPillars" | "metaIntegration">,
  actorName: string
) => {
  const ref = doc(db, STUDIO_COLLECTIONS.settings, "workspace");
  await setDoc(
    ref,
    {
      contentPillars: settings.contentPillars,
      metaIntegration: settings.metaIntegration,
      updatedAt: serverTimestamp(),
      updatedBy: actorName,
    },
    { merge: true }
  );
};

// === TEAM MEMBERS (diambil langsung dari koleksi users Tanabrew) ===
export const loadStudioMembers = async (): Promise<StudioMember[]> => {
  const q = query(collection(db, "users"), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      uid: d.id,
      name: String(data.name || data.email || "Anggota"),
      email: String(data.email || ""),
      role: String(data.role || "staff"),
      photo_url: typeof data.photo_url === "string" ? data.photo_url : undefined,
    };
  });
};

// === IDEAS ===
export const loadStudioIdeas = async (maxRows = 120): Promise<StudioIdea[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.ideas),
    orderBy("createdAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudioIdea, "id">) }));
};

export const createStudioIdea = async (
  data: Omit<StudioIdea, "id" | "createdAt" | "updatedAt">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.ideas), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  await logStudioActivity({
    action: "Ide dibuat",
    detail: `Menambahkan ide "${data.title}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

export const updateStudioIdea = async (
  id: string,
  patch: Partial<StudioIdea>,
  actor: { uid: string; name: string }
) => {
  const { id: _ignore, ...rest } = patch as StudioIdea;
  await updateDoc(doc(db, STUDIO_COLLECTIONS.ideas, id), {
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
};

export const deleteStudioIdea = async (
  id: string,
  title: string,
  actor: { uid: string; name: string }
) => {
  await deleteDoc(doc(db, STUDIO_COLLECTIONS.ideas, id));
  await logStudioActivity({
    action: "Ide dihapus",
    detail: `Menghapus ide "${title}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
};

// === CAMPAIGNS ===
export const loadStudioCampaigns = async (maxRows = 60): Promise<StudioCampaign[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.campaigns),
    orderBy("createdAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudioCampaign, "id">) }));
};

export const createStudioCampaign = async (
  data: Omit<StudioCampaign, "id" | "createdAt" | "updatedAt">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.campaigns), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  await logStudioActivity({
    action: "Kampanye dibuat",
    detail: `Menambahkan kampanye "${data.name}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

export const updateStudioCampaign = async (
  id: string,
  patch: Partial<StudioCampaign>,
  actor: { uid: string; name: string }
) => {
  const { id: _ignore, ...rest } = patch as StudioCampaign;
  await updateDoc(doc(db, STUDIO_COLLECTIONS.campaigns, id), {
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
};

export const deleteStudioCampaign = async (
  id: string,
  name: string,
  actor: { uid: string; name: string }
) => {
  await deleteDoc(doc(db, STUDIO_COLLECTIONS.campaigns, id));
  await logStudioActivity({
    action: "Kampanye dihapus",
    detail: `Menghapus kampanye "${name}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
};

// === CONTENTS ===
export const loadStudioContents = async (maxRows = 150): Promise<StudioContent[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.contents),
    orderBy("updatedAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const raw = d.data() as Partial<StudioContent>;
    return {
      id: d.id,
      title: raw.title || "Konten tanpa judul",
      description: raw.description || "",
      campaignId: raw.campaignId || "",
      campaignName: raw.campaignName || "",
      pillarId: raw.pillarId || "",
      pillarName: raw.pillarName || "",
      objective: raw.objective || "",
      targetAudience: raw.targetAudience || "",
      priority: raw.priority || "Sedang",
      status: raw.status || "Ide",
      productionDeadline: raw.productionDeadline || "",
      thumbnailUrl: raw.thumbnailUrl || "",
      sourceIdeaId: raw.sourceIdeaId || "",
      brief: { ...EMPTY_BRIEF, ...(raw.brief || {}) },
      assignment: { ...EMPTY_ASSIGNMENT, ...(raw.assignment || {}) },
      checklist: Array.isArray(raw.checklist) ? raw.checklist : [],
      createdByUid: raw.createdByUid || "",
      createdByName: raw.createdByName || raw.createdBy || "",
      createdAt: raw.createdAt,
      createdBy: raw.createdBy || "",
      updatedAt: raw.updatedAt,
      updatedBy: raw.updatedBy || "",
    };
  });
};

export const createStudioContent = async (
  data: Omit<StudioContent, "id" | "createdAt" | "updatedAt">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.contents), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  await logStudioActivity({
    contentId: ref.id,
    contentTitle: data.title,
    action: "Konten dibuat",
    detail: data.sourceIdeaId
      ? `Mengubah ide menjadi konten "${data.title}".`
      : `Membuat konten baru "${data.title}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

export const updateStudioContent = async (
  id: string,
  title: string,
  patch: Partial<StudioContent>,
  actor: { uid: string; name: string },
  logAction?: string,
  logDetail?: string
) => {
  const { id: _ignore, ...rest } = patch as StudioContent;
  await updateDoc(doc(db, STUDIO_COLLECTIONS.contents, id), {
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  if (logAction) {
    await logStudioActivity({
      contentId: id,
      contentTitle: title,
      action: logAction,
      detail: logDetail || `Memperbarui "${title}".`,
      actorUid: actor.uid,
      actorName: actor.name,
    });
  }
};

export const deleteStudioContent = async (
  id: string,
  title: string,
  actor: { uid: string; name: string }
) => {
  await deleteDoc(doc(db, STUDIO_COLLECTIONS.contents, id));
  await logStudioActivity({
    contentId: id,
    contentTitle: title,
    action: "Konten dihapus",
    detail: `Menghapus konten "${title}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
};

// === PLATFORM VARIANTS ===
export const loadStudioVariants = async (maxRows = 250): Promise<ContentVariant[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.variants),
    orderBy("updatedAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContentVariant, "id">) }));
};

export const createContentVariant = async (
  data: Omit<ContentVariant, "id" | "createdAt" | "updatedAt">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.variants), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  await logStudioActivity({
    contentId: data.contentId,
    contentTitle: data.contentTitle,
    action: "Variasi platform ditambah",
    detail: `Menambah variasi ${data.platform} (${data.format}) untuk "${data.contentTitle}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

export const updateContentVariant = async (
  id: string,
  patch: Partial<ContentVariant>,
  actor: { uid: string; name: string },
  logAction?: string,
  logDetail?: string
) => {
  const { id: _ignore, ...rest } = patch as ContentVariant;
  await updateDoc(doc(db, STUDIO_COLLECTIONS.variants, id), {
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  if (logAction) {
    await logStudioActivity({
      contentId: patch.contentId,
      contentTitle: patch.contentTitle,
      action: logAction,
      detail: logDetail || "Memperbarui variasi platform.",
      actorUid: actor.uid,
      actorName: actor.name,
    });
  }
};

export const deleteContentVariant = async (
  id: string,
  contentId: string,
  contentTitle: string,
  label: string,
  actor: { uid: string; name: string }
) => {
  await deleteDoc(doc(db, STUDIO_COLLECTIONS.variants, id));
  await logStudioActivity({
    contentId,
    contentTitle,
    action: "Variasi dihapus",
    detail: `Menghapus variasi ${label} dari "${contentTitle}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
};

// === ASSET LINKS (Drive/Canva/Figma — hemat kuota Firebase Storage) ===
export const loadContentAssets = async (contentId: string): Promise<ContentAssetLink[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.assets),
    where("contentId", "==", contentId),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContentAssetLink, "id">) }));
};

export const createContentAssetLink = async (
  data: Omit<ContentAssetLink, "id" | "createdAt" | "updatedAt">,
  contentTitle: string,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.assets), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  await logStudioActivity({
    contentId: data.contentId,
    contentTitle,
    action: "Link aset ditambahkan",
    detail: `Menambahkan link "${data.label}" (${data.stage}).`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

export const deleteContentAssetLink = async (
  id: string,
  contentId: string,
  contentTitle: string,
  label: string,
  actor: { uid: string; name: string }
) => {
  await deleteDoc(doc(db, STUDIO_COLLECTIONS.assets, id));
  await logStudioActivity({
    contentId,
    contentTitle,
    action: "Link aset dihapus",
    detail: `Menghapus link aset "${label}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
};

// === COMMENTS ===
export const loadContentComments = async (contentId: string): Promise<ContentComment[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.comments),
    where("contentId", "==", contentId),
    limit(80)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ContentComment, "id">) }))
    .sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return ta - tb;
    });
};

export const createContentComment = async (
  data: Omit<ContentComment, "id" | "createdAt" | "createdBy">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.comments), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
  });
  await logStudioActivity({
    contentId: data.contentId,
    contentTitle: data.contentTitle,
    action: "Komentar ditambahkan",
    detail: data.body.slice(0, 80),
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

// === ACTIVITY LOGS ===
export const loadStudioLogs = async (maxRows = 40): Promise<ContentActivityLog[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.logs),
    orderBy("createdAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContentActivityLog, "id">) }));
};

// === PERFORMANCE ===
export const loadStudioPerformance = async (maxRows = 200): Promise<ContentPerformance[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.performance),
    orderBy("updatedAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContentPerformance, "id">) }));
};

export const saveStudioPerformance = async (
  data: Omit<ContentPerformance, "id" | "createdAt" | "updatedAt" | "engagementRate">,
  actor: { uid: string; name: string },
  existingId?: string
): Promise<string> => {
  const engagementRate = calculateEngagementRate(data);
  if (existingId) {
    // Jangan kirim createdBy saat update agar tidak melanggar aturan immutable Firestore Rules
    const { createdBy: _omitCreatedBy, ...updatePayload } = data;
    await updateDoc(doc(db, STUDIO_COLLECTIONS.performance, existingId), {
      ...updatePayload,
      engagementRate,
      updatedAt: serverTimestamp(),
      updatedBy: actor.name,
    });
    await logStudioActivity({
      contentId: data.contentId,
      contentTitle: data.contentTitle,
      action: "Performa diperbarui",
      detail: `Memperbarui angka ${data.platform} untuk "${data.contentTitle}".`,
      actorUid: actor.uid,
      actorName: actor.name,
    });
    return existingId;
  }
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.performance), {
    ...data,
    engagementRate,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  });
  await logStudioActivity({
    contentId: data.contentId,
    contentTitle: data.contentTitle,
    action: "Performa dicatat",
    detail: `Mencatat angka ${data.platform} untuk "${data.contentTitle}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
  return ref.id;
};

export const deleteStudioPerformance = async (
  id: string,
  contentTitle: string,
  actor: { uid: string; name: string }
) => {
  await deleteDoc(doc(db, STUDIO_COLLECTIONS.performance, id));
  await logStudioActivity({
    contentTitle,
    action: "Performa dihapus",
    detail: `Menghapus catatan performa "${contentTitle}".`,
    actorUid: actor.uid,
    actorName: actor.name,
  });
};

/**
 * Upsert performa dengan ID dokumen deterministik (contoh: ig_<postId>)
 * sehingga sinkronisasi dari beberapa perangkat tidak pernah membuat data duplikat.
 */
export const upsertStudioPerformanceById = async (
  docId: string,
  data: Omit<ContentPerformance, "id" | "createdAt" | "updatedAt" | "engagementRate">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const safeId = docId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const ref = doc(db, STUDIO_COLLECTIONS.performance, safeId);
  const engagementRate = calculateEngagementRate(data);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const { createdBy: _omitCreatedBy, ...updatePayload } = data;
    await updateDoc(ref, {
      ...updatePayload,
      engagementRate,
      updatedAt: serverTimestamp(),
      updatedBy: actor.name,
    });
  } else {
    await setDoc(ref, {
      ...data,
      engagementRate,
      createdAt: serverTimestamp(),
      createdBy: actor.name,
      updatedAt: serverTimestamp(),
      updatedBy: actor.name,
    });
  }
  return safeId;
};

/**
 * Normalisasi URL postingan agar perbandingan duplikat tidak terkecoh
 * trailing slash, huruf besar/kecil, atau query parameter (?igsh=...).
 */
export const normalizePerformanceUrl = (url?: string): string =>
  (url || "").trim().split("?")[0].replace(/\/+$/, "").toLowerCase();

/**
 * Menghapus catatan performa duplikat berdasarkan publishedUrl (dinormalisasi) atau variantId,
 * mempertahankan dokumen ber-ID deterministik `ig_*` yang paling baru.
 */
export const cleanupDuplicatePerformance = async (
  records: ContentPerformance[],
  actor: { uid: string; name: string },
  silentLog = false
): Promise<number> => {
  const groups = new Map<string, ContentPerformance[]>();
  for (const rec of records) {
    const key = normalizePerformanceUrl(rec.publishedUrl) || (rec.variantId || "").trim().toLowerCase();
    if (!key) continue;
    const list = groups.get(key) || [];
    list.push(rec);
    groups.set(key, list);
  }

  let removed = 0;
  for (const list of groups.values()) {
    if (list.length <= 1) continue;
    // Prioritaskan dokumen ber-ID deterministik `ig_*` / `th_*` / `tt_*`, lalu yang terbaru
    const isDetId = (id: string) =>
      id.startsWith("ig_") || id.startsWith("th_") || id.startsWith("tt_");
    const sorted = [...list].sort((a, b) => {
      const aDet = isDetId(a.id) ? 1 : 0;
      const bDet = isDetId(b.id) ? 1 : 0;
      if (aDet !== bDet) return bDet - aDet;
      const ta = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      const tb = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      return tb - ta;
    });
    for (const dup of sorted.slice(1)) {
      await deleteDoc(doc(db, STUDIO_COLLECTIONS.performance, dup.id));
      removed += 1;
    }
  }

  if (removed > 0 && !silentLog) {
    await logStudioActivity({
      action: "Duplikat dibersihkan",
      detail: `Menghapus ${removed} catatan performa duplikat.`,
      actorUid: actor.uid,
      actorName: actor.name,
    });
  }
  return removed;
};

export const formatStudioDate = (iso?: string) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "Belum diatur";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
};

export const formatStudioShortDate = (iso?: string) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(new Date(y, m - 1, d));
};

export const formatTimestampLabel = (ts: unknown): string => {
  const seconds = (ts as { seconds?: number } | null | undefined)?.seconds;
  if (!seconds) return "Baru saja";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(seconds * 1000));
};
