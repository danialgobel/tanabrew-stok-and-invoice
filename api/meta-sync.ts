import crypto from "crypto";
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
const IG_GRAPH_BASE = "https://graph.instagram.com/v22.0";
const THREADS_BASE = "https://graph.threads.net/v1.0";
const TIKTOK_BASE = "https://open.tiktokapis.com/v2";
const TIKTOK_REDIRECT_URI = "https://tanabrew-stok-and-invoice.vercel.app/";
const TIKTOK_SCOPES = "user.info.basic,user.info.profile,user.info.stats,video.list";

const DAY_MS = 24 * 60 * 60 * 1000;
const TWENTY_FIVE_HOURS_MS = 25 * 60 * 60 * 1000;
const SIXTY_DAYS_MS = 60 * DAY_MS;

const MASTER_DEV_EMAILS = new Set([
  "danialgobel26@gmail.com",
  "tanabrewofficial@gmail.com",
]);

const timingSafeEqualStr = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const hashTokenSource = (raw: string): string =>
  crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);

export interface PlatformTokenHealth {
  kind: string;
  autoRefresh: boolean;
  neverExpires?: boolean;
  expiresAt: number | null;
  expiresEstimated?: boolean;
  daysLeft: number | null;
  lastRefreshedAt: number | null;
  status: "healthy" | "expiring_soon" | "expired" | "wait_24h" | "unconfigured";
  note: string;
}

interface StoredMetaTokenDoc {
  accessToken: string;
  sourceHash: string;
  kind: string;
  neverExpires?: boolean;
  firstSeenAt: number;
  expiresAt: number | null;
  expiresEstimated?: boolean;
  lastRefreshedAt: number | null;
  lastRefreshAttemptAt?: number | null;
  lastVerifiedAt?: number | null;
  lastRefreshStatus?: string;
  updatedAt: number;
}

const buildTikTokAuthUrl = (clientKey: string): string => {
  if (!clientKey) return "";
  const params = new URLSearchParams({
    client_key: clientKey,
    response_type: "code",
    scope: TIKTOK_SCOPES,
    redirect_uri: TIKTOK_REDIRECT_URI,
    state: "tanabrew_tiktok_auth",
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
};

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

const ACTIVE_TEAM_ROLES = new Set([
  "webdev",
  "developer",
  "dev",
  "godmode",
  "owner",
  "admin",
  "staff",
]);

const verifyBearerToken = async (req: ApiRequest): Promise<boolean> => {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader || "";
  const token = raw.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  try {
    const app = await getAdminApp();
    const { getAuth } = await import("firebase-admin/auth");
    const decoded = await getAuth(app).verifyIdToken(token);
    if (!decoded?.uid) return false;
    const email = (decoded.email || "").toLowerCase().trim();
    if (MASTER_DEV_EMAILS.has(email) || decoded.developer === true) return true;
    const { getFirestore } = await import("firebase-admin/firestore");
    const userDoc = await getFirestore(app).collection("users").doc(decoded.uid).get();
    const role = String(userDoc.data()?.role || "").toLowerCase().trim();
    return ACTIVE_TEAM_ROLES.has(role);
  } catch {
    return false;
  }
};

const verifyCronOrAdminAuth = async (req: ApiRequest): Promise<boolean> => {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader || "";
  if (!raw.startsWith("Bearer ")) return false;
  const token = raw.slice(7).trim();
  if (!token) return false;

  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (cronSecret && timingSafeEqualStr(token, cronSecret)) {
    return true;
  }

  try {
    const app = await getAdminApp();
    const { getAuth } = await import("firebase-admin/auth");
    const decoded = await getAuth(app).verifyIdToken(token);
    const email = (decoded.email || "").toLowerCase().trim();
    if (MASTER_DEV_EMAILS.has(email) || decoded.developer === true) {
      return true;
    }
    const fs = await getFirestoreAdmin();
    const snap = await fs.collection("users").doc(decoded.uid).get();
    const role = String(snap.data()?.role || "").toLowerCase().trim();
    return ["webdev", "developer", "dev", "godmode"].includes(role);
  } catch {
    return false;
  }
};

const computeDaysLeft = (expiresAt: number | null): number | null => {
  if (!expiresAt || !Number.isFinite(expiresAt)) return null;
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / DAY_MS));
};

const loadStoredMetaToken = async (
  docId: "instagram" | "threads"
): Promise<StoredMetaTokenDoc | null> => {
  try {
    const fs = await getFirestoreAdmin();
    const snap = await fs.collection("studio_private_tokens").doc(docId).get();
    if (!snap.exists) return null;
    const d = snap.data() as Partial<StoredMetaTokenDoc>;
    if (!d?.accessToken || !d?.sourceHash) return null;
    return {
      accessToken: String(d.accessToken),
      sourceHash: String(d.sourceHash),
      kind: String(d.kind || ""),
      neverExpires: Boolean(d.neverExpires),
      firstSeenAt: Number(d.firstSeenAt || d.updatedAt || Date.now()),
      expiresAt: typeof d.expiresAt === "number" ? d.expiresAt : null,
      expiresEstimated: Boolean(d.expiresEstimated),
      lastRefreshedAt: typeof d.lastRefreshedAt === "number" ? d.lastRefreshedAt : null,
      lastRefreshAttemptAt: typeof d.lastRefreshAttemptAt === "number" ? d.lastRefreshAttemptAt : null,
      lastVerifiedAt: typeof d.lastVerifiedAt === "number" ? d.lastVerifiedAt : null,
      lastRefreshStatus: String(d.lastRefreshStatus || ""),
      updatedAt: Number(d.updatedAt || Date.now()),
    };
  } catch {
    return null;
  }
};

const saveStoredMetaToken = async (
  docId: "instagram" | "threads",
  payload: StoredMetaTokenDoc
): Promise<void> => {
  try {
    const fs = await getFirestoreAdmin();
    await fs.collection("studio_private_tokens").doc(docId).set(payload, { merge: true });
  } catch (err: any) {
    console.error(`[meta-sync:${docId}] Gagal simpan metadata token:`, err?.message || err);
  }
};

async function resolveThreadsToken(opts?: {
  allowRefresh?: boolean;
  forceRefresh?: boolean;
}): Promise<{ token: string; health: PlatformTokenHealth }> {
  const envToken = (process.env.META_THREADS_ACCESS_TOKEN || "").trim();
  if (!envToken) {
    return {
      token: "",
      health: {
        kind: "unconfigured",
        autoRefresh: false,
        expiresAt: null,
        daysLeft: null,
        lastRefreshedAt: null,
        status: "unconfigured",
        note: "META_THREADS_ACCESS_TOKEN belum diatur di Vercel.",
      },
    };
  }

  const now = Date.now();
  const envHash = hashTokenSource(envToken);
  let doc = await loadStoredMetaToken("threads");

  // Jika belum ada di Firestore atau env token baru saja diperbarui manual di Vercel, reset seed
  if (!doc || doc.sourceHash !== envHash) {
    doc = {
      accessToken: envToken,
      sourceHash: envHash,
      kind: "threads_long_lived",
      firstSeenAt: now,
      expiresAt: now + SIXTY_DAYS_MS,
      expiresEstimated: true,
      lastRefreshedAt: null,
      lastRefreshAttemptAt: null,
      lastRefreshStatus: "seeded_from_env",
      updatedAt: now,
    };
    await saveStoredMetaToken("threads", doc);
  }

  const allowRefresh = opts?.allowRefresh !== false;
  const forceRefresh = Boolean(opts?.forceRefresh);
  const tokenAgeMs = now - doc.firstSeenAt;
  const sinceLastRefreshMs = doc.lastRefreshedAt ? now - doc.lastRefreshedAt : Infinity;
  const timeLeftMs = doc.expiresAt ? doc.expiresAt - now : 0;
  const attemptedRecently = doc.lastRefreshAttemptAt ? now - doc.lastRefreshAttemptAt < 12 * 60 * 60 * 1000 : false;

  const shouldAutoRefresh =
    allowRefresh &&
    !attemptedRecently &&
    tokenAgeMs >= TWENTY_FIVE_HOURS_MS &&
    (doc.lastRefreshedAt === null || sinceLastRefreshMs >= 14 * DAY_MS || timeLeftMs <= 20 * DAY_MS);

  let wait24h = false;

  if (forceRefresh || shouldAutoRefresh) {
    try {
      const refreshUrl = `https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(
        doc.accessToken
      )}`;
      const refreshRes = await fetch(refreshUrl);
      const refreshJson: any = await refreshRes.json().catch(() => ({}));

      if (refreshRes.ok && typeof refreshJson?.access_token === "string" && refreshJson.access_token.trim()) {
        const expiresInSec = safeNum(refreshJson.expires_in) || 5184000;
        doc = {
          ...doc,
          accessToken: refreshJson.access_token.trim(),
          expiresAt: now + expiresInSec * 1000,
          expiresEstimated: false,
          lastRefreshedAt: now,
          lastRefreshAttemptAt: now,
          lastRefreshStatus: "refreshed_ok",
          updatedAt: now,
        };
        await saveStoredMetaToken("threads", doc);
      } else {
        const errMsg = String(refreshJson?.error?.message || "").toLowerCase();
        wait24h = tokenAgeMs < TWENTY_FIVE_HOURS_MS || errMsg.includes("24 hour") || errMsg.includes("too soon");
        doc = {
          ...doc,
          lastRefreshAttemptAt: now,
          lastRefreshStatus: wait24h ? "wait_24h" : "refresh_deferred",
          updatedAt: now,
        };
        await saveStoredMetaToken("threads", doc);
      }
    } catch {
      // Pertahankan token aktif yang sudah berjalan agar layanan tidak pernah terganggu
    }
  }

  const daysLeft = computeDaysLeft(doc.expiresAt);
  const status: PlatformTokenHealth["status"] = wait24h
    ? "wait_24h"
    : daysLeft !== null && daysLeft <= 0
      ? "expired"
      : daysLeft !== null && daysLeft <= 10
        ? "expiring_soon"
        : "healthy";

  const note = wait24h
    ? "Token Threads aktif. Meta mengizinkan refresh setelah usia token >24 jam; cron harian akan me-refresh otomatis."
    : doc.lastRefreshedAt
      ? `Auto-refresh aktif (sisa ${daysLeft ?? 60} hari, diperbarui otomatis tiap 14 hari via cron).`
      : `Auto-refresh siap (estimasi sisa ~${daysLeft ?? 60} hari; refresh otomatis berjalan via cron harian setelah usia >24 jam).`;

  return {
    token: doc.accessToken,
    health: {
      kind: "threads_long_lived",
      autoRefresh: true,
      expiresAt: doc.expiresAt,
      expiresEstimated: doc.expiresEstimated,
      daysLeft,
      lastRefreshedAt: doc.lastRefreshedAt,
      status,
      note,
    },
  };
}

async function resolveInstagramToken(opts?: {
  allowRefresh?: boolean;
  forceRefresh?: boolean;
}): Promise<{ token: string; graphBase: string; health: PlatformTokenHealth }> {
  const envToken = (process.env.META_IG_ACCESS_TOKEN || "").trim();
  if (!envToken) {
    return {
      token: "",
      graphBase: GRAPH_BASE,
      health: {
        kind: "unconfigured",
        autoRefresh: false,
        expiresAt: null,
        daysLeft: null,
        lastRefreshedAt: null,
        status: "unconfigured",
        note: "META_IG_ACCESS_TOKEN belum diatur di Vercel.",
      },
    };
  }

  const now = Date.now();
  const envHash = hashTokenSource(envToken);
  const isIgLogin = envToken.startsWith("IG");
  const tokenKind = isIgLogin ? "ig_login_long_lived" : "meta_graph_eaa";
  const graphBase = isIgLogin ? IG_GRAPH_BASE : GRAPH_BASE;
  let doc = await loadStoredMetaToken("instagram");

  if (!doc || doc.sourceHash !== envHash) {
    doc = {
      accessToken: envToken,
      sourceHash: envHash,
      kind: tokenKind,
      neverExpires: false,
      firstSeenAt: now,
      expiresAt: now + SIXTY_DAYS_MS,
      expiresEstimated: true,
      lastRefreshedAt: null,
      lastRefreshAttemptAt: null,
      lastVerifiedAt: null,
      lastRefreshStatus: "seeded_from_env",
      updatedAt: now,
    };
    await saveStoredMetaToken("instagram", doc);
  }

  const allowRefresh = opts?.allowRefresh !== false;
  const forceRefresh = Boolean(opts?.forceRefresh);
  const tokenAgeMs = now - doc.firstSeenAt;
  const sinceLastRefreshMs = doc.lastRefreshedAt ? now - doc.lastRefreshedAt : Infinity;
  const timeLeftMs = doc.expiresAt ? doc.expiresAt - now : 0;
  const attemptedRecently = doc.lastRefreshAttemptAt ? now - doc.lastRefreshAttemptAt < 12 * 60 * 60 * 1000 : false;
  let wait24h = false;

  if (isIgLogin) {
    const shouldAutoRefresh =
      allowRefresh &&
      !attemptedRecently &&
      tokenAgeMs >= TWENTY_FIVE_HOURS_MS &&
      (doc.lastRefreshedAt === null || sinceLastRefreshMs >= 14 * DAY_MS || timeLeftMs <= 20 * DAY_MS);

    if (forceRefresh || shouldAutoRefresh) {
      try {
        const refreshUrl = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(
          doc.accessToken
        )}`;
        const refreshRes = await fetch(refreshUrl);
        const refreshJson: any = await refreshRes.json().catch(() => ({}));

        if (refreshRes.ok && typeof refreshJson?.access_token === "string" && refreshJson.access_token.trim()) {
          const expiresInSec = safeNum(refreshJson.expires_in) || 5184000;
          doc = {
            ...doc,
            accessToken: refreshJson.access_token.trim(),
            expiresAt: now + expiresInSec * 1000,
            expiresEstimated: false,
            lastRefreshedAt: now,
            lastRefreshAttemptAt: now,
            lastRefreshStatus: "refreshed_ok",
            updatedAt: now,
          };
          await saveStoredMetaToken("instagram", doc);
        } else {
          wait24h = tokenAgeMs < TWENTY_FIVE_HOURS_MS;
          doc = {
            ...doc,
            lastRefreshAttemptAt: now,
            lastRefreshStatus: wait24h ? "wait_24h" : "refresh_deferred",
            updatedAt: now,
          };
          await saveStoredMetaToken("instagram", doc);
        }
      } catch {
        // Pertahankan token aktif
      }
    }
  } else {
    // Token Facebook/Instagram Graph (EAA...): inspeksi exact expiry & exchange jika META_APP_ID + META_APP_SECRET tersedia
    const appId = (process.env.META_APP_ID || "").trim();
    const appSecret = (process.env.META_APP_SECRET || "").trim();
    const needsDebug =
      Boolean(appId && appSecret) &&
      (forceRefresh || !doc.lastVerifiedAt || now - doc.lastVerifiedAt >= 7 * DAY_MS);

    if (needsDebug) {
      try {
        const appAccessToken = `${appId}|${appSecret}`;
        const debugUrl = `${GRAPH_BASE}/debug_token?input_token=${encodeURIComponent(
          doc.accessToken
        )}&access_token=${encodeURIComponent(appAccessToken)}`;
        const debugRes = await fetch(debugUrl);
        const debugJson: any = await debugRes.json().catch(() => ({}));
        const info = debugJson?.data;
        if (debugRes.ok && info && typeof info.is_valid === "boolean") {
          const rawExp = Number(info.expires_at ?? info.data_access_expires_at ?? 0);
          const neverExp = rawExp === 0 && info.is_valid === true;
          doc = {
            ...doc,
            neverExpires: neverExp,
            expiresAt: neverExp ? null : rawExp > 0 ? rawExp * 1000 : doc.expiresAt,
            expiresEstimated: false,
            lastVerifiedAt: now,
            lastRefreshStatus: info.is_valid ? (neverExp ? "never_expires" : "verified_valid") : "invalid",
            updatedAt: now,
          };

          // Jika bukan permanen dan sisa < 20 hari (atau forceRefresh), coba tukar via fb_exchange_token
          if (
            info.is_valid &&
            !neverExp &&
            (forceRefresh || (doc.expiresAt && doc.expiresAt - now <= 20 * DAY_MS))
          ) {
            const exUrl = `${GRAPH_BASE}/oauth/access_token?grant_type=fb_exchange_token&client_id=${encodeURIComponent(
              appId
            )}&client_secret=${encodeURIComponent(appSecret)}&fb_exchange_token=${encodeURIComponent(
              doc.accessToken
            )}`;
            const exRes = await fetch(exUrl);
            const exJson: any = await exRes.json().catch(() => ({}));
            if (exRes.ok && typeof exJson?.access_token === "string" && exJson.access_token.trim()) {
              const exSec = safeNum(exJson.expires_in) || 5184000;
              doc = {
                ...doc,
                accessToken: exJson.access_token.trim(),
                expiresAt: now + exSec * 1000,
                expiresEstimated: false,
                lastRefreshedAt: now,
                lastRefreshAttemptAt: now,
                lastRefreshStatus: "exchanged_ok",
                updatedAt: now,
              };
            }
          }
          await saveStoredMetaToken("instagram", doc);
        }
      } catch {
        // Fallback aman: tetap pakai token aktif
      }
    }
  }

  const daysLeft = doc.neverExpires ? null : computeDaysLeft(doc.expiresAt);
  const status: PlatformTokenHealth["status"] = doc.neverExpires
    ? "healthy"
    : wait24h
      ? "wait_24h"
      : daysLeft !== null && daysLeft <= 0
        ? "expired"
        : daysLeft !== null && daysLeft <= 10
          ? "expiring_soon"
          : "healthy";

  const hasAppCreds = Boolean((process.env.META_APP_ID || "").trim() && (process.env.META_APP_SECRET || "").trim());
  const note = doc.neverExpires
    ? "Token permanen (System User / Page Token tanpa masa kedaluwarsa)."
    : isIgLogin
      ? doc.lastRefreshedAt
        ? `Auto-refresh IG aktif (sisa ${daysLeft ?? 60} hari, diperbarui otomatis via cron).`
        : `Auto-refresh IG siap (estimasi sisa ~${daysLeft ?? 60} hari via cron harian).`
      : hasAppCreds
        ? `Token Meta Graph terverifikasi (sisa ${daysLeft ?? 60} hari). Untuk bebas expiry permanen, gunakan Meta System User Token.`
        : `Token Meta Graph (EAA) aktif. Estimasi sisa ~${daysLeft ?? 60} hari (perlu perpanjangan manual atau ganti ke Meta System User Token agar permanen).`;

  return {
    token: doc.accessToken,
    graphBase,
    health: {
      kind: tokenKind,
      autoRefresh: isIgLogin || Boolean(doc.neverExpires),
      neverExpires: Boolean(doc.neverExpires),
      expiresAt: doc.neverExpires ? null : doc.expiresAt,
      expiresEstimated: doc.neverExpires ? false : doc.expiresEstimated,
      daysLeft,
      lastRefreshedAt: doc.lastRefreshedAt,
      status,
      note,
    },
  };
}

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
  days = 14,
  graphBase = GRAPH_BASE
): Promise<DailyInsightPoint[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const sinceSec = nowSec - days * 24 * 60 * 60;

  const map = new Map<string, { reach: number; views: number }>();

  // Tarik reach harian (period=day)
  try {
    const reachUrl = `${graphBase}/${encodeURIComponent(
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
    // Abaikan jika gagal
  }

  // Tarik views harian (period=day, tersedia di v22+)
  try {
    const viewsUrl = `${graphBase}/${encodeURIComponent(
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
  accessToken: string,
  graphBase = GRAPH_BASE
): Promise<{ ok: boolean; views: number; reach: number; saves: number; shares: number }> {
  try {
    const url = `${graphBase}/${encodeURIComponent(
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
  const threadsUserId = (process.env.META_THREADS_USER_ID || "").trim();
  const { token: threadsToken, health: tokenHealth } = await resolveThreadsToken({
    allowRefresh: true,
  });

  if (!threadsToken || !threadsUserId) {
    return {
      connected: false,
      reason: "MISSING_CONFIG",
      account: null,
      insightsAvailable: false,
      tokenHealth,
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
        tokenHealth: {
          ...tokenHealth,
          status: "expired" as const,
          note: "Token Threads ditolak Meta API. Perlu buat ulang token baru di Meta Developer.",
        },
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
      tokenHealth,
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
      tokenHealth,
      dailyInsights: [] as DailyInsightPoint[],
      posts: [] as any[],
    };
  }
}

interface StoredTikTokToken {
  accessToken: string;
  refreshToken: string;
  openId: string;
  scope: string;
  expiresAt: number; // ms epoch
  refreshExpiresAt: number; // ms epoch
  updatedAt: number;
}

const getFirestoreAdmin = async () => {
  const { getFirestore } = await import("firebase-admin/firestore");
  return getFirestore(await getAdminApp());
};

const loadStoredTikTokToken = async (): Promise<StoredTikTokToken | null> => {
  try {
    const fs = await getFirestoreAdmin();
    const snap = await fs.collection("studio_private_tokens").doc("tiktok").get();
    if (!snap.exists) return null;
    const d = snap.data() as Partial<StoredTikTokToken>;
    if (!d?.refreshToken && !d?.accessToken) return null;
    return {
      accessToken: String(d.accessToken || ""),
      refreshToken: String(d.refreshToken || ""),
      openId: String(d.openId || ""),
      scope: String(d.scope || ""),
      expiresAt: Number(d.expiresAt || 0),
      refreshExpiresAt: Number(d.refreshExpiresAt || 0),
      updatedAt: Number(d.updatedAt || 0),
    };
  } catch (err: any) {
    console.error("[meta-sync:tiktok] Gagal baca token Firestore:", err?.message || err);
    return null;
  }
};

const saveStoredTikTokToken = async (token: StoredTikTokToken) => {
  const fs = await getFirestoreAdmin();
  await fs.collection("studio_private_tokens").doc("tiktok").set(token, { merge: true });
};

async function exchangeTikTokCode(
  code: string,
  redirectUri: string
): Promise<{ ok: boolean; error?: string; openId?: string }> {
  const clientKey = (process.env.TIKTOK_CLIENT_KEY || "").trim();
  const clientSecret = (process.env.TIKTOK_CLIENT_SECRET || "").trim();
  if (!clientKey || !clientSecret) {
    return { ok: false, error: "TIKTOK_CLIENT_KEY atau TIKTOK_CLIENT_SECRET belum diatur di Vercel." };
  }

  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    code: code.trim(),
    grant_type: "authorization_code",
    redirect_uri: redirectUri || TIKTOK_REDIRECT_URI,
  });

  const res = await fetch(`${TIKTOK_BASE}/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json?.access_token) {
    return {
      ok: false,
      error: json?.error_description || json?.message || "Gagal menukar kode OAuth TikTok.",
    };
  }

  const now = Date.now();
  await saveStoredTikTokToken({
    accessToken: String(json.access_token),
    refreshToken: String(json.refresh_token || ""),
    openId: String(json.open_id || ""),
    scope: String(json.scope || ""),
    expiresAt: now + safeNum(json.expires_in || 7200) * 1000,
    refreshExpiresAt: now + safeNum(json.refresh_expires_in || 15552000) * 1000,
    updatedAt: now,
  });

  return { ok: true, openId: String(json.open_id || "") };
}

async function getValidTikTokAccessToken(forceRefresh = false): Promise<{
  accessToken: string | null;
  stored: StoredTikTokToken | null;
}> {
  const clientKey = (process.env.TIKTOK_CLIENT_KEY || "").trim();
  const clientSecret = (process.env.TIKTOK_CLIENT_SECRET || "").trim();
  if (!clientKey || !clientSecret) return { accessToken: null, stored: null };

  const stored = await loadStoredTikTokToken();
  if (!stored) return { accessToken: null, stored: null };

  // Jika access_token masih berlaku minimal 5 menit ke depan dan tidak dipaksa refresh, langsung pakai
  if (!forceRefresh && stored.accessToken && stored.expiresAt > Date.now() + 5 * 60 * 1000) {
    return { accessToken: stored.accessToken, stored };
  }

  if (!stored.refreshToken) return { accessToken: null, stored };

  // Auto-refresh token menggunakan rotating refresh_token
  try {
    const body = new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: stored.refreshToken,
    });
    const res = await fetch(`${TIKTOK_BASE}/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok || !json?.access_token) {
      // Jika forceRefresh gagal tapi access_token lama masih berlaku, tetap pakai token lama
      if (stored.accessToken && stored.expiresAt > Date.now() + 60 * 1000) {
        return { accessToken: stored.accessToken, stored };
      }
      return { accessToken: null, stored };
    }
    const now = Date.now();
    const nextToken: StoredTikTokToken = {
      accessToken: String(json.access_token),
      refreshToken: String(json.refresh_token || stored.refreshToken),
      openId: String(json.open_id || stored.openId),
      scope: String(json.scope || stored.scope),
      expiresAt: now + safeNum(json.expires_in || 7200) * 1000,
      refreshExpiresAt: json.refresh_expires_in
        ? now + safeNum(json.refresh_expires_in) * 1000
        : stored.refreshExpiresAt,
      updatedAt: now,
    };
    await saveStoredTikTokToken(nextToken);
    return { accessToken: nextToken.accessToken, stored: nextToken };
  } catch (err: any) {
    console.error("[meta-sync:tiktok] Gagal auto-refresh token:", err?.message || err);
    return {
      accessToken: stored.expiresAt > Date.now() ? stored.accessToken : null,
      stored,
    };
  }
}

const buildTikTokTokenHealth = (
  stored: StoredTikTokToken | null,
  configured: boolean
): PlatformTokenHealth => {
  if (!configured) {
    return {
      kind: "unconfigured",
      autoRefresh: false,
      expiresAt: null,
      daysLeft: null,
      lastRefreshedAt: null,
      status: "unconfigured",
      note: "TIKTOK_CLIENT_KEY atau TIKTOK_CLIENT_SECRET belum diatur di Vercel.",
    };
  }
  if (!stored || (!stored.refreshToken && !stored.accessToken)) {
    return {
      kind: "tiktok_oauth_v2",
      autoRefresh: true,
      expiresAt: null,
      daysLeft: null,
      lastRefreshedAt: null,
      status: "unconfigured",
      note: "Belum dihubungkan. Klik Hubungkan TikTok 1 kali untuk mengaktifkan auto-refresh.",
    };
  }
  const refExp = stored.refreshExpiresAt || stored.expiresAt || null;
  const daysLeft = computeDaysLeft(refExp);
  const status: PlatformTokenHealth["status"] =
    daysLeft !== null && daysLeft <= 0
      ? "expired"
      : daysLeft !== null && daysLeft <= 10
        ? "expiring_soon"
        : "healthy";
  return {
    kind: "tiktok_oauth_v2",
    autoRefresh: true,
    expiresAt: refExp,
    expiresEstimated: false,
    daysLeft,
    lastRefreshedAt: stored.updatedAt || null,
    status,
    note: `Auto-refresh aktif (sesi refresh berlaku ${daysLeft ?? 180} hari dan diperpanjang otomatis tiap pemakaian/cron).`,
  };
};

async function fetchTikTokLiveData(limit: number) {
  const clientKey = (process.env.TIKTOK_CLIENT_KEY || "").trim();
  const clientSecret = (process.env.TIKTOK_CLIENT_SECRET || "").trim();
  const configured = Boolean(clientKey && clientSecret);
  const authUrl = buildTikTokAuthUrl(clientKey);

  if (!configured) {
    return {
      connected: false,
      reason: "MISSING_CONFIG",
      authUrl: "",
      account: null,
      insightsAvailable: false,
      tokenHealth: buildTikTokTokenHealth(null, false),
      dailyInsights: [] as DailyInsightPoint[],
      posts: [] as any[],
    };
  }

  const { accessToken, stored } = await getValidTikTokAccessToken();
  const tokenHealth = buildTikTokTokenHealth(stored, true);
  if (!accessToken) {
    return {
      connected: false,
      reason: "NEEDS_AUTH",
      authUrl,
      account: null,
      insightsAvailable: false,
      tokenHealth,
      dailyInsights: [] as DailyInsightPoint[],
      posts: [] as any[],
    };
  }

  try {
    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    };

    const userFields =
      "open_id,avatar_url,display_name,username,follower_count,following_count,likes_count,video_count";
    const videoFields =
      "id,create_time,cover_image_url,share_url,video_description,duration,title,like_count,comment_count,share_count,view_count";

    const page1Count = Math.min(limit, 20);
    const [userRes, videoRes1] = await Promise.all([
      fetch(`${TIKTOK_BASE}/user/info/?fields=${encodeURIComponent(userFields)}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
      fetch(`${TIKTOK_BASE}/video/list/?fields=${encodeURIComponent(videoFields)}`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ max_count: page1Count }),
      }),
    ]);

    if (!userRes.ok) {
      return {
        connected: false,
        reason: "TIKTOK_AUTH_EXPIRED",
        authUrl,
        error: "Sesi TikTok perlu dihubungkan ulang.",
        account: null,
        insightsAvailable: false,
        dailyInsights: [] as DailyInsightPoint[],
        posts: [] as any[],
      };
    }

    const userJson: any = await userRes.json().catch(() => ({}));
    const userObj = userJson?.data?.user || {};

    const vJson1: any = videoRes1.ok ? await videoRes1.json().catch(() => ({})) : {};
    let rawVideos: any[] = Array.isArray(vJson1?.data?.videos) ? vJson1.data.videos : [];

    // Jika limit > 20 (mis. 24) dan masih ada halaman berikutnya, ambil halaman ke-2
    if (limit > 20 && vJson1?.data?.has_more && vJson1?.data?.cursor) {
      const remaining = Math.min(limit - rawVideos.length, 20);
      if (remaining > 0) {
        const videoRes2 = await fetch(
          `${TIKTOK_BASE}/video/list/?fields=${encodeURIComponent(videoFields)}`,
          {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({ max_count: remaining, cursor: vJson1.data.cursor }),
          }
        ).catch(() => null);
        if (videoRes2 && videoRes2.ok) {
          const vJson2: any = await videoRes2.json().catch(() => ({}));
          if (Array.isArray(vJson2?.data?.videos)) {
            rawVideos = [...rawVideos, ...vJson2.data.videos];
          }
        }
      }
    }

    const posts = rawVideos.slice(0, limit).map((vid) => {
      const id = String(vid.id || "");
      const caption = String(vid.video_description || vid.title || "").trim();
      const titleRaw = String(vid.title || caption || "Video TikTok").trim();
      const title = titleRaw.length > 72 ? `${titleRaw.slice(0, 69)}...` : titleRaw;
      const createSec = safeNum(vid.create_time);
      const isoDate = createSec
        ? new Date(createSec * 1000).toISOString()
        : new Date().toISOString();
      const views = safeNum(vid.view_count);
      const handle = String(userObj.username || "tanabrew.tm");
      const permalink =
        String(vid.share_url || "").trim() ||
        `https://www.tiktok.com/@${handle}/video/${id}`;

      return {
        id,
        platform: "tiktok" as const,
        title,
        caption,
        mediaType: "VIDEO",
        format: "Video Pendek",
        thumbnailUrl: String(vid.cover_image_url || ""),
        permalink,
        timestamp: isoDate,
        recordedAt: isoDate.slice(0, 10),
        likes: safeNum(vid.like_count),
        comments: safeNum(vid.comment_count),
        views,
        reach: views,
        saves: 0,
        shares: safeNum(vid.share_count),
        duration: safeNum(vid.duration),
      };
    });

    return {
      connected: true,
      authUrl,
      account: {
        id: String(userObj.open_id || ""),
        username: String(userObj.username || "tanabrew.tm"),
        name: String(userObj.display_name || userObj.username || "TikTok"),
        followersCount: safeNum(userObj.follower_count),
        followsCount: safeNum(userObj.following_count),
        mediaCount: safeNum(userObj.video_count || posts.length),
        totalLikes: safeNum(userObj.likes_count),
        profilePictureUrl: String(userObj.avatar_url || ""),
      },
      insightsAvailable: true,
      tokenHealth,
      dailyInsights: [] as DailyInsightPoint[],
      posts,
    };
  } catch (err: any) {
    console.error("[meta-sync:tiktok] Error:", err?.message || err);
    return {
      connected: false,
      reason: "TIKTOK_INTERNAL_ERROR",
      authUrl,
      error: "Gagal terhubung ke TikTok API.",
      account: null,
      insightsAvailable: false,
      tokenHealth,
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

  // Action POST: maintenance & auto-refresh token (khusus Vercel Cron CRON_SECRET atau Owner/Master Dev)
  if (req.method === "POST" && req.body?.action === "refresh-tokens") {
    const canManage = await verifyCronOrAdminAuth(req);
    if (!canManage) {
      return res.status(403).json({
        ok: false,
        error: "Akses ditolak: Hanya Cron server atau Owner/Developer yang dapat me-refresh token.",
      });
    }

    const force = Boolean(req.body?.force);
    const tiktokConfigured = Boolean(
      (process.env.TIKTOK_CLIENT_KEY || "").trim() && (process.env.TIKTOK_CLIENT_SECRET || "").trim()
    );

    const [igRes, thRes, ttRes] = await Promise.all([
      resolveInstagramToken({ allowRefresh: true, forceRefresh: force }),
      resolveThreadsToken({ allowRefresh: true, forceRefresh: force }),
      getValidTikTokAccessToken(force),
    ]);

    // Ping ringan untuk memastikan token IG dan Threads benar-benar masih valid di sisi Meta
    const igUserId = (process.env.META_IG_USER_ID || "").trim();
    const thUserId = (process.env.META_THREADS_USER_ID || "").trim();
    let igHealth = igRes.health;
    let thHealth = thRes.health;

    if (igRes.token && igUserId) {
      try {
        const ping = await fetch(
          `${igRes.graphBase}/${encodeURIComponent(igUserId)}?fields=id&access_token=${encodeURIComponent(
            igRes.token
          )}`
        );
        if (!ping.ok) {
          igHealth = {
            ...igHealth,
            status: "expired",
            note: "Token Instagram ditolak Meta Graph API. Perlu perbarui token di Vercel.",
          };
        }
      } catch {
        // Biarkan status terakhir jika jaringan sementara bermasalah
      }
    }

    if (thRes.token && thUserId) {
      try {
        const ping = await fetch(
          `${THREADS_BASE}/${encodeURIComponent(thUserId)}?fields=id&access_token=${encodeURIComponent(
            thRes.token
          )}`
        );
        if (!ping.ok) {
          thHealth = {
            ...thHealth,
            status: "expired",
            note: "Token Threads ditolak Threads API. Perlu buat ulang token di Meta Developer.",
          };
        }
      } catch {
        // Biarkan status terakhir
      }
    }

    const ttHealth = buildTikTokTokenHealth(ttRes.stored, tiktokConfigured);
    return res.status(200).json({
      ok: true,
      checkedAt: new Date().toISOString(),
      tokens: {
        instagram: igHealth,
        threads: thHealth,
        tiktok: ttHealth,
      },
    });
  }

  const isAuthorized = await verifyBearerToken(req);
  if (!isAuthorized) {
    return res.status(401).json({
      connected: false,
      reason: "UNAUTHORIZED",
      error: "Autentikasi login Tanabrew diperlukan.",
    });
  }

  // Action POST: tukar kode OAuth TikTok ke access_token + refresh_token server-only (khusus Developer)
  if (req.method === "POST" && req.body?.action === "tiktok-exchange") {
    const canManage = await verifyCronOrAdminAuth(req);
    if (!canManage) {
      return res.status(403).json({
        ok: false,
        error: "Hanya Developer yang dapat menghubungkan atau mengganti token TikTok.",
      });
    }
    const code = String(req.body?.code || "").trim();
    const redirectUri = String(req.body?.redirectUri || TIKTOK_REDIRECT_URI).trim();
    if (!code) {
      return res.status(400).json({ ok: false, error: "Kode OAuth TikTok kosong." });
    }
    const result = await exchangeTikTokCode(code, redirectUri);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.error });
    }
    return res.status(200).json({ ok: true, connected: true });
  }

  const igUserId = (process.env.META_IG_USER_ID || "").trim();

  const rawLimit = Number(req.query?.limit ?? req.body?.limit ?? 12);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.round(rawLimit), 1), 24) : 12;

  const igTokenPromise = resolveInstagramToken({ allowRefresh: true });
  const threadsPromise = fetchThreadsLiveData(limit);
  const tiktokPromise = fetchTikTokLiveData(limit);

  const { token: accessToken, graphBase, health: igTokenHealth } = await igTokenPromise;

  if (!accessToken || !igUserId) {
    const [threads, tiktok] = await Promise.all([threadsPromise, tiktokPromise]);
    return res.status(200).json({
      connected: false,
      reason: "MISSING_CONFIG",
      message: "META_IG_ACCESS_TOKEN atau META_IG_USER_ID belum diatur di Vercel.",
      account: null,
      insightsAvailable: false,
      tokenHealth: igTokenHealth,
      dailyInsights: [],
      posts: [],
      threads,
      tiktok,
    });
  }

  try {
    const profileUrl = `${graphBase}/${encodeURIComponent(
      igUserId
    )}?fields=id,username,name,followers_count,follows_count,media_count,profile_picture_url&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const mediaUrl = `${graphBase}/${encodeURIComponent(
      igUserId
    )}/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=${limit}&access_token=${encodeURIComponent(
      accessToken
    )}`;

    const [profileRes, mediaRes, dailyInsights, threads, tiktok] = await Promise.all([
      fetch(profileUrl),
      fetch(mediaUrl),
      fetchDailyAccountInsights(igUserId, accessToken, 14, graphBase),
      threadsPromise,
      tiktokPromise,
    ]);

    if (!profileRes.ok) {
      return res.status(200).json({
        connected: false,
        reason: "META_API_ERROR",
        error: "Gagal mengambil data profil dari Meta Graph API.",
        account: null,
        insightsAvailable: false,
        tokenHealth: {
          ...igTokenHealth,
          status: "expired",
          note: "Token Instagram ditolak Meta API. Perlu perbarui token di Vercel.",
        },
        dailyInsights: [],
        posts: [],
        threads,
        tiktok,
      });
    }

    const profile: any = await profileRes.json();
    const mediaPayload: any = mediaRes.ok ? await mediaRes.json().catch(() => ({})) : {};
    const rawItems: any[] = Array.isArray(mediaPayload?.data) ? mediaPayload.data : [];

    // Probe insights pada item pertama: jika izin instagram_manage_insights belum aktif, lewati sisanya
    let insightsAvailable = false;
    const insightsMap = new Map<string, { views: number; reach: number; saves: number; shares: number }>();

    if (rawItems.length > 0) {
      const firstInsight = await fetchMediaInsights(String(rawItems[0].id), accessToken, graphBase);
      if (firstInsight.ok) {
        insightsAvailable = true;
        insightsMap.set(String(rawItems[0].id), firstInsight);
        const rest = rawItems.slice(1, 16);
        const restResults = await Promise.all(
          rest.map(async (item) => ({
            id: String(item.id),
            data: await fetchMediaInsights(String(item.id), accessToken, graphBase),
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
      tokenHealth: igTokenHealth,
      dailyInsights,
      syncedAt: new Date().toISOString(),
      posts,
      threads,
      tiktok,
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
