import * as React from "react";
import { cn } from "@/lib/utils";

interface MagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  children: React.ReactNode;
}

/**
 * Tombol dengan efek parallax dua lapis (container + label) terhadap kursor.
 * Otomatis nonaktif pada perangkat layar sentuh agar tidak mengganggu tap.
 */
export function MagneticButton({
  strength = 0.22,
  children,
  className,
  disabled,
  onPointerMove,
  onPointerLeave,
  ...props
}: MagneticButtonProps) {
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const canHoverRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      const hoverFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      canHoverRef.current = hoverFine && !reducedMotion;
    }
  }, []);

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (!canHoverRef.current || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: dx, y: dy });
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <button
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={cn(
        "inline-flex items-center justify-center transition-transform duration-300 ease-tb-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span
        style={{
          transform: `translate3d(${offset.x * 0.4}px, ${offset.y * 0.4}px, 0)`,
        }}
        className="inline-flex items-center justify-center gap-2 transition-transform duration-300 ease-tb-out"
      >
        {children}
      </span>
    </button>
  );
}
