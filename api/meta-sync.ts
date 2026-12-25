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
const THREADS_BASE = "https://graph.threads.net/v1.0";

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

const deriveThreadsTitle = (text?: string): string => {
  const raw = String(text || "").trim();
  if (!raw) return "Utas Threads";
  const firstLine = raw.split(/\r?\n/)[0].trim();
  return firstLine.length > 72 ? `${firstLine.slice(0, 69)}...` : firstLine;
};

const deriveThreadsFormat = (mediaType?: string): string => {
  if (mediaType === "CAROUSEL_ALBUM") return "Utas Carousel";
  if (mediaType === "VIDEO") return "Utas Video";
  if (mediaType === "IMAGE") return "Utas Foto";
  if (mediaType === "REPOST_FACADE") return "Repost";
  return "Utas Teks";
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

async function fetchThreadsPostInsights(
  mediaId: string,
  accessToken: string
): Promise<{ ok: boolean; views: number; likes: number; replies: number; reposts: number; quotes: number }> {
  try {
    const url = `${THREADS_BASE}/${encodeURIComponent(
      mediaId
    )}/insights?metric=views,likes,replies,reposts,quotes&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: false, views: 0, likes: 0, replies: 0, reposts: 0, quotes: 0 };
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
      likes: map.likes || 0,
      replies: map.replies || 0,
      reposts: map.reposts || 0,
      quotes: map.quotes || 0,
    };
  } catch {
    return { ok: false, views: 0, likes: 0, replies: 0, reposts: 0, quotes: 0 };
  }
}

async function fetchThreadsLiveData(limit: number) {
  const threadsToken = (process.env.META_THREADS_ACCESS_TOKEN || "").trim();
  const threadsUserId = (process.env.META_THREADS_USER_ID || "").trim();

  if (!threadsToken || !threadsUserId) {
    return {
      connected: false,
      reason: "MISSING_CONFIG",
      account: null,
      insightsAvailable: false,
      dailyInsights: [] as DailyInsightPoint[],
      posts: [] as any[],
    };
  }

  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const sinceSec = nowSec - 14 * 24 * 60 * 60;

    const profileUrl = `${THREADS_BASE}/${encodeURIComponent(
      threadsUserId
    )}?fields=id,username,name,threads_profile_picture_url,threads_biography&access_token=${encodeURIComponent(
      threadsToken
    )}`;
    const postsUrl = `${THREADS_BASE}/${encodeURIComponent(
      threadsUserId
    )}/threads?fields=id,media_product_type,media_type,media_url,thumbnail_url,children{media_url,thumbnail_url,media_type},permalink,text,timestamp,is_quote_post&limit=${limit}&access_token=${encodeURIComponent(
      threadsToken
    )}`;
    const accountInsightsUrl = `${THREADS_BASE}/${encodeURIComponent(
      threadsUserId
    )}/threads_insights?metric=views,followers_count&since=${sinceSec}&until=${nowSec}&access_token=${encodeURIComponent(
      threadsToken
    )}`;

    const [profileRes, postsRes, insightsRes] = await Promise.all([
      fetch(profileUrl),
      fetch(postsUrl),
      fetch(accountInsightsUrl).catch(() => null),
    ]);

    if (!profileRes.ok) {
      return {
        connected: false,
        reason: "THREADS_API_ERROR",
        error: "Gagal mengambil profil dari Threads API.",
        account: null,
        insightsAvailable: false,
        dailyInsights: [] as DailyInsightPoint[],
        posts: [] as any[],
      };
    }

    const profile: any = await profileRes.json();
    const postsPayload: any = postsRes.ok ? await postsRes.json().catch(() => ({})) : {};
    const rawItems: any[] = Array.isArray(postsPayload?.data) ? postsPayload.data : [];

    // Parse followers_count & daily views dari threads_insights
    let followersCount = 0;
    const dailyMap = new Map<string, number>();
    if (insightsRes && insightsRes.ok) {
      const insJson: any = await insightsRes.json().catch(() => ({}));
      const metrics: any[] = Array.isArray(insJson?.data) ? insJson.data : [];
      for (const m of metrics) {
        if (m?.name === "followers_count") {
          followersCount = safeNum(m?.total_value?.value ?? m?.values?.[0]?.value ?? 0);
        } else if (m?.name === "views" && Array.isArray(m?.values)) {
          for (const v of m.values) {
            const iso = String(v?.end_time || "").slice(0, 10);
            if (iso) dailyMap.set(iso, safeNum(v?.value));
          }
        }
      }
    }

    const formatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
    const dailyInsights: DailyInsightPoint[] = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, views]) => {
        const [y, m, d] = date.split("-").map(Number);
        const label = y && m && d ? formatter.format(new Date(y, m - 1, d)) : date;
        return { date, label, reach: views, views };
      });

    // Probe insights per utas
    let insightsAvailable = false;
    const insightsMap = new Map<
      string,
      { views: number; likes: number; replies: number; reposts: number; quotes: number }
    >();

    if (rawItems.length > 0) {
      const first = await fetchThreadsPostInsights(String(rawItems[0].id), threadsToken);
      if (first.ok) {
        insightsAvailable = true;
        insightsMap.set(String(rawItems[0].id), first);
        const rest = rawItems.slice(1, 16);
        const restRes = await Promise.all(
          rest.map(async (item) => ({
            id: String(item.id),
            data: await fetchThreadsPostInsights(String(item.id), threadsToken),
          }))
        );
        for (const r of restRes) {
          if (r.data.ok) insightsMap.set(r.id, r.data);
        }
      }
    }

    const posts = rawItems.map((item) => {
      const id = String(item.id || "");
      const ins = insightsMap.get(id);
      const ts = String(item.timestamp || "");
      const child0 = Array.isArray(item?.children?.data) ? item.children.data[0] : null;
      const thumb = String(
        item.thumbnail_url ||
          item.media_url ||
          child0?.thumbnail_url ||
          child0?.media_url ||
          ""
      );
      const reposts = ins?.reposts || 0;
      const quotes = ins?.quotes || 0;
      const replies = ins?.replies || 0;
      const views = ins?.views || 0;
      return {
        id,
        platform: "threads" as const,
        title: deriveThreadsTitle(item.text),
        caption: String(item.text || ""),
        mediaType: String(item.media_type || "TEXT_POST"),
        format: deriveThreadsFormat(item.media_type),
        thumbnailUrl: thumb,
        permalink: String(item.permalink || ""),
        timestamp: ts,
        recordedAt: ts.length >= 10 ? ts.slice(0, 10) : new Date().toISOString().slice(0, 10),
        likes: ins?.likes || 0,
        comments: replies,
        views,
        reach: views,
        saves: 0,
        shares: reposts + quotes,
        reposts,
        quotes,
      };
    });

    return {
      connected: true,
      account: {
        id: String(profile.id || threadsUserId),
        username: String(profile.username || ""),
        name: String(profile.name || profile.username || "Threads"),
        followersCount,
        followsCount: 0,
        mediaCount: rawItems.length,
        profilePictureUrl: String(profile.threads_profile_picture_url || ""),
      },
      insightsAvailable,
      dailyInsights,
      posts,
    };
  } catch (err: any) {
    console.error("[meta-sync:threads] Error:", err?.message || err);
    return {
      connected: false,
      reason: "THREADS_INTERNAL_ERROR",
      error: "Gagal terhubung ke Threads API.",
      account: null,
      insightsAvailable: false,
      dailyInsights: [] as DailyInsightPoint[],
      posts: [] as any[],
    };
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

  const rawLimit = Number(req.query?.limit ?? req.body?.limit ?? 12);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.round(rawLimit), 1), 24) : 12;

  const threadsPromise = fetchThreadsLiveData(limit);

  if (!accessToken || !igUserId) {
    const threads = await threadsPromise;
    return res.status(200).json({
      connected: false,
      reason: "MISSING_CONFIG",
      message: "META_IG_ACCESS_TOKEN atau META_IG_USER_ID belum diatur di Vercel.",
      account: null,
      insightsAvailable: false,
      dailyInsights: [],
      posts: [],
      threads,
    });
  }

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

    const [profileRes, mediaRes, dailyInsights, threads] = await Promise.all([
      fetch(profileUrl),
      fetch(mediaUrl),
      fetchDailyAccountInsights(igUserId, accessToken, 14),
      threadsPromise,
    ]);

    if (!profileRes.ok) {
      return res.status(200).json({
        connected: false,
        reason: "META_API_ERROR",
        error: "Gagal mengambil data profil dari Meta Graph API.",
        account: null,
        insightsAvailable: false,
        dailyInsights: [],
        posts: [],
        threads,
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
        const rest = rawItems.slice(1, 16);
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
        platform: "instagram" as const,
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
      threads,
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
