import { useNavigate } from "react-router-dom";
import { ArrowLeft, MessageSquareOff, ShieldCheck } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

/**
 * Halaman Obrolan Tim — Dinonaktifkan sementara (0 Firestore reads / 0 polling).
 * Rute /obrolan tetap dapat dibuka dengan aman tanpa memuat data chat.
 */
const Obrolan = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background px-4 pt-6 pb-28 lg:py-10 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted border border-border text-muted-foreground">
          <MessageSquareOff size={26} strokeWidth={2} aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] font-semibold text-muted-foreground">
            <ShieldCheck size={12} aria-hidden="true" />
            <span>Mode Hemat Kuota & Keamanan</span>
          </span>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Obrolan Tim Dinonaktifkan Sementara
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Fitur obrolan internal sementara dimatikan agar penggunaan database tetap hemat dan keamanan sistem terjaga. Untuk koordinasi harian, silakan gunakan grup WhatsApp tim.
          </p>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              navigate("/");
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Obrolan;
