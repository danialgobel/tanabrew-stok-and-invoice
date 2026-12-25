import { useEffect } from "react";
import { createPortal } from "react-dom";
import { triggerHaptic } from "@/lib/haptics";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { HoldToConfirmButton } from "@/components/motion/HoldToConfirmButton";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  requireHold?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  danger = false,
  requireHold = false,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) => {
  useEffect(() => {
    if (!open || loading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggerHaptic(10);
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const content = (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 transition-opacity duration-200 animate-in fade-in"
      onClick={() => {
        if (!loading) {
          triggerHaptic(10);
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4 animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Grab handle for mobile */}
        <div className="flex justify-center sm:hidden pb-1" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
              danger
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-primary/30 bg-primary/10 text-primary"
            }`}
            aria-hidden="true"
          >
            {danger ? <AlertTriangle size={20} /> : <AlertCircle size={20} />}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 id="confirm-dialog-title" className="text-base font-bold text-foreground leading-snug">
              {title}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              onCancel();
            }}
            disabled={loading}
            className="tanabrew-press min-h-[44px] rounded-xl border border-border bg-muted/60 py-3 text-xs font-bold text-foreground hover:bg-muted transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          {requireHold ? (
            <HoldToConfirmButton
              onConfirm={() => {
                triggerHaptic(25);
                onConfirm();
              }}
              disabled={loading}
              label={loading ? "Memproses..." : `Tahan: ${confirmLabel}`}
              holdingLabel="Tahan..."
              confirmedLabel="Terhapus"
              className="min-h-[44px] rounded-xl py-3 text-xs font-bold"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(danger ? 25 : 15);
                onConfirm();
              }}
              disabled={loading}
              className={`tanabrew-press min-h-[44px] rounded-xl py-3 text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer ${
                danger
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {loading ? "Memproses..." : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
};

export default ConfirmDialog;
