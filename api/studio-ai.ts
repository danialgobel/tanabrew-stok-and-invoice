import type { App } from "firebase-admin/app";

type ApiRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: any;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string | string[]) => void;
  json: (data: any) => void;
  send: (body: any) => void;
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
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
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

const MASTER_DEV_EMAILS = new Set([
  "danialgobel26@gmail.com",
  "tanabrewofficial@gmail.com",
]);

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

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const GEMINI_MODELS = ["gemini-helium", "gemini-3.5-flash-lite", "gemini-4-hydrogen"];
const API_REVISION = "2026-05-20";

const PLATFORM_LABEL: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  threads: "Threads",
  facebook: "Facebook",
};

const PLATFORM_FORMATS_LIST: Record<string, string[]> = {
  instagram: ["Reels", "Carousel", "Feed Foto", "Story", "Live"],
  tiktok: ["Video Pendek", "Slide Foto", "Live", "Duet / Stitch"],
  threads: ["Utas Teks", "Foto + Teks", "Video + Teks", "Polling"],
  facebook: ["Post Foto", "Reels", "Video", "Album", "Live"],
};

const TANABREW_VOICE_RULES = [
  "Gaya suara Tanabrew: roastery kopi spesialti Jogja & Lombok yang ngobrol santai, spesifik soal proses/rasa/keseharian bar & sangrai, bukan bahasa brosur korporat.",
  "DILARANG pakai klise AI: 'Pernahkah kamu', 'Tahukah kamu', 'Di balik secangkir', 'Yuk, simak', 'Bukan sekadar', 'Hadirkan pengalaman', 'Temukan sensasi', 'Jangan lewatkan', 'luar biasa', 'sempurna'.",
  "DILARANG pakai karakter em dash dan hindari deretan emoji berlebihan.",
].join("\n");

const FUNNEL_LABELS: Record<string, string> = {
  engagement: "Jangkauan (Engagement: pancing obrolan, share, dan views organik)",
  authority: "Kepercayaan (Authority: edukasi, bukti kualitas, dan save/follow)",
  sales: "Jualan (Sales: arahkan ke order, pricelist, WA, atau promo)",
};

const buildAiBrainRules = (rawBrandContext: any): string => {
  const brain = rawBrandContext?.aiBrain;
  if (!brain || typeof brain !== "object") return TANABREW_VOICE_RULES;

  const lines: string[] = [];
  const identity = String(brain.brandIdentity || "").trim().slice(0, 500);
  const audience = String(brain.targetAudience || "").trim().slice(0, 500);
  const examples = String(brain.styleExamples || "").trim().slice(0, 500);
  const forbidden = Array.isArray(brain.forbiddenPhrases)
    ? brain.forbiddenPhrases
        .map((x: unknown) => String(x || "").trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 30)
    : [];

  if (identity) lines.push(`Karakter & Nilai Brand Tanabrew: ${identity}`);
  if (audience) lines.push(`Target Pembeli Utama: ${audience}`);
  if (forbidden.length > 0) {
    lines.push(`DILARANG KERAS memakai kata/frasa klise ini: ${forbidden.map((f: string) => `'${f}'`).join(", ")}.`);
  }
  if (examples) lines.push(`Contoh gaya kalimat yang disukai tim (tiru ritmenya): ${examples}`);
  lines.push("DILARANG pakai karakter em dash dan hindari deretan emoji berlebihan.");

  return lines.length > 1 ? lines.join("\n") : TANABREW_VOICE_RULES;
};

const buildBrandContextBlock = (raw: any): string => {
  if (!raw || typeof raw !== "object") return "";
  const lines: string[] = [];

  if (Array.isArray(raw.topPosts) && raw.topPosts.length > 0) {
    const tops = raw.topPosts
      .slice(0, 3)
      .map((p: any, idx: number) => {
        const fmt = String(p?.format || "").trim();
        const txt = String(p?.snippet || p?.title || "").replace(/\s+/g, " ").trim().slice(0, 110);
        const views = safeNumber(p?.views);
        const likes = safeNumber(p?.likes);
        return `${idx + 1}. [${fmt || "Post"}] "${txt}" (${views} views, ${likes} likes)`;
      })
      .filter(Boolean);
    if (tops.length > 0) {
      lines.push(
        "Contoh postingan asli akun ini yang paling ramai (tiru ritme & gaya bahasanya, jangan salin mentah):",
        ...tops
      );
    }
  }

  if (Array.isArray(raw.recentTitles) && raw.recentTitles.length > 0) {
    const titles = raw.recentTitles
      .slice(0, 8)
      .map((t: any) => String(t || "").trim().slice(0, 60))
      .filter(Boolean);
    if (titles.length > 0) {
      lines.push(`Ide/konten terbaru (jangan diulang): ${titles.join(" | ")}`);
    }
  }

  if (Array.isArray(raw.activeCampaigns) && raw.activeCampaigns.length > 0) {
    const camps = raw.activeCampaigns
      .slice(0, 3)
      .map((c: any) => String(c || "").trim().slice(0, 50))
      .filter(Boolean);
    if (camps.length > 0) {
      lines.push(`Kampanye sedang berjalan: ${camps.join(", ")}`);
    }
  }

  if (Array.isArray(raw.winningLearnings) && raw.winningLearnings.length > 0) {
    const learns = raw.winningLearnings
      .slice(0, 4)
      .map((l: any) => String(l || "").replace(/\s+/g, " ").trim().slice(0, 120))
      .filter(Boolean);
    if (learns.length > 0) {
      lines.push("Catatan belajar dari konten Unggulan tim sebelumnya:", ...learns.map((l: string) => `- ${l}`));
    }
  }

  return lines.join("\n");
};

const extractTextFromInteraction = (payload: any): string => {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text;
  }

  // Format resmi REST Interactions API (Api-Revision: 2026-05-20): payload.steps[]
  if (Array.isArray(payload?.steps)) {
    const modelOutputs = payload.steps.filter((s: any) => s?.type === "model_output");
    for (let i = modelOutputs.length - 1; i >= 0; i--) {
      const content = modelOutputs[i]?.content;
      if (Array.isArray(content)) {
        const textParts = content
          .filter((p: any) => p?.type === "text" && typeof p?.text === "string")
          .map((p: any) => p.text)
          .join("\n")
          .trim();
        if (textParts) return textParts;
      }
    }
  }

  // Fallback legacy outputs[]
  if (Array.isArray(payload?.outputs)) {
    for (let i = payload.outputs.length - 1; i >= 0; i--) {
      const text = payload.outputs[i]?.text;
      if (typeof text === "string" && text.trim()) return text;
    }
  }

  return "";
};

const parseJsonFromResponse = (payload: any) => {
  const rawText = extractTextFromInteraction(payload);
  if (!rawText) return null;

  try {
    return JSON.parse(rawText);
  } catch {
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(rawText.slice(start, end + 1));
    }
    return null;
  }
};

const safeNumber = (v: unknown): number => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
};

const callGemini = async (apiKey: string, body: Record<string, unknown>) => {
  let lastError = "Gemini API tidak merespons.";

  for (const model of GEMINI_MODELS) {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        "Api-Revision": API_REVISION,
      },
      body: JSON.stringify({
        model,
        store: false,
        ...body,
      }),
    });

    if (response.ok) {
      return response.json();
    }

    const errText = await response.text().catch(() => "");
    lastError = `Gemini API ${response.status} (${model}): ${errText.slice(0, 200)}`;

    // Fallback ke model berikutnya jika model sedang penuh / rate-limited / tidak tersedia sementara
    if (response.status === 429 || response.status === 503 || response.status === 500 || response.status === 404) {
      continue;
    }

    throw new Error(lastError);
  }

  throw new Error(lastError);
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const isAuthorized = await verifyBearerToken(req);
  if (!isAuthorized) {
    return res.status(401).json({
      error: "Autentikasi login Tanabrew diperlukan.",
      code: "UNAUTHORIZED",
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const action = String(body.action || "");

  // oEmbed publik TikTok tidak memerlukan GEMINI_API_KEY
  if (action === "tiktok-oembed") {
    const rawUrl = String(body.url || "").trim();
    const allowedHosts = new Set([
      "tiktok.com",
      "www.tiktok.com",
      "m.tiktok.com",
      "vm.tiktok.com",
      "vt.tiktok.com",
    ]);
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: "URL TikTok tidak valid." });
    }
    if (parsedUrl.protocol !== "https:" || !allowedHosts.has(parsedUrl.hostname.toLowerCase())) {
      return res.status(400).json({ error: "Domain URL harus TikTok resmi (https)." });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const oembedRes = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(parsedUrl.toString())}`,
        { signal: controller.signal }
      );
      if (!oembedRes.ok) {
        return res.status(200).json({ thumbnailUrl: "", title: "", authorName: "" });
      }
      const oembedData: any = await oembedRes.json().catch(() => ({}));
      return res.status(200).json({
        thumbnailUrl: typeof oembedData?.thumbnail_url === "string" ? oembedData.thumbnail_url : "",
        title: typeof oembedData?.title === "string" ? oembedData.title : "",
        authorName: typeof oembedData?.author_name === "string" ? oembedData.author_name : "",
      });
    } catch {
      return res.status(200).json({ thumbnailUrl: "", title: "", authorName: "" });
    } finally {
      clearTimeout(timer);
    }
  }

  const apiKey = process.env.GEMINI_API_KEY_CONTENT_PLANNER;
  if (!apiKey) {
    return res.status(503).json({
      error: "GEMINI_API_KEY_CONTENT_PLANNER belum tersedia di server.",
      code: "MISSING_API_KEY",
    });
  }

  const platformKey = String(body.platform || "instagram").toLowerCase();
  const platformLabel = PLATFORM_LABEL[platformKey] || "Instagram";
  const allowedFormats = PLATFORM_FORMATS_LIST[platformKey] || PLATFORM_FORMATS_LIST.instagram;
  const brandContextBlock = buildBrandContextBlock(body.brandContext);
  const voiceRules = buildAiBrainRules(body.brandContext);
  const requestedFunnel = String(body.funnel || "").toLowerCase().trim();
  const funnelRuleLine = FUNNEL_LABELS[requestedFunnel]
    ? `Fokus Tujuan Konten: ${FUNNEL_LABELS[requestedFunnel]}.`
    : "";
  const platformToneHint =
    platformKey === "threads"
      ? "Khusus Threads: tulis seperti obrolan pendek manusia asli yang memancing balasan, TANPA hashtag (0 hashtag)."
      : `Khusus ${platformLabel}: pakai maksimal 3-5 hashtag paling relevan saja.`;

  try {
    if (action === "generate-idea") {
      const topic = String(body.topic || "").trim();
      const tone = String(body.tone || "santai dan natural").trim();
      if (!topic) {
        return res.status(400).json({ error: "Topik ide wajib diisi." });
      }

      // Opsi B: dukung 1 platform (3 variasi ide) atau multi-platform 2..4 (1 ide adaptasi per platform)
      const validPlatformKeys = ["instagram", "tiktok", "threads", "facebook"];
      const rawTargets = Array.isArray(body.targets) ? body.targets : [];
      const seenPlatforms = new Set<string>();
      const normalizedTargets: Array<{ platform: string; format: string }> = [];

      for (const item of rawTargets) {
        const pKey = String(item?.platform || "").toLowerCase().trim();
        if (!validPlatformKeys.includes(pKey) || seenPlatforms.has(pKey)) continue;
        seenPlatforms.add(pKey);
        const list = PLATFORM_FORMATS_LIST[pKey] || PLATFORM_FORMATS_LIST.instagram;
        const reqFmt = String(item?.format || "").trim();
        const matched =
          reqFmt && reqFmt.toLowerCase() !== "auto"
            ? list.find((f) => f.toLowerCase() === reqFmt.toLowerCase()) || ""
            : "";
        normalizedTargets.push({ platform: pKey, format: matched });
      }

      if (normalizedTargets.length === 0) {
        const reqFmt = String(body.format || "").trim();
        const matched =
          reqFmt && reqFmt.toLowerCase() !== "auto"
            ? allowedFormats.find((f) => f.toLowerCase() === reqFmt.toLowerCase()) || ""
            : "";
        normalizedTargets.push({
          platform: validPlatformKeys.includes(platformKey) ? platformKey : "instagram",
          format: matched,
        });
      }

      const isMultiPlatform = normalizedTargets.length > 1;
      const singleTarget = normalizedTargets[0];
      const singleLabel = PLATFORM_LABEL[singleTarget.platform] || "Instagram";
      const singleFormats = PLATFORM_FORMATS_LIST[singleTarget.platform] || PLATFORM_FORMATS_LIST.instagram;

      // Untuk multi-platform, kumpulkan contoh top post masing-masing platform terpilih
      const multiBrandContext = (() => {
        if (!isMultiPlatform) return brandContextBlock;
        const raw = body.brandContext;
        if (!raw || typeof raw !== "object") return "";
        const lines: string[] = [];
        if (raw.topPostsByPlatform && typeof raw.topPostsByPlatform === "object") {
          for (const t of normalizedTargets) {
            const arr = raw.topPostsByPlatform[t.platform];
            if (!Array.isArray(arr) || arr.length === 0) continue;
            const summary = arr
              .slice(0, 2)
              .map((p: any) => `[${p?.format || "Post"}] "${String(p?.snippet || "").slice(0, 85)}" (${safeNumber(p?.views)} views)`)
              .join("; ");
            lines.push(`Gaya post terbaik ${PLATFORM_LABEL[t.platform]}: ${summary}`);
          }
        }
        if (Array.isArray(raw.recentTitles) && raw.recentTitles.length > 0) {
          lines.push(`Ide terbaru (jangan diulang): ${raw.recentTitles.slice(0, 8).join(" | ")}`);
        }
        if (Array.isArray(raw.activeCampaigns) && raw.activeCampaigns.length > 0) {
          lines.push(`Kampanye aktif: ${raw.activeCampaigns.slice(0, 3).join(", ")}`);
        }
        return lines.join("\n");
      })();

      const prompt = isMultiPlatform
        ? [
            `Kamu adalah content strategist in-house untuk Tanabrew, roastery kopi spesialti Indonesia.`,
            voiceRules,
            funnelRuleLine,
            `Aturan platform: khusus Threads WAJIB gaya obrolan singkat manusia asli yang memancing balasan dengan 0 hashtag; untuk Instagram/TikTok/Facebook maksimal 3-5 hashtag relevan.`,
            multiBrandContext,
            `Buat tepat ${normalizedTargets.length} ide konten dari topik: "${topic}" (1 ide khusus untuk setiap platform di bawah sesuai urutannya).`,
            `Gaya bahasa: ${tone}, Bahasa Indonesia natural.`,
            `Daftar target platform & format:`,
            ...normalizedTargets.map((t, idx) => {
              const pList = PLATFORM_FORMATS_LIST[t.platform] || [];
              const fmtRule = t.format
                ? `WAJIB format "${t.format}"`
                : `pilih 1 format paling cocok dari [${pList.join(", ")}]`;
              return `${idx + 1}. platform="${t.platform}" (${PLATFORM_LABEL[t.platform]}) -> ${fmtRule}`;
            }),
            `Untuk setiap ide, isi field:`,
            `- platform: wajib persis salah satu dari [${normalizedTargets.map((t) => t.platform).join(", ")}]`,
            `- funnel: salah satu dari 'engagement', 'authority', 'sales'${FUNNEL_LABELS[requestedFunnel] ? ` (wajib '${requestedFunnel}')` : ""}`,
            `- tag: salah satu dari EDUKASI, PROMO, BEHIND THE SCENES, DISKUSI, TESTIMONI`,
            `- format: wajib persis format yang diminta/resmi untuk platform tersebut`,
            `- whyFormat: 1 kalimat singkat (maks 15 kata) kenapa format ini cocok`,
            `- executionGuide: panduan eksekusi padat maks 2 kalimat sesuai formatnya (Reels/Video Pendek: hook 3 detik + urutan adegan; Carousel/Slide: poin Slide 1 s/d akhir; Foto: angle visual; Story: 2-3 frame + stiker; Threads: kalimat pancingan + balasan)`,
            `- title: judul singkat & tajam`,
            `- caption: caption siap posting sesuai karakter platformnya`,
          ]
            .filter(Boolean)
            .join("\n")
        : [
            `Kamu adalah content strategist in-house untuk Tanabrew, roastery kopi spesialti Indonesia.`,
            voiceRules,
            funnelRuleLine,
            singleTarget.platform === "threads"
              ? "Khusus Threads: tulis seperti obrolan pendek manusia asli yang memancing balasan, TANPA hashtag (0 hashtag)."
              : `Khusus ${singleLabel}: pakai maksimal 3-5 hashtag paling relevan saja.`,
            brandContextBlock,
            `Buat 3 ide konten ${singleLabel} berdasarkan topik: "${topic}".`,
            `Gaya bahasa: ${tone}, Bahasa Indonesia natural.`,
            `Daftar format resmi ${singleLabel}: ${singleFormats.join(", ")}.`,
            singleTarget.format
              ? `Aturan format KETAT: KETIGA ide WAJIB menggunakan format "${singleTarget.format}", tetapi masing-masing ide harus punya sudut pandang (angle) berbeda (misal Edukasi, Behind the Scenes, dan Promo/Diskusi).`
              : `Aturan format: jika topik menyebut format spesifik (misal reels/carousel/story/slide/utas/polling), fokuskan ke format tersebut. Jika tidak disebut, WAJIB pilih 3 format BERBEDA yang paling cocok dari daftar format resmi di atas.`,
            `Untuk setiap ide, isi field:`,
            `- platform: "${singleTarget.platform}"`,
            `- funnel: salah satu dari 'engagement', 'authority', 'sales'${FUNNEL_LABELS[requestedFunnel] ? ` (wajib '${requestedFunnel}')` : ""}`,
            `- tag: salah satu dari EDUKASI, PROMO, BEHIND THE SCENES, DISKUSI, TESTIMONI`,
            `- format: wajib persis ${singleTarget.format ? `"${singleTarget.format}"` : `salah satu dari daftar format resmi ${singleLabel}`}`,
            `- whyFormat: 1 kalimat singkat (maks 15 kata) kenapa format ini cocok`,
            `- executionGuide: panduan eksekusi padat maks 2 kalimat sesuai formatnya (Reels/Video Pendek: hook 3 detik + urutan adegan; Carousel/Slide: poin Slide 1 s/d akhir; Foto: angle visual; Story: 2-3 frame + stiker interaktif; Threads: kalimat pancingan + balasan)`,
            `- title: judul singkat & tajam`,
            `- caption: caption siap posting sesuai gaya ${singleLabel}`,
          ]
            .filter(Boolean)
            .join("\n");

      const data = await callGemini(apiKey, {
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              ideas: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    platform: { type: "string" },
                    funnel: { type: "string" },
                    tag: { type: "string" },
                    format: { type: "string" },
                    whyFormat: { type: "string" },
                    executionGuide: { type: "string" },
                    title: { type: "string" },
                    caption: { type: "string" },
                  },
                  required: ["platform", "tag", "format", "whyFormat", "executionGuide", "title", "caption"],
                },
              },
            },
            required: ["ideas"],
          },
        },
      });

      const parsed = parseJsonFromResponse(data);
      const maxIdeas = isMultiPlatform ? normalizedTargets.length : 3;
      const validFunnels = new Set(["engagement", "authority", "sales"]);
      const ideas = Array.isArray(parsed?.ideas)
        ? parsed.ideas
            .filter((x: any) => x?.title)
            .slice(0, maxIdeas)
            .map((x: any, idx: number) => {
              const rawPlat = String(x.platform || "").toLowerCase().trim();
              const target = isMultiPlatform
                ? normalizedTargets.find((t) => t.platform === rawPlat) || normalizedTargets[idx] || singleTarget
                : singleTarget;
              const pList = PLATFORM_FORMATS_LIST[target.platform] || PLATFORM_FORMATS_LIST.instagram;
              const rawFmt = String(x.format || "").trim();
              const matchedFmt =
                target.format ||
                pList.find((f) => f.toLowerCase() === rawFmt.toLowerCase()) ||
                pList[0];
              const rawFunnel = String(x.funnel || requestedFunnel || "").toLowerCase().trim();
              const safeFunnel = validFunnels.has(rawFunnel) ? rawFunnel : undefined;
              return {
                platform: target.platform,
                funnel: safeFunnel,
                tag: String(x.tag || "IDE").toUpperCase(),
                format: matchedFmt,
                whyFormat: String(x.whyFormat || "").trim(),
                executionGuide: String(x.executionGuide || "").trim(),
                title: String(x.title).trim(),
                caption: String(x.caption || x.title).trim(),
              };
            })
        : [];

      if (ideas.length === 0) {
        return res.status(502).json({ error: "AI tidak mengembalikan ide yang valid." });
      }

      return res.status(200).json({ ideas });
    }

    if (action === "scan-insight") {
      const imageBase64 = String(body.imageBase64 || "").trim();
      const mimeType = String(body.mimeType || "image/jpeg").trim();

      if (!imageBase64) {
        return res.status(400).json({ error: "Gambar screenshot wajib dikirim." });
      }

      const cleanedBase64 = imageBase64.includes(",")
        ? imageBase64.split(",").pop() || ""
        : imageBase64;

      const prompt = [
        `Baca angka insight ${platformLabel} dari screenshot ini.`,
        `Jika suatu angka tidak terlihat di gambar, isi 0.`,
        `Konversi singkatan seperti 12.4K -> 12400, 1.2M -> 1200000.`,
        `Kembalikan JSON dengan field angka bulat: followers, views, likes, comments, shares, saves, dan field ringkas notes (Bahasa Indonesia).`,
      ].join("\n");

      const data = await callGemini(apiKey, {
        input: [
          { type: "text", text: prompt },
          {
            type: "image",
            data: cleanedBase64,
            mime_type: mimeType,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              followers: { type: "number" },
              views: { type: "number" },
              likes: { type: "number" },
              comments: { type: "number" },
              shares: { type: "number" },
              saves: { type: "number" },
              notes: { type: "string" },
            },
            required: ["followers", "views", "likes", "comments", "shares", "saves"],
          },
        },
      });

      const parsed = parseJsonFromResponse(data);
      if (!parsed) {
        return res.status(502).json({ error: "Gagal membaca angka dari screenshot." });
      }

      return res.status(200).json({
        metrics: {
          followers: safeNumber(parsed.followers),
          views: safeNumber(parsed.views),
          likes: safeNumber(parsed.likes),
          comments: safeNumber(parsed.comments),
          shares: safeNumber(parsed.shares),
          saves: safeNumber(parsed.saves),
        },
        notes: String(parsed.notes || "").trim(),
      });
    }

    if (action === "generate-brief") {
      const topic = String(body.topic || "").trim();
      const tone = String(body.tone || "santai dan natural").trim();
      const format = String(body.format || "").trim();
      if (!topic) {
        return res.status(400).json({ error: "Topik atau judul konten wajib diisi." });
      }
      const prompt = [
        `Kamu adalah content strategist in-house untuk Tanabrew, roastery kopi spesialti Indonesia.`,
        voiceRules,
        funnelRuleLine,
        brandContextBlock,
        `Susun naskah brief 4 langkah untuk konten ${platformLabel}${format ? ` berformat ${format}` : ""} berjudul: "${topic}".`,
        `Gaya bahasa: ${tone}, Bahasa Indonesia natural.`,
        format
          ? `Sesuaikan isi dengan format ${format} (Reels/Video Pendek: pembuka 3 detik + urutan shot; Carousel/Slide: poin per slide; Story: 2-3 frame; Utas Threads: kalimat pancingan singkat).`
          : `Buat naskah yang konkret dan mudah langsung dieksekusi tim kafe/roastery.`,
        `Kembalikan JSON object brief berisi:`,
        `- targetDuration: contoh '30-60 dtk', '15-30 dtk', 'Carousel 5 slide', atau 'Utas Teks'`,
        `- hook: 1. Pembuka (3 Detik Awal) yang langsung menghentikan scroll`,
        `- tension: 2. Pancingan Masalah / rasa penasaran agar penonton lanjut menyimak`,
        `- payoff: 3. Isi Utama (solusi, demo sangrai/seduh, atau cerita inti)`,
        `- callToAction: 4. Ajakan + Alasan (sebutkan manfaat bagi penonton, bukan sekadar suruh like & follow)`,
        `- mainIdea: ringkasan ide utama 1 kalimat`,
        `- keyMessage: 1 pesan inti yang ingin diingat penonton`,
        `- storyline: ringkasan alur visual singkat`,
        `- visualDirection: arahan pengambilan gambar/desain`,
      ]
        .filter(Boolean)
        .join("\n");

      const data = await callGemini(apiKey, {
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              targetDuration: { type: "string" },
              mainIdea: { type: "string" },
              keyMessage: { type: "string" },
              hook: { type: "string" },
              tension: { type: "string" },
              payoff: { type: "string" },
              storyline: { type: "string" },
              visualDirection: { type: "string" },
              callToAction: { type: "string" },
            },
            required: ["hook", "tension", "payoff", "callToAction"],
          },
        },
      });
      const parsed = parseJsonFromResponse(data);
      if (!parsed) {
        return res.status(502).json({ error: "AI tidak mengembalikan brief yang valid." });
      }
      return res.status(200).json({ brief: parsed });
    }

    if (action === "generate-caption") {
      const topic = String(body.topic || "").trim();
      const tone = String(body.tone || "santai dan natural").trim();
      const format = String(body.format || "").trim();
      if (!topic) {
        return res.status(400).json({ error: "Topik konten wajib diisi." });
      }
      const prompt = [
        `Tulis caption siap tayang untuk ${platformLabel}${format ? ` (${format})` : ""} akun Tanabrew (roastery kopi spesialti Indonesia).`,
        voiceRules,
        platformToneHint,
        brandContextBlock,
        `Topik: "${topic}".`,
        `Gaya bahasa: ${tone}, Bahasa Indonesia natural seperti ditulis barista/tim internal.`,
        `Kembalikan JSON berisi: caption (teks caption utama) dan hashtags (${
          platformKey === "threads"
            ? "kosongkan string '' karena Threads tidak memakai hashtag"
            : "3-5 hashtag relevan dipisah spasi"
        }).`,
      ]
        .filter(Boolean)
        .join("\n");

      const data = await callGemini(apiKey, {
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              caption: { type: "string" },
              hashtags: { type: "string" },
            },
            required: ["caption"],
          },
        },
      });
      const parsed = parseJsonFromResponse(data);
      if (!parsed?.caption) {
        return res.status(502).json({ error: "AI tidak mengembalikan caption yang valid." });
      }
      return res.status(200).json({
        caption: String(parsed.caption).trim(),
        hashtags: platformKey === "threads" ? "" : String(parsed.hashtags || "").trim(),
      });
    }

    if (action === "audit-performance") {
      const rawPosts = Array.isArray(body.posts) ? body.posts : [];
      if (rawPosts.length === 0) {
        return res.status(400).json({ error: "Belum ada data postingan untuk diaudit." });
      }

      const compactLines = rawPosts.slice(0, 24).map((p: any, idx: number) => {
        const plat = String(p?.platform || "instagram").toLowerCase();
        const fmt = String(p?.format || "Post").trim();
        const dt = String(p?.recordedAt || "-").slice(0, 10);
        const title = String(p?.title || "").replace(/\s+/g, " ").trim().slice(0, 70);
        return `${idx + 1}. [${plat}/${fmt}] (${dt}) views=${safeNumber(p?.views)}, likes=${safeNumber(p?.likes)}, comments=${safeNumber(p?.comments)}, shares=${safeNumber(p?.shares)} | "${title}"`;
      });

      const prompt = [
        "Kamu adalah analis media sosial senior untuk Tanabrew Roastery.",
        voiceRules,
        brandContextBlock,
        "Analisis HANYA data performa nyata di bawah ini (jangan mengarang angka yang tidak ada di daftar):",
        ...compactLines,
        "",
        "Berikan hasil audit singkat, jujur, dan langsung bisa dieksekusi tim minggu depan dalam JSON:",
        "- summary: 2 kalimat ringkasan kondisi performa saat ini berbasis angka nyata di atas.",
        "- winningFormat: 1-2 kalimat format & platform yang paling kuat saat ini beserta angka pendukungnya.",
        "- bestPattern: 1-2 kalimat pola topik, gaya bahasa, atau hari tayang yang paling disukai audiens.",
        "- nextWeekActions: tepat 3 rekomendasi konten spesifik untuk minggu depan. Tiap item wajib punya: platform ('instagram' | 'tiktok' | 'threads' | 'facebook'), format (sesuai format resmi platform tersebut), title (judul konten konkret), executionGuide (arahan singkat 1-2 kalimat), reason (1 kalimat alasan berbasis data di atas).",
      ].join("\n");

      const data = await callGemini(apiKey, {
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              winningFormat: { type: "string" },
              bestPattern: { type: "string" },
              nextWeekActions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    platform: { type: "string" },
                    format: { type: "string" },
                    title: { type: "string" },
                    executionGuide: { type: "string" },
                    reason: { type: "string" },
                  },
                  required: ["platform", "format", "title", "executionGuide", "reason"],
                },
              },
            },
            required: ["summary", "winningFormat", "bestPattern", "nextWeekActions"],
          },
        },
      });

      const parsed = parseJsonFromResponse(data);
      if (!parsed?.summary) {
        return res.status(502).json({ error: "AI tidak mengembalikan hasil audit yang valid." });
      }

      const validPlatforms = new Set(["instagram", "tiktok", "threads", "facebook"]);
      const nextWeekActions = Array.isArray(parsed.nextWeekActions)
        ? parsed.nextWeekActions.slice(0, 3).map((item: any) => {
            const p = String(item?.platform || "instagram").toLowerCase();
            const safePlat = validPlatforms.has(p) ? p : "instagram";
            const allowed = PLATFORM_FORMATS_LIST[safePlat] || PLATFORM_FORMATS_LIST.instagram;
            const rawFmt = String(item?.format || "").trim();
            const safeFmt =
              allowed.find((f) => f.toLowerCase() === rawFmt.toLowerCase()) || allowed[0];
            return {
              platform: safePlat,
              format: safeFmt,
              title: String(item?.title || "").trim(),
              executionGuide: String(item?.executionGuide || "").trim(),
              reason: String(item?.reason || "").trim(),
            };
          })
        : [];

      return res.status(200).json({
        audit: {
          summary: String(parsed.summary).trim(),
          winningFormat: String(parsed.winningFormat || "").trim(),
          bestPattern: String(parsed.bestPattern || "").trim(),
          nextWeekActions,
        },
      });
    }

    return res.status(400).json({ error: "Action tidak dikenali." });
  } catch (error: any) {
    console.error("[studio-ai] Error:", error?.message || error);
    return res.status(500).json({
      error: "Terjadi kendala saat menghubungi Gemini AI. Silakan coba beberapa saat lagi.",
    });
  }
}
