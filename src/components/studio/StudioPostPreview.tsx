import { useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { parseSocialPostUrl } from "@/lib/studioEmbed";
import { studioAuthFetch } from "@/lib/studioAuthFetch";

interface TikTokMeta {
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
}

interface StudioPostPreviewProps {
  url?: string | null;
  title?: string;
  compact?: boolean;
  size?: "mini" | "compact" | "full";
}

const tiktokCache = new Map<string, TikTokMeta | null>();
const IG_BASE_WIDTH = 328;

export const StudioPostPreview = ({
  url,
  title = "Postingan",
  compact = false,
  size,
}: StudioPostPreviewProps) => {
  const mode: "mini" | "compact" | "full" = size || (compact ? "compact" : "full");
  const parsed = parseSocialPostUrl(url);
  const [tikTokMeta, setTikTokMeta] = useState<TikTokMeta | null>(null);
  const [tikTokLoading, setTikTokLoading] = useState(false);

  const igWrapRef = useRef<HTMLDivElement | null>(null);
  const [igScale, setIgScale] = useState(1);

  useEffect(() => {
    if (!parsed || parsed.kind !== "instagram") return;
    const el = igWrapRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setIgScale(Math.min(1, w / IG_BASE_WIDTH));
      }
    };

    updateScale();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [parsed?.kind, parsed?.cleanUrl, mode]);

  useEffect(() => {
    if (!parsed || parsed.kind !== "tiktok") {
      setTikTokMeta(null);
      setTikTokLoading(false);
      return;
    }

    const cacheKey = parsed.cleanUrl;
    if (tiktokCache.has(cacheKey)) {
      setTikTokMeta(tiktokCache.get(cacheKey) || null);
      setTikTokLoading(false);
      return;
    }

    let cancelled = false;
    setTikTokLoading(true);
    studioAuthFetch("/api/studio-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tiktok-oembed", url: cacheKey }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const meta: TikTokMeta | null = data?.thumbnailUrl
          ? {
              title: data.title || "",
              authorName: data.authorName || "",
              thumbnailUrl: data.thumbnailUrl,
            }
          : null;
        tiktokCache.set(cacheKey, meta);
        setTikTokMeta(meta);
      })
      .catch(() => {
        if (cancelled) return;
        tiktokCache.set(cacheKey, null);
        setTikTokMeta(null);
      })
      .finally(() => {
        if (!cancelled) setTikTokLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [parsed?.kind, parsed?.cleanUrl]);

  if (!parsed) return null;

  if (parsed.kind === "instagram") {
    const boxHeight = mode === "mini" ? 168 : mode === "compact" ? 260 : 420;
    const rawIframeHeight = Math.ceil(boxHeight / Math.max(igScale, 0.35));

    return (
      <div className="border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] overflow-hidden">
        <div
          ref={igWrapRef}
          className="relative w-full overflow-hidden bg-[#FFFFFF]"
          style={{ height: `${boxHeight}px` }}
        >
          <iframe
            src={parsed.embedUrl}
            title={`Preview Instagram ${title}`}
            width={IG_BASE_WIDTH}
            height={rawIframeHeight}
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-popups"
            referrerPolicy="no-referrer-when-downgrade"
            className="border-0 bg-[#FFFFFF] block"
            style={{
              width: `${IG_BASE_WIDTH}px`,
              height: `${rawIframeHeight}px`,
              transform: `scale(${igScale})`,
              transformOrigin: "top left",
            }}
          />
        </div>
        <div className="border-t-2 border-[#161614] bg-[#FCE8EC] px-2.5 py-1 flex items-center justify-between gap-2 text-xs font-black text-[#161614]">
          <span className="truncate">Instagram</span>
          <a
            href={parsed.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] px-2 inline-flex items-center gap-1 hover:underline shrink-0"
          >
            <span>Buka</span>
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  if (parsed.kind === "tiktok") {
    return (
      <div className="border-2 border-[#161614] rounded-[4px] bg-[#E4F8FC] overflow-hidden">
        {tikTokLoading ? (
          <div className="p-3 flex items-center gap-2 text-[11px] font-bold text-[#161614]">
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            <span>Memuat TikTok...</span>
          </div>
        ) : tikTokMeta?.thumbnailUrl ? (
          mode === "mini" ? (
            <a
              href={parsed.cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:opacity-95"
            >
              <img
                src={tikTokMeta.thumbnailUrl}
                alt={tikTokMeta.title || `Thumbnail TikTok ${title}`}
                width={320}
                height={142}
                loading="lazy"
                className="w-full h-[142px] object-cover bg-[#FFFFFF]"
              />
              <div className="border-t-2 border-[#161614] px-2.5 py-1.5 flex items-center justify-between gap-1 text-[11px] font-black text-[#161614]">
                <span className="truncate">
                  {tikTokMeta.authorName ? `@${tikTokMeta.authorName}` : "TikTok"}
                </span>
                <span className="inline-flex items-center gap-0.5 shrink-0 text-[#0B4F19]">
                  <span>Buka</span>
                  <ExternalLink size={11} aria-hidden="true" />
                </span>
              </div>
            </a>
          ) : (
            <a
              href={parsed.cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-2.5 hover:bg-[#D1F2F9]"
            >
              <img
                src={tikTokMeta.thumbnailUrl}
                alt={tikTokMeta.title || `Thumbnail TikTok ${title}`}
                width={64}
                height={80}
                loading="lazy"
                className="shrink-0 h-20 w-16 object-cover border-2 border-[#161614] rounded-[3px] bg-[#FFFFFF]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[11px] font-extrabold text-[#161614]">
                  TikTok {tikTokMeta.authorName ? `· @${tikTokMeta.authorName}` : ""}
                </p>
                <p className="text-xs font-bold text-[#161614] line-clamp-2">
                  {tikTokMeta.title || title}
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#0B4F19]">
                  <span>Buka di TikTok</span>
                  <ExternalLink size={11} aria-hidden="true" />
                </span>
              </div>
            </a>
          )
        ) : (
          <a
            href={parsed.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 py-2 flex items-center justify-between gap-2 text-xs font-black text-[#161614] hover:bg-[#D1F2F9]"
          >
            <span className="truncate">Buka TikTok</span>
            <ExternalLink size={13} className="shrink-0" aria-hidden="true" />
          </a>
        )}
      </div>
    );
  }

  const label =
    parsed.kind === "threads"
      ? "Buka Threads"
      : parsed.kind === "facebook"
        ? "Buka Facebook"
        : "Buka Link";

  return (
    <a
      href={parsed.cleanUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="min-h-[40px] border-2 border-[#161614] rounded-[4px] bg-[#FBF9F4] hover:bg-[#F6F3EB] px-3 py-2 flex items-center justify-between gap-2 text-xs font-black text-[#161614]"
    >
      <span className="truncate">{label}</span>
      <ExternalLink size={13} className="shrink-0 text-[#0B4F19]" aria-hidden="true" />
    </a>
  );
};
