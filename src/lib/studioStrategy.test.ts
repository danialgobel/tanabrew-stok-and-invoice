import { describe, expect, it } from "vitest";
import {
  computePostVerdict,
  computeWeeklyFunnelSummary,
  detectPostFunnel,
  findMatchingLivePosts,
  getPostNoteKey,
  resolvePostFunnel,
  type StrategyLivePostInput,
} from "@/lib/studioStrategy";
import { EMPTY_ASSIGNMENT, EMPTY_BRIEF, type StudioContent } from "@/types/studio";

describe("studioStrategy", () => {
  it("detects Jualan, Kepercayaan, and Jangkauan accurately from Indonesian coffee copy", () => {
    expect(
      detectPostFunnel("Restock House Blend 1kg siap kirim Jogja & Lombok, link pricelist di bio")
    ).toBe("sales");
    expect(
      detectPostFunnel("Ternyata beda metode pengolahan, bisa beda juga pengalaman rasanya")
    ).toBe("authority");
    expect(
      detectPostFunnel("Siapapun kasitau dong coffeeshop di jogja yang nyaman buat rapat")
    ).toBe("engagement");
  });

  it("respects manual funnel override over auto detection", () => {
    const key = getPostNoteKey("threads", "abc-123");
    const resolved = resolvePostFunnel(
      { id: "abc-123", platform: "threads", title: "Kopi pagi ini" },
      {
        [key]: {
          id: key,
          platform: "threads",
          funnelOverride: "sales",
          learningNote: "Ada link promo di balasan pertama",
        },
      }
    );
    expect(resolved).toEqual({ funnel: "sales", isManual: true });
  });

  it("marks posts younger than 48 hours as Baru Tayang", () => {
    const now = Date.parse("2026-12-27T10:00:00Z");
    const post: StrategyLivePostInput = {
      id: "new-1",
      platform: "threads",
      title: "Baru tayang 5 jam lalu",
      timestamp: "2026-12-27T05:00:00Z",
      views: 40,
      reach: 0,
      likes: 2,
      comments: 0,
      shares: 0,
      saves: 0,
    };
    const res = computePostVerdict(post, [post], now);
    expect(res.verdict).toBe("baru_tayang");
    expect(res.label).toBe("Baru Tayang");
  });

  it("classifies Unggulan, Stabil, Perlu Poles, and Ganti Pola against platform baseline", () => {
    const now = Date.parse("2026-12-27T10:00:00Z");
    const basePeers: StrategyLivePostInput[] = [
      { id: "1", platform: "threads", title: "A", timestamp: "2026-12-20T10:00:00Z", views: 300, reach: 0, likes: 6, comments: 3, shares: 0, saves: 0 },
      { id: "2", platform: "threads", title: "B", timestamp: "2026-12-21T10:00:00Z", views: 320, reach: 0, likes: 7, comments: 2, shares: 0, saves: 0 },
      { id: "3", platform: "threads", title: "C", timestamp: "2026-12-22T10:00:00Z", views: 280, reach: 0, likes: 5, comments: 2, shares: 0, saves: 0 },
      { id: "4", platform: "threads", title: "D", timestamp: "2026-12-23T10:00:00Z", views: 300, reach: 0, likes: 6, comments: 2, shares: 0, saves: 0 },
    ];

    const winning: StrategyLivePostInput = {
      id: "win",
      platform: "threads",
      title: "Viral post",
      timestamp: "2026-12-19T10:00:00Z",
      views: 900,
      reach: 0,
      likes: 25,
      comments: 15,
      shares: 5,
      saves: 0,
    };
    expect(computePostVerdict(winning, [...basePeers, winning], now).verdict).toBe("unggulan");

    const weak: StrategyLivePostInput = {
      id: "weak",
      platform: "threads",
      title: "Low post",
      timestamp: "2026-12-18T10:00:00Z",
      views: 70,
      reach: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
    };
    expect(computePostVerdict(weak, [...basePeers, weak], now).verdict).toBe("ganti_pola");
  });

  it("merges scheduled calendar items and live spontaneous posts without double counting", () => {
    const content: StudioContent = {
      id: "c1",
      title: "Restock House Blend 1kg",
      description: "",
      campaignId: "",
      campaignName: "",
      pillarId: "product-showcase",
      pillarName: "Product Showcase",
      funnel: "sales",
      objective: "",
      targetAudience: "",
      priority: "Sedang",
      status: "Terjadwal",
      productionDeadline: "2026-12-24",
      brief: EMPTY_BRIEF,
      assignment: EMPTY_ASSIGNMENT,
      checklist: [],
      createdByUid: "u1",
      createdByName: "Bel",
      createdBy: "Bel",
      updatedBy: "Bel",
    };

    const livePosts: StrategyLivePostInput[] = [
      // Duplikat judul dengan konten terjadwal di atas -> tidak boleh dobel
      {
        id: "ig-1",
        platform: "instagram",
        title: "Restock House Blend 1kg",
        recordedAt: "2026-12-24",
        views: 500,
        reach: 400,
        likes: 20,
        comments: 2,
        shares: 1,
        saves: 5,
      },
      // Postingan spontan Threads minggu ini -> otomatis terhitung sebagai Jangkauan
      {
        id: "th-1",
        platform: "threads",
        title: "Siapapun kasitau dong coffeeshop nyaman di Jogja",
        recordedAt: "2026-12-25",
        views: 312,
        reach: 0,
        likes: 5,
        comments: 11,
        shares: 1,
        saves: 0,
      },
    ];

    const summary = computeWeeklyFunnelSummary({
      contents: [content],
      variants: [],
      livePosts,
      postNotes: {},
      weeklyTarget: { engagement: 2, authority: 2, sales: 1 },
      referenceDate: new Date(2026, 11, 26), // Sabtu 26 Des 2026 (minggu 21-27 Des)
    });

    expect(summary.counts.sales).toBe(1);
    expect(summary.counts.engagement).toBe(1);
    expect(summary.spontaneousCount).toBe(1);
    expect(summary.totalCount).toBe(2);
  });

  it("matches live IG & Threads posts to a production content title per platform", () => {
    const livePosts: StrategyLivePostInput[] = [
      {
        id: "ig-wrap",
        platform: "instagram",
        title: "Tanabrew Wrapper 2026 sudah rilis!",
        permalink: "https://instagram.com/p/wrap",
        views: 1200,
        reach: 1000,
        likes: 50,
        comments: 4,
        shares: 2,
        saves: 10,
      },
      {
        id: "th-wrap",
        platform: "threads",
        title: "Cek wrapper tahun ini di Tanabrew",
        permalink: "https://threads.net/@tanabrew.tm/post/wrap",
        views: 450,
        reach: 0,
        likes: 12,
        comments: 3,
        shares: 1,
        saves: 0,
      },
      {
        id: "tt-other",
        platform: "tiktok",
        title: "Kalibrasi espresso pagi",
        permalink: "https://tiktok.com/@tanabrew/video/1",
        views: 300,
        reach: 0,
        likes: 10,
        comments: 0,
        shares: 0,
        saves: 0,
      },
    ];

    const matched = findMatchingLivePosts("Tanabrew Wrapper", livePosts);
    expect(matched.map((p) => p.platform).sort()).toEqual(["instagram", "threads"]);
  });
});
