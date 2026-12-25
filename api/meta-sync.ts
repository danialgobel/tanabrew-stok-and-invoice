import type { App } from "firebase-admin/app";

type ApiRequest = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: any;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string | string[]) => void;
  json: (data: any) => void;
  send: (body: any) => void;
};

const GRAPH_BASE = "https://graph.facebook.com/v22.0";

const ALLOWED_ORIGINS = new Set([
  "https://tanabrew-stok-and-invoice.vercel.app",
  "https://localhost",
  "capacitor://localhost",
]);

const applyCors = (req: ApiRequest, res: ApiResponse) => {
  const originRaw = req.headers?.origin || req.headers?.Origin;
  const origin = Array.isArray(originRaw) ? originRaw[0] : originRaw || "";
  if (
    ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/tanabrew-stok-and-invoice[a-z0-9-]*\.vercel\.app$/i.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/i.test(origin)
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
};

let adminAppPromise: Promise<App> | null = null;
const getAdminApp = async (): Promise<App> => {
  if (!adminAppPromise) {
    adminAppPromise = (async () => {
      const { cert, getApps, initializeApp } = await import("firebase-admin/app");
      const existing = getApps()[0];
      if (existing) return existing;
      const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON");
      const sa = JSON.parse(raw);
      return initializeApp({
        credential: cert({
          projectId: sa.project_id || sa.projectId,
          clientEmail: sa.client_email || sa.clientEmail,
          privateKey: String(sa.private_key || sa.privateKey || "").replace(/\\n/g, "\n"),
        }),
      });
    })().catch((e) => {
      adminAppPromise = null;
      throw e;
    });
  }
  return adminAppPromise;
};

const verifyBearerToken = async (req: ApiRequest): Promise<boolean> => {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader || "";
  const token = raw.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  try {
    const { getAuth } = await import("firebase-admin/auth");
    const decoded = await getAuth(await getAdminApp()).verifyIdToken(token);
    return Boolean(decoded?.uid);
  } catch {
    return false;
  }
};

const safeNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
};

const deriveTitle = (caption?: string): string => {
  const raw = String(caption || "").trim();
  if (!raw) return "Postingan Instagram";
  const firstLine = raw.split(/\r?\n/)[0].trim();
  return firstLine.length > 72 ? `${firstLine.slice(0, 69)}...` : firstLine;
};

const deriveFormat = (mediaType?: string, productType?: string): string => {
  if (productType === "REELS") return "Reels";
  if (mediaType === "CAROUSEL_ALBUM") return "Carousel";
  if (mediaType === "VIDEO") return "Reels";
  return "Feed Foto";
};

interface DailyInsightPoint {
  date: string;
  label: string;
  reach: number;
  views: number;
}

async function fetchDailyAccountInsights(
  igUserId: string,
  accessToken: string,
  days = 14
): Promise<DailyInsightPoint[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const sinceSec = nowSec - days * 24 * 60 * 60;

  const map = new Map<string, { reach: number; views: number }>();

  // Tarik reach harian (period=day)
  try {
    const reachUrl = `${GRAPH_BASE}/${encodeURIComponent(
      igUserId
    )}/insights?metric=reach&period=day&since=${sinceSec}&until=${nowSec}&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(reachUrl);
    if (res.ok) {
      const json: any = await res.json().catch(() => ({}));
      const series = Array.isArray(json?.data) ? json.data : [];
      for (const metricObj of series) {
        if (metricObj?.name === "reach" && Array.isArray(metricObj?.values)) {
          for (const v of metricObj.values) {
            const iso = String(v?.end_time || "").slice(0, 10);
            if (!iso) continue;
            const cur = map.get(iso) || { reach: 0, views: 0 };
            cur.reach = safeNum(v?.value);
            map.set(iso, cur);
          }
        }
      }
    }
  } catch {
    // Abaikan jika gagal — fallback tetap aman
  }

  // Tarik views harian (period=day, tersedia di v22+)
  try {
    const viewsUrl = `${GRAPH_BASE}/${encodeURIComponent(
      igUserId
    )}/insights?metric=views&period=day&since=${sinceSec}&until=${nowSec}&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(viewsUrl);
    if (res.ok) {
      const json: any = await res.json().catch(() => ({}));
      const series = Array.isArray(json?.data) ? json.data : [];
      for (const metricObj of series) {
        if (metricObj?.name === "views" && Array.isArray(metricObj?.values)) {
          for (const v of metricObj.values) {
            const iso = String(v?.end_time || "").slice(0, 10);
            if (!iso) continue;
            const cur = map.get(iso) || { reach: 0, views: 0 };
            cur.views = safeNum(v?.value);
            map.set(iso, cur);
          }
        }
      }
    }
  } catch {
    // Abaikan jika akun belum mengembalikan views time-series
  }

  const formatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => {
      const [y, m, d] = date.split("-").map(Number);
      const label = y && m && d ? formatter.format(new Date(y, m - 1, d)) : date;
      return {
        date,
        label,
        reach: val.reach,
        views: val.views,
      };
    });
}

async function fetchMediaInsights(
  mediaId: string,
  accessToken: string
): Promise<{ ok: boolean; views: number; reach: number; saves: number; shares: number }> {
  try {
    const url = `${GRAPH_BASE}/${encodeURIComponent(
      mediaId
    )}/insights?metric=views,reach,saved,shares&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: false, views: 0, reach: 0, saves: 0, shares: 0 };
    }
    const json: any = await res.json().catch(() => ({}));
    const list: any[] = Array.isArray(json?.data) ? json.data : [];
    const map: Record<string, number> = {};
    for (const item of list) {
      const name = String(item?.name || "");
      const val = item?.values?.[0]?.value ?? item?.total_value?.value ?? 0;
      map[name] = safeNum(val);
    }
    return {
      ok: true,
      views: map.views || 0,
      reach: map.reach || 0,
      saves: map.saved || 0,
      shares: map.shares || 0,
    };
  } catch {
    return { ok: false, views: 0, reach: 0, saves: 0, shares: 0 };
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const isAuthorized = await verifyBearerToken(req);
  if (!isAuthorized) {
    return res.status(401).json({
      connected: false,
      reason: "UNAUTHORIZED",
      error: "Autentikasi login Tanabrew diperlukan.",
    });
  }

  const accessToken = (process.env.META_IG_ACCESS_TOKEN || "").trim();
  const igUserId = (process.env.META_IG_USER_ID || "").trim();

  if (!accessToken || !igUserId) {
    return res.status(200).json({
      connected: false,
      reason: "MISSING_CONFIG",
      message: "META_IG_ACCESS_TOKEN atau META_IG_USER_ID belum diatur di Vercel.",
      account: null,
      insightsAvailable: false,
      posts: [],
    });
  }

  const rawLimit = Number(req.query?.limit ?? req.body?.limit ?? 12);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.round(rawLimit), 1), 24) : 12;

  try {
    const profileUrl = `${GRAPH_BASE}/${encodeURIComponent(
      igUserId
    )}?fields=id,username,name,followers_count,follows_count,media_count,profile_picture_url&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const mediaUrl = `${GRAPH_BASE}/${encodeURIComponent(
      igUserId
    )}/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=${limit}&access_token=${encodeURIComponent(
      accessToken
    )}`;

    const [profileRes, mediaRes, dailyInsights] = await Promise.all([
      fetch(profileUrl),
      fetch(mediaUrl),
      fetchDailyAccountInsights(igUserId, accessToken, 14),
    ]);

    if (!profileRes.ok) {
      return res.status(502).json({
        connected: false,
        reason: "META_API_ERROR",
        error: "Gagal mengambil data profil dari Meta Graph API.",
      });
    }

    const profile: any = await profileRes.json();
    const mediaPayload: any = mediaRes.ok ? await mediaRes.json().catch(() => ({})) : {};
    const rawItems: any[] = Array.isArray(mediaPayload?.data) ? mediaPayload.data : [];

    // Probe insights pada item pertama: jika izin instagram_manage_insights belum aktif, lewati sisanya
    let insightsAvailable = false;
    const insightsMap = new Map<string, { views: number; reach: number; saves: number; shares: number }>();

    if (rawItems.length > 0) {
      const firstInsight = await fetchMediaInsights(String(rawItems[0].id), accessToken);
      if (firstInsight.ok) {
        insightsAvailable = true;
        insightsMap.set(String(rawItems[0].id), firstInsight);
        const rest = rawItems.slice(1, 12);
        const restResults = await Promise.all(
          rest.map(async (item) => ({
            id: String(item.id),
            data: await fetchMediaInsights(String(item.id), accessToken),
          }))
        );
        for (const r of restResults) {
          if (r.data.ok) insightsMap.set(r.id, r.data);
        }
      }
    }

    const posts = rawItems.map((item) => {
      const id = String(item.id || "");
      const ins = insightsMap.get(id);
      const ts = String(item.timestamp || "");
      return {
        id,
        title: deriveTitle(item.caption),
        caption: String(item.caption || ""),
        mediaType: String(item.media_type || "IMAGE"),
        format: deriveFormat(item.media_type, item.media_product_type),
        thumbnailUrl: String(item.thumbnail_url || item.media_url || ""),
        permalink: String(item.permalink || ""),
        timestamp: ts,
        recordedAt: ts.length >= 10 ? ts.slice(0, 10) : new Date().toISOString().slice(0, 10),
        likes: safeNum(item.like_count),
        comments: safeNum(item.comments_count),
        views: ins?.views || 0,
        reach: ins?.reach || 0,
        saves: ins?.saves || 0,
        shares: ins?.shares || 0,
      };
    });

    res.setHeader("Cache-Control", "private, max-age=60");
    return res.status(200).json({
      connected: true,
      account: {
        id: String(profile.id || igUserId),
        username: String(profile.username || ""),
        name: String(profile.name || profile.username || "Instagram"),
        followersCount: safeNum(profile.followers_count),
        followsCount: safeNum(profile.follows_count),
        mediaCount: safeNum(profile.media_count),
        profilePictureUrl: String(profile.profile_picture_url || ""),
      },
      insightsAvailable,
      dailyInsights,
      syncedAt: new Date().toISOString(),
      posts,
    });
  } catch (error: any) {
    console.error("[meta-sync] Error:", error?.message || error);
    return res.status(500).json({
      connected: false,
      reason: "INTERNAL_ERROR",
      error: "Gagal terhubung ke Meta Graph API.",
    });
  }
}
