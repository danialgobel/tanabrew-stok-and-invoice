import { Timestamp } from "firebase/firestore";

/**
 * Daftar lengkap seluruh koleksi operasional + Tanabrew Studio yang aman dicadangkan oleh klien Master Developer.
 * Koleksi privat server-only (studio_private_tokens, system_settings, team_messages, system) SENGAJA DIKECUALIKAN
 * agar token OAuth/rahasia server tidak pernah ikut terunduh ke file backup JSON lokal.
 */
export const CORE_BACKUP_COLLECTIONS = [
  "invoices",
  "products",
  "users",
  "web_orders",
  "invoice_counters",
  "activity_logs",
  "stock_movements",
] as const;

export const STUDIO_BACKUP_COLLECTIONS = [
  "studio_ideas",
  "studio_campaigns",
  "studio_contents",
  "content_variants",
  "content_assets",
  "content_comments",
  "content_activity_logs",
  "content_performance",
  "studio_settings",
] as const;

export const ALL_BACKUP_COLLECTIONS = [
  ...CORE_BACKUP_COLLECTIONS,
  ...STUDIO_BACKUP_COLLECTIONS,
] as const;

export type BackupCollectionName = (typeof ALL_BACKUP_COLLECTIONS)[number];

export const ALLOWED_RESTORE_COLLECTIONS = new Set<string>(ALL_BACKUP_COLLECTIONS);

export interface SerializedTimestamp {
  __fsType: "Timestamp";
  seconds: number;
  nanoseconds: number;
}

export interface BackupMetaV2 {
  formatVersion: 2;
  appVersion: string;
  exportedAt: string;
  exportedBy: string;
  collections: string[];
  counts: Record<string, number>;
  totalDocs: number;
}

export interface BackupPayloadV2 {
  __meta: BackupMetaV2;
  collections: Record<string, Array<{ id: string; [key: string]: unknown }>>;
}

export interface ParsedBackupResult {
  formatVersion: 1 | 2;
  exportedAt: string | null;
  appVersion: string | null;
  collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>>;
  skippedCollections: string[];
  totalDocs: number;
}

const isTimestampLike = (
  val: unknown
): val is { seconds: number; nanoseconds: number; toDate?: () => Date } => {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const obj = val as Record<string, unknown>;
  if (val instanceof Timestamp) return true;
  if (
    typeof obj.toDate === "function" &&
    typeof obj.seconds === "number" &&
    typeof obj.nanoseconds === "number"
  ) {
    return true;
  }
  return false;
};

const isSerializedTimestampObject = (
  val: unknown
): { seconds: number; nanoseconds: number } | null => {
  if (!val || typeof val !== "object" || Array.isArray(val)) return null;
  const obj = val as Record<string, unknown>;

  // Format v2 eksplisit: { __fsType: "Timestamp", seconds, nanoseconds }
  if (
    obj.__fsType === "Timestamp" &&
    typeof obj.seconds === "number" &&
    typeof obj.nanoseconds === "number" &&
    Number.isFinite(obj.seconds) &&
    Number.isFinite(obj.nanoseconds)
  ) {
    return { seconds: Math.trunc(obj.seconds), nanoseconds: Math.trunc(obj.nanoseconds) };
  }

  // Format Firebase SDK v12 JSON: { type: "firestore/timestamp/1.0", seconds, nanoseconds }
  if (
    obj.type === "firestore/timestamp/1.0" &&
    typeof obj.seconds === "number" &&
    typeof obj.nanoseconds === "number" &&
    Number.isFinite(obj.seconds) &&
    Number.isFinite(obj.nanoseconds)
  ) {
    return { seconds: Math.trunc(obj.seconds), nanoseconds: Math.trunc(obj.nanoseconds) };
  }

  // Kompatibilitas backup v1 lama: object tepat 2 key { seconds, nanoseconds } atau { _seconds, _nanoseconds }
  const keys = Object.keys(obj);
  if (keys.length === 2) {
    if (
      typeof obj.seconds === "number" &&
      typeof obj.nanoseconds === "number" &&
      Number.isFinite(obj.seconds) &&
      Number.isFinite(obj.nanoseconds)
    ) {
      return { seconds: Math.trunc(obj.seconds), nanoseconds: Math.trunc(obj.nanoseconds) };
    }
    if (
      typeof obj._seconds === "number" &&
      typeof obj._nanoseconds === "number" &&
      Number.isFinite(obj._seconds) &&
      Number.isFinite(obj._nanoseconds)
    ) {
      return { seconds: Math.trunc(obj._seconds), nanoseconds: Math.trunc(obj._nanoseconds) };
    }
  }

  return null;
};

/**
 * Mengonversi nilai dokumen Firestore secara rekursif menjadi bentuk aman JSON
 * sambil menandai setiap Firestore Timestamp agar dapat dipulihkan utuh saat restore.
 */
export function serializeFirestoreValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;

  if (isTimestampLike(value)) {
    return {
      __fsType: "Timestamp",
      seconds: Math.trunc(value.seconds),
      nanoseconds: Math.trunc(value.nanoseconds),
    } satisfies SerializedTimestamp;
  }

  if (value instanceof Date) {
    const ms = value.getTime();
    if (!Number.isFinite(ms)) return null;
    const seconds = Math.floor(ms / 1000);
    const nanoseconds = (ms - seconds * 1000) * 1_000_000;
    return {
      __fsType: "Timestamp",
      seconds,
      nanoseconds,
    } satisfies SerializedTimestamp;
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeFirestoreValue(item));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = serializeFirestoreValue(v);
      }
    }
    return out;
  }

  return value;
}

/**
 * Memulihkan nilai hasil JSON.parse secara rekursif, mengembalikan seluruh penanda
 * Timestamp (baik format v2 maupun format v1 lama) menjadi instance Firestore Timestamp asli.
 */
export function deserializeFirestoreValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map((item) => deserializeFirestoreValue(item));
  }

  if (typeof value === "object") {
    const ts = isSerializedTimestampObject(value);
    if (ts) {
      return new Timestamp(ts.seconds, ts.nanoseconds);
    }

    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = deserializeFirestoreValue(v);
      }
    }
    return out;
  }

  return value;
}

export function buildBackupPayloadV2(
  rawCollections: Record<string, Array<{ id: string; [key: string]: unknown }>>,
  options: { appVersion: string; exportedBy: string }
): BackupPayloadV2 {
  const serializedCollections: Record<string, Array<{ id: string; [key: string]: unknown }>> = {};
  const counts: Record<string, number> = {};
  let totalDocs = 0;

  for (const [col, docs] of Object.entries(rawCollections)) {
    if (!ALLOWED_RESTORE_COLLECTIONS.has(col)) continue;
    const mapped = docs.map((docItem) => {
      const { id, ...rest } = docItem;
      const cleanRest = serializeFirestoreValue(rest) as Record<string, unknown>;
      return { id: String(id), ...cleanRest };
    });
    serializedCollections[col] = mapped;
    counts[col] = mapped.length;
    totalDocs += mapped.length;
  }

  return {
    __meta: {
      formatVersion: 2,
      appVersion: options.appVersion,
      exportedAt: new Date().toISOString(),
      exportedBy: options.exportedBy,
      collections: Object.keys(serializedCollections),
      counts,
      totalDocs,
    },
    collections: serializedCollections,
  };
}

export function parseBackupPayload(rawJson: unknown): ParsedBackupResult {
  if (!rawJson || typeof rawJson !== "object" || Array.isArray(rawJson)) {
    throw new Error("Format file backup tidak valid (harus berupa objek JSON).");
  }

  const root = rawJson as Record<string, unknown>;
  const isV2 =
    Boolean(root.__meta && typeof root.__meta === "object") &&
    Boolean(root.collections && typeof root.collections === "object" && !Array.isArray(root.collections));

  const sourceMap = (isV2 ? root.collections : root) as Record<string, unknown>;
  const metaObj = isV2 ? (root.__meta as Record<string, unknown>) : null;

  const collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>> = {};
  const skippedCollections: string[] = [];
  let totalDocs = 0;

  for (const [col, val] of Object.entries(sourceMap)) {
    if (col === "__meta") continue;
    if (!Array.isArray(val)) continue;

    if (!ALLOWED_RESTORE_COLLECTIONS.has(col)) {
      skippedCollections.push(col);
      continue;
    }

    const parsedDocs: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const rawItem of val) {
      if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) continue;
      const { id, ...rest } = rawItem as Record<string, unknown>;
      const cleanId = typeof id === "string" ? id.trim() : "";
      if (!cleanId) continue;
      const restoredData = deserializeFirestoreValue(rest) as Record<string, unknown>;
      parsedDocs.push({ id: cleanId, data: restoredData });
    }

    collections[col] = parsedDocs;
    totalDocs += parsedDocs.length;
  }

  if (Object.keys(collections).length === 0) {
    throw new Error("File backup tidak memuat koleksi Tanabrew yang valid.");
  }

  return {
    formatVersion: isV2 ? 2 : 1,
    exportedAt: typeof metaObj?.exportedAt === "string" ? metaObj.exportedAt : null,
    appVersion: typeof metaObj?.appVersion === "string" ? metaObj.appVersion : null,
    collections,
    skippedCollections,
    totalDocs,
  };
}
