import crypto from "crypto";
import type { App } from "firebase-admin/app";

type ApiRequest = {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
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
    ["owner", "admin", "staff", "webdev", "developer", "dev", "godmode"].includes(role);

  return { uid: decoded.uid, email: decoded.email, role, isActive, isDeveloperClaim: decoded.developer === true, name: userData?.name || "" };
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

const ALLOWED_ORIGINS = new Set([
  "https://tanabrew-stok-and-invoice.vercel.app",
  "https://localhost",
  "capacitor://localhost",
]);

const MASTER_DEV_EMAILS = new Set([
  "danialgobel26@gmail.com",
  "tanabrewofficial@gmail.com",
]);

const isDeveloperOnly = (role?: string, email?: string, isDeveloperClaim?: boolean): boolean => {
  if (isDeveloperClaim) return true;
  const cleanEmail = (email || "").toLowerCase().trim();
  if (MASTER_DEV_EMAILS.has(cleanEmail)) return true;
  const r = (role || "").toLowerCase().trim();
  return ["webdev", "developer", "dev", "godmode"].includes(r);
};

const timingSafeEqualStr = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

type SyncDivision = "Roastery" | "Warehouse";

const inferDivisionForSync = (product: {
  divisi?: string;
  kategori?: string;
  nama_barang?: string;
}): SyncDivision => {
  if (product.divisi === "Roastery" || product.divisi === "Warehouse") {
    return product.divisi;
  }
  const catLower = (product.kategori || "").toLowerCase().trim();
  if (
    catLower.includes("kopi biji") ||
    catLower.includes("beans") ||
    catLower.includes("bubuk") ||
    catLower.includes("drip") ||
    catLower.includes("roast") ||
    catLower.includes("espresso") ||
    catLower.includes("filter")
  ) {
    return "Roastery";
  }
  if (
    catLower.includes("sirup") ||
    catLower.includes("bahan") ||
    catLower.includes("alat") ||
    catLower.includes("kemasan")
  ) {
    return "Warehouse";
  }
  const nameLower = (product.nama_barang || "").toLowerCase().trim();
  const warehouseKeywords = [
    "sirup", "syrup", "powder", "susu", "uht", "milk", "garnish",
    "cup", "gelas", "sedotan", "straw", "lid", "tutup", "kertas",
    "paper", "sauce", "saus", "creamer", "gula", "sugar", "matcha",
    "macha", "chocolate", "coklat", "taro", "red velvet", "vanilla",
    "caramel", "hazelnut", "lychee", "lemon", "orange",
  ];
  return warehouseKeywords.some((kw) => nameLower.includes(kw)) ? "Warehouse" : "Roastery";
};

const formatWibDateForSync = (val: unknown): string => {
  if (val && typeof (val as { toDate?: () => Date }).toDate === "function") {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format((val as { toDate: () => Date }).toDate());
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(parsed);
    }
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const computeSplitsForSync = (
  total: number,
  items: Array<{ division: SyncDivision; subtotal: number }>
): Array<{ division: SyncDivision; amount: number }> => {
  const safeTotal = Math.max(0, Math.round(total));
  if (safeTotal <= 0) return [];
  let roasterySub = 0;
  let warehouseSub = 0;
  for (const item of items) {
    const sub = Math.max(0, Number(item.subtotal) || 0);
    if (item.division === "Warehouse") warehouseSub += sub;
    else roasterySub += sub;
  }
  if (roasterySub > 0 && warehouseSub <= 0) return [{ division: "Roastery", amount: safeTotal }];
  if (warehouseSub > 0 && roasterySub <= 0) return [{ division: "Warehouse", amount: safeTotal }];
  if (roasterySub <= 0 && warehouseSub <= 0) return [{ division: "Roastery", amount: safeTotal }];

  const combined = roasterySub + warehouseSub;
  const roasteryAmount = Math.round((safeTotal * roasterySub) / combined);
  const warehouseAmount = safeTotal - roasteryAmount;
  if (roasteryAmount <= 0) return [{ division: "Warehouse", amount: safeTotal }];
  if (warehouseAmount <= 0) return [{ division: "Roastery", amount: safeTotal }];
  return [
    { division: "Roastery", amount: roasteryAmount },
    { division: "Warehouse", amount: warehouseAmount },
  ];
};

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
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Sync-Secret, X-Finance-Sync-Secret");

  if (req.method === "OPTIONS") {
    res.status(200).json({ ok: true });
    return;
  }

  const app = await getFirebaseAdminApp();
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
  const db = getFirestore(app);

  const payload = parseBody(req.body);
  const actionFromQuery = typeof req.query?.action === "string" ? req.query.action : "";
  const actionFromBody = typeof payload?.action === "string" ? payload.action : "";
  const action = actionFromBody || actionFromQuery;

  // =========================================================================
  // 1. AUTO-SYNC DAEMON FROM LAPTOP (SYNC_URL)
  // Wajib dilindungi oleh WHATSAPP_SERVICE_API_KEY di Vercel Environment Variables
  // =========================================================================
  if (req.method === "POST" && (action === "sync_url" || (payload?.service_url && payload?.sync_secret))) {
    const SYNC_SECRET = (process.env.WHATSAPP_SERVICE_API_KEY || "").trim();
    if (!SYNC_SECRET) {
      res.status(503).json({ success: false, error: "WHATSAPP_SERVICE_API_KEY belum dikonfigurasi di server." });
      return;
    }
    const providedSecret = ((payload?.sync_secret as string) || getHeader(req, "x-sync-secret") || "").trim();

    if (!providedSecret || !timingSafeEqualStr(providedSecret, SYNC_SECRET)) {
      res.status(401).json({ success: false, error: "Unauthorized: Invalid sync secret." });
      return;
    }

    const serviceUrl = ((payload?.service_url as string) || "").trim().replace(/\/$/, "");
    if (!serviceUrl.startsWith("http://") && !serviceUrl.startsWith("https://")) {
      res.status(400).json({ success: false, error: "service_url tidak valid." });
      return;
    }

    await db.collection("system_settings").doc("whatsapp").set(
      {
        service_url: serviceUrl,
        last_sync_at: FieldValue.serverTimestamp(),
        sync_source: "laptop-daemon",
      },
      { merge: true }
    );

    res.status(200).json({
      success: true,
      message: "Tunnel URL berhasil disinkronkan ke cloud.",
      service_url: serviceUrl,
    });
    return;
  }

  // =========================================================================
  // 1b. SERVER-TO-SERVER FINANCE SYNC (PAID INVOICES & DISMISS/RESTORE)
  // Dilindungi oleh FINANCE_SYNC_SECRET (hanya dipanggil dari tanabrew-ai-api)
  // =========================================================================
  if (req.method === "POST" && actionFromQuery === "finance_sync_dismiss") {
    const syncSecret = (process.env.FINANCE_SYNC_SECRET || "").trim();
    if (!syncSecret) {
      res.status(503).json({
        success: false,
        configured: false,
        error: "FINANCE_SYNC_SECRET belum dikonfigurasi di server stok.",
      });
      return;
    }
    const provided = (getHeader(req, "x-finance-sync-secret") || "").trim();
    if (!provided || !timingSafeEqualStr(provided, syncSecret)) {
      res.status(401).json({ success: false, error: "Unauthorized: Invalid finance sync secret." });
      return;
    }

    const invoiceId = String(payload?.invoiceId || "").trim();
    const dismissed = Boolean(payload?.dismissed);
    if (!invoiceId || invoiceId.includes("/") || invoiceId.length > 128) {
      res.status(400).json({ success: false, error: "invoiceId tidak valid." });
      return;
    }

    try {
      await db
        .collection("system_settings")
        .doc("finance_sync")
        .set(
          {
            dismissed_ids: dismissed
              ? FieldValue.arrayUnion(invoiceId)
              : FieldValue.arrayRemove(invoiceId),
            updated_at: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

      res.status(200).json({ success: true, invoiceId, dismissed });
    } catch (err) {
      console.error("[whatsapp/finance_sync_dismiss] error:", err);
      res.status(500).json({ success: false, error: "Gagal memperbarui status abaikan invoice." });
    }
    return;
  }

  if (req.method === "GET" && action === "finance_paid_invoices") {
    const syncSecret = (process.env.FINANCE_SYNC_SECRET || "").trim();
    if (!syncSecret) {
      res.status(503).json({
        success: false,
        configured: false,
        error: "FINANCE_SYNC_SECRET belum dikonfigurasi di server stok.",
      });
      return;
    }
    const provided = (getHeader(req, "x-finance-sync-secret") || "").trim();
    if (!provided || !timingSafeEqualStr(provided, syncSecret)) {
      res.status(401).json({ success: false, error: "Unauthorized: Invalid finance sync secret." });
      return;
    }

    const rawStart = (process.env.FINANCE_SYNC_START_DATE || "").trim();
    const syncStartDate = /^\d{4}-\d{2}-\d{2}$/.test(rawStart) ? rawStart : "2026-12-28";

    try {
      const [productsSnap, invoicesSnap, syncConfigSnap] = await Promise.all([
        db.collection("products").get(),
        db.collection("invoices").orderBy("created_at", "desc").limit(150).get(),
        db.collection("system_settings").doc("finance_sync").get(),
      ]);

      const rawDismissed = syncConfigSnap.exists ? syncConfigSnap.data()?.dismissed_ids : [];
      const dismissedIds = new Set<string>(
        Array.isArray(rawDismissed)
          ? rawDismissed.map((id) => String(id || "").trim()).filter(Boolean)
          : []
      );

      const divById = new Map<string, SyncDivision>();
      const divByName = new Map<string, SyncDivision>();
      productsSnap.docs.forEach((docSnap) => {
        if (docSnap.id === "config_pricelist") return;
        const p = docSnap.data() || {};
        const name = String(p.nama_barang || "").trim();
        const div = inferDivisionForSync({
          divisi: typeof p.divisi === "string" ? p.divisi : undefined,
          kategori: typeof p.kategori === "string" ? p.kategori : undefined,
          nama_barang: name,
        });
        divById.set(docSnap.id, div);
        if (name) divByName.set(name.toLowerCase(), div);
      });

      const paidInvoices = [];
      const dismissedInvoices = [];
      for (const invDoc of invoicesSnap.docs) {
        const data = invDoc.data() || {};
        if (String(data.status || "").toUpperCase().trim() !== "LUNAS") continue;
        const total = Math.max(0, Math.round(Number(data.total) || 0));
        const noInvoice = String(data.no_invoice || "").trim();
        if (total <= 0 || !noInvoice) continue;

        const paidDate = formatWibDateForSync(data.paid_at || data.tanggal || data.created_at);
        if (paidDate < syncStartDate) continue;

        const rawItems = Array.isArray(data.items)
          ? (data.items as Array<Record<string, unknown>>)
          : [];
        const items = rawItems
          .map((raw) => {
            const productId = String(raw.product_id || "").trim();
            const name = String(raw.nama_barang || "").trim();
            const quantity = Math.max(1, Math.round(Number(raw.jumlah) || 1));
            const price = Math.max(0, Math.round(Number(raw.harga) || 0));
            const subtotal = Math.max(0, Math.round(Number(raw.subtotal) || price * quantity));
            const division: SyncDivision =
              (productId && divById.get(productId)) ||
              (name && divByName.get(name.toLowerCase())) ||
              inferDivisionForSync({ nama_barang: name });
            return { productId, name, division, quantity, price, subtotal };
          })
          .filter((it) => it.name.length > 0);

        const splits = computeSplitsForSync(total, items);
        if (splits.length === 0) continue;

        const waStatusObj = (data.whatsapp_status || {}) as Record<string, unknown>;
        const waSent = String(waStatusObj.status || "").toUpperCase().trim() === "SENT";

        const record = {
          invoiceId: invDoc.id,
          noInvoice,
          customer: String(data.customer || "Umum").trim(),
          invoiceDate: formatWibDateForSync(data.tanggal || data.created_at),
          paidDate,
          stockLocation: String(data.stock_location || "Jogja").trim(),
          subtotal: Math.max(0, Math.round(Number(data.subtotal) || total)),
          discount: Math.max(0, Math.round(Number(data.diskon) || 0)),
          total,
          paidBy: String(data.paid_by || data.dibuat_oleh || "").trim(),
          createdBy: String(data.dibuat_oleh || "").trim(),
          waSent,
          items,
          splits,
        };

        if (dismissedIds.has(invDoc.id)) {
          if (dismissedInvoices.length < 60) dismissedInvoices.push(record);
        } else if (paidInvoices.length < 60) {
          paidInvoices.push(record);
        }
      }

      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        success: true,
        configured: true,
        syncStartDate,
        count: paidInvoices.length,
        dismissedCount: dismissedInvoices.length,
        syncedAt: new Date().toISOString(),
        invoices: paidInvoices,
        dismissedInvoices,
      });
    } catch (err) {
      console.error("[whatsapp/finance_paid_invoices] error:", err);
      res.status(500).json({ success: false, error: "Gagal membaca invoice lunas." });
    }
    return;
  }

  // =========================================================================
  // SEMUA AKSI LAIN MEMERLUKAN AUTH USER
  // =========================================================================
  try {
    const user = await verifyUserAuth(req);
    if (!user.isActive) {
      res.status(403).json({ success: false, error: "Akun Anda belum aktif. Menunggu persetujuan Developer." });
      return;
    }

    // 1. Read saved configuration
    const configDoc = await db.collection("system_settings").doc("whatsapp").get();
    const savedConfig = configDoc.exists ? configDoc.data() : null;
    const waServiceUrl = (savedConfig?.service_url || process.env.WHATSAPP_SERVICE_URL || "").replace(/\/$/, "");
    const waServiceApiKey = process.env.WHATSAPP_SERVICE_API_KEY || "";

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (waServiceApiKey) {
      headers["Authorization"] = `Bearer ${waServiceApiKey}`;
    }

    // =========================================================================
    // 2. GET / STATUS
    // =========================================================================
    if (req.method === "GET" || action === "status") {
      if (!waServiceUrl) {
        res.status(200).json({
          success: true,
          serviceConfigured: false,
          connected: false,
          connecting: false,
          message: "WHATSAPP_SERVICE_URL belum dikonfigurasi.",
          savedConfig,
        });
        return;
      }

      try {
        const statusResp = await fetch(`${waServiceUrl}/status`, { method: "GET", headers });
        if (!statusResp.ok) {
          const text = await statusResp.text();
          res.status(200).json({
            success: false,
            serviceConfigured: true,
            connected: false,
            error: `Gagal menghubungi WhatsApp service (${statusResp.status}): ${text.slice(0, 150)}`,
            savedConfig,
          });
          return;
        }

        const statusData = (await statusResp.json()) as Record<string, any>;
        let groups: any[] = [];
        if (statusData.connected) {
          try {
            const groupsResp = await fetch(`${waServiceUrl}/groups`, { method: "GET", headers });
            if (groupsResp.ok) {
              const groupsData = (await groupsResp.json()) as Record<string, any>;
              groups = groupsData.groups || [];
            }
          } catch { }
        }

        res.status(200).json({
          success: true,
          serviceConfigured: true,
          ...statusData,
          groups,
          savedConfig,
        });
      } catch (fetchErr: any) {
        res.status(200).json({
          success: false,
          serviceConfigured: true,
          connected: false,
          connecting: false,
          error: `Server laptop tidak dapat dihubungi (${fetchErr.message}). Pastikan shortcut WhatsApp di laptop aktif.`,
          savedConfig,
        });
      }
      return;
    }

    // =========================================================================
    // 3. POST / CONFIG (SAVE GROUP, SERVICE URL, & TREASURER WA MENTION)
    // =========================================================================
    if (
      action === "config" ||
      action === "save_config" ||
      (!action && (payload?.target_group_id || payload?.service_url || typeof payload?.treasurer_phone === "string"))
    ) {
      if (!isDeveloperOnly(user.role, user.email, user.isDeveloperClaim)) {
        res.status(403).json({ success: false, error: "Hanya Developer yang dapat mengubah konfigurasi server WhatsApp." });
        return;
      }

      const targetGroupId = payload?.target_group_id as string;
      const targetGroupName = payload?.target_group_name as string;
      const serviceUrl = ((payload?.service_url as string) || "").trim();
      const hasTreasurerPhone = typeof payload?.treasurer_phone === "string";

      const updateData: Record<string, any> = {
        updated_at: FieldValue.serverTimestamp(),
        updated_by: user.name,
        updated_by_uid: user.uid,
      };

      if (targetGroupId) {
        updateData.target_group_id = targetGroupId;
        updateData.target_group_name = targetGroupName || "Grup WhatsApp";
      }
      if (serviceUrl) {
        updateData.service_url = serviceUrl.replace(/\/$/, "");
      }
      if (hasTreasurerPhone) {
        const rawPhone = String(payload?.treasurer_phone || "").trim();
        if (!rawPhone) {
          updateData.treasurer_phone = "";
        } else {
          let digits = rawPhone.replace(/\D/g, "");
          if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
          else if (digits.startsWith("8")) digits = `62${digits}`;

          if (digits.length < 10 || digits.length > 16) {
            res.status(400).json({
              success: false,
              error: "Nomor WA Bendahara tidak valid. Gunakan format 08... atau 628...",
            });
            return;
          }
          updateData.treasurer_phone = digits;
        }
      }

      await db.collection("system_settings").doc("whatsapp").set(updateData, { merge: true });

      res.status(200).json({
        success: true,
        message: "Konfigurasi WhatsApp berhasil disimpan.",
        data: updateData,
      });
      return;
    }

    // =========================================================================
    // 4. POST / PAIR CODE
    // =========================================================================
    if (action === "pair_code" || action === "pair-code" || payload?.phoneNumber) {
      if (!isDeveloperOnly(user.role, user.email, user.isDeveloperClaim)) {
        res.status(403).json({ success: false, error: "Hanya Developer yang dapat menautkan perangkat WhatsApp." });
        return;
      }

      if (!waServiceUrl) {
        res.status(400).json({ success: false, error: "Server WhatsApp belum dikonfigurasi." });
        return;
      }

      const phoneNumber = payload?.phoneNumber as string;
      if (!phoneNumber) {
        res.status(400).json({ success: false, error: "phoneNumber wajib diisi." });
        return;
      }

      const response = await fetch(`${waServiceUrl}/request-pair-code`, {
        method: "POST",
        headers,
        body: JSON.stringify({ phoneNumber }),
      });

      const respData = await response.json();
      if (!response.ok || !respData.success) {
        res.status(response.status || 500).json({
          success: false,
          error: respData.error || "Gagal meminta pairing code.",
        });
        return;
      }

      res.status(200).json(respData);
      return;
    }

    // =========================================================================
    // 5. POST / DISCONNECT
    // =========================================================================
    if (action === "disconnect") {
      if (!isDeveloperOnly(user.role, user.email, user.isDeveloperClaim)) {
        res.status(403).json({ success: false, error: "Hanya Developer yang dapat memutuskan sesi WhatsApp." });
        return;
      }

      if (!waServiceUrl) {
        res.status(400).json({ success: false, error: "Server WhatsApp belum dikonfigurasi." });
        return;
      }

      const response = await fetch(`${waServiceUrl}/disconnect`, {
        method: "POST",
        headers,
      });

      const respData = await response.json();
      res.status(response.status || 200).json(respData);
      return;
    }

    res.status(400).json({ success: false, error: `Action '${action}' tidak dikenali.` });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || "Internal server error" });
  }
}
