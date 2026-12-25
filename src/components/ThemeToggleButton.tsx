import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { getStoredTheme, toggleThemeWithReveal, type AppTheme } from "@/lib/themeUtils";
import { triggerHaptic } from "@/lib/haptics";

interface ThemeToggleButtonProps {
  className?: string;
}

export const ThemeToggleButton = ({ className = "" }: ThemeToggleButtonProps) => {
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());

  useEffect(() => {
    const handleChange = (e: Event) => {
      const custom = e as CustomEvent<{ theme: AppTheme }>;
      if (custom.detail?.theme) {
        setTheme(custom.detail.theme);
      }
    };
    window.addEventListener("tanabrew:theme-change", handleChange);
    return () => window.removeEventListener("tanabrew:theme-change", handleChange);
  }, []);

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={(e) => {
        triggerHaptic(8);
        const next = toggleThemeWithReveal(e.currentTarget);
        setTheme(next);
      }}
      aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode malam"}
      title={isDark ? "Ganti ke Mode Terang" : "Ganti ke Mode Malam"}
      className={`group inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md dark:border-white/15 dark:bg-[#161616] dark:shadow-black/60 hover:scale-105 active:scale-95 cursor-pointer ${className}`}
      style={{ transition: "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)" }}
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        <Sun
          size={17}
          strokeWidth={2.2}
          aria-hidden="true"
          className={`absolute transition-[transform,opacity] duration-200 ease-out ${
            isDark
              ? "rotate-0 scale-100 opacity-100 text-zinc-100"
              : "rotate-90 scale-0 opacity-0"
          }`}
        />
        <Moon
          size={16}
          strokeWidth={2.2}
          aria-hidden="true"
          className={`absolute transition-[transform,opacity] duration-200 ease-out ${
            isDark
              ? "-rotate-90 scale-0 opacity-0"
              : "rotate-0 scale-100 opacity-100 text-foreground"
          }`}
        />
      </span>
    </button>
  );
};
