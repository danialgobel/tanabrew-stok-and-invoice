import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, Search, X } from "lucide-react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  const reduced = prefersReducedMotion();

  const heightClass =
    size === "xs"
      ? "min-h-[36px] sm:h-8 px-2.5 text-[11px] gap-1"
      : size === "lg"
        ? "min-h-[44px] h-11 px-2.5 sm:px-4 text-xs sm:text-[13px] gap-1.5 sm:gap-2"
        : size === "md"
          ? "min-h-[42px] sm:h-10 px-3 text-xs gap-1.5"
          : "min-h-[40px] h-10 px-3 text-xs gap-1";

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (options.length === 0) return;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % options.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + options.length) % options.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = options.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const nextOpt = options[nextIdx];
    onChange(nextOpt.id);
    btnRefs.current[nextOpt.id]?.focus();
  };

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
            transition: reduced
              ? "none"
              : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
            willChange: reduced ? "auto" : "transform",
          }}
        />
      )}
      {options.map((opt, idx) => {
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
            tabIndex={active ? 0 : -1}
            data-no-press
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
            onClick={() => {
              onChange(opt.id);
              if (scrollable) {
                btnRefs.current[opt.id]?.scrollIntoView({
                  behavior: reduced ? "auto" : "smooth",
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
 * 2. Hold to Confirm: Tahan tombol selama 750ms untuk aksi destruktif (hapus).
 * Mendukung pointer maupun keyboard (tahan Enter atau Spasi).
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
    if (done || timerRef.current !== null) return;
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

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) startHold();
    }
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      cancelHold();
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const isActive = holding || done;
  const reduced = prefersReducedMotion();

  return (
    <button
      type="button"
      aria-label={ariaLabel || `${label} (tekan dan tahan)`}
      title="Tekan dan tahan untuk menghapus"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={cancelHold}
      style={{
        backgroundColor: isActive ? "#991B1B" : "#F3C1C1",
        color: isActive ? "#FFFFFF" : "#161614",
      }}
      className={`ts-btn relative overflow-hidden inline-flex items-center justify-center gap-1 select-none cursor-pointer ${
        compact ? "min-h-[36px] px-2.5 text-[11px]" : "min-h-[44px] px-3 text-xs"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1.5 bg-[#F6D658] origin-left pointer-events-none"
        style={{
          transform: isActive ? "scaleX(1)" : "scaleX(0)",
          transition: reduced
            ? "none"
            : holding
              ? `transform ${durationMs}ms linear`
              : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-1 font-black">
        {icon || children}
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
}

/**
 * 3. Magnetic Button: Efek parallax halus 2 lapis khusus mouse desktop (nonaktif di touch HP & reduced-motion).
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
    if (disabled || e.pointerType !== "mouse" || !ref.current || prefersReducedMotion()) return;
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
 * 4. Search Expand: Ikon kaca pembesar yang melebar halus menjadi kotak pencarian utuh.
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
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  return (
    <div
      className={`relative inline-flex items-center border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] shadow-[2px_2px_0px_#161614] overflow-hidden focus-within:outline focus-within:outline-2 focus-within:outline-[#0B4F19] focus-within:outline-offset-2 ${className}`}
      style={{
        width: isExpanded ? "min(100%, 280px)" : "44px",
        height: "44px",
        transition: reduced ? "none" : "width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={isExpanded ? "Tutup pencarian" : "Buka pencarian"}
        aria-expanded={isExpanded}
        className="h-10 w-10 shrink-0 inline-flex items-center justify-center text-[#161614] cursor-pointer"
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
        aria-label={placeholder}
        tabIndex={isExpanded ? 0 : -1}
        placeholder={placeholder}
        className={`w-full bg-transparent text-xs font-bold text-[#161614] pr-9 focus:outline-none transition-opacity duration-200 ${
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
          className="absolute right-1 h-8 w-8 inline-flex items-center justify-center text-[#52524C] hover:text-[#161614] cursor-pointer"
        >
          <X size={14} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * 5. Liquid Heart: Ikon hati terisi dari bawah dengan efek cairan SVG clipPath.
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
  const reduced = prefersReducedMotion();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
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
              transition: reduced ? "none" : "y 380ms cubic-bezier(0.22, 1, 0.36, 1)",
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
 * 6. Button to Progress: Tombol berubah halus menjadi progress bar 0% -> 100% saat proses berjalan.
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
  const reduced = prefersReducedMotion();

  return (
    <button
      type="button"
      disabled={isRunning}
      onClick={onClick}
      style={{
        backgroundColor: isRunning ? "#0B4F19" : "#F6D658",
        color: isRunning ? "#F6F3EB" : "#161614",
        transition: reduced ? "none" : "background-color 220ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`ts-btn relative overflow-hidden min-h-[44px] px-3.5 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-wait ${
        isRunning ? "min-w-[148px]" : ""
      } ${className}`}
    >
      {isRunning && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1.5 bg-[#F6F3EB]/25 pointer-events-none"
        >
          <span
            className="block h-full bg-[#F6D658]"
            style={{
              width: `${pct}%`,
              transition: reduced ? "none" : "width 200ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </span>
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5 tabular-nums">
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
