import { useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { parseSocialPostUrl } from "@/lib/studioEmbed";

interface TikTokMeta {
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
}

interface StudioPostPreviewProps {
  url?: string | null;
  title?: string;
  compact?: boolean;
}

const tiktokCache = new Map<string, TikTokMeta | null>();

export const StudioPostPreview = ({
  url,
  title = "Postingan",
  compact = false,
}: StudioPostPreviewProps) => {
  const parsed = parseSocialPostUrl(url);
  const [tikTokMeta, setTikTokMeta] = useState<TikTokMeta | null>(null);
  const [tikTokLoading, setTikTokLoading] = useState(false);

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
    fetch("/api/studio-ai", {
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
    return (
      <div className="border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] overflow-hidden">
        <iframe
          src={parsed.embedUrl}
          title={`Preview Instagram ${title}`}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-popups"
          referrerPolicy="no-referrer-when-downgrade"
          className={`w-full border-0 bg-[#FFFFFF] ${compact ? "h-[360px]" : "h-[460px]"}`}
        />
        <div className="border-t-2 border-[#161614] bg-[#FCE8EC] px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-black text-[#161614]">
          <span>Preview Instagram (otomatis dari link)</span>
          <a
            href={parsed.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:underline shrink-0"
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
          <div className="p-4 flex items-center gap-2 text-xs font-bold text-[#161614]">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            <span>Mengambil thumbnail TikTok...</span>
          </div>
        ) : tikTokMeta?.thumbnailUrl ? (
          <a
            href={parsed.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-2.5 hover:bg-[#D1F2F9]"
          >
            <img
              src={tikTokMeta.thumbnailUrl}
              alt={tikTokMeta.title || `Thumbnail TikTok ${title}`}
              loading="lazy"
              className={`shrink-0 object-cover border-2 border-[#161614] rounded-[3px] bg-[#FFFFFF] ${
                compact ? "h-20 w-16" : "h-28 w-20"
              }`}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#161614]">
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
        ) : (
          <a
            href={parsed.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-black text-[#161614] hover:bg-[#D1F2F9]"
          >
            <span className="truncate">Buka postingan TikTok</span>
            <ExternalLink size={13} className="shrink-0" aria-hidden="true" />
          </a>
        )}
      </div>
    );
  }

  const label =
    parsed.kind === "threads"
      ? "Buka postingan Threads"
      : parsed.kind === "facebook"
        ? "Buka postingan Facebook"
        : "Buka link postingan";

  return (
    <a
      href={parsed.cleanUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="border-2 border-[#161614] rounded-[4px] bg-[#FBF9F4] hover:bg-[#F6F3EB] px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-black text-[#161614]"
    >
      <span className="truncate">{label}</span>
      <ExternalLink size={13} className="shrink-0 text-[#0B4F19]" aria-hidden="true" />
    </a>
  );
};
