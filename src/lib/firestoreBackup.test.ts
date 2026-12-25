import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import {
  ALL_BACKUP_COLLECTIONS,
  buildBackupPayloadV2,
  deserializeFirestoreValue,
  parseBackupPayload,
  serializeFirestoreValue,
} from "./firestoreBackup";

describe("firestoreBackup", () => {
  it("melakukan round-trip Firestore Timestamp bersarang secara utuh", () => {
    const tsCreated = new Timestamp(1766670000, 123000000);
    const tsPaid = new Timestamp(1766673600, 456000000);

    const original = {
      no_invoice: "INV/TNB/2026/12/0001",
      created_at: tsCreated,
      meta: {
        paid_at: tsPaid,
        history: [{ at: tsCreated, note: "dibuat" }],
      },
      total: 190000,
    };

    const serialized = serializeFirestoreValue(original);
    const roundTripped = deserializeFirestoreValue(JSON.parse(JSON.stringify(serialized))) as any;

    expect(roundTripped.no_invoice).toBe("INV/TNB/2026/12/0001");
    expect(roundTripped.total).toBe(190000);
    expect(roundTripped.created_at).toBeInstanceOf(Timestamp);
    expect(roundTripped.created_at.seconds).toBe(1766670000);
    expect(roundTripped.created_at.nanoseconds).toBe(123000000);
    expect(roundTripped.meta.paid_at).toBeInstanceOf(Timestamp);
    expect(roundTripped.meta.paid_at.seconds).toBe(1766673600);
    expect(roundTripped.meta.history[0].at).toBeInstanceOf(Timestamp);
  });

  it("memulihkan format Timestamp v1 lama ({seconds, nanoseconds}, {_seconds, _nanoseconds}, SDK v12)", () => {
    const legacy = {
      a: { seconds: 1700000000, nanoseconds: 500 },
      b: { _seconds: 1700000100, _nanoseconds: 700 },
      c: { type: "firestore/timestamp/1.0", seconds: 1700000200, nanoseconds: 900 },
      normalObj: { seconds: 10, label: "bukan timestamp" },
    };

    const restored = deserializeFirestoreValue(legacy) as any;
    expect(restored.a).toBeInstanceOf(Timestamp);
    expect(restored.a.seconds).toBe(1700000000);
    expect(restored.b).toBeInstanceOf(Timestamp);
    expect(restored.b.seconds).toBe(1700000100);
    expect(restored.c).toBeInstanceOf(Timestamp);
    expect(restored.c.seconds).toBe(1700000200);
    expect(restored.normalObj).not.toBeInstanceOf(Timestamp);
    expect(restored.normalObj.label).toBe("bukan timestamp");
  });

  it("membangun payload v2, mengecualikan koleksi privat server-only, dan mem-parse v1 & v2", () => {
    const ts = new Timestamp(1766670000, 0);
    const payload = buildBackupPayloadV2(
      {
        invoices: [{ id: "inv-1", total: 100000, created_at: ts }],
        studio_contents: [{ id: "cnt-1", title: "Reels Kopi", createdAt: ts }],
        studio_private_tokens: [{ id: "threads", accessToken: "SHOULD_NEVER_BE_EXPORTED" }],
      },
      { appVersion: "v3.22.1", exportedBy: "Danial Gobel" }
    );

    expect(payload.__meta.formatVersion).toBe(2);
    expect(payload.__meta.totalDocs).toBe(2);
    expect(payload.collections.studio_private_tokens).toBeUndefined();

    const parsedV2 = parseBackupPayload(JSON.parse(JSON.stringify(payload)));
    expect(parsedV2.formatVersion).toBe(2);
    expect(parsedV2.totalDocs).toBe(2);
    expect(parsedV2.collections.invoices[0].data.created_at).toBeInstanceOf(Timestamp);
    expect(parsedV2.collections.studio_contents[0].data.createdAt).toBeInstanceOf(Timestamp);

    // Uji kompatibilitas v1 + skip koleksi privat berbahaya
    const parsedV1 = parseBackupPayload({
      products: [{ id: "p-1", nama_barang: "Gayo", updated_at: { seconds: 1760000000, nanoseconds: 0 } }],
      studio_private_tokens: [{ id: "tiktok", accessToken: "x" }],
    });
    expect(parsedV1.formatVersion).toBe(1);
    expect(parsedV1.totalDocs).toBe(1);
    expect(parsedV1.skippedCollections).toContain("studio_private_tokens");
    expect(parsedV1.collections.products[0].data.updated_at).toBeInstanceOf(Timestamp);
    expect(ALL_BACKUP_COLLECTIONS).toHaveLength(16);
  });
});
