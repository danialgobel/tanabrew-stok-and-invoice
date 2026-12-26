import type { App } from "firebase-admin/app";

type VisitorEventType = "VISIT_PRICELIST" | "VISIT_SHOPEE" | "VISIT_WEB";

type ApiRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string | string[]) => void;
};

type FirebaseServiceAccountJson = {
  project_id?: string;
  projectId?: string;
  client_email?: string;
  clientEmail?: string;
  private_key?: string;
  privateKey?: string;
};

// Rem global persisten: maksimal 1 notif + 1 log per 5 menit per jenis event di seluruh instance
const GLOBAL_EVENT_COOLDOWN_MS = 5 * 60 * 1000;
const memoryCooldownByEvent = new Map<VisitorEventType, number>();
let firebaseAdminAppPromise: Promise<App> | null = null;

const getHeader = (req: ApiRequest, name: string) => {
  const value = req.headers[name] || req.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const isAllowedOrigin = (origin: string): boolean => {
  if (!origin) return false;
  if (/^https:\/\/tanabrew-stok-and-invoice(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^https:\/\/tanabrew-website(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^https:\/\/tanabrew-web(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^https:\/\/(www\.)?tanabrew\.com$/i.test(origin)) return true;
  if (origin === "https://localhost" || origin === "capacitor://localhost") return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;

  const extra = process.env.ALLOWED_WEB_ORIGINS || "";
  if (extra) {
    const allowed = extra
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowed.includes(origin)) return true;
  }

  return false;
};

const extractRequestOrigin = (req: ApiRequest): string => {
  const origin = (getHeader(req, "origin") || "").trim();
  if (origin) return origin;

  // Fallback untuk same-origin request yang hanya mengirim Referer
  const referer = (getHeader(req, "referer") || "").trim();
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return "";
    }
  }
  return "";
};

const parseBody = (body: unknown): { event?: VisitorEventType } | null => {
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (body && typeof body === "object") {
    return body as { event?: VisitorEventType };
  }
  return null;
};

const getRequestOrigin = (req: ApiRequest) => {
  const host = getHeader(req, "host");
  if (!host) return "";
  const proto = getHeader(req, "x-forwarded-proto") || "https";
  return `${proto}://${host}`;
};

const getServiceAccount = () => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;

  try {
    const serviceAccount = JSON.parse(raw) as FirebaseServiceAccountJson;
    const projectId = serviceAccount.project_id || serviceAccount.projectId;
    const clientEmail = serviceAccount.client_email || serviceAccount.clientEmail;
    const privateKey = serviceAccount.private_key || serviceAccount.privateKey;

    if (!projectId || !clientEmail || !privateKey) return null;

    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
};

const getFirebaseAdminApp = async (): Promise<App | null> => {
  const account = getServiceAccount();
  if (!account) return null;

  if (!firebaseAdminAppPromise) {
    firebaseAdminAppPromise = (async () => {
      const { cert, getApps, initializeApp } = await import("firebase-admin/app");
      const existingApp = getApps()[0];
      if (existingApp) return existingApp;

      return initializeApp({
        credential: cert(account),
      });
    })().catch((error) => {
      firebaseAdminAppPromise = null;
      throw error;
    });
  }

  return firebaseAdminAppPromise;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const callerOrigin = extractRequestOrigin(req);
  const originPermitted = isAllowedOrigin(callerOrigin);

  if (originPermitted) {
    res.setHeader("Access-Control-Allow-Origin", callerOrigin);
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    if (!originPermitted) {
      return res.status(403).json({ success: false, error: "Origin tidak diizinkan." });
    }
    return res.status(200).json({ ok: true });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  // Tolak tegas request tanpa origin resmi (mencegah spam bot & pemanggilan lintas situs asing)
  if (!originPermitted) {
    return res.status(403).json({ success: false, error: "Origin tidak diizinkan." });
  }

  const body = parseBody(req.body);
  const event = body?.event;

  if (event !== "VISIT_PRICELIST" && event !== "VISIT_SHOPEE" && event !== "VISIT_WEB") {
    return res.status(400).json({ success: false, error: "Invalid event type" });
  }

  const now = Date.now();

  // 1. Rem cepat di memori (0 read Firestore jika instance hangat terkena spam beruntun)
  const memLast = memoryCooldownByEvent.get(event) || 0;
  if (now - memLast < GLOBAL_EVENT_COOLDOWN_MS) {
    return res.status(200).json({
      success: true,
      skipped: true,
      message: "Cooldown global aktif, notifikasi dilewati.",
    });
  }

  const adminApp = await getFirebaseAdminApp();

  // 2. Rem global persisten di 1 dokumen Firestore (system_settings/visitor_throttle)
  // Menjamin maksimal 1 notif + 1 log per 5 menit per jenis event meski banyak instance serverless aktif.
  if (adminApp) {
    try {
      const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
      const db = getFirestore(adminApp);
      const throttleRef = db.collection("system_settings").doc("visitor_throttle");
      const fieldKey = `last_${event}_ms`;

      const allowed = await db.runTransaction(async (tx) => {
        const snap = await tx.get(throttleRef);
        const data = snap.exists ? snap.data() : null;
        const lastGlobalMs = Number(data?.[fieldKey] || 0);
        if (lastGlobalMs > 0 && now - lastGlobalMs < GLOBAL_EVENT_COOLDOWN_MS) {
          return false;
        }
        tx.set(
          throttleRef,
          {
            [fieldKey]: now,
            updated_at: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
        return true;
      });

      if (!allowed) {
        memoryCooldownByEvent.set(event, now);
        return res.status(200).json({
          success: true,
          skipped: true,
          message: "Throttle global 5 menit aktif.",
        });
      }
    } catch (err) {
      console.warn("[Visitor Event] Persistent throttle check failed, skipping push safely", err);
      return res.status(200).json({
        success: true,
        skipped: true,
        message: "Throttle gagal diverifikasi, notifikasi dilewati demi keamanan.",
      });
    }
  }

  memoryCooldownByEvent.set(event, now);

  const origin = getRequestOrigin(req);
  const isPricelist = event === "VISIT_PRICELIST";
  const isWeb = event === "VISIT_WEB";

  // Format notifikasi bersih tanpa emoji
  const notificationTitle = isWeb ? "Pengunjung Website" : "Tanabrew";
  const notificationMessage = isWeb
    ? "seseorang mengunjungi website tanabrew"
    : isPricelist
      ? "seseorang mengunjungi pricelist"
      : "seseorang mengunjungi shopee tanabrew";
  const targetUrl = isWeb
    ? "https://tanabrew-website.vercel.app"
    : isPricelist
      ? (origin ? `${origin}/pricelist` : "https://tanabrew-stok-and-invoice.vercel.app/pricelist")
      : "https://id.shp.ee/qYbNbEvQ";

  // 3. Kirim push notification via OneSignal
  const appId = process.env.ONESIGNAL_APP_ID || "49921bb8-d718-4d8b-8bd5-4f2f00378661";
  const restApiKey = process.env.ONESIGNAL_REST_API_KEY;

  let oneSignalSent = false;
  let messageId: string | null = null;

  if (appId && restApiKey) {
    try {
      const payload = {
        app_id: appId,
        target_channel: "push",
        headings: { en: notificationTitle },
        contents: { en: notificationMessage },
        url: targetUrl,
        chrome_web_icon: origin ? `${origin}/tanabrew-logo.png` : "https://tanabrew-stok-and-invoice.vercel.app/tanabrew-logo.png",
        included_segments: ["Total Subscriptions"],
        data: {
          type: event,
          createdAt: new Date().toISOString(),
        },
      };

      const osRes = await fetch("https://api.onesignal.com/notifications", {
        method: "POST",
        headers: {
          Authorization: `Key ${restApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (osRes.ok) {
        const data = (await osRes.json()) as { id?: string };
        messageId = data?.id || null;
        oneSignalSent = true;
      } else {
        console.warn("[Visitor Event] OneSignal returned error", osRes.status, await osRes.text());
      }
    } catch (err) {
      console.warn("[Visitor Event] Failed to send OneSignal push", err);
    }
  }

  // 4. Catat maksimal 1x per 5 menit ke Firestore activity_logs untuk live ticker Beranda
  if (adminApp) {
    try {
      const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
      const db = getFirestore(adminApp);
      await db.collection("activity_logs").add({
        action: event,
        description: notificationMessage,
        target_type: isWeb ? "website" : "pricelist",
        target_id: "public",
        target_name: isWeb ? "Tanabrew Website" : isPricelist ? "Price List" : "Shopee Store",
        user_id: "visitor",
        user_name: "Pengunjung",
        user_role: "visitor",
        created_at: FieldValue.serverTimestamp(),
      });
    } catch (err) {
      console.warn("[Visitor Event] Failed to write activity log", err);
    }
  }

  return res.status(200).json({
    success: true,
    event,
    oneSignalSent,
    messageId,
  });
}
