import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  disableClose?: boolean;
  showHandle?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
}

const EXIT_MS = 240;

/**
 * Pembungkus Bottom Sheet mobile + Dialog desktop ringan berbasis GPU (transform + opacity).
 * Otomatis menangani animasi naik/turun mulus (cubic-bezier(0.32, 0.72, 0, 1)),
 * tombol Escape, role="dialog", aria-modal, dan penyimpanan konten saat sedang menutup.
 */
export function BottomSheet({
  open,
  onClose,
  children,
  disableClose = false,
  showHandle = true,
  ariaLabel,
  ariaLabelledBy,
  zIndexClass = "z-[100]",
  backdropClassName,
  panelClassName,
}: BottomSheetProps) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const lastChildrenRef = useRef<ReactNode>(children);

  if (open) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }

    if (!mounted) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    setClosing(true);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, prefersReduced ? 120 : EXIT_MS);

    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [open]);

  useEffect(() => {
    if (!open || disableClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, disableClose, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  const renderedChildren = open ? children : lastChildrenRef.current;

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 touch-none overscroll-none",
        zIndexClass,
        closing ? "tanabrew-sheet-backdrop-exit pointer-events-none" : "tanabrew-sheet-backdrop",
        backdropClassName,
      )}
      onClick={() => {
        if (!disableClose) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={cn(
          "relative w-full max-w-lg rounded-t-2xl sm:rounded-2xl border-t sm:border border-border bg-card shadow-2xl text-foreground overflow-hidden touch-pan-y",
          closing ? "tanabrew-sheet-panel-exit" : "tanabrew-sheet-panel",
          panelClassName,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {showHandle && (
          <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0" aria-hidden="true">
            <span className="h-1 w-9 rounded-full bg-muted-foreground/30" />
          </div>
        )}
        {renderedChildren}
      </div>
    </div>,
    document.body,
  );
}

export default BottomSheet;
