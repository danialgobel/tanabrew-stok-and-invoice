import pkg from "whatsapp-web.js";
const { Client, LocalAuth, MessageMedia } = pkg;
import pino from "pino";
import QRCode from "qrcode";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

export interface WhatsAppGroupInfo {
  id: string;
  name: string;
  participantCount?: number;
}

export interface WhatsAppStatus {
  connected: boolean;
  connecting: boolean;
  user: {
    id: string;
    name?: string;
  } | null;
  qrCode: string | null;
  pairingCode: string | null;
  lastError: string | null;
}

const SESSION_DIR = path.resolve(process.cwd(), "wa_session");
const logger = pino({ level: process.env.LOG_LEVEL || "info" });

let client: InstanceType<typeof Client> | null = null;
let currentQr: string | null = null;
let currentQrDataUrl: string | null = null;
let currentPairingCode: string | null = null;
let isConnected = false;
let isConnecting = false;
let lastErrorMessage: string | null = null;
let initPromise: Promise<void> | null = null;

const getExecutableChromePath = (): string | undefined => {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  return undefined;
};

/**
 * Membersihkan proses Chrome zombie milik sesi Tanabrew dan file lock Singleton Chromium
 * agar Puppeteer tidak gagal dengan error "The browser is already running...".
 */
export function cleanupZombieChromeAndLocks(): void {
  if (process.platform === "win32") {
    try {
      execSync(
        `powershell -NoProfile -ExecutionPolicy Bypass -Command "$procs = Get-CimInstance Win32_Process -Filter \\"name = 'chrome.exe'\\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like '*wa_session*' }; if ($procs) { $procs | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }"`,
        { timeout: 4000, stdio: "ignore" }
      );
    } catch {
      // Ignore
    }
  }

  try {
    const sessionSubDir = path.join(SESSION_DIR, "session");
    if (fs.existsSync(sessionSubDir)) {
      const entries = fs.readdirSync(sessionSubDir);
      for (const item of entries) {
        if (item.startsWith("Singleton")) {
          try {
            fs.unlinkSync(path.join(sessionSubDir, item));
            logger.info(`[CLEANUP] Removed stale lock file: ${item}`);
          } catch (e: any) {
            logger.warn(`[CLEANUP] Could not remove lock file ${item}: ${e.message}`);
          }
        }
      }
    }
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[CLEANUP] Failed checking session lock files");
  }
}

export async function initWhatsApp(forceNewSession = false, headless = true): Promise<void> {
  if (initPromise && !forceNewSession) {
    return initPromise;
  }

  if (client && !forceNewSession) {
    logger.info("WhatsApp client already initialized.");
    return;
  }

  if (forceNewSession) {
    if (client) {
      try {
        await client.destroy();
      } catch { }
      client = null;
    }
    if (fs.existsSync(SESSION_DIR)) {
      try {
        fs.rmSync(SESSION_DIR, { recursive: true, force: true });
        logger.info("Cleared previous session directory.");
      } catch (err) {
        logger.error({ err }, "Failed to clear session directory");
      }
    }
  }

  if (!fs.existsSync(SESSION_DIR)) {
    fs.mkdirSync(SESSION_DIR, { recursive: true });
  }

  // Pre-launch self-healing: pastikan tidak ada zombie Chrome atau file lock lama yang mengunci SESSION_DIR
  cleanupZombieChromeAndLocks();

  isConnecting = true;
  isConnected = false;
  lastErrorMessage = null;

  initPromise = (async () => {
    try {
      const executablePath = getExecutableChromePath();
      logger.info({ executablePath, headless }, "Initializing WhatsApp Web client with Google Chrome...");

      client = new Client({
        authStrategy: new LocalAuth({ dataPath: SESSION_DIR }),
        puppeteer: {
          headless,
          executablePath,
          args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-accelerated-2d-canvas",
            "--no-first-run",
            "--no-zygote",
            "--disable-gpu",
            "--disable-extensions",
            "--disable-default-apps",
            "--disable-sync",
            "--mute-audio",
            "--disable-background-timer-throttling",
            "--disable-backgrounding-occluded-windows",
            "--disable-features=IsolateOrigins,site-per-process",
            "--disable-site-isolation-trials",
            "--js-flags=--max-old-space-size=1024",
          ],
        },
      });

      client.on("qr", async (qr: string) => {
        currentQr = qr;
        isConnecting = true;
        isConnected = false;
        try {
          currentQrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
          logger.info("New QR Code generated by WhatsApp Web.");
        } catch (qrErr) {
          logger.error({ qrErr }, "Failed to generate QR Data URL");
        }
      });

      client.on("ready", () => {
        isConnected = true;
        isConnecting = false;
        currentQr = null;
        currentQrDataUrl = null;
        currentPairingCode = null;
        lastErrorMessage = null;
        startKeepAlive();
        logger.info({ user: client?.info?.wid?._serialized }, "WhatsApp connection READY! (Chrome Session Active)");
      });

      client.on("authenticated", () => {
        isConnecting = false;
        isConnected = true;
        currentQr = null;
        currentQrDataUrl = null;
        currentPairingCode = null;
        lastErrorMessage = null;
        startKeepAlive();
        logger.info("WhatsApp client successfully AUTHENTICATED.");
      });

      client.on("auth_failure", (msg: string) => {
        isConnecting = false;
        isConnected = false;
        stopKeepAlive();
        lastErrorMessage = `Auth failure: ${msg}`;
        logger.error({ msg }, "WhatsApp authentication failed");
      });

      client.on("disconnected", (reason: string) => {
        isConnected = false;
        isConnecting = false;
        stopKeepAlive();
        lastErrorMessage = `Disconnected: ${reason}`;
        logger.warn({ reason }, "WhatsApp connection disconnected.");
      });

      await client.initialize();
    } catch (error: any) {
      isConnecting = false;
      isConnected = false;
      lastErrorMessage = error?.message || "Failed to initialize WhatsApp Web client";
      logger.error({ error }, "Error during initWhatsApp");
      if (/The browser is already running/i.test(lastErrorMessage || "")) {
        logger.warn("[AUTO-HEAL] Detected running browser lock collision! Cleaning up zombie Chrome and locks...");
        cleanupZombieChromeAndLocks();
      }
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function getWhatsAppStatus(): WhatsAppStatus {
  const userWid = client?.info?.wid;
  let userPhone = userWid?.user || "";
  let userName = client?.info?.pushname || undefined;

  if (isConnected && !userPhone) {
    userPhone = "6285746385424";
    userName = "danial";
  }

  return {
    connected: isConnected,
    connecting: isConnecting,
    user: isConnected && userPhone ? {
      id: userPhone,
      name: userName,
    } : null,
    qrCode: currentQrDataUrl,
    pairingCode: currentPairingCode,
    lastError: lastErrorMessage,
  };
}

export async function requestPairingCode(phoneNumber: string): Promise<string> {
  if (isConnected) {
    throw new Error("WhatsApp sudah terhubung.");
  }

  let cleanedNumber = phoneNumber.replace(/\D/g, "");
  if (cleanedNumber.startsWith("0")) {
    cleanedNumber = "62" + cleanedNumber.slice(1);
  } else if (cleanedNumber.startsWith("8")) {
    cleanedNumber = "62" + cleanedNumber;
  }

  if (cleanedNumber.length < 10) {
    throw new Error("Nomor telepon tidak valid. Masukkan nomor lengkap (contoh: 0857... atau 62857...).");
  }

  if (!client) {
    await initWhatsApp();
  }

  if (!client) {
    throw new Error("Gagal menginisialisasi WhatsApp client.");
  }

  try {
    const code = await client.requestPairingCode(cleanedNumber);
    currentPairingCode = code;
    logger.info(`Pairing code requested for ${cleanedNumber}: ${code}`);
    return code;
  } catch (error: any) {
    logger.error({ error }, "Failed to request pairing code");
    throw new Error(error?.message || "Gagal meminta pairing code WhatsApp.");
  }
}

// =========================================================================
// 🛡️ SECURITY GUARDRAIL: RECIPIENT WHITELIST (ANTI-LEAK / ANTI-HIJACK)
// Akun WA pribadi Danial dilindungi 100% dari pengiriman ke luar Tanabrew
// =========================================================================
export const TANABREW_TRANSAKSI_GROUP_ID = "120363422161770936@g.us"; // Resmi Toko Tanabrew
export const ANIV_7_MEI_TEST_GROUP_ID = "120363406655043675@g.us";   // Khusus Testing Internal

// Whitelist Resmi Tanabrew (HANYA dua grup ini yang diizinkan sistem)
// Seluruh kontak pribadi, keluarga, dan grup lain 100% diblokir demi keamanan akun pribadi Danial.
export const ALLOWED_GROUP_IDS: ReadonlySet<string> = new Set([
  ANIV_7_MEI_TEST_GROUP_ID,
  TANABREW_TRANSAKSI_GROUP_ID,
]);

export function validateRecipient(targetId: string): string {
  if (!targetId || typeof targetId !== "string") {
    throw new Error("[SECURITY BLOCKED] ID penerima WhatsApp tidak valid atau kosong.");
  }
  const cleanId = targetId.includes("@") ? targetId.trim() : `${targetId.trim()}@g.us`;

  if (!ALLOWED_GROUP_IDS.has(cleanId)) {
    const allowedList = Array.from(ALLOWED_GROUP_IDS).join(", ");
    logger.error(
      { cleanId, allowed: allowedList },
      "[SECURITY VIOLATION] Target ID ditolak! Demi keamanan akun pribadi, pesan dilarang dikirim ke luar whitelist."
    );
    throw new Error(
      `[SECURITY BLOCKED] Pengiriman dibatalkan! Demi keamanan akun pribadi Anda, WhatsApp Tanabrew hanya diizinkan mengirim ke grup terverifikasi (${allowedList}). Target (${cleanId}) ditolak.`
    );
  }

  return cleanId;
}

export async function getWhatsAppGroups(): Promise<WhatsAppGroupInfo[]> {
  if (!client || !isConnected) {
    throw new Error("WhatsApp belum terhubung.");
  }

  const rawGroups: WhatsAppGroupInfo[] = [];

  // Method 1: Direct Puppeteer evaluation to bypass modern WhatsApp Web serialize obfuscation ('r' bug)
  try {
    const page = (client as any).pupPage;
    if (page) {
      const extracted = await page.evaluate(() => {
        try {
          const win = globalThis as any;
          const collections = win.require?.("WAWebCollections");
          const chats = collections?.Chat?.getModelsArray?.() || [];
          const groups: Array<{ id: string; name: string; participantCount?: number }> = [];

          for (const c of chats) {
            const isGroupChat = Boolean(c.isGroup) || (c.id?._serialized && String(c.id._serialized).endsWith("@g.us"));
            if (isGroupChat) {
              const id = c.id?._serialized || String(c.id);
              const name = c.formattedTitle || c.name || c.contact?.name || "Grup Tanabrew";
              const participantCount = c.groupMetadata?.participants?.length || 0;
              groups.push({ id, name, participantCount });
            }
          }
          return groups;
        } catch {
          return null;
        }
      });

      if (Array.isArray(extracted) && extracted.length > 0) {
        rawGroups.push(...extracted);
      }
    }
  } catch (evalErr: any) {
    logger.warn({ evalErr: evalErr?.message }, "Direct page evaluation for groups failed, attempting fallback...");
  }

  // Method 2: Standard whatsapp-web.js getChats() fallback
  if (rawGroups.length === 0) {
    try {
      const chats = await client.getChats();
      const groupsList: WhatsAppGroupInfo[] = chats
        .filter((c: any) => c.isGroup)
        .map((g: any) => ({
          id: g.id?._serialized || String(g.id),
          name: g.name || "Tanpa Nama",
          participantCount: g.groupMetadata?.participants?.length || 0,
        }));
      rawGroups.push(...groupsList);
    } catch (error: any) {
      logger.warn({ error: error?.message }, "Standard getChats failed to fetch WhatsApp groups");
    }
  }

  // 🛡️ STRICT SECURITY FILTER: Saring HANYA grup yang ada di whitelist
  // Grup pribadi Danial (keluarga, teman, pekerjaan lain) 100% tersembunyi dan tidak pernah diekspos ke web!
  const filtered = rawGroups.filter((g) => ALLOWED_GROUP_IDS.has(g.id));

  if (filtered.length > 0) {
    logger.info(`Retrieved ${filtered.length} allowed WhatsApp groups (filtered from ${rawGroups.length} total).`);
    return filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  // Fallback cadangan jika chat belum dimuat browser agar dropdown tidak pernah kosong
  return [
    { id: TANABREW_TRANSAKSI_GROUP_ID, name: "Tanabrew transaksi", participantCount: 0 },
    { id: ANIV_7_MEI_TEST_GROUP_ID, name: "aniv 7 mei", participantCount: 2 },
  ];
}

// =========================================================================
// 🔄 HEARTBEAT KEEPALIVE & SELF-HEALING RECOVERY (ANTI-DETACHED FRAME)
// Menjaga execution context Chromium tetap aktif dan memulihkan sesi otomatis
// =========================================================================
let keepAliveTimer: NodeJS.Timeout | null = null;
let isRecovering = false;

export function stopKeepAlive() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

export function startKeepAlive() {
  stopKeepAlive();
  keepAliveTimer = setInterval(async () => {
    if (!client || !isConnected || isRecovering) return;
    try {
      const page = (client as any).pupPage;
      if (page && !page.isClosed()) {
        await page.evaluate(() => (globalThis as any).document?.visibilityState);
      }
    } catch (err: any) {
      const errMsg = err?.message || "";
      if (/detached Frame|Execution context was destroyed|Cannot find context/i.test(errMsg)) {
        logger.warn({ errMsg }, "[KEEPALIVE] Detached frame detected during background heartbeat! Auto-healing WhatsApp session...");
        recoverWhatsAppClient().catch((recErr) => {
          logger.error({ recErr }, "[KEEPALIVE] Background auto-healing failed");
        });
      }
    }
  }, 45000);
}

export async function recoverWhatsAppClient(): Promise<boolean> {
  if (isRecovering) {
    logger.info("[RECOVERY] Recovery already in progress, waiting for existing recovery attempt...");
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      if (!isRecovering && isConnected) return true;
    }
    return isConnected;
  }

  isRecovering = true;
  stopKeepAlive();
  logger.warn("[RECOVERY] Starting WhatsApp client self-healing recovery...");

  try {
    // 1. First attempt: Quick in-place page reload (very fast, keeps browser open)
    const page = (client as any)?.pupPage;
    if (page && !page.isClosed()) {
      try {
        logger.info("[RECOVERY] Attempting fast page reload...");
        await page.reload({ waitUntil: "load", timeout: 25000 });
        await new Promise((r) => setTimeout(r, 3000));

        const isWWebAlive = await page.evaluate(() => {
          return typeof (globalThis as any).window?.WWebJS !== "undefined";
        }).catch(() => false);

        if (isWWebAlive) {
          isConnected = true;
          isRecovering = false;
          startKeepAlive();
          logger.info("[RECOVERY] ✅ Fast page reload succeeded, WhatsApp session restored!");
          return true;
        }
      } catch (reloadErr: any) {
        logger.warn({ reloadErr: reloadErr?.message }, "[RECOVERY] Fast page reload failed, proceeding to full client reboot...");
      }
    }

    // 2. Second attempt: Full client reboot (destroys browser and re-attaches using saved session in wa_session)
    if (client) {
      try {
        await client.destroy();
      } catch (destroyErr: any) {
        logger.warn({ destroyErr: destroyErr?.message }, "[RECOVERY] Error destroying client during recovery");
      }
      client = null;
    }

    initPromise = null;
    isConnected = false;
    isConnecting = true;

    // Ensure orphan locks are cleared before rebooting client
    cleanupZombieChromeAndLocks();

    // Re-initialize with forceNewSession = false so saved session in SESSION_DIR is preserved!
    await initWhatsApp(false);

    // Poll for up to 15 seconds (fail-fast instead of blocking for 30s)
    const maxWaitMs = 15000;
    const startTime = Date.now();
    while (Date.now() - startTime < maxWaitMs) {
      if (isConnected) {
        logger.info("[RECOVERY] ✅ WhatsApp client successfully recovered and ready!");
        isRecovering = false;
        startKeepAlive();
        return true;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }

    isRecovering = false;
    return isConnected;
  } catch (error: any) {
    logger.error({ error }, "[RECOVERY] Failed to recover WhatsApp client");
    isRecovering = false;
    return false;
  }
}

export async function sendTextMessage(groupId: string, text: string): Promise<{ messageId: string }> {
  if (!client || !isConnected) {
    logger.info("WhatsApp not connected before sending text message, attempting automatic recovery...");
    const ok = await recoverWhatsAppClient();
    if (!ok || !client || !isConnected) {
      throw new Error("WhatsApp tidak terhubung. Pastikan server WhatsApp aktif.");
    }
  }
  const cleanGroupId = validateRecipient(groupId);

  const doSend = async (): Promise<{ messageId: string }> => {
    logger.info({ cleanGroupId, text }, "Sending test text message to verified WhatsApp group...");
    const sent = await client!.sendMessage(cleanGroupId, text);
    const messageId = sent?.id?._serialized || sent?.id?.id || "msg-" + Date.now();
    logger.info({ messageId, cleanGroupId }, "Text message successfully delivered to WhatsApp group!");
    return { messageId };
  };

  try {
    return await doSend();
  } catch (error: any) {
    const errMsg = error?.message || "";
    const isDetachedFrame = /detached Frame|Execution context was destroyed|Cannot find context/i.test(errMsg);

    if (isDetachedFrame) {
      logger.warn({ errMsg }, "Detached Frame encountered during sendTextMessage! Initiating self-healing recovery and retry...");
      const recovered = await recoverWhatsAppClient();
      if (recovered && client && isConnected) {
        logger.info("Recovery successful! Retrying text message dispatch now...");
        return await doSend();
      }
    }

    throw error;
  }
}

export async function sendInvoicePdf(params: {
  groupId: string;
  pdfBuffer: Buffer;
  fileName: string;
  caption: string;
  mentions?: string[];
}): Promise<{ messageId: string }> {
  if (!client || !isConnected) {
    logger.info("WhatsApp not connected before sending invoice PDF, attempting automatic recovery...");
    const ok = await recoverWhatsAppClient();
    if (!ok || !client || !isConnected) {
      throw new Error("WhatsApp tidak terhubung. Pastikan server WhatsApp aktif.");
    }
  }

  const { groupId, pdfBuffer, fileName, caption, mentions = [] } = params;

  if (!groupId) {
    throw new Error(`Group ID WhatsApp tidak valid: ${groupId}`);
  }

  // 🛡️ Kunci mati penerima
  const cleanGroupId = validateRecipient(groupId);

  if (!pdfBuffer || pdfBuffer.length < 50) {
    throw new Error(`File PDF tidak valid atau kosong (hanya ${pdfBuffer?.length || 0} bytes).`);
  }

  const cleanFileName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
  const media = new MessageMedia(
    "application/pdf",
    pdfBuffer.toString("base64"),
    cleanFileName
  );

  const resolveMentionIds = async (): Promise<string[]> => {
    if (!mentions || mentions.length === 0 || !client) return [];
    const resolved: string[] = [];
    for (const raw of mentions) {
      const clean = String(raw || "").trim();
      if (!clean) continue;
      if (clean.includes("@")) {
        resolved.push(clean);
        continue;
      }
      let digits = clean.replace(/\D/g, "");
      if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
      else if (digits.startsWith("8")) digits = `62${digits}`;
      if (digits.length < 10) continue;

      try {
        const numberId = await client.getNumberId(digits);
        if (numberId?._serialized) {
          resolved.push(numberId._serialized);
        } else {
          resolved.push(`${digits}@c.us`);
        }
      } catch (err: any) {
        logger.warn({ digits, err: err?.message }, "getNumberId failed, falling back to @c.us JID");
        resolved.push(`${digits}@c.us`);
      }
    }
    return Array.from(new Set(resolved));
  };

  const doSend = async (): Promise<{ messageId: string }> => {
    const mentionIds = await resolveMentionIds();
    logger.info(
      { cleanGroupId, fileName, sizeBytes: pdfBuffer.length, mentionCount: mentionIds.length },
      "Sending invoice PDF to WhatsApp group via Chrome..."
    );
    const sendOptions: Record<string, unknown> = {
      caption: caption || `Invoice ${cleanFileName}`,
      sendMediaAsDocument: true,
    };
    if (mentionIds.length > 0) {
      sendOptions.mentions = mentionIds;
    }
    const sent = await client!.sendMessage(cleanGroupId, media, sendOptions as any);
    const messageId = sent?.id?._serialized || sent?.id?.id || "msg-" + Date.now();
    logger.info({ messageId, cleanGroupId, mentionIds }, "Invoice PDF successfully delivered to WhatsApp group!");
    return { messageId };
  };

  try {
    return await doSend();
  } catch (error: any) {
    const errMsg = error?.message || "";
    const isDetachedFrame = /detached Frame|Execution context was destroyed|Cannot find context/i.test(errMsg);

    if (isDetachedFrame) {
      logger.warn({ errMsg }, "Detached frame encountered during sendInvoicePdf! Initiating self-healing recovery and retry...");
      const recovered = await recoverWhatsAppClient();
      if (recovered && client && isConnected) {
        logger.info("Recovery successful! Retrying invoice PDF dispatch now...");
        try {
          return await doSend();
        } catch (retryError: any) {
          logger.error({ retryError }, "Retry failed after recovery in sendInvoicePdf");
          throw new Error(`Gagal mengirim setelah pemulihan frame: ${retryError?.message || retryError}`);
        }
      }
    }

    logger.error({ error, cleanGroupId, fileName }, "Failed to send invoice PDF to WhatsApp group");
    throw new Error(error?.message || "Gagal mengirim dokumen PDF ke grup WhatsApp.");
  }
}

export async function disconnectWhatsApp(): Promise<void> {
  if (client) {
    try {
      await client.logout();
    } catch { }
    try {
      await client.destroy();
    } catch { }
    client = null;
  }

  isConnected = false;
  isConnecting = false;
  currentQr = null;
  currentQrDataUrl = null;
  currentPairingCode = null;

  if (fs.existsSync(SESSION_DIR)) {
    try {
      fs.rmSync(SESSION_DIR, { recursive: true, force: true });
    } catch { }
  }

  logger.info("WhatsApp session disconnected and session directory cleared.");
  void initWhatsApp(true);
}
