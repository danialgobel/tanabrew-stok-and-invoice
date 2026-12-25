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
 * Mengganti Mode Terang <-> Mode Malam dengan efek Circular Wipe Real-Time:
 * Setiap kartu, teks, grafik, dan sidebar berubah persis mengikuti garis batas
 * lingkaran yang membesar dari tombol pemicu (780ms ease-in-out bezier).
 *
 * Tanpa menambahkan kelas global `theme-switching *` yang sebelumnya memicu
 * hitung-ulang DOM 3 kali dan mengulang animasi masuk halaman saat selesai.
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

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>;
      finished: Promise<void>;
    };
  };

  if (typeof docWithVT.startViewTransition === "function") {
    isTransitioning = true;
    const root = document.documentElement;

    const transition = docWithVT.startViewTransition(() => {
      applyThemeClass(next);
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 780,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Fallback aman: kelas tema sudah terpasang oleh callback
      });

    transition.finished
      .catch(() => {
        // Abaikan jika dibatalkan
      })
      .finally(() => {
        isTransitioning = false;
      });

    return next;
  }

  // Fallback halus untuk browser lama tanpa View Transitions API
  applyThemeClass(next);
  return next;
};
