import { describe, it, expect } from "vitest";
import {
  calculateEngagementRate,
  checklistCompletionPercent,
  normalizePerformanceUrl,
  sanitizeLinks,
} from "./studioService";

describe("studioService helpers", () => {
  it("menghitung Engagement Rate berbasis reach secara akurat", () => {
    expect(
      calculateEngagementRate({ reach: 1000, likes: 50, comments: 10, shares: 20, saves: 20 })
    ).toBe(10);
  });

  it("mengembalikan null saat reach dan views sama-sama 0, namun fallback ke views bila reach 0", () => {
    expect(
      calculateEngagementRate({ reach: 0, likes: 20, comments: 5, shares: 2, saves: 3 })
    ).toBeNull();
    expect(
      calculateEngagementRate({ reach: 0, views: 500, likes: 20, comments: 3, shares: 2, saves: 0 })
    ).toBe(5);
  });

  it("menghitung persentase checklist produksi", () => {
    expect(checklistCompletionPercent([])).toBe(0);
    expect(
      checklistCompletionPercent([
        { id: "1", label: "Brief", done: true },
        { id: "2", label: "Edit", done: false },
        { id: "3", label: "Caption", done: true },
        { id: "4", label: "Tayang", done: false },
      ])
    ).toBe(50);
  });

  it("memecah link referensi dari baris baru dan koma", () => {
    expect(sanitizeLinks("https://a.com\nhttps://b.com, https://c.com  ")).toEqual([
      "https://a.com",
      "https://b.com",
      "https://c.com",
    ]);
  });

  it("menormalisasi URL postingan untuk anti-duplikat", () => {
    expect(normalizePerformanceUrl("https://www.instagram.com/p/ABC123/?igsh=xyz")).toBe(
      "https://www.instagram.com/p/abc123"
    );
    expect(normalizePerformanceUrl("  https://www.instagram.com/p/abc123/  ")).toBe(
      "https://www.instagram.com/p/abc123"
    );
  });
});
