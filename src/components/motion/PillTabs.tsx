import * as React from "react";
import { cn } from "@/lib/utils";

export interface PillTabOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
}

interface PillTabsProps<T extends string = string> {
  options: PillTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  pillClassName?: string;
  size?: "sm" | "md";
}

/**
 * Segmented tab bar dengan animasi pill meluncur serta navigasi keyboard panah kiri/kanan.
 */
export function PillTabs<T extends string = string>({
  options,
  value,
  onChange,
  className,
  pillClassName,
  size = "sm",
}: PillTabsProps<T>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const buttonRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const prevIndexRef = React.useRef<number>(
    Math.max(
      0,
      options.findIndex((opt) => opt.value === value),
    ),
  );
  const [pillStyle, setPillStyle] = React.useState<{
    left: number;
    width: number;
    transition: string;
  }>({ left: 0, width: 0, transition: "none" });

  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );

  const measure = React.useCallback(
    (instant = false) => {
      const target = buttonRefs.current[activeIndex];
      if (!target) return;
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const movingRight = activeIndex > prevIndexRef.current;
      const transition =
        instant || prefersReduced
          ? "none"
          : movingRight
            ? "width 280ms cubic-bezier(0.22, 1, 0.36, 1), left 380ms cubic-bezier(0.22, 1, 0.36, 1) 45ms"
            : "left 280ms cubic-bezier(0.22, 1, 0.36, 1), width 380ms cubic-bezier(0.22, 1, 0.36, 1) 45ms";

      setPillStyle({
        left: target.offsetLeft,
        width: target.offsetWidth,
        transition,
      });
      prevIndexRef.current = activeIndex;
    },
    [activeIndex],
  );

  React.useLayoutEffect(() => {
    measure(false);
  }, [measure]);

  React.useEffect(() => {
    measure(true);
    const onResize = () => measure(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    for (let step = 1; step <= options.length; step++) {
      const nextIdx = (idx + dir * step + options.length) % options.length;
      if (!options[nextIdx]?.disabled) {
        onChange(options[nextIdx].value);
        buttonRefs.current[nextIdx]?.focus();
        break;
      }
    }
  };

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={cn(
        "relative inline-flex items-center rounded-xl border border-border bg-muted/70 p-1 select-none",
        className,
      )}
    >
      {pillStyle.width > 0 && (
        <span
          aria-hidden="true"
          style={{
            left: `${pillStyle.left}px`,
            width: `${pillStyle.width}px`,
            transition: pillStyle.transition,
          }}
          className={cn(
            "pointer-events-none absolute top-1 bottom-1 rounded-lg bg-primary shadow-sm",
            pillClassName,
          )}
        />
      )}
      {options.map((opt, idx) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 tanabrew-press",
              size === "sm" ? "min-h-[38px] px-3 py-1.5 text-xs" : "min-h-[44px] px-4 py-2 text-sm",
              isActive
                ? "text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
