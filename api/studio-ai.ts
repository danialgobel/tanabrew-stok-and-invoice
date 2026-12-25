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

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const GEMINI_MODEL = "gemini-3.8-flash";
const API_REVISION = "2026-05-20";

const PLATFORM_LABEL: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  threads: "Threads",
};

const parseJsonFromResponse = (payload: any) => {
  const rawText: string =
    payload?.output_text ||
    payload?.outputs?.find?.((o: any) => typeof o?.text === "string")?.text ||
    payload?.outputs?.[payload.outputs.length - 1]?.text ||
    "";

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
  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": API_REVISION,
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      ...body,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini API ${response.status}: ${errText.slice(0, 200)}`);
  }

  return response.json();
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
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

  try {
    if (action === "generate-idea") {
      const topic = String(body.topic || "").trim();
      const tone = String(body.tone || "santai & natural").trim();
      if (!topic) {
        return res.status(400).json({ error: "Topik ide wajib diisi." });
      }

      const prompt = [
        `Kamu adalah content strategist untuk Tanabrew, roastery kopi spesialti Indonesia (Jogja & Lombok).`,
        `Buat 3 ide konten ${platformLabel} berdasarkan topik: "${topic}".`,
        `Gaya bahasa: ${tone}, Bahasa Indonesia natural, jangan pakai karakter em dash (—).`,
        `Setiap ide wajib punya: tag (salah satu: EDUKASI, PROMO, BEHIND THE SCENES, DISKUSI, TESTIMONI), title (judul singkat & jelas), caption (caption siap posting lengkap hashtag secukupnya).`,
      ].join("\n");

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
                    tag: { type: "string" },
                    title: { type: "string" },
                    caption: { type: "string" },
                  },
                  required: ["tag", "title", "caption"],
                },
              },
            },
            required: ["ideas"],
          },
        },
      });

      const parsed = parseJsonFromResponse(data);
      const ideas = Array.isArray(parsed?.ideas)
        ? parsed.ideas
            .filter((x: any) => x?.title)
            .slice(0, 3)
            .map((x: any) => ({
              tag: String(x.tag || "IDE").toUpperCase(),
              title: String(x.title).trim(),
              caption: String(x.caption || x.title).trim(),
            }))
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
      if (!topic) {
        return res.status(400).json({ error: "Topik atau judul konten wajib diisi." });
      }
      const prompt = [
        `Kamu adalah content strategist untuk Tanabrew, roastery kopi spesialti Indonesia.`,
        `Susun creative brief singkat untuk konten ${platformLabel} berjudul: "${topic}".`,
        `Gaya bahasa: ${tone}, Bahasa Indonesia natural, jangan pakai karakter em dash.`,
        `Kembalikan JSON object brief berisi: mainIdea, keyMessage, hook, storyline, visualDirection, callToAction.`,
      ].join("\n");

      const data = await callGemini(apiKey, {
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              mainIdea: { type: "string" },
              keyMessage: { type: "string" },
              hook: { type: "string" },
              storyline: { type: "string" },
              visualDirection: { type: "string" },
              callToAction: { type: "string" },
            },
            required: ["mainIdea", "hook", "storyline"],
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
      if (!topic) {
        return res.status(400).json({ error: "Topik konten wajib diisi." });
      }
      const prompt = [
        `Tulis caption siap tayang untuk ${platformLabel} akun Tanabrew (roastery kopi spesialti Indonesia).`,
        `Topik: "${topic}".`,
        `Gaya bahasa: ${tone}, Bahasa Indonesia natural, jangan pakai karakter em dash.`,
        `Kembalikan JSON berisi: caption (teks caption utama) dan hashtags (string hashtag dipisah spasi).`,
      ].join("\n");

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
        hashtags: String(parsed.hashtags || "").trim(),
      });
    }

    return res.status(400).json({ error: "Action tidak dikenali." });
  } catch (error: any) {
    console.error("[studio-ai] Error:", error?.message || error);
    return res.status(500).json({
      error: "Terjadi kendala saat menghubungi Gemini AI.",
      detail: error?.message || "Unknown error",
    });
  }
}
