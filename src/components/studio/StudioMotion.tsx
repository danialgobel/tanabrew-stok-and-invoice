import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, Search, X } from "lucide-react";

/**
 * 1. Tab Pill Glide: Indikator latar aktif meluncur halus antar tab (240ms ease-out).
 */
export function TabPillGlide<T extends string>({
  options,
  value,
  onChange,
  activeBg = "#F6D658",
  activeText = "#161614",
  size = "sm",
  fullWidth = false,
  scrollable = false,
  className = "",
  ariaLabel,
}: {
  options: readonly { id: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (val: T) => void;
  activeBg?: string;
  activeText?: string;
  size?: "xs" | "sm" | "md" | "lg";
  fullWidth?: boolean;
  scrollable?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const update = () => {
      const btn = btnRefs.current[value];
      const container = containerRef.current;
      if (!btn || !container) return;
      setPill({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };
    update();
    window.addEventListener("resize", update);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      observer = new ResizeObserver(update);
      observer.observe(containerRef.current);
    }

    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts.ready.then(update);
    }

    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [value, options.length, size, scrollable]);

  const heightClass =
    size === "xs"
      ? "h-7 px-2 text-[10px] gap-1"
      : size === "lg"
        ? "min-h-[44px] h-11 px-2.5 sm:px-4 text-xs sm:text-[13px] gap-1.5 sm:gap-2"
        : size === "md"
          ? "h-9 sm:h-10 px-3 text-xs gap-1.5"
          : "h-9 px-3 text-xs gap-1";

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] p-0.5 shadow-[2px_2px_0px_#161614] ${
        fullWidth
          ? "w-full grid items-center"
          : scrollable
            ? "flex items-center overflow-x-auto max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "inline-flex items-center"
      } ${className}`}
      style={fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {pill.ready && (
        <span
          aria-hidden="true"
          className="absolute top-0.5 bottom-0.5 left-0 rounded-[2px] border-[1.5px] border-[#161614] pointer-events-none"
          style={{
            width: `${pill.width}px`,
            transform: `translate3d(${pill.left}px, 0, 0)`,
            backgroundColor: activeBg,
            transition:
              "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
            willChange: "transform",
          }}
        />
      )}
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              btnRefs.current[opt.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            data-no-press
            onClick={() => {
              onChange(opt.id);
              if (scrollable) {
                btnRefs.current[opt.id]?.scrollIntoView({
                  behavior: "smooth",
                  inline: "nearest",
                  block: "nearest",
                });
              }
            }}
            style={{ color: active ? activeText : "#161614" }}
            className={`relative z-10 ${heightClass} font-black inline-flex items-center justify-center rounded-[2px] cursor-pointer select-none transition-colors duration-200 ${
              scrollable
                ? "flex-1 sm:flex-none shrink-0 whitespace-nowrap min-w-max"
                : "truncate"
            }`}
          >
            {opt.icon}
            <span className={scrollable ? "whitespace-nowrap" : "truncate"}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * 2. Hold to Confirm — Tahan tombol selama 750ms untuk aksi destruktif (hapus).
 * Jika dilepas sebelum penuh, progress surut halus tanpa mengeksekusi aksi.
 */
export function HoldToConfirmButton({
  onConfirm,
  durationMs = 750,
  label = "Tahan Hapus",
  holdingLabel = "Tahan...",
  icon,
  children,
  ariaLabel,
  className = "",
  compact = false,
}: {
  onConfirm: () => void | Promise<void>;
  durationMs?: number;
  label?: string;
  holdingLabel?: string;
  icon?: ReactNode;
  children?: ReactNode;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}) {
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  const cancelHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  };

  const startHold = () => {
    if (done) return;
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      setDone(true);
      void Promise.resolve(onConfirm()).finally(() => {
        window.setTimeout(() => setDone(false), 600);
      });
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      aria-label={ariaLabel || label}
      title="Tekan dan tahan untuk menghapus"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      className={`ts-btn relative overflow-hidden bg-[#F3C1C1] text-[#161614] inline-flex items-center justify-center gap-1 select-none cursor-pointer ${
        compact ? "h-7 px-2 text-[10px]" : "h-9 px-3 text-xs"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-[#DC2626]/85 origin-left pointer-events-none"
        style={{
          transform: holding || done ? "scaleX(1)" : "scaleX(0)",
          transition: holding
            ? `transform ${durationMs}ms linear`
            : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
      <span
        className={`relative z-10 inline-flex items-center gap-1 font-black transition-colors duration-150 ${
          holding || done ? "text-[#FFFFFF]" : "text-[#161614]"
        }`}
      >
        {icon || children}
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
}

/**
 * 3. Magnetic Button — Efek parallax halus 2 lapis khusus mouse desktop (nonaktif di touch HP).
 */
export function MagneticButton({
  children,
  onClick,
  disabled = false,
  className = "",
  type = "button",
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || e.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const relY = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    setOffset({ x: relX * 4, y: relY * 3 });
  };

  const reset = () => setOffset({ x: 0, y: 0 });

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? "transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)"
            : "transform 80ms ease-out",
      }}
      className={className}
    >
      <span
        className="inline-flex items-center justify-center gap-1.5"
        style={{
          transform: `translate3d(${offset.x * 0.45}px, ${offset.y * 0.45}px, 0)`,
          transition:
            offset.x === 0 && offset.y === 0
              ? "transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)"
              : "transform 80ms ease-out",
        }}
      >
        {children}
      </span>
    </button>
  );
}

/**
 * 4. Search Expand — Ikon kaca pembesar yang melebar halus menjadi kotak pencarian utuh.
 */
export function SearchExpand({
  value,
  onChange,
  placeholder = "Cari...",
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isExpanded = open || value.length > 0;

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  return (
    <div
      className={`relative inline-flex items-center border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] shadow-[2px_2px_0px_#161614] overflow-hidden ${className}`}
      style={{
        width: isExpanded ? "min(100%, 280px)" : "42px",
        height: "42px",
        transition: "width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Buka pencarian"
        className="h-9 w-9 shrink-0 inline-flex items-center justify-center text-[#161614] cursor-pointer"
      >
        <Search size={15} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          if (!value) setOpen(false);
        }}
        placeholder={placeholder}
        className={`w-full bg-transparent text-xs font-bold text-[#161614] pr-7 outline-none transition-opacity duration-200 ${
          isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            setOpen(false);
          }}
          aria-label="Hapus pencarian"
          className="absolute right-1.5 h-6 w-6 inline-flex items-center justify-center text-[#52524C] hover:text-[#161614] cursor-pointer"
        >
          <X size={13} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * 5. Liquid Heart — Ikon hati terisi dari bawah dengan efek cairan SVG clipPath.
 */
export function LiquidHeartButton({
  active,
  onClick,
  ariaLabel = "Tandai pilihan",
}: {
  active: boolean;
  onClick: () => void;
  ariaLabel?: string;
}) {
  const clipId = useId();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className="ts-btn h-[38px] w-[38px] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect
            x="-6"
            y={active ? "0" : "24"}
            width="36"
            height="26"
            fill="#E11D48"
            className={active ? "ts-liquid-fill" : ""}
            style={{
              transition: "y 380ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </g>
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="none"
          stroke="#161614"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/**
 * 6. Button to Progress — Tombol berubah halus menjadi progress bar 0% -> 100% saat proses berjalan.
 */
export function ButtonToProgress({
  progress,
  label,
  icon,
  onClick,
  className = "",
}: {
  progress: number | null; // null = idle, 0..100 = running
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  const isRunning = progress !== null;
  const pct = Math.min(100, Math.max(0, Math.round(progress ?? 0)));

  return (
    <button
      type="button"
      disabled={isRunning}
      onClick={onClick}
      className={`ts-btn relative overflow-hidden h-10 px-3.5 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-wait ${
        isRunning ? "bg-[#FFFFFF] min-w-[148px]" : "bg-[#F6D658]"
      } ${className}`}
      style={{
        transition: "background-color 220ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {isRunning && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-[#0B4F19] pointer-events-none"
          style={{
            width: `${pct}%`,
            transition: "width 200ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      )}
      <span
        className={`relative z-10 inline-flex items-center gap-1.5 tabular-nums ${
          isRunning && pct > 45 ? "text-[#F6F3EB]" : "text-[#161614]"
        }`}
      >
        {isRunning ? (
          pct >= 100 ? (
            <>
              <Check size={13} strokeWidth={3} aria-hidden="true" />
              <span>Selesai 100%</span>
            </>
          ) : (
            <span>Sinkron {pct}%</span>
          )
        ) : (
          <>
            {icon}
            <span>{label}</span>
          </>
        )}
      </span>
    </button>
  );
}
