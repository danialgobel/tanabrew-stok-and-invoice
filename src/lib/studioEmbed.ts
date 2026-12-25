export type ParsedSocialPost =
  | {
      kind: "instagram";
      embedUrl: string;
      cleanUrl: string;
      shortcode: string;
    }
  | {
      kind: "tiktok";
      cleanUrl: string;
    }
  | {
      kind: "threads" | "facebook" | "link";
      cleanUrl: string;
    };

const SAFE_IG_TYPES = new Set(["p", "reel", "reels", "tv"]);
const TIKTOK_HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);

/**
 * Memvalidasi dan menormalkan URL postingan media sosial agar aman dipakai
 * untuk preview otomatis tanpa menyimpan file gambar ke database.
 */
export function parseSocialPostUrl(rawUrl?: string | null): ParsedSocialPost | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // Instagram: /p/CODE/, /reel/CODE/, /reels/CODE/, /tv/CODE/ (juga mendukung /username/p/CODE/)
  if (host === "instagram.com" || host === "m.instagram.com") {
    const segments = parsed.pathname.split("/").filter(Boolean);
    let typeIdx = -1;
    for (let i = 0; i < segments.length - 1; i++) {
      if (SAFE_IG_TYPES.has(segments[i].toLowerCase())) {
        typeIdx = i;
        break;
      }
    }
    if (typeIdx >= 0) {
      const rawType = segments[typeIdx].toLowerCase();
      const normalizedType = rawType === "reels" ? "reel" : rawType;
      const shortcode = segments[typeIdx + 1];
      if (/^[A-Za-z0-9_-]{5,32}$/.test(shortcode)) {
        return {
          kind: "instagram",
          shortcode,
          cleanUrl: `https://www.instagram.com/${normalizedType}/${shortcode}/`,
          embedUrl: `https://www.instagram.com/${normalizedType}/${shortcode}/embed/`,
        };
      }
    }
    return {
      kind: "link",
      cleanUrl: parsed.toString(),
    };
  }

  // TikTok
  if (TIKTOK_HOSTS.has(parsed.hostname.toLowerCase())) {
    const clean = `${parsed.origin}${parsed.pathname}`;
    return {
      kind: "tiktok",
      cleanUrl: clean,
    };
  }

  // Threads
  if (host === "threads.net" || host === "threads.com") {
    return {
      kind: "threads",
      cleanUrl: `${parsed.origin}${parsed.pathname}`,
    };
  }

  // Facebook
  if (host === "facebook.com" || host === "m.facebook.com" || host === "fb.watch") {
    return {
      kind: "facebook",
      cleanUrl: parsed.toString(),
    };
  }

  return {
    kind: "link",
    cleanUrl: parsed.toString(),
  };
}

export function isAllowedTikTokUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      TIKTOK_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}
