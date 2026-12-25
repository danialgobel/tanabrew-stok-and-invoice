import { triggerHaptic } from "@/lib/haptics";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { HoldToConfirmButton } from "@/components/motion/HoldToConfirmButton";
import { BottomSheet } from "@/components/BottomSheet";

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
  const handleClose = () => {
    if (!loading) {
      triggerHaptic(10);
      onCancel();
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      disableClose={loading}
      ariaLabelledBy="confirm-dialog-title"
      panelClassName="max-w-sm"
    >
      <div
        className="px-5 pt-3 sm:pt-5 space-y-4"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
      >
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
            onClick={handleClose}
            disabled={loading}
            className="tanabrew-press min-h-[44px] rounded-xl border border-border bg-muted/60 py-3 text-xs font-bold text-foreground hover:bg-muted transition-colors disabled:opacity-50"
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
              className={`tanabrew-press min-h-[44px] rounded-xl py-3 text-xs font-bold shadow-sm disabled:opacity-50 ${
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
    </BottomSheet>
  );
};

export default ConfirmDialog;
