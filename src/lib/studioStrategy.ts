import {
  DEFAULT_STUDIO_AI_BRAIN,
  type ContentVariant,
  type StudioContent,
  type StudioFunnel,
  type StudioPlatform,
  type StudioPostNote,
  type StudioWeeklyTarget,
} from "@/types/studio";
import { calculateEngagementRate, normalizePerformanceUrl } from "@/lib/studioService";

export type PostVerdictKey =
  | "unggulan"
  | "stabil"
  | "perlu_poles"
  | "ganti_pola"
  | "baru_tayang";

export interface PostVerdictResult {
  verdict: PostVerdictKey;
  label: string;
  bg: string;
  reason: string;
  viewsRatio: number | null;
  erValue: number | null;
}

export interface StrategyLivePostInput {
  id: string;
  platform?: StudioPlatform;
  title: string;
  caption?: string;
  permalink?: string;
  timestamp?: string;
  recordedAt?: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}

const SALES_KEYWORDS = [
  "harga",
  "promo",
  "diskon",
  "order",
  "pesan",
  "beli",
  "ready",
  "restock",
  "stok baru",
  "pricelist",
  "price list",
  "link di bio",
  "shopee",
  "tokped",
  "tokopedia",
  "whatsapp",
  "dm info",
  "dm 'info'",
  "gratis ongkir",
  "open po",
  "pre-order",
  "house blend",
  "1kg",
  "200gr",
  "250gr",
  "rp ",
];

const AUTHORITY_KEYWORDS = [
  "cara ",
  "tips",
  "alasan",
  "beda ",
  "perbedaan",
  "metode",
  "pengolahan",
  "sangrai",
  "roasting",
  "roast",
  "kalibrasi",
  "ekstraksi",
  "giling",
  "grind",
  "resep",
  "proses",
  "tutorial",
  "review",
  "kenapa ",
  "kesalahan",
  "panduan",
  "tasting notes",
  "washed",
  "natural",
  "honey",
  "fermentasi",
  "espresso",
  "v60",
];

export const getPostNoteKey = (platform: StudioPlatform, postId: string): string =>
  `${platform}_${String(postId || "").replace(/[^a-zA-Z0-9_-]/g, "_")}`;

/**
 * Klasifikasi tujuan konten otomatis 0-token berdasarkan teks caption/utas.
 * Prioritas: Jualan (Sales) -> Kepercayaan (Authority) -> Jangkauan (Engagement).
 */
export const detectPostFunnel = (text?: string): StudioFunnel => {
  const clean = String(text || "").toLowerCase().trim();
  if (!clean) return "engagement";

  const hasSales =
    SALES_KEYWORDS.some((kw) => clean.includes(kw)) ||
    /\b\d+\s?(rb|ribu|k)\b/i.test(clean);
  if (hasSales) return "sales";

  const hasAuthority = AUTHORITY_KEYWORDS.some((kw) => clean.includes(kw));
  if (hasAuthority) return "authority";

  return "engagement";
};

export const resolvePostFunnel = (
  post: { id: string; platform?: StudioPlatform; title?: string; caption?: string },
  notesMap: Record<string, StudioPostNote>
): { funnel: StudioFunnel; isManual: boolean } => {
  const plat = post.platform || "instagram";
  const note = notesMap[getPostNoteKey(plat, post.id)];
  if (
    note?.funnelOverride === "engagement" ||
    note?.funnelOverride === "authority" ||
    note?.funnelOverride === "sales"
  ) {
    return { funnel: note.funnelOverride, isManual: true };
  }
  return {
    funnel: detectPostFunnel(`${post.title || ""} ${post.caption || ""}`),
    isManual: false,
  };
};

const parsePostTimestampMs = (post: { timestamp?: string; recordedAt?: string }): number | null => {
  const raw = post.timestamp || post.recordedAt;
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

const computePostEr = (post: StrategyLivePostInput): number | null => {
  const plat = post.platform || "instagram";
  return calculateEngagementRate({
    reach: plat === "instagram" ? post.reach : 0,
    views: post.views,
    likes: post.likes,
    comments: post.comments,
    shares: post.shares,
    saves: post.saves,
  });
};

const VERDICT_STYLES: Record<PostVerdictKey, { label: string; bg: string }> = {
  unggulan: { label: "Unggulan", bg: "#C8E6C3" },
  stabil: { label: "Stabil", bg: "#A5E8F5" },
  perlu_poles: { label: "Perlu Poles", bg: "#F6D658" },
  ganti_pola: { label: "Ganti Pola", bg: "#F4B6C2" },
  baru_tayang: { label: "Baru Tayang", bg: "#E6E3DC" },
};

const HOURS_48_MS = 48 * 60 * 60 * 1000;

/**
 * Penilaian otomatis performa postingan terhadap baseline rata-rata platform yang sama.
 * Postingan < 48 jam selalu diberi status "Baru Tayang" agar tidak salah vonis.
 */
export const computePostVerdict = (
  post: StrategyLivePostInput,
  platformPeers: StrategyLivePostInput[],
  nowMs: number = Date.now()
): PostVerdictResult => {
  const erValue = computePostEr(post);
  const tsMs = parsePostTimestampMs(post);

  if (tsMs !== null && nowMs - tsMs < HOURS_48_MS && nowMs >= tsMs) {
    return {
      verdict: "baru_tayang",
      ...VERDICT_STYLES.baru_tayang,
      reason:
        "Umur postingan masih di bawah 48 jam. Status otomatis akan aktif setelah lewat 48 jam agar penilaiannya adil.",
      viewsRatio: null,
      erValue,
    };
  }

  const validViews = platformPeers.map((p) => p.views).filter((v) => v > 0);
  const validErs = platformPeers
    .map((p) => computePostEr(p))
    .filter((v): v is number => v !== null && v >= 0);

  const avgViews =
    validViews.length > 0
      ? validViews.reduce((s, v) => s + v, 0) / validViews.length
      : post.views || 0;
  const avgEr =
    validErs.length > 0
      ? validErs.reduce((s, v) => s + v, 0) / validErs.length
      : erValue || 0;

  const viewsRatio = avgViews > 0 ? Number((post.views / avgViews).toFixed(2)) : null;
  const erRatio = avgEr > 0 && erValue !== null ? erValue / avgEr : null;

  if (viewsRatio !== null && ((viewsRatio >= 1.5 && (erRatio === null || erRatio >= 0.95)) || viewsRatio >= 2.0)) {
    return {
      verdict: "unggulan",
      ...VERDICT_STYLES.unggulan,
      reason: `Views ${viewsRatio.toFixed(1)}x di atas rata-rata akun platform ini. Pola topik & pembukanya sangat kuat, layak dibuat sekuel atau variasi lanjutannya.`,
      viewsRatio,
      erValue,
    };
  }

  if (
    viewsRatio !== null &&
    viewsRatio >= 0.85 &&
    (erRatio === null || erRatio >= 0.85)
  ) {
    return {
      verdict: "stabil",
      ...VERDICT_STYLES.stabil,
      reason: `Performa sehat di sekitar rata-rata akun (${viewsRatio.toFixed(1)}x views). Pertahankan format dan ritme penyampaian seperti ini.`,
      viewsRatio,
      erValue,
    };
  }

  if (
    platformPeers.length >= 4 &&
    viewsRatio !== null &&
    viewsRatio < 0.6 &&
    (erRatio === null || erRatio < 0.7)
  ) {
    return {
      verdict: "ganti_pola",
      ...VERDICT_STYLES.ganti_pola,
      reason: `Views (${viewsRatio.toFixed(1)}x) dan interaksi sama-sama jauh di bawah rata-rata akun. Coba ganti sudut pandang topik atau formatnya.`,
      viewsRatio,
      erValue,
    };
  }

  // Perlu Poles dengan diagnosis spesifik
  let reason =
    "Performa masih bisa didorong lebih tinggi. Evaluasi 3 detik pembuka dan kejelasan ajakan di akhir konten.";
  if (viewsRatio !== null && viewsRatio >= 1.1 && erRatio !== null && erRatio < 0.85) {
    reason = `Views sudah bagus (${viewsRatio.toFixed(1)}x rata-rata), tapi interaksi masih rendah. Pembuka sudah kena, perkuat isi utama & ajakan komentar/simpan di akhir.`;
  } else if (viewsRatio !== null && viewsRatio < 0.85 && erRatio !== null && erRatio >= 1.0) {
    reason =
      "Interaksi penonton yang nonton sebenarnya tinggi, tapi jangkauan views masih kecil. Isi sudah bagus, perkuat kalimat pembuka 3 detik awal atau sampulnya.";
  }

  return {
    verdict: "perlu_poles",
    ...VERDICT_STYLES.perlu_poles,
    reason,
    viewsRatio,
    erValue,
  };
};

const toLocalIsoDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

/**
 * Mengembalikan rentang Senin - Minggu dalam format YYYY-MM-DD (zona lokal).
 */
export const getWeekBoundsIso = (referenceDate: Date = new Date()): { startIso: string; endIso: string } => {
  const base = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const day = base.getDay(); // 0 = Minggu, 1 = Senin ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { startIso: toLocalIsoDate(monday), endIso: toLocalIsoDate(sunday) };
};

export interface WeeklyFunnelSummary {
  startIso: string;
  endIso: string;
  counts: Record<StudioFunnel, number>;
  target: StudioWeeklyTarget;
  totalCount: number;
  totalTarget: number;
  spontaneousCount: number;
}

const normalizeMatchTitle = (raw?: string): string =>
  String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);

/**
 * Menghitung komposisi tujuan konten minggu berjalan secara otomatis:
 * menggabungkan konten terjadwal di Kalender + postingan spontan live IG/Threads/TikTok
 * dengan deduplikasi URL & judul agar tidak pernah dihitung ganda.
 */
export const computeWeeklyFunnelSummary = (params: {
  contents: StudioContent[];
  variants: ContentVariant[];
  livePosts: StrategyLivePostInput[];
  postNotes: Record<string, StudioPostNote>;
  weeklyTarget?: StudioWeeklyTarget;
  referenceDate?: Date;
}): WeeklyFunnelSummary => {
  const { startIso, endIso } = getWeekBoundsIso(params.referenceDate);
  const target: StudioWeeklyTarget = {
    engagement: Math.max(0, Number(params.weeklyTarget?.engagement ?? DEFAULT_STUDIO_AI_BRAIN.weeklyTarget.engagement)),
    authority: Math.max(0, Number(params.weeklyTarget?.authority ?? DEFAULT_STUDIO_AI_BRAIN.weeklyTarget.authority)),
    sales: Math.max(0, Number(params.weeklyTarget?.sales ?? DEFAULT_STUDIO_AI_BRAIN.weeklyTarget.sales)),
  };

  const counts: Record<StudioFunnel, number> = {
    engagement: 0,
    authority: 0,
    sales: 0,
  };

  const countedContentIds = new Set<string>();
  const matchedUrls = new Set<string>();
  const matchedTitles = new Set<string>();

  const contentMap = new Map(params.contents.map((c) => [c.id, c]));

  // 1. Hitung dari Variasi yang punya tanggal tayang di minggu berjalan
  for (const v of params.variants) {
    if (!v.publishingDate || v.publishingDate < startIso || v.publishingDate > endIso) continue;
    if (v.status === "Batal") continue;

    const urlKey = normalizePerformanceUrl(v.publishedUrl);
    if (urlKey) matchedUrls.add(urlKey);

    if (countedContentIds.has(v.contentId)) continue;
    const parent = contentMap.get(v.contentId);
    if (parent?.status === "Batal") continue;

    countedContentIds.add(v.contentId);
    const titleKey = normalizeMatchTitle(parent?.title || v.contentTitle);
    if (titleKey) matchedTitles.add(titleKey);

    const funnel: StudioFunnel =
      parent?.funnel ||
      detectPostFunnel(`${parent?.title || v.contentTitle} ${parent?.description || v.caption}`);
    counts[funnel] += 1;
  }

  // 2. Hitung dari Konten yang punya deadline produksi minggu ini (dan belum punya variant minggu ini)
  for (const c of params.contents) {
    if (countedContentIds.has(c.id)) continue;
    if (c.status === "Batal") continue;
    if (!c.productionDeadline || c.productionDeadline < startIso || c.productionDeadline > endIso) {
      continue;
    }

    countedContentIds.add(c.id);
    const titleKey = normalizeMatchTitle(c.title);
    if (titleKey) matchedTitles.add(titleKey);

    const funnel: StudioFunnel =
      c.funnel || detectPostFunnel(`${c.title} ${c.description}`);
    counts[funnel] += 1;
  }

  // 3. Tambahkan postingan spontan Live IG/Threads/TikTok minggu ini (anti-dobel)
  let spontaneousCount = 0;
  for (const post of params.livePosts) {
    const postIso =
      (post.recordedAt && /^\d{4}-\d{2}-\d{2}/.test(post.recordedAt)
        ? post.recordedAt.slice(0, 10)
        : "") ||
      (post.timestamp && /^\d{4}-\d{2}-\d{2}/.test(post.timestamp)
        ? post.timestamp.slice(0, 10)
        : "");
    if (!postIso || postIso < startIso || postIso > endIso) continue;

    const urlKey = normalizePerformanceUrl(post.permalink || "");
    const titleKey = normalizeMatchTitle(post.title || post.caption);

    if ((urlKey && matchedUrls.has(urlKey)) || (titleKey && matchedTitles.has(titleKey))) {
      continue;
    }

    if (urlKey) matchedUrls.add(urlKey);
    if (titleKey) matchedTitles.add(titleKey);

    const resolved = resolvePostFunnel(post, params.postNotes);
    counts[resolved.funnel] += 1;
    spontaneousCount += 1;
  }

  const totalCount = counts.engagement + counts.authority + counts.sales;
  const totalTarget = target.engagement + target.authority + target.sales;

  return {
    startIso,
    endIso,
    counts,
    target,
    totalCount,
    totalTarget,
    spontaneousCount,
  };
};

const MATCH_STOP_WORDS = new Set([
  "tanabrew",
  "kopi",
  "coffee",
  "roastery",
  "yang",
  "dari",
  "untuk",
  "dengan",
  "buat",
  "bisa",
  "atau",
  "pada",
  "konten",
  "video",
  "reels",
  "post",
  "baru",
  "hari",
  "minggu",
]);

const extractSignificantTokens = (raw?: string): string[] =>
  Array.from(
    new Set(
      String(raw || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !MATCH_STOP_WORDS.has(w))
    )
  );

/**
 * Mencari postingan live (IG/Threads/TikTok) yang judul/caption-nya cocok dengan judul konten produksi,
 * mengembalikan paling banyak 1 kandidat terbaik per platform.
 */
export const findMatchingLivePosts = <T extends Pick<StrategyLivePostInput, "id" | "platform" | "title" | "caption" | "permalink">>(
  contentTitle: string,
  livePosts: T[]
): T[] => {
  const titleTokens = extractSignificantTokens(contentTitle);
  if (titleTokens.length === 0 || livePosts.length === 0) return [];

  const requiredHits = titleTokens.length === 1 ? 1 : Math.min(2, titleTokens.length);
  const bestByPlatform = new Map<StudioPlatform, { post: T; score: number }>();

  for (const post of livePosts) {
    const plat = post.platform || "instagram";
    const hay = `${post.title || ""} ${post.caption || ""}`.toLowerCase();
    let hits = 0;
    for (const token of titleTokens) {
      if (hay.includes(token)) hits += 1;
    }
    if (hits < requiredHits) continue;
    const prev = bestByPlatform.get(plat);
    if (!prev || hits > prev.score) {
      bestByPlatform.set(plat, { post, score: hits });
    }
  }

  return Array.from(bestByPlatform.values()).map((x) => x.post);
};
