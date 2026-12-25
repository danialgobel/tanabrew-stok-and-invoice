import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExpandableSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcutLabel?: string;
  className?: string;
  expandedWidthClass?: string;
}

/**
 * Tombol kaca pembesar yang memanjang halus menjadi search bar saat diklik,
 * dengan dukungan keyboard dan auto-collapse saat kosong.
 */
export function ExpandableSearch({
  value,
  onChange,
  placeholder = "Cari...",
  shortcutLabel = "⌘K",
  className,
  expandedWidthClass = "w-56 sm:w-64",
}: ExpandableSearchProps) {
  const [expanded, setExpanded] = React.useState(Boolean(value));
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (value) setExpanded(true);
  }, [value]);

  const open = () => {
    setExpanded(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleBlur = () => {
    if (!value.trim()) {
      setExpanded(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    inputRef.current?.focus();
  };

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={open}
        aria-expanded={false}
        aria-label={placeholder}
        className={cn(
          "inline-flex h-11 w-11 items-center justify-center rounded-xl border border-input bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground tanabrew-press",
          className,
        )}
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex h-11 items-center overflow-hidden rounded-xl border border-primary/60 bg-background px-3 focus-within:ring-2 focus-within:ring-ring transition-[width,border-color,box-shadow] duration-300 ease-tb-out",
        expandedWidthClass,
        className,
      )}
    >
      <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={handleBlur}
        placeholder={placeholder}
        aria-label={placeholder}
        className="ml-2 w-full min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Hapus pencarian"
          className="ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : (
        shortcutLabel && (
          <kbd className="ml-1.5 hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
            {shortcutLabel}
          </kbd>
        )
      )}
    </div>
  );
}
