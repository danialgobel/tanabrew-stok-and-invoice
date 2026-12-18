import { useProducts } from "@/hooks/useProducts";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { arrayUnion, collection, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { Bell, LogOut, X, TrendingUp, DollarSign, ShoppingBag, Award, User as UserIcon, Calendar, ArrowRight, CheckCircle2, AlertCircle, Package, Receipt, ChevronRight, Sparkles, Plus, Printer, Globe } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import WelcomeAnimation from "@/components/WelcomeAnimation";
import PriceListManagerModal from "@/components/PriceListManagerModal";
import { CardSkeleton, Skeleton } from "@/components/Skeleton";
import { PillTabs } from "@/components/motion/PillTabs";
import PullToRefresh from "@/components/PullToRefresh";
import { sendTanabrewNotification } from "@/lib/notificationSender";
import { triggerHaptic } from "@/lib/haptics";
import { openReportWindow, printMonthlyProductsReport, writeReportError } from "@/lib/reportPrint";
import {
  getNotificationPermissionState,
  requestNotificationPermission,
  syncOneSignalUserIdentity,
  type OneSignalPermissionState,
} from "@/lib/onesignal";
import { isDeveloperRole, isOwnerRole, isAdminRole, getCleanRoleLabel } from "@/lib/roleUtils";
import { getInvoiceDateValue, getDateValue, formatInvoiceDate as formatInvoiceDateUtil, formatDisplayDate, formatMonthYear } from "@/lib/dateUtils";
import { getProductDivision, type ProductDivision } from "@/lib/productDivision";
import type { ActivityLog, Invoice } from "@/types";

const actionLabel = (action?: string) => {
  switch (action) {
    case "CREATE_PRODUCT":
      return "Tambah Produk";
    case "UPDATE_PRODUCT":
      return "Edit Produk";
    case "DELETE_PRODUCT":
      return "Hapus Produk";
    case "CREATE_INVOICE":
      return "Buat Invoice";
    case "PRINT_INVOICE":
      return "Cetak Invoice";
    case "UPDATE_PAYMENT_STATUS":
      return "Tandai Lunas";
    case "OWNER_ANNOUNCEMENT":
      return "Arahan Owner";
    default:
      return action || "Aktivitas";
  }
};

const stockState = (total: number) => {
  if (total === 0) {
    return {
      rowClass: "bg-destructive/10",
      label: "Stok Habis",
      labelClass: "bg-destructive/15 text-destructive",
    };
  }

  if (total > 0 && total <= 3) {
    return {
      rowClass: "bg-yellow-100/70",
      label: "Stok Menipis",
      labelClass: "bg-yellow-200/80 text-yellow-800",
    };
  }

  return { rowClass: "", label: "", labelClass: "" };
};

type SummaryModalType = "lunas" | "belum_lunas" | "stok_aman" | "stok_menipis" | "stok_habis";
type OverviewModalType = "omzet" | "transaksi" | "terjual" | "terjual_bulan" | null;
type StockModalType = "total_produk" | "total_stok" | "jogja" | "lombok" | null;

interface MonthOption {
  key: string; // YYYY-MM
  label: string;
  year: number;
  month: number;
  isCurrent: boolean;
}

const hasWelcomeAnimationFlag = () => sessionStorage.getItem("showWelcomeAnimation") === "true";

const Beranda = () => {
  const { products, loading } = useProducts();
  const { currentUser, userProfile, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [modal, setModal] = useState<StockModalType>(null);
  const [summaryModal, setSummaryModal] = useState<SummaryModalType | null>(null);
  const [overviewModal, setOverviewModal] = useState<OverviewModalType>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [dismissedActivityIds, setDismissedActivityIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("tanabrew_dismissed_activity_ids");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [tickerIndex, setTickerIndex] = useState(0);
  const [adminInvoices, setAdminInvoices] = useState<Invoice[]>([]);
  const [dashboardInvoices, setDashboardInvoices] = useState<Invoice[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [invoiceReminderError, setInvoiceReminderError] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<OneSignalPermissionState>(() => getNotificationPermissionState());
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationSyncLoading, setNotificationSyncLoading] = useState(false);
  const [notificationTestLoading, setNotificationTestLoading] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState("Arahan Owner Tanabrew");
  const [announcementMessage, setAnnouncementMessage] = useState("");
  const [announcementLoading, setAnnouncementLoading] = useState(false);
  const [logoClickCount, setLogoClickCount] = useState(0);
  const [showOwnerCommandMode, setShowOwnerCommandMode] = useState(false);
  const [showNotificationHelpModal, setShowNotificationHelpModal] = useState(false);
  const [newWebOrdersCount, setNewWebOrdersCount] = useState(0);

  useEffect(() => {
    const q = query(
      collection(db, "web_orders"),
      where("status", "==", "BARU"),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => setNewWebOrdersCount(snap.size),
      () => setNewWebOrdersCount(0)
    );
    return () => unsub();
  }, []);
  const shouldShowWelcomeFromRoute = Boolean((location.state as { showWelcomeAnimation?: boolean } | null)?.showWelcomeAnimation);
  const shouldShowWelcome = shouldShowWelcomeFromRoute || hasWelcomeAnimationFlag();
  const [showWelcomeAnimation, setShowWelcomeAnimation] = useState(() => shouldShowWelcome);
  const [homeIntroReady, setHomeIntroReady] = useState(() => !shouldShowWelcome);

  const totalProduk = products.length;
  const totalStok = products.reduce((s, p) => s + (p.total_stok || 0), 0);
  const stokJogja = products.reduce((s, p) => s + (p.stok_jogja || 0), 0);
  const stokLombok = products.reduce((s, p) => s + (p.stok_lombok || 0), 0);
  const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(n);
  const displayName = userProfile?.name || currentUser?.email || "-";
  const roleLabel = getCleanRoleLabel(userProfile?.role, currentUser?.email);
  const isDev = isDeveloperRole(userProfile?.role, currentUser?.email);
  const isOwner = isOwnerRole(userProfile?.role, currentUser?.email);
  const isAdmin = isAdminRole(userProfile?.role, currentUser?.email);
  const [showPriceListModal, setShowPriceListModal] = useState(false);
  const [selectedBestSeller, setSelectedBestSeller] = useState<{ name: string; count: number; percentage: number; rank: number } | null>(null);

  const handleLogoClick = () => {
    triggerHaptic(10);
    setLogoClickCount((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        triggerHaptic(20);
        // Dispatch global event — handled by App.tsx PriceListManagerModal
        window.dispatchEvent(new CustomEvent("tanabrew:open-pricelist-modal"));
        return 0;
      }
      return next;
    });
  };

  const profileDismissedActivityIds = useMemo(
    () => (Array.isArray(userProfile?.dismissed_activity_ids) ? userProfile.dismissed_activity_ids : []),
    [userProfile?.dismissed_activity_ids],
  );

  const dismissedSet = useMemo(() => new Set([
    ...profileDismissedActivityIds,
    ...dismissedActivityIds,
    ...(userProfile?.last_seen_activity_id ? [userProfile.last_seen_activity_id] : []),
  ]), [profileDismissedActivityIds, dismissedActivityIds, userProfile?.last_seen_activity_id]);

  const newActivities = useMemo(() => {
    return activityLogs.filter((activity) => activity.id && !dismissedSet.has(activity.id));
  }, [activityLogs, dismissedSet]);

  const demoActivities: ActivityLog[] = useMemo(
    () => [
      {
        id: "demo-act-1",
        action: "PRINT_INVOICE",
        description: "Invoice #INV-2026-089 berhasil dicetak",
        user_name: "Admin Tanabrew",
      },
      {
        id: "demo-act-2",
        action: "CREATE_INVOICE",
        description: "Invoice baru dicatat untuk Pesanan Espresso Roast",
        user_name: "Kasir",
      },
      {
        id: "demo-act-3",
        action: "UPDATE_PAYMENT_STATUS",
        description: "Pembayaran invoice disinkronkan lunas secara real-time",
        user_name: "Owner",
      },
    ],
    [],
  );

  const displayActivities = useMemo(() => {
    if (newActivities.length > 0) return newActivities;
    const remainingLogs = activityLogs.filter((act) => act.id && !dismissedSet.has(act.id));
    if (remainingLogs.length > 0) return remainingLogs;
    const remainingDemo = demoActivities.filter((act) => !dismissedSet.has(act.id));
    return remainingDemo;
  }, [newActivities, activityLogs, demoActivities, dismissedSet]);

  useEffect(() => {
    if (displayActivities.length <= 1) return;
    const interval = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % displayActivities.length);
    }, 2000);
    return () => clearInterval(interval);
  }, [displayActivities.length]);

  const currentTickerActivity = displayActivities[tickerIndex % displayActivities.length] || displayActivities[0];
  const notificationInfo = useMemo(() => {
    switch (notificationStatus) {
      case "granted":
        return {
          label: "Notifikasi aktif",
          description: "Tanabrew siap menerima web push dari OneSignal.",
          badgeClass: "bg-primary/10 text-primary",
        };
      case "denied":
        return {
          label: "Notifikasi diblokir browser",
          description: "Izin notifikasi diblokir. Aktifkan kembali dari pengaturan browser.",
          badgeClass: "bg-destructive/10 text-destructive",
        };
      case "unsupported":
        return {
          label: "Browser tidak mendukung notifikasi",
          description: "Gunakan browser yang mendukung Web Push, seperti Chrome Android.",
          badgeClass: "bg-muted text-muted-foreground",
        };
      case "missing_app_id":
        return {
          label: "Konfigurasi OneSignal belum siap",
          description: "Tambahkan VITE_ONESIGNAL_APP_ID di environment production.",
          badgeClass: "bg-yellow-100/80 text-yellow-800",
        };
      default:
        return {
          label: "Notifikasi belum diaktifkan",
          description: "Aktifkan notifikasi untuk menerima info invoice baru, invoice dicetak, dan status pembayaran.",
          badgeClass: "bg-yellow-100/80 text-yellow-800",
        };
    }
  }, [notificationStatus]);
  const notificationButtonDisabled = notificationLoading || notificationStatus === "granted";
  const notificationTestDisabled = notificationTestLoading || notificationStatus !== "granted";
  const notificationSyncDisabled =
    notificationSyncLoading
    || notificationStatus === "denied"
    || notificationStatus === "unsupported"
    || notificationStatus === "missing_app_id";

  useEffect(() => {
    const q = query(collection(db, "activity_logs"), orderBy("created_at", "desc"), limit(10));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const data = snap.docs.map((activityDoc) => ({ id: activityDoc.id, ...activityDoc.data() } as ActivityLog));
        setActivityLogs(data);
      },
      () => {
        setActivityLogs([]);
      },
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const shouldShowWelcome = shouldShowWelcomeFromRoute || hasWelcomeAnimationFlag();
    setShowWelcomeAnimation(shouldShowWelcome);
    setHomeIntroReady(!shouldShowWelcome);
  }, [shouldShowWelcomeFromRoute]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("tanabrew_dismissed_activity_ids");
      if (stored) {
        setDismissedActivityIds(JSON.parse(stored));
      }
    } catch {}
    setTickerIndex(0);
    setNotificationStatus(getNotificationPermissionState());
  }, [currentUser?.uid]);

  // Optimal Bounded Listener (Limit 80)
  useEffect(() => {
    const isPreview =
      typeof window !== "undefined" &&
      (window.location.search.includes("preview_mode=true") ||
        localStorage.getItem("tanabrew_preview_mode") === "true");

    const sampleInvoices: Invoice[] = [
      {
        id: "inv-001",
        no_invoice: "TB-2026/11/089",
        tanggal: "2026-11-07",
        customer: "Cafe Titik Temu Jogja",
        stock_location: "Jogja",
        total: 840000,
        jumlah_dibayar: 840000,
        sisa: 0,
        status: "LUNAS",
        is_printed: true,
        dibuat_oleh: "Danial Gobel",
        created_at: { seconds: Math.floor(Date.now() / 1000) },
        items: [{ nama_barang: "House Blend Signature 1kg", harga: 280000, jumlah: 3, subtotal: 840000 }],
      },
      {
        id: "inv-002",
        no_invoice: "TB-2026/11/088",
        tanggal: "2026-11-07",
        customer: "Kopi Senja Utama",
        stock_location: "Jogja",
        total: 345000,
        jumlah_dibayar: 345000,
        sisa: 0,
        status: "LUNAS",
        is_printed: true,
        dibuat_oleh: "Danial Gobel",
        created_at: { seconds: Math.floor(Date.now() / 1000) - 3600 },
        items: [{ nama_barang: "Gayo Pantan Musara 200g", harga: 115000, jumlah: 3, subtotal: 345000 }],
      },
      {
        id: "inv-003",
        no_invoice: "TB-2026/11/087",
        tanggal: "2026-11-06",
        customer: "Bapak Hendra (Lombok)",
        stock_location: "Lombok",
        total: 560000,
        jumlah_dibayar: 200000,
        sisa: 360000,
        status: "BELUM LUNAS",
        is_printed: false,
        dibuat_oleh: "Staff Lombok",
        created_at: { seconds: Math.floor(Date.now() / 1000) - 86400 },
        items: [{ nama_barang: "House Blend Signature 1kg", harga: 280000, jumlah: 2, subtotal: 560000 }],
      },
      {
        id: "inv-004",
        no_invoice: "TB-2026/11/086",
        tanggal: "2026-11-06",
        customer: "Tanabrew Bar & Retail",
        stock_location: "Jogja",
        total: 240000,
        jumlah_dibayar: 240000,
        sisa: 0,
        status: "LUNAS",
        is_printed: true,
        dibuat_oleh: "Danial Gobel",
        created_at: { seconds: Math.floor(Date.now() / 1000) - 100000 },
        items: [{ nama_barang: "Toraja Sapan 200g (Filter)", harga: 120000, jumlah: 2, subtotal: 240000 }],
      },
    ];

    if (isPreview) {
      setAdminInvoices(sampleInvoices);
      setDashboardInvoices(sampleInvoices);
      setLoadingDashboard(false);
      setInvoiceReminderError(false);
      return;
    }

    setLoadingDashboard(true);
    const q = query(collection(db, "invoices"), orderBy("created_at", "desc"), limit(80));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const data = snap.docs.map((invoiceDoc) => ({ id: invoiceDoc.id, ...invoiceDoc.data() } as Invoice));
        data.sort((a, b) => getInvoiceDateValue(b) - getInvoiceDateValue(a));
        setAdminInvoices(data);
        setDashboardInvoices(data);
        setLoadingDashboard(false);
        setInvoiceReminderError(false);
      },
      () => {
        setInvoiceReminderError(false);
        setAdminInvoices(sampleInvoices);
        setDashboardInvoices(sampleInvoices);
        setLoadingDashboard(false);
      },
    );

    return () => unsubscribe();
  }, []);

  const unprintedInvoices = useMemo(
    () => adminInvoices.filter((invoice) => invoice.is_printed !== true),
    [adminInvoices],
  );
  const lowStockProducts = useMemo(
    () => products.filter((p) => (p.total_stok || 0) > 0 && (p.total_stok || 0) <= 5),
    [products],
  );
  const emptyStockProducts = useMemo(
    () => products.filter((p) => (p.total_stok || 0) === 0),
    [products],
  );
  const safeStockProducts = useMemo(
    () => products.filter((p) => (p.total_stok || 0) > 5),
    [products],
  );
  const hasAdminWarning = invoiceReminderError || unprintedInvoices.length > 0 || lowStockProducts.length > 0 || emptyStockProducts.length > 0;

  const todayOverview = useMemo(() => {
    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();

    const todayInvoices = dashboardInvoices.filter((inv) => {
      const time = getInvoiceDateValue(inv);
      if (!time) return false;
      const d = new Date(time);
      return d.getFullYear() === todayYear && d.getMonth() === todayMonth && d.getDate() === todayDate;
    });

    const revenue = todayInvoices.reduce((sum, inv) => sum + Number(inv.total ?? (inv as any).totalAmount ?? 0), 0);
    const count = todayInvoices.length;
    const itemsSold = todayInvoices.reduce(
      (sum, inv) => sum + (inv.items || []).reduce((itemSum, item) => itemSum + Number(item.jumlah ?? (item as any).quantity ?? 0), 0),
      0,
    );

    return { revenue, count, itemsSold };
  }, [dashboardInvoices]);

  const todayDetails = useMemo(() => {
    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();

    const invoicesToday = dashboardInvoices.filter((inv) => {
      const time = getInvoiceDateValue(inv);
      if (!time) return false;
      const d = new Date(time);
      return d.getFullYear() === todayYear && d.getMonth() === todayMonth && d.getDate() === todayDate;
    });

    const lunasInvoices = invoicesToday.filter((inv) => inv.status === "LUNAS");
    const belumLunasInvoices = invoicesToday.filter((inv) => inv.status !== "LUNAS");

    const omzetLunas = lunasInvoices.reduce((sum, inv) => sum + Number(inv.total ?? (inv as any).totalAmount ?? 0), 0);
    const omzetBelumLunas = belumLunasInvoices.reduce((sum, inv) => sum + Number(inv.total ?? (inv as any).totalAmount ?? 0), 0);
    const totalOmzet = omzetLunas + omzetBelumLunas;
    const avgOmzet = invoicesToday.length > 0 ? totalOmzet / invoicesToday.length : 0;

    const soldItemsMap: Record<string, { nama: string; qty: number; total: number }> = {};
    invoicesToday.forEach((inv) => {
      (inv.items || []).forEach((item) => {
        const key = item.nama_barang || (item as any).productName || "Produk";
        const itemQty = Number(item.jumlah ?? (item as any).quantity ?? 0);
        const itemPrice = Number(item.harga ?? (item as any).price ?? 0);
        const itemSubtotal = Number(item.subtotal ?? (itemPrice * itemQty));
        if (!soldItemsMap[key]) {
          soldItemsMap[key] = { nama: key, qty: 0, total: 0 };
        }
        soldItemsMap[key].qty += itemQty;
        soldItemsMap[key].total += itemSubtotal;
      });
    });

    const soldItemsList = Object.values(soldItemsMap).sort((a, b) => b.qty - a.qty);

    return {
      invoicesToday,
      lunasInvoices,
      belumLunasInvoices,
      omzetLunas,
      omzetBelumLunas,
      totalOmzet,
      avgOmzet,
      soldItemsList,
    };
  }, [dashboardInvoices]);

  // Fitur Total Produk Terjual Bulanan (Per Bulan & Rentang Bulan sejak Januari 2026)
  const currentMonthKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const [monthlyMode, setMonthlyMode] = useState<"single" | "range">("single");
  const [monthlyDivision, setMonthlyDivision] = useState<"Semua" | ProductDivision>("Semua");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [rangeStartKey, setRangeStartKey] = useState<string>("2026-01");
  const [rangeEndKey, setRangeEndKey] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  const [extraMonthInvoices, setExtraMonthInvoices] = useState<Record<string, Invoice[]>>({});
  const [loadingMonthInvoices, setLoadingMonthInvoices] = useState(false);

  const availableMonths = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const months: MonthOption[] = [];

    // Pastikan seluruh bulan sejak Januari 2026 sampai bulan ini selalu tersedia
    const startYear = 2026;
    const startMonth = 0;
    const totalMonthsFrom2026 =
      (currentYear - startYear) * 12 + (currentMonth - startMonth) + 1;
    const loopCount = Math.max(12, totalMonthsFrom2026);

    for (let i = 0; i < loopCount; i++) {
      const d = new Date(currentYear, currentMonth - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const key = `${year}-${String(month + 1).padStart(2, "0")}`;
      const isCurrent = i === 0;
      const label = formatMonthYear(d);
      months.push({ key, label, year, month, isCurrent });
    }

    // Tambahkan bulan dari dashboardInvoices jika ada data historis yang lebih lama
    dashboardInvoices.forEach((inv) => {
      const time = getInvoiceDateValue(inv);
      if (!time) return;
      const d = new Date(time);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!months.some((m) => m.key === key)) {
        months.push({
          key,
          label: formatMonthYear(d),
          year: d.getFullYear(),
          month: d.getMonth(),
          isCurrent: false,
        });
      }
    });

    // Urutkan dari bulan terbaru ke terlama
    months.sort((a, b) => b.key.localeCompare(a.key));
    return months;
  }, [dashboardInvoices]);

  const parseMonthKey = useCallback((key: string): { year: number; month: number } => {
    const parts = key.split("-");
    const y = Number(parts[0]);
    const m = Number(parts[1]) - 1;
    if (Number.isFinite(y) && Number.isFinite(m) && m >= 0 && m <= 11) {
      return { year: y, month: m };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, []);

  const selectedMonthInfo = useMemo(() => {
    const found = availableMonths.find((m) => m.key === selectedMonthKey);
    if (found) return found;
    const now = new Date();
    return {
      key: currentMonthKey,
      label: formatMonthYear(now),
      year: now.getFullYear(),
      month: now.getMonth(),
      isCurrent: true,
    };
  }, [availableMonths, selectedMonthKey, currentMonthKey]);

  const activeRangeInfo = useMemo(() => {
    if (monthlyMode === "single") {
      const start = new Date(selectedMonthInfo.year, selectedMonthInfo.month, 1, 0, 0, 0, 0);
      const end = new Date(selectedMonthInfo.year, selectedMonthInfo.month + 1, 0, 23, 59, 59, 999);
      return {
        cacheKey: selectedMonthKey,
        start,
        end,
        label: selectedMonthInfo.label,
        shortLabel: selectedMonthInfo.label,
        shouldFetch: !selectedMonthInfo.isCurrent,
      };
    }

    const startKey = rangeStartKey <= rangeEndKey ? rangeStartKey : rangeEndKey;
    const endKey = rangeStartKey <= rangeEndKey ? rangeEndKey : rangeStartKey;
    const s = parseMonthKey(startKey);
    const e = parseMonthKey(endKey);
    const start = new Date(s.year, s.month, 1, 0, 0, 0, 0);
    const end = new Date(e.year, e.month + 1, 0, 23, 59, 59, 999);
    const startLabel = formatMonthYear(start);
    const endLabel = formatMonthYear(end);
    const label = startKey === endKey ? startLabel : `${startLabel} – ${endLabel}`;
    return {
      cacheKey: `range:${startKey}_${endKey}`,
      start,
      end,
      label,
      shortLabel: startKey === endKey ? startLabel : `${startKey} s/d ${endKey}`,
      shouldFetch: true,
    };
  }, [monthlyMode, selectedMonthInfo, selectedMonthKey, rangeStartKey, rangeEndKey, parseMonthKey]);

  // Efek memuat seluruh faktur pada bulan / rentang terpilih dari Firestore tanpa limit(100)
  useEffect(() => {
    if (!activeRangeInfo.shouldFetch) return;
    if (extraMonthInvoices[activeRangeInfo.cacheKey]) return;

    let isCancelled = false;
    const fetchPeriod = async () => {
      setLoadingMonthInvoices(true);
      try {
        const qPeriod = query(
          collection(db, "invoices"),
          where("created_at", ">=", activeRangeInfo.start),
          where("created_at", "<=", activeRangeInfo.end),
        );
        const snap = await getDocs(qPeriod);
        if (!isCancelled) {
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Invoice));
          setExtraMonthInvoices((prev) => ({ ...prev, [activeRangeInfo.cacheKey]: docs }));
        }
      } catch (err) {
        console.warn("Fetch period invoices on demand:", err);
      } finally {
        if (!isCancelled) {
          setLoadingMonthInvoices(false);
        }
      }
    };

    void fetchPeriod();

    return () => {
      isCancelled = true;
    };
  }, [activeRangeInfo, extraMonthInvoices]);

  const activeMonthInvoices = useMemo(() => {
    const startTime = activeRangeInfo.start.getTime();
    const endTime = activeRangeInfo.end.getTime();

    // Faktur dari realtime listener dalam rentang waktu aktif
    const localInvoices = dashboardInvoices.filter((inv) => {
      const time = getInvoiceDateValue(inv);
      if (!time) return false;
      return time >= startTime && time <= endTime;
    });

    const fetched = extraMonthInvoices[activeRangeInfo.cacheKey];
    if (fetched && fetched.length > 0) {
      const map = new Map<string, Invoice>();
      fetched.forEach((inv) => {
        if (!inv.id) return;
        const time = getInvoiceDateValue(inv);
        if (time && (time < startTime || time > endTime)) return;
        map.set(inv.id, inv);
      });
      localInvoices.forEach((inv) => inv.id && map.set(inv.id, inv));
      return Array.from(map.values());
    }

    return localInvoices;
  }, [activeRangeInfo, dashboardInvoices, extraMonthInvoices]);

  const monthlyOverview = useMemo(() => {
    const revenue = activeMonthInvoices.reduce((sum, inv) => sum + Number(inv.total ?? (inv as any).totalAmount ?? 0), 0);
    const count = activeMonthInvoices.length;
    const itemsSold = activeMonthInvoices.reduce(
      (sum, inv) => sum + (inv.items || []).reduce((itemSum, item) => itemSum + Number(item.jumlah ?? (item as any).quantity ?? 0), 0),
      0,
    );

    return { revenue, count, itemsSold };
  }, [activeMonthInvoices]);

  const monthlyDetails = useMemo(() => {
    const lunasInvoices = activeMonthInvoices.filter((inv) => inv.status === "LUNAS");
    const belumLunasInvoices = activeMonthInvoices.filter((inv) => inv.status !== "LUNAS");

    const omzetLunas = lunasInvoices.reduce((sum, inv) => sum + Number(inv.total ?? (inv as any).totalAmount ?? 0), 0);
    const omzetBelumLunas = belumLunasInvoices.reduce((sum, inv) => sum + Number(inv.total ?? (inv as any).totalAmount ?? 0), 0);
    const totalOmzet = omzetLunas + omzetBelumLunas;
    const avgOmzet = activeMonthInvoices.length > 0 ? totalOmzet / activeMonthInvoices.length : 0;

    const productDivisionLookup = new Map<string, ProductDivision>();
    products.forEach((p) => {
      if (p.nama_barang) {
        productDivisionLookup.set(p.nama_barang.toLowerCase().trim(), getProductDivision(p));
      }
    });

    const soldItemsMap: Record<string, { nama: string; qty: number; total: number; divisi: ProductDivision }> = {};
    let roasteryQty = 0;
    let roasteryTotal = 0;
    let warehouseQty = 0;
    let warehouseTotal = 0;
    const divisionInvoiceIds = new Set<string>();

    activeMonthInvoices.forEach((inv, invIdx) => {
      let invHasSelectedDivision = false;
      (inv.items || []).forEach((item) => {
        const key = item.nama_barang || (item as any).productName || "Produk";
        const itemQty = Number(item.jumlah ?? (item as any).quantity ?? 0);
        const itemPrice = Number(item.harga ?? (item as any).price ?? 0);
        const itemSubtotal = Number(item.subtotal ?? (itemPrice * itemQty));
        const lookupDiv = productDivisionLookup.get(key.toLowerCase().trim());
        const itemDivisi: ProductDivision =
          lookupDiv ||
          getProductDivision({
            divisi: (item as any).divisi,
            kategori: (item as any).kategori,
            nama_barang: key,
          });

        if (itemDivisi === "Roastery") {
          roasteryQty += itemQty;
          roasteryTotal += itemSubtotal;
        } else {
          warehouseQty += itemQty;
          warehouseTotal += itemSubtotal;
        }

        if (monthlyDivision === "Semua" || itemDivisi === monthlyDivision) {
          invHasSelectedDivision = true;
        }

        if (!soldItemsMap[key]) {
          soldItemsMap[key] = { nama: key, qty: 0, total: 0, divisi: itemDivisi };
        }
        soldItemsMap[key].qty += itemQty;
        soldItemsMap[key].total += itemSubtotal;
      });
      if (invHasSelectedDivision) {
        divisionInvoiceIds.add(inv.id || `idx-${invIdx}`);
      }
    });

    const allSoldItemsList = Object.values(soldItemsMap).sort((a, b) => b.qty - a.qty);
    const soldItemsList =
      monthlyDivision === "Semua"
        ? allSoldItemsList
        : allSoldItemsList.filter((item) => item.divisi === monthlyDivision);

    const filteredQty =
      monthlyDivision === "Roastery"
        ? roasteryQty
        : monthlyDivision === "Warehouse"
          ? warehouseQty
          : roasteryQty + warehouseQty;
    const filteredTotal =
      monthlyDivision === "Roastery"
        ? roasteryTotal
        : monthlyDivision === "Warehouse"
          ? warehouseTotal
          : roasteryTotal + warehouseTotal;

    return {
      invoices: activeMonthInvoices,
      lunasInvoices,
      belumLunasInvoices,
      omzetLunas,
      omzetBelumLunas,
      totalOmzet,
      avgOmzet,
      soldItemsList,
      roasteryQty,
      roasteryTotal,
      warehouseQty,
      warehouseTotal,
      filteredQty,
      filteredTotal,
      filteredInvoiceCount: monthlyDivision === "Semua" ? activeMonthInvoices.length : divisionInvoiceIds.size,
    };
  }, [activeMonthInvoices, products, monthlyDivision]);

  const [printingMonthlyReport, setPrintingMonthlyReport] = useState(false);

  const handlePrintMonthlyProductsReport = useCallback(() => {
    triggerHaptic(10);
    const reportWindow = openReportWindow();
    setPrintingMonthlyReport(true);
    try {
      const divisionSuffix = monthlyDivision === "Semua" ? "" : ` • Khusus ${monthlyDivision}`;
      const ok = printMonthlyProductsReport(
        {
          monthLabel: `${activeRangeInfo.label}${divisionSuffix}`,
          items: monthlyDetails.soldItemsList,
          totalQty: monthlyDetails.filteredQty,
          totalRevenue: monthlyDivision === "Semua" ? monthlyOverview.revenue : monthlyDetails.filteredTotal,
          totalInvoices: monthlyDetails.filteredInvoiceCount,
          printedBy: userProfile?.name || currentUser?.displayName || currentUser?.email || "Kasir",
          roleLabel: getCleanRoleLabel(userProfile?.role, currentUser?.email),
        },
        reportWindow,
      );

      if (!ok) {
        toast({ title: "Error", description: "Gagal membuka jendela cetak.", variant: "destructive" });
      }
    } catch {
      if (reportWindow) {
        writeReportError(reportWindow, "Gagal menyiapkan laporan produk terjual.");
      }
      toast({ title: "Error", description: "Gagal menyiapkan laporan produk terjual.", variant: "destructive" });
    } finally {
      setPrintingMonthlyReport(false);
    }
  }, [activeRangeInfo.label, monthlyDivision, monthlyDetails.soldItemsList, monthlyDetails.filteredQty, monthlyDetails.filteredTotal, monthlyDetails.filteredInvoiceCount, monthlyOverview.revenue, userProfile, currentUser, toast]);

  const chartRevenueData = useMemo(() => {
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = i === 6 ? "Hari Ini" : new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "2-digit" }).format(d);
      return { key, label, omzet: 0, transaksi: 0 };
    });

    dashboardInvoices.forEach((inv) => {
      const time = getInvoiceDateValue(inv);
      if (!time) return;
      const d = new Date(time);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const matched = days.find((day) => day.key === key);
      if (matched) {
        matched.omzet += Number(inv.total ?? (inv as any).totalAmount ?? 0);
        matched.transaksi += 1;
      }
    });

    return days;
  }, [dashboardInvoices]);

  const dashboardStatus = useMemo(
    () => ({
      lunas: dashboardInvoices.filter((invoice) => invoice.status === "LUNAS").length,
      belumLunas: dashboardInvoices.filter((invoice) => invoice.status === "BELUM LUNAS" || invoice.status === "Pending").length,
    }),
    [dashboardInvoices],
  );

  const topBestSellers = useMemo(() => {
    const map = new Map<string, number>();
    let totalPcs = 0;
    dashboardInvoices.forEach((inv) => {
      (inv.items || []).forEach((it) => {
        if (!it.nama_barang) return;
        const qty = it.jumlah || 0;
        map.set(it.nama_barang, (map.get(it.nama_barang) || 0) + qty);
        totalPcs += qty;
      });
    });

    return Array.from(map.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: totalPcs > 0 ? Math.round((count / totalPcs) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [dashboardInvoices]);

  const hasDashboardData = dashboardInvoices.length > 0 || products.length > 0;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const handleWelcomeFinish = useCallback(() => {
    sessionStorage.removeItem("showWelcomeAnimation");
    setShowWelcomeAnimation(false);
    setHomeIntroReady(true);
    navigate(".", { replace: true, state: null });
  }, [navigate]);

  const handleSafeRefresh = useCallback(() => {
    window.setTimeout(() => window.location.reload(), 320);
  }, []);

  const formatInvoiceDate = useCallback((invoice: Invoice) => {
    return formatInvoiceDateUtil(invoice);
  }, []);

  const syncCurrentNotificationIdentity = useCallback(async () => {
    if (!currentUser || !userProfile) {
      throw new Error("Data user belum siap, silakan coba lagi.");
    }

    await syncOneSignalUserIdentity({
      uid: currentUser.uid,
      role: userProfile.role,
      name: userProfile.name || currentUser.displayName || currentUser.email || "",
      email: userProfile.email || currentUser.email || "",
    });
  }, [currentUser, userProfile]);

  const handleEnableNotifications = useCallback(async () => {
    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi.", variant: "destructive" });
      return;
    }

    triggerHaptic(10);
    const currentState = getNotificationPermissionState();
    if (currentState === "denied" || currentState === "unsupported") {
      setShowNotificationHelpModal(true);
      return;
    }

    setNotificationLoading(true);
    try {
      const status = await requestNotificationPermission();
      setNotificationStatus(status);

      if (status === "granted") {
        try {
          if (currentUser && userProfile) {
            await syncCurrentNotificationIdentity();
          }
          toast({ title: "Notifikasi Aktif", description: "Perangkat siap menerima pemberitahuan pesanan & stok." });
        } catch (error) {
          console.warn("Gagal menyinkronkan identitas setelah notifikasi aktif", error);
          toast({ title: "Notifikasi Aktif", description: "Izin diberikan, sinkronisasi berjalan di background." });
        }
      } else if (status === "denied") {
        setShowNotificationHelpModal(true);
        toast({ title: "Notifikasi Diblokir", description: "Izin notifikasi diblokir browser. Buka setelan izin situs.", variant: "destructive" });
      } else if (status === "unsupported") {
        setShowNotificationHelpModal(true);
      } else {
        toast({ title: "Belum Aktif", description: "Izin notifikasi belum diberikan." });
      }
    } catch {
      toast({ title: "Error", description: "Gagal mengaktifkan notifikasi.", variant: "destructive" });
    } finally {
      setNotificationLoading(false);
    }
  }, [currentUser, syncCurrentNotificationIdentity, toast, userProfile]);

  const handleSyncNotificationIdentity = useCallback(async () => {
    setNotificationSyncLoading(true);
    try {
      await syncCurrentNotificationIdentity();
      setNotificationStatus(getNotificationPermissionState());
      toast({ title: "Berhasil", description: "Identitas notifikasi berhasil disinkronkan." });
    } catch (error) {
      console.warn("Gagal menyinkronkan identitas notifikasi", error);
      const description = error instanceof Error && error.message
        ? error.message
        : "Gagal menyinkronkan identitas notifikasi.";
      toast({ title: "Gagal menyinkronkan identitas notifikasi", description, variant: "destructive" });
    } finally {
      setNotificationSyncLoading(false);
    }
  }, [syncCurrentNotificationIdentity, toast]);

  useEffect(() => {
    if (!currentUser || !userProfile) return;

    const currentState = getNotificationPermissionState();
    if (currentState === "granted") {
      syncCurrentNotificationIdentity().catch(() => {});
    }
  }, [currentUser, userProfile, syncCurrentNotificationIdentity]);

  const handleSendTestNotification = useCallback(async () => {
    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi.", variant: "destructive" });
      return;
    }

    if (!isAdminRole(userProfile.role, currentUser?.email)) {
      toast({ title: "Error", description: "Hanya admin yang dapat mengirim test notifikasi.", variant: "destructive" });
      return;
    }

    setNotificationTestLoading(true);
    try {
      await syncCurrentNotificationIdentity();
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      const result = await sendTanabrewNotification(
        {
          type: "TEST_NOTIFICATION",
          invoiceId: "TEST",
          invoiceNumber: "TEST",
          customer: "Tanabrew",
          total: 0,
          actorName: userProfile.name || "System",
          actorRole: "admin",
        },
        currentUser,
      );
      toast({
        title: "Test notifikasi dikirim",
        description: `Message ID: ${result.messageId}`,
      });
    } catch (error) {
      console.warn("Gagal mengirim test notifikasi Tanabrew", error);
      const description = error instanceof Error && error.message
        ? error.message
        : "Endpoint notifikasi gagal diakses.";
      toast({ title: "Gagal mengirim test notifikasi", description, variant: "destructive" });
    } finally {
      setNotificationTestLoading(false);
    }
  }, [currentUser, syncCurrentNotificationIdentity, toast, userProfile]);

  const handleSendOwnerAnnouncement = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi.", variant: "destructive" });
      return;
    }

    const isOwnerOrDev = isOwnerRole(userProfile.role, currentUser.email);
    if (!isOwnerOrDev) {
      toast({ title: "Error", description: "Hanya owner atau developer yang dapat mengirim arahan owner.", variant: "destructive" });
      return;
    }

    const cleanTitle = announcementTitle.trim() || "Arahan Owner Tanabrew";
    const cleanMessage = announcementMessage.trim();

    if (!cleanMessage) {
      toast({ title: "Error", description: "Pesan wajib diisi.", variant: "destructive" });
      return;
    }

    const confirmSend = window.confirm("Notifikasi arahan owner akan dikirim ke seluruh pengguna yang aktif. Lanjutkan?");
    if (!confirmSend) {
      return;
    }

    setAnnouncementLoading(true);
    try {
      try {
        await syncCurrentNotificationIdentity();
      } catch (syncErr) {
        console.warn("Sync identity sebelum kirim arahan dilewati", syncErr);
      }

      const result = await sendTanabrewNotification(
        {
          type: "OWNER_ANNOUNCEMENT",
          actorName: userProfile.name || (userProfile.role === "webdev" ? "Developer" : "Owner"),
          actorRole: (userProfile.role as "owner" | "webdev") || "owner",
          title: cleanTitle,
          message: `Dari Owner: ${cleanMessage}`,
          invoiceNumber: "ANNOUNCEMENT",
          customer: "ALL",
          total: 0
        },
        currentUser
      );

      toast({
        title: "Arahan terkirim",
        description: `Berhasil dikirim ke seluruh perangkat aktif. Message ID: ${result.messageId || "OK"}`,
      });
      
      setAnnouncementMessage("");
      
      try {
        const { addActivityLog } = await import("@/lib/activityLog");
        await addActivityLog({
          user: {
            uid: currentUser.uid,
            name: userProfile.name || "Owner",
            role: userProfile.role
          },
          action: "OWNER_ANNOUNCEMENT",
          targetType: "notification",
          targetId: result.messageId || "announcement",
          targetName: cleanTitle,
          description: `${userProfile.role} mengirim arahan: ${cleanTitle}`
        });
      } catch (logErr) {
        console.warn("Gagal mencatat log aktivitas untuk Arahan Owner", logErr);
      }
    } catch (error) {
      console.warn("Gagal mengirim arahan owner", error);
      const description = error instanceof Error && error.message
        ? error.message
        : "Gagal mengirim arahan owner.";
      toast({ title: "Gagal mengirim arahan", description, variant: "destructive" });
    } finally {
      setAnnouncementLoading(false);
    }
  }, [currentUser, syncCurrentNotificationIdentity, toast, userProfile, announcementTitle, announcementMessage]);

  const handleDismissActivity = async (activity: ActivityLog) => {
    if (!activity.id) return;
    const activityId = activity.id;
    triggerHaptic(10);
    setDismissedActivityIds((prev) => {
      const next = prev.includes(activityId) ? prev : [...prev, activityId];
      try {
        localStorage.setItem("tanabrew_dismissed_activity_ids", JSON.stringify(next.slice(-100)));
      } catch {}
      return next;
    });

    if (currentUser && !activityId.startsWith("demo-")) {
      try {
        const remainingActivities = newActivities.filter((item) => item.id !== activity.id);
        const updatePayload: Record<string, unknown> = {
          dismissed_activity_ids: arrayUnion(activity.id),
        };

        if (remainingActivities.length === 0) {
          updatePayload.last_seen_activity_id = activity.id;
          updatePayload.last_seen_activity_at = serverTimestamp();
        }

        await updateDoc(doc(db, "users", currentUser.uid), updatePayload);
      } catch (err) {
        console.warn("Failed to persist dismissed activity in firestore", err);
      }
    }
  };

  const cards = [
    { label: "Total Produk", value: totalProduk, clickable: true, key: "total_produk" as const },
    { label: "Total Stok", value: totalStok, clickable: true, key: "total_stok" as const },
    { label: "Stok Jogja", value: stokJogja, clickable: true, key: "jogja" as const },
    { label: "Stok Lombok", value: stokLombok, clickable: true, key: "lombok" as const },
  ];

  const renderNotificationBanner = (isMobileTop = false) => {
    if (notificationStatus === "granted" || showWelcomeAnimation) return null;

    const isDenied = notificationStatus === "denied";
    const isUnsupported = notificationStatus === "unsupported";

    return (
      <div
        className={`tanabrew-card-enter rounded-2xl border p-4 shadow-sm transition-all ${
          isDenied
            ? "border-destructive/30 bg-destructive/5"
            : "border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20"
        } ${isMobileTop ? "lg:hidden mb-5" : "hidden lg:block"}`}
        style={{ animationDelay: "20ms" }}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold shadow-xs ${
              isDenied
                ? "bg-destructive/15 text-destructive border border-destructive/25"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/25"
            }`}
          >
            <Bell size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-xs font-extrabold ${
                  isDenied ? "text-destructive" : "text-amber-900 dark:text-amber-300"
                }`}
              >
                {isDenied
                  ? "Izin Notifikasi Diblokir"
                  : isUnsupported
                  ? "Web Push Belum Aktif di Browser Ini"
                  : "Notifikasi Belum Diaktifkan"}
              </p>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isDenied
                    ? "bg-destructive/15 text-destructive"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                }`}
              >
                {isDenied ? "Diblokir" : isUnsupported ? "Perlu Setup" : "Penting"}
              </span>
            </div>

            <p className="mt-1 text-xs text-foreground/80 leading-relaxed">
              {isDenied
                ? "Izin notifikasi diblokir browser. Ketuk panduan di bawah untuk membuka setelan izin situs."
                : isUnsupported
                ? "Untuk iPhone / iPad, pasang ke Home Screen terlebih dahulu agar notifikasi dapat diterima."
                : "Aktifkan notifikasi agar info invoice baru dicetak dan arahan owner langsung masuk ke HP."}
            </p>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleEnableNotifications}
                disabled={notificationLoading}
                className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer ${
                  isDenied
                    ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    : "bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20"
                }`}
              >
                {notificationLoading ? (
                  "Mengaktifkan..."
                ) : isDenied ? (
                  "Buka Panduan Izin Situs ⚙️"
                ) : isUnsupported ? (
                  "Panduan Pasang Home Screen 📱"
                ) : (
                  <>
                    <Bell size={13} />
                    Aktifkan Notifikasi Sekarang
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <PullToRefresh onRefresh={handleSafeRefresh} disabled={Boolean(modal || summaryModal || overviewModal || profileModalOpen)} />

      {showWelcomeAnimation && (
        <WelcomeAnimation name={displayName} role={userProfile?.role} onFinish={handleWelcomeFinish} />
      )}

      <div className={`px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-4 lg:pt-8 max-w-lg lg:max-w-7xl mx-auto ${homeIntroReady ? "tanabrew-page-enter" : "opacity-0"}`}>
        {/* Mobile Header Logo & Brand (Hidden on Desktop) */}
        <div className="lg:hidden tanabrew-waterfall-1 flex flex-col items-center mb-6">
          <img
            src="/tanabrew-logo.png"
            alt="Tanabrew Logo"
            onClick={handleLogoClick}
            className="w-24 h-24 rounded-full object-cover border-2 border-primary bg-primary cursor-pointer select-none active:scale-95 transition-transform shadow-md"
          />
          <h1 
            onClick={handleLogoClick}
            className="text-xl font-bold text-primary mt-3 cursor-pointer select-none active:opacity-80"
          >
            Tanabrew
          </h1>
          <p className="text-sm text-muted-foreground">Trademark</p>
        </div>

        {/* Mobile Top Notification Activation Banner (Shown at very top of Mobile when not granted) */}
        {renderNotificationBanner(true)}

        {/* Desktop Welcome Banner */}
        <div className="hidden lg:flex items-center justify-between gap-4 mb-6 bg-card/70 backdrop-blur-md rounded-2xl border border-border/80 p-5 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-foreground tracking-tight">
              Selamat Datang, {displayName}!
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Dashboard monitoring penjualan, stok inventaris Jogja & Lombok, dan operasional kasir.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                navigate("/cetak-invoice");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2.5 text-xs font-bold shadow-md shadow-primary/25 transition-all cursor-pointer active:scale-95"
            >
              <Plus size={15} />
              Buat Invoice Baru
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                navigate("/update-stok");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-muted/70 text-foreground px-4 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Package size={15} />
              Update Stok
            </button>
          </div>
        </div>

        {/* Main 12-Column Responsive Grid */}
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
          
          {/* Main Area (Desktop: 8 Cols) */}
          <div className="contents lg:block lg:col-span-8 lg:space-y-6">
            {/* Grid 4 Kartu Stok Metrik */}
            <div className="tanabrew-waterfall-2 grid grid-cols-2 sm:grid-cols-4 gap-3.5 order-3 lg:order-none">
              {loading ? (
                <>
                  <CardSkeleton lines={2} />
                  <CardSkeleton lines={2} />
                  <CardSkeleton lines={2} />
                  <CardSkeleton lines={2} />
                </>
              ) : cards.map((c, idx) => (
                <button
                  key={c.label}
                  disabled={!c.clickable}
                  style={{ "--stagger-index": idx } as React.CSSProperties}
                  onClick={() => {
                    triggerHaptic(10);
                    if (c.clickable && c.key) setModal(c.key);
                  }}
                  className={`tanabrew-glass-card tanabrew-stagger-item tanabrew-press rounded-2xl border border-border p-4 text-center transition-all ${
                    c.clickable ? "cursor-pointer active:shadow-md hover:border-primary/40 select-none" : "cursor-default"
                  }`}
                >
                  <p className="text-2xl font-bold text-primary">{loading ? "..." : c.value}</p>
                  <p className="text-xs text-muted-foreground mt-1">{c.label}</p>
                </button>
              ))}
            </div>

            {/* Analitik & Performa Toko */}
            <div className="tanabrew-waterfall-3 tanabrew-dashboard-panel rounded-2xl border border-border bg-card p-5 shadow-sm space-y-5 order-5 lg:order-none">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h2 className="text-sm font-bold text-foreground">Analitik & Performa Toko</h2>
                  <p className="text-xs text-muted-foreground">Tren pendapatan 7 hari terakhir & peringkat produk terlaris</p>
                </div>
              </div>

              {loadingDashboard || loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-36 w-full rounded-xl" />
                  <div className="grid grid-cols-2 gap-2">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                </div>
              ) : !hasDashboardData ? (
                <p className="rounded-xl bg-muted px-3 py-4 text-center text-xs text-muted-foreground">Belum ada data transaksi yang dicatat.</p>
              ) : (
                <div className="tanabrew-handoff-reveal space-y-5">
                  {/* Grafik Tren Omzet 7 Hari */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-foreground flex items-center gap-1.5">
                        <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400" />
                        Tren Omzet 7 Hari Terakhir
                      </span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">
                        Rp {fmt(chartRevenueData.reduce((sum, day) => sum + day.omzet, 0))}
                      </span>
                    </div>

                    <div className="w-full rounded-xl bg-muted/30 p-2.5 border border-border/50" style={{ height: 210 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartRevenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <XAxis
                            dataKey="label"
                            tickLine={false}
                            axisLine={false}
                            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(val) => `${val >= 1000000 ? (val / 1000000).toFixed(1) + "M" : val >= 1000 ? (val / 1000).toFixed(0) + "k" : val}`}
                            tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "hsl(var(--card))",
                              borderColor: "hsl(var(--border))",
                              borderRadius: "0.75rem",
                              fontSize: "11px",
                              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                            }}
                            formatter={(val: number) => [`Rp ${fmt(val)}`, "Omzet"]}
                            labelFormatter={(lbl) => `Tanggal: ${lbl}`}
                          />
                          <Area
                            type="monotone"
                            dataKey="omzet"
                            stroke="#10b981"
                            strokeWidth={2.5}
                            fillOpacity={1}
                            fill="url(#revenueGradient)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Status Transaksi & Stok Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        setSummaryModal("lunas");
                      }}
                      className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-left hover:bg-emerald-500/15 transition-all"
                    >
                      <p className="text-[11px] text-muted-foreground">Invoice Lunas</p>
                      <p className="text-base font-bold text-emerald-700 dark:text-emerald-400">{dashboardStatus.lunas}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        setSummaryModal("belum_lunas");
                      }}
                      className="rounded-xl border border-destructive/20 bg-destructive/10 p-2.5 text-left hover:bg-destructive/15 transition-all"
                    >
                      <p className="text-[11px] text-muted-foreground">Belum Lunas</p>
                      <p className="text-base font-bold text-destructive">{dashboardStatus.belumLunas}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        setSummaryModal("stok_menipis");
                      }}
                      className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2.5 text-left hover:bg-amber-500/15 transition-all"
                    >
                      <p className="text-[11px] text-muted-foreground">Stok Menipis (&le; 5)</p>
                      <p className="text-base font-bold text-amber-700 dark:text-amber-400">{lowStockProducts.length}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        setSummaryModal("stok_habis");
                      }}
                      className="rounded-xl border border-destructive/20 bg-destructive/10 p-2.5 text-left hover:bg-destructive/15 transition-all"
                    >
                      <p className="text-[11px] text-muted-foreground">Stok Habis (0)</p>
                      <p className="text-base font-bold text-destructive">{emptyStockProducts.length}</p>
                    </button>
                  </div>

                  {/* 5 Produk Terlaris (Top 5 Best Seller) */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-foreground flex items-center gap-1.5">
                        <Award size={14} className="text-amber-500" />
                        Peringkat 5 Produk Terlaris
                      </span>
                      <span className="text-[10px] text-muted-foreground">Berdasarkan data penjualan</span>
                    </div>

                    {topBestSellers.length === 0 ? (
                      <p className="rounded-xl bg-muted/40 px-3 py-3 text-center text-xs text-muted-foreground">Belum ada riwayat penjualan produk.</p>
                    ) : (
                      <div className="space-y-2">
                        {topBestSellers.map((item, idx) => (
                          <button
                            key={item.name}
                            type="button"
                            onClick={() => {
                              triggerHaptic(10);
                              setSelectedBestSeller({ ...item, rank: idx + 1 });
                            }}
                            className="w-full text-left rounded-xl border border-border bg-card p-2.5 space-y-1.5 hover:border-primary/40 hover:bg-muted/40 transition-all active:scale-[0.98] cursor-pointer group shadow-xs select-none"
                          >
                            <div className="flex items-center justify-between text-xs gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`flex h-5 w-5 items-center justify-center rounded-md font-bold text-[10px] shrink-0 ${
                                  idx === 0 ? "bg-amber-500/20 text-amber-600 border border-amber-500/30" :
                                  idx === 1 ? "bg-slate-300/30 text-slate-700 dark:text-slate-300 border border-slate-300/40" :
                                  idx === 2 ? "bg-amber-700/20 text-amber-800 dark:text-amber-300 border border-amber-700/30" :
                                  "bg-muted text-muted-foreground"
                                }`}>
                                  #{idx + 1}
                                </span>
                                <span className="font-semibold text-foreground truncate group-hover:text-primary transition-colors">{item.name}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="font-bold text-primary text-xs">{item.count} pcs</span>
                                <ChevronRight size={13} className="text-muted-foreground opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                              </div>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary transition-all duration-500"
                                style={{ width: `${Math.min(100, Math.max(8, item.percentage))}%` }}
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tabel Stok */}
            <div className="tanabrew-waterfall-4 rounded-2xl border border-border overflow-hidden bg-card shadow-sm order-8 lg:order-none">
              <div className="bg-primary/10 px-4 py-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-primary">Tabel Stok Inventaris</h2>
                <button
                  type="button"
                  onClick={() => navigate("/update-stok")}
                  className="text-xs text-primary font-bold hover:underline"
                >
                  Kelola Stok →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-primary text-primary-foreground">
                      <th className="px-3 py-2 text-left font-medium">Nama Barang</th>
                      <th className="px-3 py-2 text-center font-medium">Jogja</th>
                      <th className="px-3 py-2 text-center font-medium">Lombok</th>
                      <th className="px-3 py-2 text-center font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      Array.from({ length: 4 }).map((_, index) => (
                        <tr key={index} className="border-t border-border">
                          <td className="px-3 py-3"><Skeleton className="h-4 w-28" /></td>
                          <td className="px-3 py-3"><Skeleton className="mx-auto h-4 w-8" /></td>
                          <td className="px-3 py-3"><Skeleton className="mx-auto h-4 w-8" /></td>
                          <td className="px-3 py-3"><Skeleton className="mx-auto h-4 w-8" /></td>
                        </tr>
                      ))
                    ) : products.length === 0 ? (
                      <tr><td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">Belum ada produk</td></tr>
                    ) : (
                      products.map((p) => (
                        <tr key={p.id} className={`border-t border-border ${stockState(p.total_stok || 0).rowClass}`}>
                          <td className="px-3 py-2">
                            <div className="flex flex-col gap-1">
                              <span>{p.nama_barang}</span>
                              {stockState(p.total_stok || 0).label && (
                                <span className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${stockState(p.total_stok || 0).labelClass}`}>
                                  {stockState(p.total_stok || 0).label}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center">{p.stok_jogja}</td>
                          <td className="px-3 py-2 text-center">{p.stok_lombok}</td>
                          <td className="px-3 py-2 text-center font-medium">{p.total_stok}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Side Widget Column (Desktop: 4 Cols) */}
          <div className="contents lg:block lg:col-span-4 lg:space-y-5">
            {/* Header Profil Pengguna */}
            <div 
              onClick={() => {
                triggerHaptic(10);
                setProfileModalOpen(true);
              }}
              className="tanabrew-waterfall-1 tanabrew-glass-card rounded-2xl border border-border/80 p-4 flex items-center justify-between gap-3 shadow-sm cursor-pointer hover:border-primary/40 active:scale-[0.99] transition-all order-1 lg:order-none"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-sm border border-primary/20 shrink-0 overflow-hidden">
                  {userProfile?.photo_url ? (
                    <img
                      src={userProfile.photo_url}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    displayName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{displayName}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">{roleLabel}</span>
                    {isAdmin && notificationStatus === "granted" && (
                      <>
                        <span className="text-muted-foreground/30">•</span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          Notif Aktif
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic(10);
                  navigate("/akun");
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/60 px-3 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
              >
                <UserIcon size={14} />
                Akun
              </button>
            </div>

            {/* Kapsul Ticker Aktivitas Terbaru (Ultra-Compact 1 Baris) */}
            {displayActivities.length > 0 && currentTickerActivity && (
              <div className="tanabrew-waterfall-2 rounded-xl border border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 px-3.5 py-2 transition-all flex items-center justify-between gap-2.5 shadow-sm order-2 lg:order-none">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    navigate("/riwayat?tab=aktivitas", { state: { tab: "aktivitas" } });
                  }}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left select-none cursor-pointer group"
                >
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>

                  <div 
                    key={`ticker-text-${tickerIndex}`}
                    className="min-w-0 flex-1 truncate text-xs animate-in fade-in slide-in-from-bottom-2 duration-300"
                  >
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 mr-1.5">
                      {actionLabel(currentTickerActivity.action)}:
                    </span>
                    <span className="text-foreground/90 font-medium truncate">
                      {currentTickerActivity.description || "Ada pembaruan data."}
                    </span>
                    <span className="text-muted-foreground/60 text-[10px] ml-1.5 hidden sm:inline">
                      • {currentTickerActivity.user_name || "User"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] group-hover:translate-x-0.5 transition-transform">
                    <span>Riwayat</span>
                    <ArrowRight size={12} />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    void handleDismissActivity(currentTickerActivity);
                  }}
                  className="relative z-20 rounded-lg p-1.5 text-muted-foreground/70 hover:text-foreground hover:bg-muted active:scale-90 transition-all shrink-0 cursor-pointer"
                  title="Tutup aktivitas ini"
                  aria-label="Tutup aktivitas"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {/* Shortcut Pesanan Website (utama untuk akses HP) */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                navigate("/pesanan-web");
              }}
              className="w-full rounded-2xl border border-primary/20 bg-primary/5 hover:bg-primary/10 px-4 py-3 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.98] order-3 lg:order-none"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Globe size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">
                    Pesanan Website
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {newWebOrdersCount > 0
                      ? `${newWebOrdersCount} pesanan baru menunggu konfirmasi`
                      : "Pantau order masuk dari website jualan"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {newWebOrdersCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">
                    {newWebOrdersCount}
                  </span>
                )}
                <ChevronRight size={16} className="text-primary" />
              </div>
            </button>

            {/* Ringkasan Cepat Hari Ini & Bulanan */}
            <div className="tanabrew-waterfall-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-2.5 order-4 lg:order-none">
              <div 
                onClick={() => {
                  triggerHaptic(10);
                  setOverviewModal("omzet");
                }}
                className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 p-3.5 space-y-1 shadow-sm cursor-pointer active:scale-95 transition-all select-none group"
              >
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <DollarSign size={14} className="shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider truncate">Omzet Hari Ini</span>
                    <span className="text-[9px] font-semibold text-emerald-600/80 dark:text-emerald-400/80 shrink-0">({new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date())})</span>
                  </div>
                  <ChevronRight size={14} className="opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <p className="text-sm sm:text-base font-bold text-foreground truncate">Rp {fmt(todayOverview.revenue)}</p>
              </div>

              <div 
                onClick={() => {
                  triggerHaptic(10);
                  setOverviewModal("transaksi");
                }}
                className="rounded-2xl border border-blue-500/20 bg-blue-500/5 hover:bg-blue-500/10 p-3.5 space-y-1 shadow-sm cursor-pointer active:scale-95 transition-all select-none group"
              >
                <div className="flex items-center justify-between text-blue-700 dark:text-blue-400">
                  <div className="flex items-center gap-1.5">
                    <TrendingUp size={14} />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Total Transaksi</span>
                  </div>
                  <ChevronRight size={14} className="opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="text-sm sm:text-base font-bold text-foreground">{todayOverview.count} Transaksi</p>
              </div>

              <div 
                onClick={() => {
                  triggerHaptic(10);
                  setOverviewModal("terjual");
                }}
                className="rounded-2xl border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 p-3.5 space-y-1 shadow-sm cursor-pointer active:scale-95 transition-all select-none group"
              >
                <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                  <div className="flex items-center gap-1.5">
                    <ShoppingBag size={14} />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Terjual Hari Ini</span>
                  </div>
                  <ChevronRight size={14} className="opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="text-sm sm:text-base font-bold text-foreground">{todayOverview.itemsSold} Pcs</p>
              </div>

              {/* Card 4: Total Produk Terjual Bulanan (dengan pemilih bulan) */}
              <div 
                onClick={() => {
                  triggerHaptic(10);
                  setOverviewModal("terjual_bulan");
                }}
                className="rounded-2xl border border-purple-500/20 bg-purple-500/5 hover:bg-purple-500/10 p-3.5 space-y-1 shadow-sm cursor-pointer active:scale-95 transition-all select-none group"
              >
                <div className="flex items-center justify-between text-purple-700 dark:text-purple-400">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <Package size={14} className="shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider truncate">Terjual Bulanan</span>
                  </div>
                  <ChevronRight size={14} className="opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <p className="text-sm sm:text-base font-bold text-foreground truncate">
                  {loadingMonthInvoices ? "..." : `${fmt(monthlyOverview.itemsSold)} Pcs`}
                </p>
                <div className="flex items-center justify-between gap-1 pt-0.5" onClick={(e) => e.stopPropagation()}>
                  {monthlyMode === "range" ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic(10);
                        setOverviewModal("terjual_bulan");
                      }}
                      className="text-[10px] font-semibold bg-purple-500/10 hover:bg-purple-500/20 text-purple-800 dark:text-purple-300 rounded-lg px-1.5 py-0.5 border border-purple-500/20 cursor-pointer truncate max-w-[125px] sm:max-w-none"
                      title={activeRangeInfo.label}
                    >
                      {activeRangeInfo.shortLabel}
                    </button>
                  ) : (
                    <select
                      value={selectedMonthKey}
                      onChange={(e) => {
                        e.stopPropagation();
                        triggerHaptic(10);
                        setSelectedMonthKey(e.target.value);
                      }}
                      className="text-[10px] font-semibold bg-purple-500/10 hover:bg-purple-500/20 text-purple-800 dark:text-purple-300 rounded-lg px-1.5 py-0.5 border border-purple-500/20 cursor-pointer focus:outline-none focus:ring-1 focus:ring-purple-500/40 max-w-[105px] sm:max-w-none truncate"
                      title="Pilih Bulan"
                    >
                      {availableMonths.map((m) => (
                        <option key={m.key} value={m.key} className="bg-card text-foreground">
                          {m.label} {m.isCurrent ? "(Bulan Ini)" : ""}
                        </option>
                      ))}
                    </select>
                  )}
                  <span className="text-[9px] text-muted-foreground font-medium shrink-0">
                    {monthlyOverview.count} Trx
                  </span>
                </div>
              </div>
            </div>

            {/* Desktop Notification Banner (Right Sidebar) */}
            {renderNotificationBanner(false)}

            {isOwner && showOwnerCommandMode && (
              <div className="tanabrew-card-enter rounded-2xl border border-amber-500/50 bg-amber-50/40 dark:bg-amber-950/10 p-5 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300 order-7 lg:order-none" style={{ animationDelay: "50ms" }}>
                <div className="flex items-center justify-between mb-4 border-b border-amber-500/20 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                      Mode Owner Aktif
                    </span>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setShowOwnerCommandMode(false)}
                    className="text-[11px] font-semibold text-amber-900 dark:text-amber-300 hover:underline"
                  >
                    Tutup
                  </button>
                </div>

                <div className="mb-4">
                  <h2 className="text-sm font-bold text-amber-900 dark:text-amber-300">Arahan Owner</h2>
                  <p className="text-xs text-amber-800 dark:text-amber-400 mt-0.5">
                    Kirim arahan penting langsung ke seluruh pengguna Tanabrew.
                  </p>
                </div>
                
                <form onSubmit={handleSendOwnerAnnouncement} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-amber-900 dark:text-amber-400 mb-1 block">Judul Notifikasi</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={announcementTitle}
                      onChange={(e) => setAnnouncementTitle(e.target.value)}
                      placeholder="Arahan Owner Tanabrew"
                      className="w-full rounded-lg border border-amber-500/30 bg-background/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>
                  
                  <div>
                    <label className="text-xs font-semibold text-amber-900 dark:text-amber-400 mb-1 block">Isi Pesan Notifikasi</label>
                    <textarea
                      required
                      maxLength={240}
                      rows={3}
                      value={announcementMessage}
                      onChange={(e) => setAnnouncementMessage(e.target.value)}
                      placeholder="Ketik pesan arahan di sini..."
                      className="w-full rounded-lg border border-amber-500/30 bg-background/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={announcementLoading || !announcementMessage.trim()}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    <Bell size={15} />
                    {announcementLoading ? "Mengirim..." : "Kirim Arahan Owner"}
                  </button>
                </form>
              </div>
            )}

            {isAdmin && (
              <div className="tanabrew-card-enter rounded-2xl border border-border bg-card p-4 shadow-sm order-6 lg:order-none" style={{ animationDelay: "70ms" }}>
                <h2 className="text-sm font-bold text-primary mb-3">Pengingat Admin</h2>

                {!hasAdminWarning ? (
                  <p className="text-sm text-muted-foreground">Semua aman untuk saat ini.</p>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="text-muted-foreground">Invoice belum dicetak</span>
                        <span className="font-bold text-primary">{invoiceReminderError ? "-" : unprintedInvoices.length}</span>
                      </div>
                      {invoiceReminderError ? (
                        <p className="mt-1 text-xs text-destructive">Gagal memuat invoice belum dicetak.</p>
                      ) : (
                        unprintedInvoices.slice(0, 3).map((invoice) => (
                          <div key={invoice.id} className="tanabrew-card-enter mt-2 rounded-lg bg-muted px-3 py-2 text-xs">
                            <p className="font-semibold text-foreground">{invoice.no_invoice || "-"}</p>
                            <p className="text-muted-foreground">Customer: {invoice.customer || "-"}</p>
                            <p className={invoice.status === "LUNAS" ? "text-primary" : "text-destructive"}>{invoice.status || "-"}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <div>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="text-muted-foreground">Stok menipis</span>
                        <span className="font-bold text-yellow-800">{lowStockProducts.length} barang</span>
                      </div>
                      {lowStockProducts.slice(0, 3).map((p) => (
                        <div key={p.id} className="tanabrew-card-enter mt-2 flex justify-between rounded-lg bg-yellow-100/70 px-3 py-2 text-xs">
                          <span className="font-semibold text-foreground">{p.nama_barang}</span>
                          <span className="font-bold text-yellow-800">{p.total_stok}</span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="text-muted-foreground">Stok habis</span>
                        <span className="font-bold text-destructive">{emptyStockProducts.length} barang</span>
                      </div>
                      {emptyStockProducts.slice(0, 3).map((p) => (
                        <div key={p.id} className="tanabrew-card-enter mt-2 flex justify-between rounded-lg bg-destructive/10 px-3 py-2 text-xs">
                          <span className="font-semibold text-foreground">{p.nama_barang}</span>
                          <span className="font-bold text-destructive">{p.total_stok}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

        {/* MODAL DETAIL PROFIL PENGGUNA */}
        {profileModalOpen && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-foreground/40 backdrop-blur-xs" onClick={() => setProfileModalOpen(false)}>
            <div 
              className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 pb-10 sm:pb-5 max-h-[85vh] overflow-y-auto tanabrew-card-enter animate-in fade-in slide-in-from-bottom-4 duration-300"
              style={{ paddingBottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 border-b border-border pb-2">
                <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                  <UserIcon size={18} />
                  Profil Pengguna
                </h3>
                <button onClick={() => setProfileModalOpen(false)} className="p-1 rounded-full hover:bg-muted" aria-label="Tutup">
                  <X size={20} />
                </button>
              </div>

              <div className="flex flex-col items-center text-center p-4 bg-muted/30 rounded-2xl border border-border mb-4">
                <div className="h-20 w-20 rounded-full border-2 border-primary/30 p-0.5 mb-3 overflow-hidden bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold shadow-sm">
                  {userProfile?.photo_url ? (
                    <img src={userProfile.photo_url} alt={displayName} className="h-full w-full object-cover rounded-full" />
                  ) : (
                    displayName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <h4 className="text-base font-bold text-foreground">{displayName}</h4>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase mt-1">
                  {roleLabel}
                </div>
                {currentUser?.email && (
                  <p className="text-xs text-muted-foreground mt-2">{currentUser.email}</p>
                )}
              </div>

              <div className="space-y-2 mb-4 text-xs">
                <div className="flex justify-between items-center p-3 rounded-xl bg-muted/40 border border-border">
                  <span className="text-muted-foreground font-medium">Status Notifikasi</span>
                  <span className={`font-bold px-2 py-0.5 rounded-full ${
                    notificationStatus === "granted" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-yellow-500/15 text-yellow-700"
                  }`}>
                    {notificationStatus === "granted" ? "✓ Aktif" : "Belum Aktif"}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl bg-muted/40 border border-border">
                  <span className="text-muted-foreground font-medium">ID Pengguna</span>
                  <span className="font-mono text-[11px] text-foreground/80 truncate max-w-[180px]">{currentUser?.uid || "-"}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalOpen(false);
                    navigate("/akun");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-primary-foreground py-2.5 px-3 text-xs font-bold hover:opacity-90 transition-opacity"
                >
                  <UserIcon size={14} />
                  Buka Akun
                </button>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="rounded-xl border border-border bg-muted py-2.5 px-3 text-xs font-bold text-muted-foreground hover:bg-muted/80 transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* MODAL RINCIAN HARI INI (OMZET / TRANSAKSI / TERJUAL) */}
        {overviewModal && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-foreground/40 backdrop-blur-xs" onClick={() => setOverviewModal(null)}>
            <div 
              className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 pb-10 sm:pb-5 max-h-[85vh] overflow-y-auto tanabrew-card-enter animate-in fade-in slide-in-from-bottom-4 duration-300"
              style={{ paddingBottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 border-b border-border pb-2">
                <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                  {overviewModal === "omzet" && <><DollarSign size={18} /> Rincian Omzet Hari Ini</>}
                  {overviewModal === "transaksi" && <><TrendingUp size={18} /> Daftar Transaksi Hari Ini</>}
                  {overviewModal === "terjual" && <><ShoppingBag size={18} /> Produk Terjual Hari Ini</>}
                  {overviewModal === "terjual_bulan" && <><Package size={18} /> Produk Terjual Bulanan</>}
                </h3>
                <button onClick={() => setOverviewModal(null)} className="p-1 rounded-full hover:bg-muted" aria-label="Tutup">
                  <X size={20} />
                </button>
              </div>

              {/* Konten Omzet */}
              {overviewModal === "omzet" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-center">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      Total Pendapatan Hari Ini ({formatDisplayDate(new Date())})
                    </p>
                    <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1">Rp {fmt(todayDetails.totalOmzet)}</p>
                    {todayDetails.totalOmzet === 0 && (
                      <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
                        Belum ada transaksi di tanggal ini. Seluruh omzet hari kemarin tersimpan rapi di Riwayat & Grafik Tren 7 Hari.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/15">
                      <p className="text-muted-foreground text-[11px]">Sudah Lunas ({todayDetails.lunasInvoices.length})</p>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 text-sm mt-0.5">Rp {fmt(todayDetails.omzetLunas)}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-destructive/5 border border-destructive/15">
                      <p className="text-muted-foreground text-[11px]">Belum Lunas ({todayDetails.belumLunasInvoices.length})</p>
                      <p className="font-bold text-destructive text-sm mt-0.5">Rp {fmt(todayDetails.omzetBelumLunas)}</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-muted/40 border border-border text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Transaksi</span>
                      <span className="font-bold text-foreground">{todayDetails.invoicesToday.length} Invoice</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Rata-rata per Transaksi</span>
                      <span className="font-bold text-foreground">Rp {fmt(Math.round(todayDetails.avgOmzet))}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setOverviewModal(null);
                      navigate("/riwayat?tab=invoice", { state: { tab: "invoice" } });
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-2.5 px-4 text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Lihat Semua Invoice di Riwayat</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}

              {/* Konten Transaksi */}
              {overviewModal === "transaksi" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-muted/50 p-3 rounded-xl border border-border text-xs">
                    <span className="text-muted-foreground">Total Invoice Hari Ini:</span>
                    <span className="font-bold text-foreground">{todayDetails.invoicesToday.length} Transaksi</span>
                  </div>

                  {todayDetails.invoicesToday.length === 0 ? (
                    <p className="text-center text-muted-foreground text-sm py-8">Belum ada transaksi hari ini.</p>
                  ) : (
                    <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
                      {todayDetails.invoicesToday.map((inv) => (
                        <div key={inv.id} className="p-3 rounded-xl border border-border bg-muted/20 text-xs space-y-1.5">
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-bold text-primary truncate max-w-[65%]">{inv.no_invoice || "-"}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              inv.status === "LUNAS" ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive"
                            }`}>
                              {inv.status || "-"}
                            </span>
                          </div>
                          <div className="flex justify-between text-muted-foreground">
                            <span className="truncate max-w-[60%]">Customer: <strong className="text-foreground">{inv.customer || "-"}</strong></span>
                            <span className="font-bold text-foreground">Rp {fmt(inv.total || 0)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setOverviewModal(null);
                      navigate("/riwayat?tab=invoice", { state: { tab: "invoice" } });
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-2.5 px-4 text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Buka Riwayat Transaksi</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}

              {/* Konten Terjual */}
              {overviewModal === "terjual" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-amber-500/10 p-3 rounded-xl border border-amber-500/20 text-xs">
                    <span className="text-amber-800 dark:text-amber-400 font-medium">Total Kuantitas Terjual:</span>
                    <span className="font-bold text-amber-900 dark:text-amber-300 text-sm">{todayOverview.itemsSold} Pcs</span>
                  </div>

                  {todayDetails.soldItemsList.length === 0 ? (
                    <p className="text-center text-muted-foreground text-sm py-8">Belum ada barang terjual hari ini.</p>
                  ) : (
                    <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
                      {todayDetails.soldItemsList.map((item, idx) => (
                        <div key={`${item.nama}-${idx}`} className="flex justify-between items-center p-3 rounded-xl border border-border bg-muted/20 text-xs">
                          <div className="min-w-0 flex-1 pr-2">
                            <p className="font-bold text-foreground truncate">{item.nama}</p>
                            <p className="text-[11px] text-muted-foreground">Total: Rp {fmt(item.total)}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <span className="inline-block font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                              {item.qty} pcs
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setOverviewModal(null);
                      navigate("/riwayat?tab=stok", { state: { tab: "stok" } });
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-2.5 px-4 text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Cek Mutasi Stok di Riwayat</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}

              {/* Konten Terjual Bulanan */}
              {overviewModal === "terjual_bulan" && (() => {
                const totalDivQty = monthlyDetails.roasteryQty + monthlyDetails.warehouseQty;
                const roasteryPct = totalDivQty > 0 ? Math.round((monthlyDetails.roasteryQty / totalDivQty) * 100) : 0;
                const warehousePct = totalDivQty > 0 ? 100 - roasteryPct : 0;
                const displayRevenue = monthlyDivision === "Semua" ? monthlyOverview.revenue : monthlyDetails.filteredTotal;

                return (
                  <div className="space-y-4">
                    {/* Sub-info periode & divisi aktif */}
                    <p className="text-xs text-muted-foreground -mt-2">
                      {activeRangeInfo.label}
                      {monthlyDivision !== "Semua" ? ` · ${monthlyDivision}` : ""}
                    </p>

                    {/* Kontrol Mode & Periode (flat, tanpa kotak bertumpuk) */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <PillTabs
                          size="sm"
                          value={monthlyMode}
                          onChange={(val) => {
                            triggerHaptic(10);
                            setMonthlyMode(val as "single" | "range");
                          }}
                          options={[
                            { value: "single", label: "Per Bulan" },
                            { value: "range", label: "Rentang" },
                          ]}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(10);
                            setMonthlyMode("range");
                            setRangeStartKey("2026-01");
                            setRangeEndKey(currentMonthKey);
                          }}
                          className="min-h-[40px] px-2.5 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                          Jan 2026 - Sekarang
                        </button>
                      </div>

                      {monthlyMode === "single" ? (
                        <div className="flex items-center gap-2.5">
                          <label className="text-xs text-muted-foreground shrink-0">Periode</label>
                          <select
                            value={selectedMonthKey}
                            onChange={(e) => {
                              triggerHaptic(10);
                              setSelectedMonthKey(e.target.value);
                            }}
                            className="flex-1 min-h-[44px] rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                          >
                            {availableMonths.map((m) => (
                              <option key={m.key} value={m.key}>
                                {m.label} {m.isCurrent ? "(Bulan Ini)" : ""}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="text-[11px] text-muted-foreground">Dari bulan</label>
                            <select
                              value={rangeStartKey}
                              onChange={(e) => {
                                triggerHaptic(10);
                                setRangeStartKey(e.target.value);
                              }}
                              className="w-full min-h-[44px] rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                            >
                              {[...availableMonths].reverse().map((m) => (
                                <option key={m.key} value={m.key}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] text-muted-foreground">Sampai bulan</label>
                            <select
                              value={rangeEndKey}
                              onChange={(e) => {
                                triggerHaptic(10);
                                setRangeEndKey(e.target.value);
                              }}
                              className="w-full min-h-[44px] rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                            >
                              {availableMonths.map((m) => (
                                <option key={m.key} value={m.key}>
                                  {m.label} {m.isCurrent ? "(Sekarang)" : ""}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Ringkasan Utama (hairline top/bottom, tabular-nums, palet hijau Tanabrew) */}
                    <div className="py-4 border-y border-border space-y-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <div>
                          <p className="text-xs text-muted-foreground">Total terjual</p>
                          <p className="text-3xl font-bold tracking-tight tabular-nums text-foreground mt-0.5">
                            {loadingMonthInvoices ? "..." : fmt(monthlyDetails.filteredQty)}
                            <span className="text-sm font-medium text-muted-foreground ml-1.5">Pcs</span>
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-xs text-muted-foreground">Omzet</p>
                          <p className="text-base font-bold text-primary mt-0.5">
                            {loadingMonthInvoices ? "..." : `Rp ${fmt(displayRevenue)}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {monthlyDetails.filteredInvoiceCount} transaksi
                          </p>
                        </div>
                      </div>

                      {monthlyDivision === "Semua" && !loadingMonthInvoices && totalDivQty > 0 && (
                        <div className="space-y-1.5">
                          <div className="h-1.5 w-full rounded-full bg-border/80 overflow-hidden flex">
                            <div
                              style={{ width: `${roasteryPct}%` }}
                              className="h-full bg-primary transition-[width] duration-300"
                            />
                            <div
                              style={{ width: `${warehousePct}%` }}
                              className="h-full bg-primary/35 transition-[width] duration-300"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
                            <span>
                              <strong className="text-foreground font-semibold">Roastery</strong> {fmt(monthlyDetails.roasteryQty)} Pcs (Rp {fmt(monthlyDetails.roasteryTotal)})
                            </span>
                            <span>
                              <strong className="text-foreground font-semibold">Warehouse</strong> {fmt(monthlyDetails.warehouseQty)} Pcs (Rp {fmt(monthlyDetails.warehouseTotal)})
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Tab Garis Bawah Divisi: Semua / Roastery / Warehouse */}
                    <div className="flex items-center gap-5 border-b border-border text-xs">
                      {(["Semua", "Roastery", "Warehouse"] as const).map((divKey) => {
                        const active = monthlyDivision === divKey;
                        return (
                          <button
                            key={divKey}
                            type="button"
                            data-no-press
                            onClick={() => {
                              triggerHaptic(10);
                              setMonthlyDivision(divKey);
                            }}
                            className={`min-h-[40px] pb-2 border-b-2 -mb-px transition-colors cursor-pointer ${
                              active
                                ? "font-semibold text-primary border-primary"
                                : "font-medium text-muted-foreground border-transparent hover:text-foreground"
                            }`}
                          >
                            {divKey}
                          </button>
                        );
                      })}
                    </div>

                    {/* Daftar Produk ala Ledger (hairline divider, tanpa kartu bertumpuk / pil) */}
                    {loadingMonthInvoices ? (
                      <div className="space-y-2 py-2">
                        <Skeleton className="h-12 w-full rounded-lg" />
                        <Skeleton className="h-12 w-full rounded-lg" />
                        <Skeleton className="h-12 w-full rounded-lg" />
                      </div>
                    ) : monthlyDetails.soldItemsList.length === 0 ? (
                      <div className="text-center py-8">
                        <Package size={24} className="mx-auto text-muted-foreground/50 mb-2" />
                        <p className="text-sm font-semibold text-foreground">Belum ada produk terjual</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Tidak ada transaksi {monthlyDivision !== "Semua" ? `${monthlyDivision} ` : ""}pada {activeRangeInfo.label}.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-[40vh] overflow-y-auto pr-1 divide-y divide-border">
                        {monthlyDetails.soldItemsList.map((item, idx) => (
                          <div key={`${item.nama}-${idx}`} className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-foreground truncate">{item.nama}</p>
                              <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                                {item.divisi} · Rp {fmt(item.total)}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-bold tabular-nums text-foreground">
                              {fmt(item.qty)} Pcs
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Tombol Aksi (1 primary solid hijau Tanabrew + 1 secondary netral, min 44px) */}
                    <div className="grid grid-cols-2 gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={printingMonthlyReport || monthlyDetails.soldItemsList.length === 0}
                        onClick={handlePrintMonthlyProductsReport}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-3 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Printer size={14} />
                        <span>{printingMonthlyReport ? "Menyiapkan..." : "Cetak PDF"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOverviewModal(null);
                          navigate("/riwayat?tab=invoice", { state: { tab: "invoice" } });
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-border bg-card hover:bg-muted/60 text-foreground px-3 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Buka Riwayat
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

        {/* MODAL RINCIAN STOK INVENTARIS */}
        {modal && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-foreground/40 backdrop-blur-xs" onClick={() => setModal(null)}>
            <div 
              className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 pb-12 sm:pb-5 max-h-[75vh] overflow-y-auto tanabrew-card-enter animate-in fade-in slide-in-from-bottom-4 duration-300" 
              style={{ paddingBottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 border-b border-border pb-2">
                <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                  <Package size={18} />
                  {modal === "total_produk" && `Total Produk (${totalProduk})`}
                  {modal === "total_stok" && `Total Semua Stok (${totalStok} Pcs)`}
                  {modal === "jogja" && `Stok Cabang Jogja (${stokJogja} Pcs)`}
                  {modal === "lombok" && `Stok Cabang Lombok (${stokLombok} Pcs)`}
                </h3>
                <button onClick={() => setModal(null)} className="p-1 rounded-full hover:bg-muted" aria-label="Tutup">
                  <X size={20} />
                </button>
              </div>
              <div className="space-y-2">
                {products.map((p) => (
                  <div key={p.id} className="flex justify-between items-center px-3 py-2.5 rounded-xl bg-muted/40 border border-border">
                    <div className="min-w-0 flex-1 pr-2">
                      <span className="text-xs font-bold text-foreground block truncate">{p.nama_barang}</span>
                      <span className="text-[10px] text-muted-foreground">Harga: Rp {fmt(p.harga || 0)}</span>
                    </div>
                    <span className="text-xs font-bold text-primary shrink-0 bg-primary/10 px-2.5 py-1 rounded-lg">
                      {modal === "total_produk" && `Rp ${fmt(p.harga || 0)}`}
                      {modal === "total_stok" && `${p.total_stok || 0} Pcs`}
                      {modal === "jogja" && `${p.stok_jogja || 0} Pcs`}
                      {modal === "lombok" && `${p.stok_lombok || 0} Pcs`}
                    </span>
                  </div>
                ))}
                {products.length === 0 && (
                  <p className="text-center text-muted-foreground text-sm py-4">Belum ada data produk.</p>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

        {summaryModal && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-foreground/40 backdrop-blur-xs" onClick={() => setSummaryModal(null)}>
            <div 
              className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 pb-12 sm:pb-5 max-h-[80vh] overflow-y-auto tanabrew-card-enter animate-in fade-in slide-in-from-bottom-4 duration-300" 
              style={{ paddingBottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 border-b border-border pb-2">
                <h3 className="text-lg font-bold text-primary">
                  {summaryModal === "lunas" && "Invoice Lunas"}
                  {summaryModal === "belum_lunas" && "Invoice Belum Lunas"}
                  {summaryModal === "stok_aman" && "Stok Aman"}
                  {summaryModal === "stok_menipis" && "Stok Menipis"}
                  {summaryModal === "stok_habis" && "Stok Habis"}
                </h3>
                <button onClick={() => setSummaryModal(null)} className="p-1 rounded-full hover:bg-muted" aria-label="Tutup modal">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-3">
                {/* Render Invoices */}
                {(summaryModal === "lunas" || summaryModal === "belum_lunas") && (() => {
                  const filtered = summaryModal === "lunas"
                    ? dashboardInvoices.filter((inv) => inv.status === "LUNAS")
                    : dashboardInvoices.filter((inv) => inv.status === "BELUM LUNAS");

                  if (filtered.length === 0) {
                    return (
                      <p className="text-center text-muted-foreground text-sm py-6">
                        {summaryModal === "lunas" ? "Belum ada invoice lunas." : "Belum ada invoice belum lunas."}
                      </p>
                    );
                  }

                  return filtered.map((invoice) => (
                    <div key={invoice.id} className="rounded-xl border border-border p-3 space-y-2 bg-muted/30 text-left">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-bold text-primary text-xs truncate max-w-[70%]">{invoice.no_invoice || "-"}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          invoice.status === "LUNAS" ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive"
                        }`}>
                          {invoice.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                        <p><span className="font-medium text-foreground">Customer:</span> {invoice.customer || "-"}</p>
                        <p className="text-right"><span className="font-medium text-foreground">Total:</span> Rp {fmt(invoice.total || 0)}</p>
                        <p><span className="font-medium text-foreground">Tanggal:</span> {formatInvoiceDate(invoice)}</p>
                        <p className="text-right truncate"><span className="font-medium text-foreground">Pembuat:</span> {invoice.dibuat_oleh || "-"}</p>
                      </div>
                      <div className="flex justify-end pt-1 border-t border-border/40">
                        <button
                          type="button"
                          onClick={() => {
                            setSummaryModal(null);
                            navigate("/riwayat");
                          }}
                          className="text-[10px] font-bold text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          Lihat di Riwayat
                        </button>
                      </div>
                    </div>
                  ));
                })()}

                {/* Render Products */}
                {(summaryModal === "stok_aman" || summaryModal === "stok_menipis" || summaryModal === "stok_habis") && (() => {
                  const filtered = summaryModal === "stok_aman"
                    ? safeStockProducts
                    : summaryModal === "stok_menipis"
                      ? lowStockProducts
                      : emptyStockProducts;

                  if (filtered.length === 0) {
                    return (
                      <p className="text-center text-muted-foreground text-sm py-6">
                        {summaryModal === "stok_aman" && "Semua stok masih aman."}
                        {summaryModal === "stok_menipis" && "Tidak ada produk dengan stok menipis."}
                        {summaryModal === "stok_habis" && "Tidak ada produk dengan stok habis."}
                      </p>
                    );
                  }

                  return filtered.map((product) => (
                    <div key={product.id} className="rounded-xl border border-border p-3 space-y-2 bg-muted/30 text-left">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-bold text-foreground text-sm">{product.nama_barang}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          summaryModal === "stok_aman"
                            ? "bg-primary/15 text-primary"
                            : summaryModal === "stok_menipis"
                              ? "bg-yellow-200/80 text-yellow-800"
                              : "bg-destructive/15 text-destructive"
                        }`}>
                          {summaryModal === "stok_aman" && "Aman"}
                          {summaryModal === "stok_menipis" && "Menipis"}
                          {summaryModal === "stok_habis" && "Habis"}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                        <div className="rounded bg-muted py-1.5">
                          <p className="text-[10px] text-muted-foreground">Jogja</p>
                          <p className="font-bold text-foreground">{product.stok_jogja}</p>
                        </div>
                        <div className="rounded bg-muted py-1.5">
                          <p className="text-[10px] text-muted-foreground">Lombok</p>
                          <p className="font-bold text-foreground">{product.stok_lombok}</p>
                        </div>
                        <div className="rounded bg-primary/10 py-1.5">
                          <p className="text-[10px] text-primary">Total</p>
                          <p className="font-bold text-primary">{product.total_stok}</p>
                        </div>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* MODAL DETAIL TOP BEST SELLER */}
        {selectedBestSeller && typeof document !== "undefined" && createPortal((() => {
          const matchedProduct = products.find((p) => p.nama_barang.toLowerCase() === selectedBestSeller.name.toLowerCase());
          return (
            <div
              className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in"
              onClick={() => setSelectedBestSeller(null)}
            >
              <div
                className="bg-card w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-border shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200 text-foreground"
                style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header Modal */}
                <div className="flex items-center justify-between border-b border-border/80 pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-xl font-black text-xs shrink-0 ${
                      selectedBestSeller.rank === 1 ? "bg-amber-500/20 text-amber-600 border border-amber-500/30" :
                      selectedBestSeller.rank === 2 ? "bg-slate-300/30 text-slate-700 dark:text-slate-300 border border-slate-300/40" :
                      selectedBestSeller.rank === 3 ? "bg-amber-700/20 text-amber-800 dark:text-amber-300 border border-amber-700/30" :
                      "bg-muted text-muted-foreground border border-border"
                    }`}>
                      #{selectedBestSeller.rank}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-foreground truncate max-w-[200px]">
                        {selectedBestSeller.name}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">Peringkat #{selectedBestSeller.rank} Terlaris</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBestSeller(null)}
                    className="p-1 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Performance Stats Cards */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-primary/20 bg-primary/10 p-3 space-y-0.5">
                    <p className="text-[11px] font-semibold text-primary">Total Terjual</p>
                    <p className="text-xl font-extrabold text-foreground">{selectedBestSeller.count} <span className="text-xs font-medium text-muted-foreground">pcs</span></p>
                  </div>
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 space-y-0.5">
                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Porsi Penjualan</p>
                    <p className="text-xl font-extrabold text-foreground">{selectedBestSeller.percentage.toFixed(1)}%</p>
                  </div>
                </div>

                {/* Stock & Revenue Information */}
                <div className="rounded-2xl border border-border bg-muted/30 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-bold text-foreground">
                    <span>Status Stok Inventaris</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      (matchedProduct?.total_stok || 0) <= 0
                        ? "bg-destructive/15 text-destructive"
                        : (matchedProduct?.total_stok || 0) <= 5
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    }`}>
                      {(matchedProduct?.total_stok || 0) <= 0 ? "Stok Habis" : (matchedProduct?.total_stok || 0) <= 5 ? "Stok Menipis" : "Stok Aman"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    <div className="rounded-lg bg-card border border-border p-2">
                      <p className="text-[10px] text-muted-foreground">Gudang Jogja</p>
                      <p className="text-sm font-bold text-foreground">{matchedProduct?.stok_jogja ?? "-"}</p>
                    </div>
                    <div className="rounded-lg bg-card border border-border p-2">
                      <p className="text-[10px] text-muted-foreground">Gudang Lombok</p>
                      <p className="text-sm font-bold text-foreground">{matchedProduct?.stok_lombok ?? "-"}</p>
                    </div>
                    <div className="rounded-lg bg-primary/10 border border-primary/20 p-2">
                      <p className="text-[10px] text-primary font-semibold">Total Stok</p>
                      <p className="text-sm font-black text-primary">{matchedProduct?.total_stok ?? "-"}</p>
                    </div>
                  </div>

                  {matchedProduct?.harga ? (
                    <div className="border-t border-border/60 pt-2 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Harga Satuan:</span>
                      <span className="font-bold text-foreground">Rp {fmt(matchedProduct.harga)}</span>
                    </div>
                  ) : null}

                  {matchedProduct?.harga ? (
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-muted-foreground">Total Omzet Produk:</span>
                      <span className="font-black text-primary font-mono text-sm">
                        Rp {fmt(matchedProduct.harga * selectedBestSeller.count)}
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBestSeller(null);
                      navigate("/cetak-invoice");
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground py-2.5 px-3 text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Buat Invoice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBestSeller(null);
                      navigate("/update-stok");
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card hover:bg-muted py-2.5 px-3 text-xs font-bold text-foreground transition-all active:scale-95 cursor-pointer"
                  >
                    <Package size={14} />
                    <span>Cek Stok</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })(), document.body)}

        {/* MODAL PANDUAN IZIN NOTIFIKASI */}
        {showNotificationHelpModal && typeof document !== "undefined" && createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
            onClick={() => setShowNotificationHelpModal(false)}
          >
            <div
              className="bg-card w-full max-w-md rounded-2xl border border-border p-5 sm:p-6 shadow-xl tanabrew-card-enter space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold">
                    <Bell size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      {notificationStatus === "denied"
                        ? "Buka Blokir Izin Notifikasi"
                        : notificationStatus === "unsupported"
                        ? "Panduan Web Push iOS"
                        : "Panduan Izin Notifikasi"}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">Ikuti petunjuk di bawah untuk mengaktifkan</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotificationHelpModal(false)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {notificationStatus === "denied" ? (
                <div className="space-y-3 text-xs text-foreground/90">
                  <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-destructive space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      Izin Diblokir oleh Browser
                    </p>
                    <p className="text-[11px] text-destructive/90 leading-relaxed">
                      Browser Anda saat ini memblokir notifikasi untuk situs Tanabrew.
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <p className="font-bold text-foreground">Cara Mengaktifkan di HP:</p>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">1</span>
                      <p className="leading-snug">Ketuk ikon <b>Gembok / Setelan Situs</b> (🔒) di address bar browser Anda (di samping tautan URL).</p>
                    </div>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">2</span>
                      <p className="leading-snug">Pilih menu <b>Izin Situs (Permissions)</b>.</p>
                    </div>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">3</span>
                      <p className="leading-snug">Cari <b>Notifikasi</b> dan ubah pilihannya menjadi <b>Izinkan (Allow)</b>.</p>
                    </div>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">4</span>
                      <p className="leading-snug">Kembali ke halaman ini lalu ketuk tombol <b>Muat Ulang Halaman</b> di bawah.</p>
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={handleSafeRefresh}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-primary-foreground py-2.5 text-xs font-bold shadow-sm hover:bg-primary/90 transition-all cursor-pointer active:scale-95"
                    >
                      Muat Ulang Halaman (Refresh)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNotificationHelpModal(false)}
                      className="rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-bold text-muted-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-foreground/90">
                  <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-blue-700 dark:text-blue-400 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <Sparkles size={14} />
                      Pasang Tanabrew ke Home Screen
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      Pada perangkat iPhone / iPad (iOS 16.4+), Apple mewajibkan aplikasi web dipasang ke Home Screen agar push notifikasi dapat bekerja.
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <p className="font-bold text-foreground">Langkah Pemasangan di iPhone:</p>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">1</span>
                      <p className="leading-snug">Buka situs Tanabrew menggunakan browser <b>Safari</b>.</p>
                    </div>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">2</span>
                      <p className="leading-snug">Ketuk tombol <b>Bagikan (Share)</b> — ikon kotak dengan tanda panah ke atas di bilah bawah Safari.</p>
                    </div>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">3</span>
                      <p className="leading-snug">Gulir ke bawah dan ketuk <b>"Tambahkan ke Layar Utama" (Add to Home Screen)</b>.</p>
                    </div>
                    <div className="flex gap-2.5 items-start">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[10px]">4</span>
                      <p className="leading-snug">Buka aplikasi Tanabrew dari ikon Layar Utama HP Anda, lalu login dan aktifkan notifikasi.</p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setShowNotificationHelpModal(false)}
                      className="w-full inline-flex items-center justify-center rounded-xl bg-primary text-primary-foreground py-2.5 text-xs font-bold shadow-sm hover:bg-primary/90 transition-all cursor-pointer active:scale-95"
                    >
                      Saya Mengerti
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

        {/* MODAL PENGATURAN PRICE LIST RAHASIA (5-TAP LOGO) */}
        <PriceListManagerModal
          open={showPriceListModal}
          onOpenChange={setShowPriceListModal}
        />
      </>
    );
  };

export default Beranda;
