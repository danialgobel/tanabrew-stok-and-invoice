/**
 * Animasi ultra-ringan berbasis Web Animations API (GPU compositor: transform & opacity only).
 * Nol React re-render, non-blocking saat tap cepat beruntun, dan patuh prefers-reduced-motion.
 */

const MAX_ACTIVE_FLYERS = 4;
let activeFlyers = 0;

interface FlyToCartOptions {
  sourceEl?: HTMLElement | null;
  targets: Array<HTMLElement | null | undefined>;
  imageUrl?: string;
}

const isElementVisible = (el: HTMLElement | null | undefined): el is HTMLElement => {
  if (!el || typeof el.getBoundingClientRect !== "function") return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const prefersReducedMotion = (): boolean => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

export const triggerCartBump = (targetEl: HTMLElement | null | undefined) => {
  if (!isElementVisible(targetEl) || typeof targetEl.animate !== "function") return;

  // Batalkan bump sebelumnya bila user tap cepat beruntun agar transisi tetap responsif
  if (typeof targetEl.getAnimations === "function") {
    targetEl.getAnimations().forEach((anim) => {
      if (anim.id === "tanabrew-cart-bump") {
        anim.cancel();
      }
    });
  }

  if (prefersReducedMotion()) {
    const anim = targetEl.animate(
      [{ opacity: 1 }, { opacity: 0.78 }, { opacity: 1 }],
      { duration: 160, easing: "ease-out" },
    );
    anim.id = "tanabrew-cart-bump";
    return;
  }

  const anim = targetEl.animate(
    [
      { transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)" },
      { transform: "translate3d(0, -2px, 0) scale(1.032) rotate(-1.1deg)", offset: 0.32 },
      { transform: "translate3d(0, 0, 0) scale(0.986) rotate(1deg)", offset: 0.65 },
      { transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)" },
    ],
    {
      duration: 240,
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
    },
  );
  anim.id = "tanabrew-cart-bump";
};

export const animateFlyToCart = ({ sourceEl, targets, imageUrl }: FlyToCartOptions) => {
  if (typeof document === "undefined") return;

  const targetEl = targets.find(isElementVisible);
  if (!targetEl) return;

  // Untuk prefers-reduced-motion, hilangkan gerakan melayang; cukup beri sinyal visual lembut di keranjang
  if (prefersReducedMotion() || !isElementVisible(sourceEl) || activeFlyers >= MAX_ACTIVE_FLYERS) {
    triggerCartBump(targetEl);
    return;
  }

  const sourceRect = sourceEl.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();

  const chipSize = 36;
  const startX = sourceRect.left + sourceRect.width / 2 - chipSize / 2;
  const startY = sourceRect.top + sourceRect.height / 2 - chipSize / 2;
  const endX = targetRect.left + Math.min(targetRect.width * 0.25, 44) - chipSize / 2;
  const endY = targetRect.top + targetRect.height / 2 - chipSize / 2;

  const dx = endX - startX;
  const dy = endY - startY;
  // Titik lengkung lembut di tengah lintasan agar terasa masuk ke keranjang
  const arcX = dx * 0.45;
  const arcY = Math.min(0, dy * 0.4) - 28;

  const chip = document.createElement("div");
  chip.setAttribute("aria-hidden", "true");
  chip.style.position = "fixed";
  chip.style.left = `${startX}px`;
  chip.style.top = `${startY}px`;
  chip.style.width = `${chipSize}px`;
  chip.style.height = `${chipSize}px`;
  chip.style.borderRadius = "9999px";
  chip.style.pointerEvents = "none";
  chip.style.zIndex = "120";
  chip.style.overflow = "hidden";
  chip.style.border = "2px solid #2e7d32";
  chip.style.backgroundColor = "#2e7d32";
  chip.style.boxShadow = "0 6px 16px rgba(0, 0, 0, 0.25)";
  chip.style.willChange = "transform, opacity";

  if (imageUrl) {
    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = "";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "cover";
    img.style.display = "block";
    chip.appendChild(img);
  } else {
    chip.style.display = "flex";
    chip.style.alignItems = "center";
    chip.style.justifyContent = "center";
    chip.style.color = "#ffffff";
    chip.style.fontSize = "13px";
    chip.style.fontWeight = "800";
    chip.textContent = "+1";
  }

  document.body.appendChild(chip);

  if (typeof chip.animate !== "function") {
    chip.remove();
    triggerCartBump(targetEl);
    return;
  }

  activeFlyers += 1;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    activeFlyers = Math.max(0, activeFlyers - 1);
    chip.remove();
  };

  const anim = chip.animate(
    [
      {
        transform: "translate3d(0px, 0px, 0px) scale(1)",
        opacity: 0.96,
      },
      {
        transform: `translate3d(${arcX}px, ${arcY}px, 0px) scale(0.84)`,
        opacity: 0.95,
        offset: 0.42,
      },
      {
        transform: `translate3d(${dx}px, ${dy}px, 0px) scale(0.38)`,
        opacity: 0.25,
      },
    ],
    {
      duration: 360,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "forwards",
    },
  );

  const fallbackTimer = window.setTimeout(cleanup, 520);

  anim.onfinish = () => {
    window.clearTimeout(fallbackTimer);
    cleanup();
    triggerCartBump(targetEl);
  };

  anim.oncancel = () => {
    window.clearTimeout(fallbackTimer);
    cleanup();
  };
};
