import type { App } from "firebase-admin/app";

type ApiRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  end: () => void;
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

interface OrderItemInput {
  product_id?: unknown;
  nama_barang?: unknown;
  variant_label?: unknown;
  grind?: unknown;
  harga?: unknown;
  jumlah?: unknown;
  subtotal?: unknown;
}

interface WebOrderPayload {
  customer_name?: unknown;
  customer_phone?: unknown;
  customer_address?: unknown;
  notes?: unknown;
  company_website?: unknown;
  items?: unknown;
  total_estimated?: unknown;
}

const ORDER_COOLDOWN_MS = 15 * 1000;
const orderCooldownStore = new Map<string, number>();
let firebaseAdminAppPromise: Promise<App> | null = null;

const getHeader = (req: ApiRequest, name: string) => {
  const value = req.headers[name] || req.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const isAllowedOrigin = (origin: string) => {
  if (!origin) return false;
  if (/^https:\/\/tanabrew-web(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^https:\/\/tanabrew-website(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^https:\/\/(www\.)?tanabrew\.com$/i.test(origin)) return true;
  if (/^https:\/\/tanabrew-stok-and-invoice(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^http:\/\/localhost:\d+$/i.test(origin)) return true;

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

const applyCorsHeaders = (req: ApiRequest, res: ApiResponse) => {
  const origin = getHeader(req, "origin") || "";
  if (isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
};

const parseBody = (body: unknown): WebOrderPayload | null => {
  if (typeof body === "string") {
    try {
      return JSON.parse(body) as WebOrderPayload;
    } catch {
      return null;
    }
  }
  if (body && typeof body === "object") {
    return body as WebOrderPayload;
  }
  return null;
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

const generateOrderCode = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `WEB/${y}${m}${d}/${rand}`;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const adminApp = await getFirebaseAdminApp();
  if (!adminApp) {
    return res.status(503).json({
      success: false,
      error: "Layanan database belum terkonfigurasi.",
    });
  }

  const { getFirestore, FieldValue, FieldPath } = await import("firebase-admin/firestore");
  const db = getFirestore(adminApp);

  if (req.method === "GET") {
    try {
      const snap = await db
        .collection("products")
        .where(FieldPath.documentId(), "!=", "config_pricelist")
        .get();
      const products = snap.docs
        .filter((doc) => {
          const data = doc.data();
          if (doc.id === "config_pricelist" || data.is_system_config) return false;
          if (data.web_visible === false) return false;
          return true;
        })
        .map((doc) => {
          const data = doc.data();
          const stokJogja = Number(data.stok_jogja) || 0;
          const stokLombok = Number(data.stok_lombok) || 0;
          const totalStok =
            typeof data.total_stok === "number" ? data.total_stok : stokJogja + stokLombok;

          const rawVariants = Array.isArray(data.web_variants)
            ? data.web_variants
                .map((v: unknown) => {
                  const item = v as { label?: unknown; price?: unknown };
                  return {
                    label: String(item?.label || "").trim(),
                    price: Math.max(0, Number(item?.price) || 0),
                  };
                })
                .filter((v) => v.label.length > 0 && v.price > 0)
            : [];

          // Only expose safe public catalog fields (never harga_b2b or warehouse breakdown)
          return {
            id: doc.id,
            nama_barang: String(data.nama_barang || ""),
            kategori: String(data.kategori || "Lainnya"),
            divisi: String(data.divisi || "Roastery"),
            total_stok: Math.max(0, totalStok),
            harga: Number(data.harga) || 0,
            image_url: typeof data.image_url === "string" ? data.image_url : "",
            web_description: typeof data.web_description === "string" ? data.web_description : "",
            web_weight: typeof data.web_weight === "string" ? data.web_weight : "",
            web_variants: rawVariants,
            origin_region: typeof data.origin_region === "string" ? data.origin_region : "",
            brew_type: typeof data.brew_type === "string" ? data.brew_type : "",
            coffee_process: typeof data.coffee_process === "string" ? data.coffee_process : "",
            varietal: typeof data.varietal === "string" ? data.varietal : "",
            altitude: typeof data.altitude === "string" ? data.altitude : "",
            tasting_notes: typeof data.tasting_notes === "string" ? data.tasting_notes : "",
            roast_profile: typeof data.roast_profile === "string" ? data.roast_profile : "",
            roaster_notes: typeof data.roaster_notes === "string" ? data.roaster_notes : "",
          };
        })
        .filter((p) => p.nama_barang.trim().length > 0)
        .sort((a, b) => a.nama_barang.localeCompare(b.nama_barang, "id"));

      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
      return res.status(200).json({
        success: true,
        count: products.length,
        products,
      });
    } catch (error) {
      console.error("[public-store GET] Failed to load products", error);
      return res.status(500).json({
        success: false,
        error: "Gagal memuat katalog produk.",
      });
    }
  }

  if (req.method === "POST") {
    const reqOrigin = getHeader(req, "origin") || "";
    if (reqOrigin && !isAllowedOrigin(reqOrigin)) {
      return res.status(403).json({ success: false, error: "Origin tidak diizinkan." });
    }

    const body = parseBody(req.body);
    if (!body) {
      return res.status(400).json({ success: false, error: "Payload tidak valid." });
    }

    // Honeypot check against automated bots
    if (String(body.company_website || "").trim().length > 0) {
      return res.status(400).json({ success: false, error: "Permintaan ditolak." });
    }

    const customerName = String(body.customer_name || "").trim().slice(0, 100);
    const customerPhone = String(body.customer_phone || "").trim().slice(0, 30);
    const customerAddress = String(body.customer_address || "").trim().slice(0, 400);
    const notes = String(body.notes || "").trim().slice(0, 400);
    const rawItems = Array.isArray(body.items) ? (body.items as OrderItemInput[]).slice(0, 30) : [];

    if (!customerName || !customerPhone) {
      return res.status(400).json({
        success: false,
        error: "Nama dan nomor WhatsApp wajib diisi.",
      });
    }

    // Simple IP rate-limit to prevent duplicate spam clicks
    const forwardedFor = getHeader(req, "x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const lastTime = orderCooldownStore.get(ip) || 0;
    if (now - lastTime < ORDER_COOLDOWN_MS) {
      return res.status(429).json({
        success: false,
        error: "Mohon tunggu beberapa detik sebelum mengirim pesanan lagi.",
      });
    }
    orderCooldownStore.set(ip, now);

    if (orderCooldownStore.size > 1000) {
      for (const [k, t] of orderCooldownStore.entries()) {
        if (now - t > ORDER_COOLDOWN_MS * 2) orderCooldownStore.delete(k);
      }
    }

    const candidateItems = rawItems
      .map((item) => ({
        product_id: String(item.product_id || "").trim(),
        variant_label: String(item.variant_label || "").trim().slice(0, 40),
        grind: String(item.grind || "").trim().slice(0, 40),
        jumlah: Math.min(99, Math.max(1, Math.floor(Number(item.jumlah) || 0))),
      }))
      .filter((item) => item.product_id.length > 0 && item.jumlah > 0);

    if (candidateItems.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Minimal satu produk harus dipilih.",
      });
    }

    // Recompute authoritative product names & prices directly from Firestore
    const verifiedItems: {
      product_id: string;
      nama_barang: string;
      variant_label: string;
      grind: string;
      harga: number;
      jumlah: number;
      subtotal: number;
    }[] = [];

    for (const item of candidateItems) {
      const snap = await db.collection("products").doc(item.product_id).get();
      if (!snap.exists) continue;
      const pData = snap.data() || {};
      if (pData.is_system_config || pData.web_visible === false) continue;

      let unitPrice = Math.max(0, Number(pData.harga) || 0);
      if (item.variant_label && Array.isArray(pData.web_variants)) {
        const matched = pData.web_variants.find(
          (v: { label?: unknown; price?: unknown }) =>
            String(v?.label || "").trim().toLowerCase() === item.variant_label.toLowerCase()
        );
        if (matched && Number(matched.price) > 0) {
          unitPrice = Math.max(0, Number(matched.price) || 0);
        }
      }

      const namaBarang = String(pData.nama_barang || "").trim();
      if (!namaBarang || unitPrice <= 0) continue;

      verifiedItems.push({
        product_id: snap.id,
        nama_barang: namaBarang,
        variant_label: item.variant_label,
        grind: item.grind,
        harga: unitPrice,
        jumlah: item.jumlah,
        subtotal: unitPrice * item.jumlah,
      });
    }

    if (verifiedItems.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Produk yang dipilih tidak valid atau sedang tidak tersedia.",
      });
    }

    const items = verifiedItems;
    const totalEstimated = items.reduce((acc, item) => acc + item.subtotal, 0);
    const orderCode = generateOrderCode();

    try {
      const orderRef = await db.collection("web_orders").add({
        order_code: orderCode,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_address: customerAddress,
        notes,
        items,
        total_estimated: totalEstimated,
        status: "BARU",
        source: "tanabrew-web",
        created_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp(),
      });

      const itemsSummary = items
        .map((i) => `${i.nama_barang} x${i.jumlah}`)
        .join(", ")
        .slice(0, 140);

      await db.collection("activity_logs").add({
        action: "WEB_ORDER",
        description: `Pesanan web baru dari ${customerName}: ${itemsSummary}`,
        target_type: "web_order",
        target_id: orderRef.id,
        target_name: orderCode,
        user_id: "web_customer",
        user_name: customerName,
        user_role: "customer",
        created_at: FieldValue.serverTimestamp(),
      });

      // Dispatch OneSignal notification to internal team
      const appId = process.env.ONESIGNAL_APP_ID || "49921bb8-d718-4d8b-8bd5-4f2f00378661";
      const restApiKey = process.env.ONESIGNAL_REST_API_KEY;
      let oneSignalSent = false;

      if (appId && restApiKey) {
        try {
          const osRes = await fetch("https://api.onesignal.com/notifications", {
            method: "POST",
            headers: {
              Authorization: `Key ${restApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              app_id: appId,
              target_channel: "push",
              headings: { en: "Pesanan Website Baru" },
              contents: { en: `${customerName} memesan: ${itemsSummary}` },
              url: "https://tanabrew-stok-and-invoice.vercel.app/pesanan-web",
              chrome_web_icon: "https://tanabrew-stok-and-invoice.vercel.app/tanabrew-logo.png",
              included_segments: ["Total Subscriptions"],
              data: {
                type: "WEB_ORDER",
                orderId: orderRef.id,
                orderCode,
              },
            }),
          });
          oneSignalSent = osRes.ok;
        } catch (err) {
          console.warn("[public-store POST] OneSignal push failed", err);
        }
      }

      return res.status(201).json({
        success: true,
        orderId: orderRef.id,
        orderCode,
        oneSignalSent,
      });
    } catch (error) {
      console.error("[public-store POST] Failed to save web order", error);
      return res.status(500).json({
        success: false,
        error: "Gagal menyimpan pesanan web.",
      });
    }
  }

  res.setHeader("Allow", "GET, POST, OPTIONS");
  return res.status(405).json({ success: false, error: "Method not allowed" });
}
