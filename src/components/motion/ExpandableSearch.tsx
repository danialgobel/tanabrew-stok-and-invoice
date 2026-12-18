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
 * dengan dukungan shortcut keyboard dan auto-collapse saat kosong.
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

  return (
    <div
      onClick={!expanded ? open : undefined}
      className={cn(
        "inline-flex h-9 items-center overflow-hidden rounded-lg border bg-background transition-[width,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        expanded
          ? cn(expandedWidthClass, "border-primary/60 px-2.5 ring-1 ring-primary/20")
          : "w-9 cursor-pointer justify-center border-input px-0 hover:border-primary/40 tanabrew-press",
        className,
      )}
    >
      <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
      {expanded && (
        <>
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={handleBlur}
            placeholder={placeholder}
            className="ml-2 w-full min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {value ? (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Hapus pencarian"
              className="ml-1 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            shortcutLabel && (
              <kbd className="ml-1.5 hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
                {shortcutLabel}
              </kbd>
            )
          )}
        </>
      )}
    </div>
  );
}
