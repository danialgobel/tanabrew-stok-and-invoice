import { describe, it, expect } from "vitest";
import {
  buildDefaultAssignmentFromRoles,
  calculateEngagementRate,
  checklistCompletionPercent,
  formatReadyToPostText,
  formatStudioBriefText,
  getMyTurnContents,
  getNextWorkflowStep,
  normalizePerformanceUrl,
  resolveHandoffTargets,
  sanitizeLinks,
  stripUndefinedDeep,
} from "./studioService";
import {
  EMPTY_ASSIGNMENT,
  EMPTY_BRIEF,
  normalizeIdeaPlannerStatus,
  type StudioContent,
  type StudioRolesConfig,
} from "@/types/studio";

const sampleRoles: StudioRolesConfig = {
  notifyEnabled: true,
  roleAssignments: {
    "uid-lead": { name: "Bel", roles: ["lead"] },
    "uid-creator": { name: "Raka", roles: ["creator", "planner"] },
    "uid-editor": { name: "Dina", roles: ["editor"] },
    "uid-pub": { name: "Sari", roles: ["publisher"] },
  },
};

const makeContent = (overrides: Partial<StudioContent> = {}): StudioContent => ({
  id: "cnt-1",
  title: "Behind The Roast Gayo",
  description: "",
  campaignId: "",
  campaignName: "",
  pillarId: "p1",
  pillarName: "Behind The Scenes",
  objective: "",
  targetAudience: "",
  priority: "Sedang",
  status: "Produksi",
  productionDeadline: "",
  brief: { ...EMPTY_BRIEF },
  assignment: { ...EMPTY_ASSIGNMENT },
  checklist: [],
  createdByUid: "uid-lead",
  createdByName: "Bel",
  createdBy: "Bel",
  updatedBy: "Bel",
  ...overrides,
});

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

  it("mengisi default assignment otomatis dari peta Role Studio", () => {
    const a = buildDefaultAssignmentFromRoles(sampleRoles);
    expect(a.plannerUid).toBe("uid-creator");
    expect(a.creatorUid).toBe("uid-creator");
    expect(a.editorUid).toBe("uid-editor");
    expect(a.publisherUid).toBe("uid-pub");
  });

  it("menentukan target notifikasi estafet tanpa mengirim ke pelaku aksi sendiri", () => {
    const resEdit = resolveHandoffTargets({
      content: makeContent(),
      nextStatus: "Editing",
      rolesConfig: sampleRoles,
      actorUid: "uid-creator",
      actorName: "Raka",
    });
    expect(resEdit.targetUids).toEqual(["uid-editor"]);
    expect(resEdit.title).toContain("Editing");

    // Jika Editor sendiri yang pindah ke Editing, tidak kirim ke dirinya sendiri
    const selfEdit = resolveHandoffTargets({
      content: makeContent(),
      nextStatus: "Editing",
      rolesConfig: sampleRoles,
      actorUid: "uid-editor",
      actorName: "Dina",
    });
    expect(selfEdit.targetUids).toEqual([]);

    // Siap Tayang mengarah ke Lead dan Publisher
    const ready = resolveHandoffTargets({
      content: makeContent(),
      nextStatus: "Siap Tayang",
      rolesConfig: sampleRoles,
      actorUid: "uid-editor",
      actorName: "Dina",
    });
    expect(ready.targetUids.sort()).toEqual(["uid-lead", "uid-pub"]);

    // Saat saklar notifikasi dimatikan, tidak ada target
    const muted = resolveHandoffTargets({
      content: makeContent(),
      nextStatus: "Editing",
      rolesConfig: { ...sampleRoles, notifyEnabled: false },
      actorUid: "uid-creator",
      actorName: "Raka",
    });
    expect(muted.targetUids).toEqual([]);
  });

  it("memetakan langkah estafet berikutnya dan daftar Giliran Kamu per role", () => {
    expect(getNextWorkflowStep("Produksi")).toEqual({
      nextStatus: "Editing",
      buttonLabel: "Serahkan ke Editor",
    });
    expect(getNextWorkflowStep("Tayang")).toBeNull();

    const list = [
      makeContent({ id: "c-prod", status: "Produksi" }),
      makeContent({ id: "c-edit", status: "Editing" }),
      makeContent({ id: "c-ready", status: "Siap Tayang" }),
      makeContent({ id: "c-done", status: "Tayang" }),
    ];
    expect(getMyTurnContents(list, "uid-editor", sampleRoles).map((c) => c.id)).toEqual(["c-edit"]);
    expect(getMyTurnContents(list, "uid-pub", sampleRoles).map((c) => c.id)).toEqual(["c-ready"]);
  });

  it("memformat teks siap posting dan brief rapi termasuk aturan 0 hashtag Threads", () => {
    expect(
      formatReadyToPostText({
        platform: "instagram",
        caption: "Baru keluar dari mesin sangrai pagi ini.",
        cta: "Pesan via link di bio.",
        hashtags: "#tanabrew #kopijogja",
      })
    ).toBe("Baru keluar dari mesin sangrai pagi ini.\n\nPesan via link di bio.\n\n#tanabrew #kopijogja");

    expect(
      formatReadyToPostText({
        platform: "threads",
        caption: "Tim V60 panas atau Japanese Iced?",
        hashtags: "#tanabrew",
      })
    ).toBe("Tim V60 panas atau Japanese Iced?");

    const brief = formatStudioBriefText({
      title: "Roast Gayo",
      hook: "Bunyi crack pertama paling candu",
      callToAction: "Tulis favoritmu di komentar",
    });
    expect(brief).toContain("Judul:\nRoast Gayo");
    expect(brief).toContain("1. Pembuka (3 Detik Awal):\nBunyi crack pertama paling candu");
    expect(brief).toContain("4. Ajakan + Alasan:\nTulis favoritmu di komentar");
  });

  it("stripUndefinedDeep membuang nilai undefined secara rekursif tanpa merusak data valid", () => {
    const cleaned = stripUndefinedDeep({
      title: "Wrapper",
      funnel: undefined,
      brief: { hook: "Tes", tension: undefined, links: ["https://a.com", undefined] },
      count: 0,
      active: false,
    });
    expect(cleaned).toEqual({
      title: "Wrapper",
      brief: { hook: "Tes", links: ["https://a.com"] },
      count: 0,
      active: false,
    });
    expect("funnel" in cleaned).toBe(false);
  });

  it("normalizeIdeaPlannerStatus memetakan status baru dan lama ke 3 tahap (Plan/Progres/Upload)", () => {
    expect(normalizeIdeaPlannerStatus("Plan")).toBe("Plan");
    expect(normalizeIdeaPlannerStatus("Progres")).toBe("Progres");
    expect(normalizeIdeaPlannerStatus("Upload")).toBe("Upload");
    expect(normalizeIdeaPlannerStatus("Baru")).toBe("Plan");
    expect(normalizeIdeaPlannerStatus("Pilihan")).toBe("Plan");
    expect(normalizeIdeaPlannerStatus("Direncanakan")).toBe("Plan");
    expect(normalizeIdeaPlannerStatus("Arsip")).toBe("Upload");
    expect(normalizeIdeaPlannerStatus(undefined)).toBe("Plan");
  });
});
