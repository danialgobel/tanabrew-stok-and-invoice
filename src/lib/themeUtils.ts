const THEME_STORAGE_KEY = "tanabrew_theme";

export type AppTheme = "light" | "dark";

let isTransitioning = false;

export const getStoredTheme = (): AppTheme => {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

export const applyThemeClass = (theme: AppTheme) => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent("tanabrew:theme-change", { detail: { theme } }));
};

export const initTheme = (): AppTheme => {
  const theme = getStoredTheme();
  applyThemeClass(theme);
  return theme;
};

/**
 * Mengganti Mode Terang <-> Mode Malam dengan efek Circular Ripple murni GPU
 * (hanya menganimasikan `transform: scale()` & `opacity` lewat WAAPI — nol
 * full-screen snapshot readback & nol layout repaint sehingga stabil 60/120fps).
 */
export const toggleThemeWithReveal = (
  triggerEl?: HTMLElement | null
): AppTheme => {
  const current = document.documentElement.classList.contains("dark") ? "dark" : "light";
  const next: AppTheme = current === "dark" ? "light" : "dark";

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (typeof document === "undefined" || reducedMotion || isTransitioning) {
    applyThemeClass(next);
    return next;
  }

  let x = window.innerWidth - 32;
  let y = 32;
  if (triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  }

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
  const baseRadius = 16;
  const targetScale = Math.ceil((maxRadius / baseRadius) * 1.05);

  isTransitioning = true;

  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  Object.assign(overlay.style, {
    position: "fixed",
    left: `${x}px`,
    top: `${y}px`,
    width: `${baseRadius * 2}px`,
    height: `${baseRadius * 2}px`,
    borderRadius: "9999px",
    backgroundColor: next === "dark" ? "#0A0A0A" : "#FAFAFA",
    pointerEvents: "none",
    zIndex: "9999",
    transform: "translate3d(-50%, -50%, 0) scale(0)",
    opacity: "1",
    willChange: "transform, opacity",
  });
  document.body.appendChild(overlay);

  const cleanup = () => {
    document.documentElement.classList.remove("theme-switching");
    overlay.remove();
    isTransitioning = false;
  };

  if (typeof overlay.animate !== "function") {
    applyThemeClass(next);
    cleanup();
    return next;
  }

  const expandAnim = overlay.animate(
    [
      { transform: "translate3d(-50%, -50%, 0) scale(0)" },
      { transform: `translate3d(-50%, -50%, 0) scale(${targetScale})` },
    ],
    {
      duration: 240,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "forwards",
    }
  );

  expandAnim.onfinish = () => {
    // Bekukan seluruh CSS transition anak sesaat agar pergantian warna instan 0ms tanpa jank
    document.documentElement.classList.add("theme-switching");
    applyThemeClass(next);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove("theme-switching");
        const fadeAnim = overlay.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          {
            duration: 170,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "forwards",
          }
        );
        fadeAnim.onfinish = cleanup;
        fadeAnim.oncancel = cleanup;
      });
    });
  };

  expandAnim.oncancel = () => {
    applyThemeClass(next);
    cleanup();
  };

  return next;
};
