type ApiRequest = {
  method?: string;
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
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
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

    const [profileRes, mediaRes] = await Promise.all([fetch(profileUrl), fetch(mediaUrl)]);

    if (!profileRes.ok) {
      const errJson: any = await profileRes.json().catch(() => ({}));
      return res.status(502).json({
        connected: false,
        reason: "META_API_ERROR",
        error: errJson?.error?.message || `Meta Graph API ${profileRes.status}`,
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

    res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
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
