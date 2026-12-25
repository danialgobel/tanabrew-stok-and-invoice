import { describe, expect, it } from "vitest";
import { isAllowedTikTokUrl, parseSocialPostUrl } from "./studioEmbed";

describe("studioEmbed", () => {
  it("parses Instagram reel and strips tracking query params", () => {
    const res = parseSocialPostUrl("https://www.instagram.com/reel/C9AbCdEf123/?igsh=xyz999");
    expect(res).toEqual({
      kind: "instagram",
      shortcode: "C9AbCdEf123",
      cleanUrl: "https://www.instagram.com/reel/C9AbCdEf123/",
      embedUrl: "https://www.instagram.com/reel/C9AbCdEf123/embed/",
    });
  });

  it("normalizes Instagram /reels/ path and supports /username/p/CODE/", () => {
    const reelRes = parseSocialPostUrl("https://instagram.com/tanabrew/reels/AbC12345_x/");
    expect(reelRes?.kind).toBe("instagram");
    if (reelRes?.kind === "instagram") {
      expect(reelRes.embedUrl).toBe("https://www.instagram.com/reel/AbC12345_x/embed/");
    }

    const postRes = parseSocialPostUrl("https://www.instagram.com/tanabrew/p/ZzYy9988/");
    expect(postRes?.kind).toBe("instagram");
    if (postRes?.kind === "instagram") {
      expect(postRes.embedUrl).toBe("https://www.instagram.com/p/ZzYy9988/embed/");
    }
  });

  it("parses TikTok URL and validates allowed TikTok hosts", () => {
    const res = parseSocialPostUrl("https://www.tiktok.com/@tanabrew/video/7400000000000000001?lang=id");
    expect(res).toEqual({
      kind: "tiktok",
      cleanUrl: "https://www.tiktok.com/@tanabrew/video/7400000000000000001",
    });
    expect(isAllowedTikTokUrl("https://vm.tiktok.com/ZM12345/")).toBe(true);
    expect(isAllowedTikTokUrl("https://evil.example/tiktok.com/video/1")).toBe(false);
    expect(isAllowedTikTokUrl("http://www.tiktok.com/@a/video/1")).toBe(false);
  });

  it("rejects empty or non-http protocols", () => {
    expect(parseSocialPostUrl("")).toBeNull();
    expect(parseSocialPostUrl("javascript:alert(1)")).toBeNull();
    expect(parseSocialPostUrl("bukan-url")).toBeNull();
  });
});
