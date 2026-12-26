import { lazy, Suspense, useState, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";
import ProtectedRoute from "@/components/ProtectedRoute";
import { logoutOneSignalUser, syncOneSignalUserIdentity } from "@/lib/onesignal";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { AppUpdateAnnouncementModal } from "@/components/AppUpdateAnnouncementModal";
import { AutoUpdateBanner } from "@/components/AutoUpdateBanner";
import { DesktopSidebar } from "@/components/DesktopSidebar";
import WebOrderLiveNotifier from "@/components/WebOrderLiveNotifier";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { initTheme } from "@/lib/themeUtils";
import { isActiveTeamRole } from "@/lib/roleUtils";
import { Analytics } from "@vercel/analytics/react";

import Beranda from "@/pages/Beranda";

// Helper lazy import dengan retry 1x agar chunk PWA tidak nyangkut lama saat jaringan tersendat
function lazyWithRetry<T extends { default: React.ComponentType<any> }>(
  importer: () => Promise<T>,
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return await importer();
    }
  });
}

const loadUpdateStok = () => import("@/pages/UpdateStok");
const loadCetakInvoice = () => import("@/pages/CetakInvoice");
const loadRiwayat = () => import("@/pages/Riwayat");
const loadTools = () => import("@/pages/Tools");

const UpdateStok = lazyWithRetry(loadUpdateStok);
const CetakInvoice = lazyWithRetry(loadCetakInvoice);
const Riwayat = lazyWithRetry(loadRiwayat);
const Login = lazyWithRetry(() => import("@/pages/Login"));
const Register = lazyWithRetry(() => import("@/pages/Register"));
const NotFound = lazyWithRetry(() => import("@/pages/NotFound"));
const Akun = lazyWithRetry(() => import("@/pages/Akun"));
const GodMode = lazyWithRetry(() => import("@/pages/GodMode"));
const Obrolan = lazyWithRetry(() => import("@/pages/Obrolan"));
const PesananWeb = lazyWithRetry(() => import("@/pages/PesananWeb"));
const PriceListPublic = lazyWithRetry(() => import("@/pages/PriceListPublic"));
const Tools = lazyWithRetry(loadTools);
const ContentPlanner = lazyWithRetry(() => import("@/pages/ContentPlanner"));
const PriceListManagerModal = lazyWithRetry(() => import("@/components/PriceListManagerModal"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="flex min-h-[55vh] w-full items-center justify-center px-4">
    <div className="flex flex-col items-center gap-2.5 text-center">
      <div
        aria-hidden="true"
        className="h-7 w-7 animate-spin rounded-full border-2 border-primary/25 border-t-primary"
      />
      <p className="text-xs font-medium text-muted-foreground">Memuat halaman...</p>
    </div>
  </div>
);

const ProtectedPage = ({ children }: { children: ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);

const AppRoutes = () => {
  const { currentUser, userProfile, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const previousOneSignalUid = useRef<string | null>(null);
  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";
  const isPublicMenu = location.pathname === "/pricelist" || location.pathname === "/menu";
  const isContentPlanner = location.pathname === "/content-planner";
  const isActiveAccount = Boolean(currentUser) && isActiveTeamRole(userProfile?.role, currentUser?.email);
  const showNav = isActiveAccount && !loading && !isAuthPage && !isPublicMenu && !isContentPlanner;
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return typeof window !== "undefined" && localStorage.getItem("tanabrew_sidebar_collapsed") === "true";
  });

  useEffect(() => {
    initTheme();
  }, []);

  // Prefetch ringan rute harian setelah halaman utama tenang agar perpindahan tab di PWA instan
  useEffect(() => {
    if (!isActiveAccount || loading) return;
    const runPrefetch = () => {
      void loadUpdateStok().catch(() => {});
      void loadCetakInvoice().catch(() => {});
      void loadRiwayat().catch(() => {});
      void loadTools().catch(() => {});
    };
    const timer = window.setTimeout(runPrefetch, 1200);
    return () => window.clearTimeout(timer);
  }, [isActiveAccount, loading]);

  // Tangkap callback OAuth TikTok pada root URL (/?code=...&state=tanabrew_tiktok_auth)
  useEffect(() => {
    if (location.pathname !== "/" || !location.search) return;
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (code && state === "tanabrew_tiktok_auth") {
      navigate(`/content-planner?tiktok_code=${encodeURIComponent(code)}`, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    const handleSidebarChange = (e: CustomEvent<{ collapsed: boolean }>) => {
      setSidebarCollapsed(e.detail.collapsed);
    };
    window.addEventListener("tanabrew:sidebar-state-change" as any, handleSidebarChange);
    return () => window.removeEventListener("tanabrew:sidebar-state-change" as any, handleSidebarChange);
  }, []);

  // Global PriceList Modal state: listens to 5-tap logo event from ANY page
  const [showPriceListModal, setShowPriceListModal] = useState(false);
  useEffect(() => {
    const handleOpenPricelist = () => setShowPriceListModal(true);
    window.addEventListener("tanabrew:open-pricelist-modal", handleOpenPricelist);
    return () => window.removeEventListener("tanabrew:open-pricelist-modal", handleOpenPricelist);
  }, []);

  useEffect(() => {
    if (loading) return;

    if (currentUser && userProfile && isActiveTeamRole(userProfile.role, currentUser.email)) {
      previousOneSignalUid.current = currentUser.uid;
      void syncOneSignalUserIdentity({
        uid: currentUser.uid,
        name: userProfile.name || currentUser.displayName || currentUser.email || "",
        email: userProfile.email || currentUser.email || "",
        role: userProfile.role,
      }).catch((error) => {
        console.warn("Gagal menyinkronkan identitas user OneSignal", error);
      });
      return;
    }

    if (!currentUser && previousOneSignalUid.current) {
      previousOneSignalUid.current = null;
      void logoutOneSignalUser().catch((error) => {
        console.warn("Gagal logout OneSignal", error);
      });
    }
  }, [
    currentUser,
    currentUser?.displayName,
    currentUser?.email,
    loading,
    userProfile?.email,
    userProfile?.name,
    userProfile?.role,
  ]);

  return (
    <>
      <ImpersonationBanner />
      {showNav && <DesktopSidebar />}
      {showNav && (
        <div className="hidden lg:block fixed top-3 right-3 z-40">
          <ThemeToggleButton />
        </div>
      )}
      <div className={`min-h-screen transition-[padding] duration-300 ${showNav ? (sidebarCollapsed ? "lg:pl-20" : "lg:pl-64") : ""}`}>
        <div key={location.pathname} className="tanabrew-route-enter">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/pricelist" element={<PriceListPublic />} />
              <Route path="/menu" element={<PriceListPublic />} />
              <Route path="/" element={<ProtectedPage><Beranda /></ProtectedPage>} />
              <Route path="/update-stok" element={<ProtectedPage><UpdateStok /></ProtectedPage>} />
              <Route path="/cetak-invoice" element={<ProtectedPage><CetakInvoice /></ProtectedPage>} />
              <Route path="/riwayat" element={<ProtectedPage><Riwayat /></ProtectedPage>} />
              <Route path="/pesanan-web" element={<ProtectedPage><PesananWeb /></ProtectedPage>} />
              <Route path="/obrolan" element={<ProtectedPage><Obrolan /></ProtectedPage>} />
              <Route path="/tools" element={<ProtectedPage><Tools /></ProtectedPage>} />
              <Route path="/content-planner" element={<ProtectedPage><ContentPlanner /></ProtectedPage>} />
              <Route path="/akun" element={<ProtectedPage><Akun /></ProtectedPage>} />
              <Route path="/dev" element={<ProtectedPage><GodMode /></ProtectedPage>} />
              <Route path="/god-mode" element={<Navigate to="/dev" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </div>
      </div>
      {showNav && <BottomNav />}
      {!isPublicMenu && isActiveAccount && <PWAInstallPrompt />}
      {!isPublicMenu && isActiveAccount && <AppUpdateAnnouncementModal />}
      {!isPublicMenu && isActiveAccount && <AutoUpdateBanner />}
      {!isPublicMenu && isActiveAccount && <WebOrderLiveNotifier />}
      {/* Global Price List Modal: triggered by 5-tap logo on any page/device */}
      {showPriceListModal && (
        <Suspense fallback={null}>
          <PriceListManagerModal open={showPriceListModal} onOpenChange={setShowPriceListModal} />
        </Suspense>
      )}
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <ErrorBoundary>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ErrorBoundary>
      <Analytics />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

