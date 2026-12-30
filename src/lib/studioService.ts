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
  DEFAULT_STUDIO_AI_BRAIN,
  EMPTY_ASSIGNMENT,
  EMPTY_BRIEF,
  EMPTY_STUDIO_ROLES_CONFIG,
  STUDIO_ROLE_ORDER,
  type ContentActivityLog,
  type ContentAssetLink,
  type ContentComment,
  type ContentPerformance,
  type ContentStatus,
  type ContentVariant,
  type StudioAiBrainConfig,
  type StudioCampaign,
  type StudioChecklistItem,
  type StudioContent,
  type StudioFunnel,
  type StudioIdea,
  type StudioMember,
  type StudioPlatform,
  type StudioPostNote,
  type StudioRoleEntry,
  type StudioRoleKey,
  type StudioRolesConfig,
  type StudioSettings,
  type StudioTeamAssignment,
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
  postNotes: "studio_post_notes",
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

/**
 * Hapus seluruh key bernilai undefined secara rekursif sebelum dikirim ke Firestore
 * agar addDoc / updateDoc / setDoc tidak pernah gagal karena "Unsupported field value: undefined".
 */
export const stripUndefinedDeep = <T>(input: T): T => {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof input === "object") {
    const proto = Object.getPrototypeOf(input);
    // Jangan sentuh instance khusus seperti FieldValue (serverTimestamp), Timestamp, atau Date
    if (proto !== Object.prototype && proto !== null) {
      return input;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return input;
};

/**
 * Salin teks ke clipboard dengan fallback textarea agar andal di iOS Safari & Android WebView.
 */
export const copyStudioText = async (text: string): Promise<boolean> => {
  const value = String(text || "");
  if (!value.trim() || typeof window === "undefined") return false;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Lanjut ke fallback execCommand
  }

  try {
    const el = document.createElement("textarea");
    el.value = value;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.top = "-9999px";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
};

/**
 * Gabungkan caption, CTA, dan hashtag menjadi teks siap posting (khusus Threads tanpa hashtag).
 */
export const formatReadyToPostText = (params: {
  platform: StudioPlatform;
  caption?: string;
  cta?: string;
  hashtags?: string;
}): string => {
  const caption = String(params.caption || "").trim();
  const cta = String(params.cta || "").trim();
  const hashtags = String(params.hashtags || "").trim();

  const parts: string[] = [];
  if (caption) parts.push(caption);
  if (cta && !caption.toLowerCase().includes(cta.toLowerCase())) {
    parts.push(cta);
  }
  if (params.platform !== "threads" && hashtags) {
    parts.push(hashtags);
  }
  return parts.join("\n\n").trim();
};

/**
 * Format creative brief menjadi teks terstruktur siap kirim ke WA / catatan shooting.
 */
export const formatStudioBriefText = (params: {
  title?: string;
  targetDuration?: string;
  hook?: string;
  tension?: string;
  payoff?: string;
  mainIdea?: string;
  keyMessage?: string;
  storyline?: string;
  visualDirection?: string;
  callToAction?: string;
  notes?: string;
}): string => {
  const rows: Array<[string, string | undefined]> = [
    ["Judul", params.title],
    ["Target Durasi / Bentuk", params.targetDuration],
    ["1. Pembuka (3 Detik Awal)", params.hook],
    ["2. Pancingan Masalah", params.tension],
    ["3. Isi Utama", params.payoff],
    ["4. Ajakan + Alasan", params.callToAction],
    ["Ide Utama", params.mainIdea],
    ["Pesan Utama", params.keyMessage],
    ["Alur Cerita", params.storyline],
    ["Arahan Visual", params.visualDirection],
    ["Catatan", params.notes],
  ];
  return rows
    .map(([label, val]) => {
      const clean = String(val || "").trim();
      return clean ? `${label}:\n${clean}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
};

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

// === STUDIO ROLES & HANDOFF WORKFLOW (studio_settings/roles, write: Master Developer only) ===
export const loadStudioRoles = async (): Promise<StudioRolesConfig> => {
  try {
    const ref = doc(db, STUDIO_COLLECTIONS.settings, "roles");
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ...EMPTY_STUDIO_ROLES_CONFIG, roleAssignments: {} };
    }
    const raw = snap.data() as Record<string, unknown>;
    const rawMap =
      raw.roleAssignments && typeof raw.roleAssignments === "object"
        ? (raw.roleAssignments as Record<string, unknown>)
        : {};
    const validKeys = new Set<string>(STUDIO_ROLE_ORDER);
    const cleaned: Record<string, StudioRoleEntry> = {};

    for (const [uid, entry] of Object.entries(rawMap)) {
      if (!uid || !entry || typeof entry !== "object") continue;
      const obj = entry as { name?: unknown; roles?: unknown };
      const roles = Array.isArray(obj.roles)
        ? obj.roles.filter((r): r is StudioRoleKey => typeof r === "string" && validKeys.has(r))
        : [];
      if (roles.length === 0) continue;
      cleaned[uid] = {
        name: String(obj.name || "Anggota").trim().slice(0, 100),
        roles: Array.from(new Set(roles)),
      };
    }

    return {
      roleAssignments: cleaned,
      notifyEnabled: typeof raw.notifyEnabled === "boolean" ? raw.notifyEnabled : true,
      updatedAt: raw.updatedAt,
      updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : undefined,
    };
  } catch {
    return { ...EMPTY_STUDIO_ROLES_CONFIG, roleAssignments: {} };
  }
};

export const saveStudioRoles = async (
  config: Pick<StudioRolesConfig, "roleAssignments" | "notifyEnabled">,
  actorName: string
) => {
  const ref = doc(db, STUDIO_COLLECTIONS.settings, "roles");
  const validKeys = new Set<string>(STUDIO_ROLE_ORDER);
  const cleaned: Record<string, StudioRoleEntry> = {};

  for (const [uid, entry] of Object.entries(config.roleAssignments || {})) {
    if (!uid || !entry) continue;
    const roles = Array.from(
      new Set((entry.roles || []).filter((r): r is StudioRoleKey => validKeys.has(r)))
    );
    if (roles.length === 0) continue;
    cleaned[uid] = {
      name: String(entry.name || "Anggota").trim().slice(0, 100),
      roles,
    };
  }

  await setDoc(ref, {
    roleAssignments: cleaned,
    notifyEnabled: Boolean(config.notifyEnabled),
    updatedAt: serverTimestamp(),
    updatedBy: actorName,
  });
};

// === OTAK BRAND & AI (studio_settings/ai_brain, write: Master Developer only) ===
export const loadStudioAiBrain = async (): Promise<StudioAiBrainConfig> => {
  try {
    const ref = doc(db, STUDIO_COLLECTIONS.settings, "ai_brain");
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {
        ...DEFAULT_STUDIO_AI_BRAIN,
        forbiddenPhrases: [...DEFAULT_STUDIO_AI_BRAIN.forbiddenPhrases],
        weeklyTarget: { ...DEFAULT_STUDIO_AI_BRAIN.weeklyTarget },
      };
    }
    const raw = snap.data() as Record<string, unknown>;
    const wt =
      raw.weeklyTarget && typeof raw.weeklyTarget === "object"
        ? (raw.weeklyTarget as Record<string, unknown>)
        : {};
    const phrases = Array.isArray(raw.forbiddenPhrases)
      ? raw.forbiddenPhrases
          .map((x) => String(x || "").trim())
          .filter(Boolean)
          .slice(0, 40)
      : [...DEFAULT_STUDIO_AI_BRAIN.forbiddenPhrases];

    return {
      brandIdentity:
        typeof raw.brandIdentity === "string"
          ? raw.brandIdentity
          : DEFAULT_STUDIO_AI_BRAIN.brandIdentity,
      targetAudience:
        typeof raw.targetAudience === "string"
          ? raw.targetAudience
          : DEFAULT_STUDIO_AI_BRAIN.targetAudience,
      forbiddenPhrases: phrases,
      styleExamples:
        typeof raw.styleExamples === "string"
          ? raw.styleExamples
          : DEFAULT_STUDIO_AI_BRAIN.styleExamples,
      weeklyTarget: {
        engagement: Math.max(
          0,
          Math.min(30, Number(wt.engagement ?? DEFAULT_STUDIO_AI_BRAIN.weeklyTarget.engagement) || 0)
        ),
        authority: Math.max(
          0,
          Math.min(30, Number(wt.authority ?? DEFAULT_STUDIO_AI_BRAIN.weeklyTarget.authority) || 0)
        ),
        sales: Math.max(
          0,
          Math.min(30, Number(wt.sales ?? DEFAULT_STUDIO_AI_BRAIN.weeklyTarget.sales) || 0)
        ),
      },
      updatedAt: raw.updatedAt,
      updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : undefined,
    };
  } catch {
    return {
      ...DEFAULT_STUDIO_AI_BRAIN,
      forbiddenPhrases: [...DEFAULT_STUDIO_AI_BRAIN.forbiddenPhrases],
      weeklyTarget: { ...DEFAULT_STUDIO_AI_BRAIN.weeklyTarget },
    };
  }
};

export const saveStudioAiBrain = async (
  config: Omit<StudioAiBrainConfig, "updatedAt" | "updatedBy">,
  actorName: string
) => {
  const ref = doc(db, STUDIO_COLLECTIONS.settings, "ai_brain");
  const cleanPhrases = Array.from(
    new Set(
      (config.forbiddenPhrases || [])
        .map((p) => String(p || "").trim().slice(0, 80))
        .filter(Boolean)
    )
  ).slice(0, 40);

  await setDoc(ref, {
    brandIdentity: String(config.brandIdentity || "").trim().slice(0, 800),
    targetAudience: String(config.targetAudience || "").trim().slice(0, 800),
    forbiddenPhrases: cleanPhrases,
    styleExamples: String(config.styleExamples || "").trim().slice(0, 800),
    weeklyTarget: {
      engagement: Math.max(0, Math.min(30, Math.round(Number(config.weeklyTarget?.engagement) || 0))),
      authority: Math.max(0, Math.min(30, Math.round(Number(config.weeklyTarget?.authority) || 0))),
      sales: Math.max(0, Math.min(30, Math.round(Number(config.weeklyTarget?.sales) || 0))),
    },
    updatedAt: serverTimestamp(),
    updatedBy: actorName.slice(0, 120),
  });
};

// === CATATAN BELAJAR & KOREKSI TUJUAN POSTINGAN LIVE (studio_post_notes) ===
export const loadStudioPostNotes = async (): Promise<Record<string, StudioPostNote>> => {
  try {
    const q = query(collection(db, STUDIO_COLLECTIONS.postNotes), limit(120));
    const snap = await getDocs(q);
    const map: Record<string, StudioPostNote> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as Partial<StudioPostNote>;
      map[d.id] = {
        id: d.id,
        platform: (data.platform as StudioPlatform) || "instagram",
        funnelOverride:
          data.funnelOverride === "engagement" ||
          data.funnelOverride === "authority" ||
          data.funnelOverride === "sales"
            ? data.funnelOverride
            : "",
        learningNote: typeof data.learningNote === "string" ? data.learningNote : "",
        updatedAt: data.updatedAt,
        updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : undefined,
      };
    });
    return map;
  } catch {
    return {};
  }
};

export const saveStudioPostNote = async (
  noteKey: string,
  payload: {
    platform: StudioPlatform;
    funnelOverride?: StudioFunnel | "";
    learningNote: string;
  },
  actorName: string
) => {
  const ref = doc(db, STUDIO_COLLECTIONS.postNotes, noteKey);
  await setDoc(ref, {
    platform: payload.platform,
    funnelOverride:
      payload.funnelOverride === "engagement" ||
      payload.funnelOverride === "authority" ||
      payload.funnelOverride === "sales"
        ? payload.funnelOverride
        : "",
    learningNote: String(payload.learningNote || "").trim().slice(0, 600),
    updatedAt: serverTimestamp(),
    updatedBy: actorName.slice(0, 120),
  });
};

export const buildDefaultAssignmentFromRoles = (
  rolesConfig: StudioRolesConfig
): StudioTeamAssignment => {
  const assignment: StudioTeamAssignment = { ...EMPTY_ASSIGNMENT };
  const entries = Object.entries(rolesConfig.roleAssignments || {});

  const pickFirst = (role: StudioRoleKey) => {
    const found = entries.find(([, entry]) => entry.roles.includes(role));
    return found ? { uid: found[0], name: found[1].name } : { uid: "", name: "" };
  };

  const planner = pickFirst("planner");
  const creator = pickFirst("creator");
  const editor = pickFirst("editor");
  const publisher = pickFirst("publisher");

  assignment.plannerUid = planner.uid;
  assignment.plannerName = planner.name;
  assignment.creatorUid = creator.uid;
  assignment.creatorName = creator.name;
  assignment.editorUid = editor.uid;
  assignment.editorName = editor.name;
  assignment.publisherUid = publisher.uid;
  assignment.publisherName = publisher.name;

  return assignment;
};

export const getNextWorkflowStep = (
  status: ContentStatus
): { nextStatus: ContentStatus; buttonLabel: string } | null => {
  switch (status) {
    case "Ide":
      return { nextStatus: "Terjadwal", buttonLabel: "Jadwalkan" };
    case "Direncanakan":
    case "Terjadwal":
      return { nextStatus: "Produksi", buttonLabel: "Mulai Produksi" };
    case "Produksi":
      return { nextStatus: "Editing", buttonLabel: "Serahkan ke Editor" };
    case "Editing":
      return { nextStatus: "Siap Tayang", buttonLabel: "Ajukan Siap Tayang" };
    case "Siap Tayang":
      return { nextStatus: "Tayang", buttonLabel: "Tandai Tayang" };
    default:
      return null;
  }
};

const getRoleUids = (rolesConfig: StudioRolesConfig, roles: StudioRoleKey[]): string[] => {
  const set = new Set<string>();
  for (const [uid, entry] of Object.entries(rolesConfig.roleAssignments || {})) {
    if (roles.some((r) => entry.roles.includes(r))) {
      set.add(uid);
    }
  }
  return Array.from(set);
};

export const resolveHandoffTargets = (params: {
  content: Pick<StudioContent, "id" | "title" | "assignment" | "status">;
  nextStatus?: ContentStatus;
  eventType?: "status" | "comment";
  rolesConfig: StudioRolesConfig;
  actorUid: string;
  actorName: string;
}): {
  targetUids: string[];
  targetLabel: string;
  title: string;
  message: string;
} => {
  const { content, nextStatus, eventType = "status", rolesConfig, actorUid, actorName } = params;
  if (!rolesConfig.notifyEnabled) {
    return { targetUids: [], targetLabel: "", title: "", message: "" };
  }

  const stage = nextStatus || content.status;
  const uids = new Set<string>();
  let targetLabel = "";
  let headline = "";
  let detail = "";

  const addIfPresent = (uid?: string) => {
    if (uid && uid.trim()) uids.add(uid.trim());
  };

  if (eventType === "comment") {
    if (stage === "Produksi") {
      addIfPresent(content.assignment.creatorUid);
      getRoleUids(rolesConfig, ["creator"]).forEach(addIfPresent);
      targetLabel = "Creator";
    } else if (stage === "Editing") {
      addIfPresent(content.assignment.editorUid);
      getRoleUids(rolesConfig, ["editor"]).forEach(addIfPresent);
      targetLabel = "Editor";
    } else if (stage === "Siap Tayang" || stage === "Terjadwal") {
      addIfPresent(content.assignment.publisherUid);
      getRoleUids(rolesConfig, ["lead", "publisher"]).forEach(addIfPresent);
      targetLabel = "Lead & Publisher";
    } else {
      addIfPresent(content.assignment.plannerUid);
      getRoleUids(rolesConfig, ["planner", "lead"]).forEach(addIfPresent);
      targetLabel = "Tim Konten";
    }
    headline = "Tanabrew Studio - Catatan Baru";
    detail = `${actorName} menulis catatan pada "${content.title}".`;
  } else {
    switch (stage) {
      case "Direncanakan":
        addIfPresent(content.assignment.plannerUid);
        addIfPresent(content.assignment.creatorUid);
        getRoleUids(rolesConfig, ["planner", "creator"]).forEach(addIfPresent);
        targetLabel = "Planner & Creator";
        headline = "Tanabrew Studio - Konten Direncanakan";
        detail = `"${content.title}" masuk jadwal rencana (${actorName}).`;
        break;
      case "Produksi":
        addIfPresent(content.assignment.creatorUid);
        getRoleUids(rolesConfig, ["creator"]).forEach(addIfPresent);
        targetLabel = "Creator";
        headline = "Tanabrew Studio - Giliran Produksi";
        detail = `"${content.title}" siap diproduksi (${actorName}).`;
        break;
      case "Editing":
        addIfPresent(content.assignment.editorUid);
        getRoleUids(rolesConfig, ["editor"]).forEach(addIfPresent);
        targetLabel = "Editor";
        headline = "Tanabrew Studio - Giliran Editing";
        detail = `Bahan "${content.title}" siap diedit (${actorName}).`;
        break;
      case "Siap Tayang":
        addIfPresent(content.assignment.publisherUid);
        getRoleUids(rolesConfig, ["lead", "publisher"]).forEach(addIfPresent);
        targetLabel = "Lead & Publisher";
        headline = "Tanabrew Studio - Siap Tayang";
        detail = `"${content.title}" siap ditinjau & ditayangkan (${actorName}).`;
        break;
      case "Terjadwal":
        addIfPresent(content.assignment.plannerUid);
        addIfPresent(content.assignment.creatorUid);
        getRoleUids(rolesConfig, ["planner", "creator"]).forEach(addIfPresent);
        targetLabel = "Planner & Creator";
        headline = "Tanabrew Studio - Konten Terjadwal";
        detail = `"${content.title}" sudah masuk jadwal dan siap diproduksi (${actorName}).`;
        break;
      case "Tayang":
        getRoleUids(rolesConfig, ["lead"]).forEach(addIfPresent);
        targetLabel = "Lead";
        headline = "Tanabrew Studio - Konten Tayang";
        detail = `"${content.title}" sudah ditandai tayang oleh ${actorName}.`;
        break;
      default:
        break;
    }
  }

  // Jangan kirim notifikasi ke pelaku aksi sendiri
  uids.delete(actorUid);

  return {
    targetUids: Array.from(uids),
    targetLabel,
    title: headline,
    message: detail,
  };
};

export const getMyTurnContents = (
  contents: StudioContent[],
  uid: string,
  rolesConfig: StudioRolesConfig
): StudioContent[] => {
  if (!uid) return [];
  const myRoles = new Set<StudioRoleKey>(rolesConfig.roleAssignments?.[uid]?.roles || []);

  return contents.filter((c) => {
    if (c.status === "Tayang" || c.status === "Batal" || c.status === "Ditunda") return false;
    const a = c.assignment;

    if (c.status === "Produksi") {
      return a.creatorUid === uid || (!a.creatorUid && myRoles.has("creator")) || myRoles.has("creator");
    }
    if (c.status === "Editing") {
      return a.editorUid === uid || myRoles.has("editor");
    }
    if (c.status === "Siap Tayang") {
      return a.publisherUid === uid || myRoles.has("lead") || myRoles.has("publisher");
    }
    if (c.status === "Terjadwal") {
      return a.publisherUid === uid || myRoles.has("publisher");
    }
    if (c.status === "Direncanakan" || c.status === "Ide") {
      return a.plannerUid === uid || (c.status === "Direncanakan" && a.creatorUid === uid) || myRoles.has("planner");
    }
    return false;
  });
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
export const loadStudioIdeas = async (maxRows = 150): Promise<StudioIdea[]> => {
  const q = query(
    collection(db, STUDIO_COLLECTIONS.ideas),
    orderBy("createdAt", "desc"),
    limit(maxRows)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const raw = d.data() as Partial<StudioIdea>;
    return {
      id: d.id,
      title: String(raw.title || ""),
      description: String(raw.description || ""),
      uploadDate: typeof raw.uploadDate === "string" ? raw.uploadDate : "",
      pillarId: String(raw.pillarId || ""),
      pillarName: String(raw.pillarName || "Umum"),
      funnel: raw.funnel,
      mainIdea: String(raw.mainIdea || ""),
      referenceNote: raw.referenceNote,
      referenceImageUrl: raw.referenceImageUrl,
      referenceLinks: Array.isArray(raw.referenceLinks) ? raw.referenceLinks : [],
      platforms: Array.isArray(raw.platforms) && raw.platforms.length > 0 ? raw.platforms : ["instagram"],
      formats: Array.isArray(raw.formats) ? raw.formats : [],
      priority: raw.priority || "Sedang",
      proposedByUid: String(raw.proposedByUid || ""),
      proposedByName: String(raw.proposedByName || ""),
      status: raw.status || "Plan",
      convertedContentId: raw.convertedContentId,
      createdAt: raw.createdAt,
      createdBy: String(raw.createdBy || ""),
      updatedAt: raw.updatedAt,
      updatedBy: String(raw.updatedBy || ""),
    };
  });
};

export const createStudioIdea = async (
  data: Omit<StudioIdea, "id" | "createdAt" | "updatedAt">,
  actor: { uid: string; name: string }
): Promise<string> => {
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.ideas), stripUndefinedDeep({
    ...data,
    uploadDate: data.uploadDate || "",
    priority: data.priority || "Sedang",
    status: data.status || "Plan",
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  }));
  await logStudioActivity({
    action: "Ide dibuat",
    detail: `Menambahkan ide "${data.title}"${data.uploadDate ? ` (jadwal ${data.uploadDate})` : ""}.`,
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
  // Buang field immutable agar tidak pernah melanggar live firestore.rules
  const {
    id: _ignoreId,
    createdAt: _ignoreCreatedAt,
    createdBy: _ignoreCreatedBy,
    proposedByUid: _ignoreProposedByUid,
    ...rest
  } = patch as Partial<StudioIdea>;
  await updateDoc(doc(db, STUDIO_COLLECTIONS.ideas, id), stripUndefinedDeep({
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  }));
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
      funnel:
        raw.funnel === "engagement" || raw.funnel === "authority" || raw.funnel === "sales"
          ? raw.funnel
          : undefined,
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
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.contents), stripUndefinedDeep({
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  }));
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
  await updateDoc(doc(db, STUDIO_COLLECTIONS.contents, id), stripUndefinedDeep({
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  }));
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
  const ref = await addDoc(collection(db, STUDIO_COLLECTIONS.variants), stripUndefinedDeep({
    ...data,
    createdAt: serverTimestamp(),
    createdBy: actor.name,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  }));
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
  await updateDoc(doc(db, STUDIO_COLLECTIONS.variants, id), stripUndefinedDeep({
    ...rest,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name,
  }));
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

// === ASSET LINKS (Drive/Canva/Figma, hemat kuota Firebase Storage) ===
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
