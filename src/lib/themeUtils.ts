const THEME_STORAGE_KEY = "tanabrew_theme";

export type AppTheme = "light" | "dark";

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
 * Mengganti mode terang <-> malam dengan animasi Circular Reveal
 * yang mengembang mulus dari posisi tombol pemicu.
 * Menggunakan View Transitions API bila didukung, dan jatuh halus ke toggle instan
 * jika browser belum mendukung atau pengguna mengaktifkan prefers-reduced-motion.
 */
export const toggleThemeWithReveal = (
  triggerEl?: HTMLElement | null
): AppTheme => {
  const current = document.documentElement.classList.contains("dark") ? "dark" : "light";
  const next: AppTheme = current === "dark" ? "light" : "dark";

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (!docWithVT.startViewTransition || reducedMotion) {
    applyThemeClass(next);
    return next;
  }

  let x = window.innerWidth - 28;
  let y = 28;
  if (triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = docWithVT.startViewTransition(() => {
    applyThemeClass(next);
  });

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 420,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    })
    .catch(() => {
      // fallback sudah terpasang lewat applyThemeClass
    });

  return next;
};
