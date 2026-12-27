import type { App } from "firebase-admin/app";

type ApiRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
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

let firebaseAdminAppPromise: Promise<App> | null = null;

const getHeader = (req: ApiRequest, name: string) => {
  const value = req.headers[name] || req.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const getServiceAccount = () => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
  }

  const serviceAccount = JSON.parse(raw) as FirebaseServiceAccountJson;
  const projectId = serviceAccount.project_id || serviceAccount.projectId;
  const clientEmail = serviceAccount.client_email || serviceAccount.clientEmail;
  const privateKey = serviceAccount.private_key || serviceAccount.privateKey;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is invalid.");
  }

  return {
    projectId,
    clientEmail,
    privateKey: privateKey.replace(/\\n/g, "\n"),
  };
};

const getFirebaseAdminApp = async (): Promise<App> => {
  if (firebaseAdminAppPromise) return firebaseAdminAppPromise;

  firebaseAdminAppPromise = (async () => {
    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    const existing = getApps();
    if (existing.length > 0) return existing[0];

    const { projectId, clientEmail, privateKey } = getServiceAccount();
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
  })();

  return firebaseAdminAppPromise;
};

const MASTER_DEV_EMAILS = new Set([
  "danialgobel26@gmail.com",
  "tanabrewofficial@gmail.com",
]);

const ACTIVE_TEAM_ROLES = new Set([
  "webdev",
  "developer",
  "dev",
  "godmode",
  "owner",
  "admin",
  "staff",
]);

const verifyUserAuth = async (req: ApiRequest) => {
  const authHeader = getHeader(req, "authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("Unauthorized: Missing Bearer token.");
  }

  const token = authHeader.substring(7);
  const app = await getFirebaseAdminApp();
  const { getAuth } = await import("firebase-admin/auth");
  const decoded = await getAuth(app).verifyIdToken(token);

  const { getFirestore } = await import("firebase-admin/firestore");
  const userDoc = await getFirestore(app).collection("users").doc(decoded.uid).get();
  const userData = userDoc.data();
  const role = String(userData?.role || "").toLowerCase().trim();
  const cleanEmail = (decoded.email || "").toLowerCase().trim();
  const isActive =
    MASTER_DEV_EMAILS.has(cleanEmail) ||
    decoded.developer === true ||
    ACTIVE_TEAM_ROLES.has(role);

  return { uid: decoded.uid, email: decoded.email, role, isActive, name: userData?.name || "" };
};

const parseBody = (body: unknown) => {
  if (typeof body === "string") {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (body && typeof body === "object") {
    return body as Record<string, unknown>;
  }
  return null;
};

const formatCurrency = (value?: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const ALLOWED_ORIGINS = new Set([
  "https://tanabrew-stok-and-invoice.vercel.app",
  "https://localhost",
  "capacitor://localhost",
]);

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const origin = getHeader(req, "origin") || "";
  if (
    ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/tanabrew-stok-and-invoice[a-z0-9-]*\.vercel\.app$/i.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/i.test(origin)
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");

  if (req.method === "OPTIONS") {
    res.status(200).json({ ok: true });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Method not allowed" });
    return;
  }

  const app = await getFirebaseAdminApp();
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
  const db = getFirestore(app);

  let invoiceId: string | undefined;

  try {
    const user = await verifyUserAuth(req);

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        error: "Akun Anda belum aktif. Menunggu persetujuan Developer.",
      });
      return;
    }

    const payload = parseBody(req.body);
    invoiceId = payload?.invoiceId as string;
    const pdfBase64 = payload?.pdfBase64 as string;
    const forceSend = Boolean(payload?.forceSend);
    let groupId = payload?.groupId as string;
    let groupName = (payload?.groupName as string) || "Grup WhatsApp";
    let fileName = (payload?.fileName as string) || "Invoice.pdf";
    let caption = payload?.caption as string;

    if (!invoiceId) {
      res.status(400).json({ success: false, error: "invoiceId wajib diisi." });
      return;
    }

    if (!pdfBase64) {
      res.status(400).json({ success: false, error: "pdfBase64 wajib diisi." });
      return;
    }

    // 1. Check invoice in Firestore & Prevent Duplication
    const invoiceRef = db.collection("invoices").doc(invoiceId);
    const invoiceSnap = await invoiceRef.get();

    if (!invoiceSnap.exists) {
      res.status(404).json({ success: false, error: "Invoice tidak ditemukan di database." });
      return;
    }

    const invoiceData = invoiceSnap.data() || {};
    const existingStatus = invoiceData.whatsapp_status;

    if (existingStatus?.status === "SENT" && !forceSend) {
      res.status(200).json({
        success: true,
        alreadySent: true,
        message: `Invoice ${invoiceData.no_invoice || invoiceId} sudah pernah dikirim ke grup ${existingStatus.group_name || "WhatsApp"}.`,
        sentAt: existingStatus.sent_at,
      });
      return;
    }

    // 2. Resolve Target Group & Config from Firestore
    const configDoc = await db.collection("system_settings").doc("whatsapp").get();
    const configData = configDoc.exists ? configDoc.data() : null;

    if (!groupId) {
      groupId = configData?.target_group_id;
      groupName = configData?.target_group_name || "Grup Tanabrew";
    }

    if (!groupId) {
      res.status(400).json({
        success: false,
        error: "Grup WhatsApp tujuan belum dipilih. Buka menu Pengaturan WhatsApp untuk memilih grup tujuan.",
      });
      return;
    }

    // 🛡️ SECURITY GUARDRAIL: Strict Whitelist Destination Check
    const ALLOWED_GROUPS = new Set([
      "120363406655043675@g.us", // aniv 7 mei (Testing)
      "120363422161770936@g.us", // Tanabrew transaksi (Resmi)
    ]);
    const cleanCheckId = groupId.includes("@") ? groupId.trim() : `${groupId.trim()}@g.us`;
    if (!ALLOWED_GROUPS.has(cleanCheckId)) {
      res.status(403).json({
        success: false,
        error: `[KEAMANAN DITOLAK] Pengiriman ke ID (${cleanCheckId}) dilarang demi melindungi privasi akun pribadi Anda. Hanya grup resmi Tanabrew yang diizinkan.`,
      });
      return;
    }

    // 3. Build Caption & Optional Treasurer Mention (hanya saat LUNAS)
    const isPaid = String(invoiceData.status || "").toUpperCase().trim() === "LUNAS";
    const normalizeWaDigits = (raw: string) => {
      let digits = raw.replace(/\D/g, "");
      if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
      else if (digits.startsWith("8")) digits = `62${digits}`;
      return digits;
    };
    const treasurerDigits = normalizeWaDigits(String(configData?.treasurer_phone || "").trim());
    const mentions: string[] = isPaid && treasurerDigits.length >= 10 ? [treasurerDigits] : [];

    if (!caption) {
      const noInv = invoiceData.no_invoice || invoiceId;
      const cust = invoiceData.customer || "Umum";
      const totalFmt = formatCurrency(invoiceData.total || 0);
      const statusPay = isPaid ? "🟢 LUNAS" : `🔴 ${invoiceData.status || "BELUM LUNAS"}`;
      const dibuatOleh = invoiceData.dibuat_oleh || user.name;
      const treasurerMentionBlock =
        mentions.length > 0
          ? `\n\n💰 @${treasurerDigits} uang sudah masuk di Tanabrew Finance, silakan cek & konfirmasi.`
          : "";

      caption = `📄 *INVOICE TANABREW ROASTERY*\n\n` +
        `• *No. Invoice:* ${noInv}\n` +
        `• *Customer:* ${cust}\n` +
        `• *Total:* ${totalFmt}\n` +
        `• *Status:* ${statusPay}\n` +
        `• *Kasir:* ${dibuatOleh}` +
        `${treasurerMentionBlock}\n\n` +
        `_Invoice otomatis dikirim oleh sistem Tanabrew._`;
    }

    // Prefer dynamically synced service_url from Firestore (auto-reported by laptop), fallback to Vercel env
    const waServiceUrl = (configData?.service_url || process.env.WHATSAPP_SERVICE_URL || "").replace(/\/$/, "");
    const waServiceApiKey = process.env.WHATSAPP_SERVICE_API_KEY || "";

    if (!waServiceUrl) {
      throw new Error("WHATSAPP_SERVICE_URL belum dikonfigurasi pada server Vercel.");
    }

    // 4. Set state to SENDING in Firestore
    await invoiceRef.set(
      {
        whatsapp_status: {
          status: "SENDING",
          group_id: groupId,
          group_name: groupName,
          last_attempt: FieldValue.serverTimestamp(),
          attempt_count: FieldValue.increment(1),
          triggered_by: user.name,
          triggered_by_uid: user.uid,
        },
      },
      { merge: true }
    );

    // 5. Send to WhatsApp microservice
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (waServiceApiKey) {
      headers["Authorization"] = `Bearer ${waServiceApiKey}`;
    }

    const cleanPdfBase64 = pdfBase64.includes(";base64,") ? pdfBase64.split(";base64,").pop() : pdfBase64.replace(/^data:[^;]+;base64,/, "");

    let response = await fetch(`${waServiceUrl}/send-invoice`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        groupId,
        pdfBase64: cleanPdfBase64,
        fileName,
        caption,
        mentions,
      }),
    });

    let respText = await response.text();
    let respJson: Record<string, any> = {};
    try {
      respJson = JSON.parse(respText);
    } catch {
      const isHtml = /<!DOCTYPE|<html/i.test(respText);
      const isTunnelError = /Cloudflare Tunnel error|error 1033|530/i.test(respText);
      const safeErr = isTunnelError || isHtml
        ? "Server WhatsApp di laptop sedang offline atau Cloudflare tunnel tidak aktif."
        : respText.slice(0, 150);
      respJson = { error: safeErr };
    }

    // Auto-retry once if daemon encountered a detached frame or transient browser recovery
    if (!response.ok || respJson.success !== true) {
      const isTransient = /detached Frame|Execution context|Cannot find context/i.test(respJson.error || respText);
      if (isTransient) {
        console.warn("[whatsapp-send] Transient detached frame reported by daemon. Waiting 4s for daemon self-healing and retrying...");
        await new Promise((r) => setTimeout(r, 4000));
        try {
          response = await fetch(`${waServiceUrl}/send-invoice`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              groupId,
              pdfBase64: cleanPdfBase64,
              fileName,
              caption,
              mentions,
            }),
          });
          respText = await response.text();
          respJson = JSON.parse(respText);
        } catch {
          respJson = { error: respText };
        }
      }
    }

    if (!response.ok || respJson.success !== true) {
      let errorMsg = respJson.error || `HTTP ${response.status}: Gagal mengirim ke WhatsApp`;
      if (/<!DOCTYPE|<html|Cloudflare Tunnel/i.test(errorMsg)) {
        errorMsg = "Server WhatsApp di laptop sedang offline atau Cloudflare tunnel tidak aktif.";
      }
      await invoiceRef.set(
        {
          whatsapp_status: {
            status: "FAILED",
            group_id: groupId,
            group_name: groupName,
            error_message: errorMsg,
            last_attempt: FieldValue.serverTimestamp(),
          },
        },
        { merge: true }
      );

      res.status(502).json({
        success: false,
        error: errorMsg,
      });
      return;
    }

    // 6. Update status to SENT in Firestore
    await invoiceRef.set(
      {
        whatsapp_status: {
          status: "SENT",
          group_id: groupId,
          group_name: groupName,
          message_id: respJson.messageId || "",
          sent_at: FieldValue.serverTimestamp(),
          error_message: null,
        },
      },
      { merge: true }
    );

    res.status(200).json({
      success: true,
      message: `Invoice berhasil dikirim ke grup ${groupName}.`,
      messageId: respJson.messageId,
      groupName,
    });
  } catch (error: any) {
    console.error("Error in /api/whatsapp-send:", error);

    if (invoiceId) {
      try {
        await db.collection("invoices").doc(invoiceId).set(
          {
            whatsapp_status: {
              status: "FAILED",
              error_message: error?.message || "Internal server error",
              last_attempt: FieldValue.serverTimestamp(),
            },
          },
          { merge: true }
        );
      } catch {}
    }

    res.status(500).json({
      success: false,
      error: error?.message || "Internal server error",
    });
  }
}
