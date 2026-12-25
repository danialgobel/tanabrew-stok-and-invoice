import * as React from "react";
import { cn } from "@/lib/utils";

interface HoldToConfirmButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  onConfirm: () => void | Promise<void>;
  holdDurationMs?: number;
  label?: React.ReactNode;
  holdingLabel?: React.ReactNode;
  confirmedLabel?: React.ReactNode;
}

/**
 * Tombol aksi sensitif yang mewajibkan pengguna menahan (sentuhan, mouse, atau keyboard Enter/Space)
 * hingga progress penuh. Jika dilepas sebelum penuh, progress surut kembali dengan halus.
 */
export function HoldToConfirmButton({
  onConfirm,
  holdDurationMs = 1050,
  label = "Tahan untuk Hapus",
  holdingLabel,
  confirmedLabel = "Dihapus",
  className,
  disabled,
  ...props
}: HoldToConfirmButtonProps) {
  const [progress, setProgress] = React.useState(0);
  const [confirmed, setConfirmed] = React.useState(false);
  const isHoldingRef = React.useRef(false);
  const progressRef = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);
  const lastTimeRef = React.useRef<number>(0);

  const stopLoop = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tick = React.useCallback(
    (now: number) => {
      const dt = lastTimeRef.current ? now - lastTimeRef.current : 16;
      lastTimeRef.current = now;

      const stepUp = (dt / holdDurationMs) * 100;
      const stepDown = (dt / 320) * 100;

      const next = isHoldingRef.current
        ? Math.min(100, progressRef.current + stepUp)
        : Math.max(0, progressRef.current - stepDown);

      progressRef.current = next;
      setProgress(next);

      if (next >= 100) {
        isHoldingRef.current = false;
        setConfirmed(true);
        stopLoop();
        void Promise.resolve(onConfirm()).finally(() => {
          setTimeout(() => {
            progressRef.current = 0;
            setProgress(0);
            setConfirmed(false);
          }, 900);
        });
        return;
      }

      if (isHoldingRef.current || next > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    },
    [holdDurationMs, onConfirm, stopLoop],
  );

  React.useEffect(() => () => stopLoop(), [stopLoop]);

  const startHold = () => {
    if (disabled || confirmed || isHoldingRef.current) return;
    isHoldingRef.current = true;
    lastTimeRef.current = performance.now();
    stopLoop();
    rafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    startHold();
  };

  const handleRelease = () => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) startHold();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleRelease();
    }
  };

  const highContrast = confirmed || progress > 52;

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerUp={handleRelease}
      onPointerLeave={handleRelease}
      onPointerCancel={handleRelease}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={handleRelease}
      className={cn(
        "relative inline-flex min-h-[44px] items-center justify-center overflow-hidden rounded-lg border border-destructive/60 bg-background px-3 py-2 text-xs font-semibold select-none touch-none transition-transform duration-200 ease-tb-spring active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50",
        highContrast ? "text-destructive-foreground" : "text-destructive",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        style={{
          width: `${progress}%`,
          opacity: confirmed ? 1 : 0.92,
        }}
        className="pointer-events-none absolute inset-y-0 left-0 bg-destructive transition-[opacity] duration-150"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {confirmed
          ? confirmedLabel
          : progress > 4 && holdingLabel
            ? holdingLabel
            : label}
      </span>
    </button>
  );
}
