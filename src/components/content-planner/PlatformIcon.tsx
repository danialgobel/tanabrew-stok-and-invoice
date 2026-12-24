import type { PlatformKey } from "./mockData";

interface PlatformIconProps {
  platform: PlatformKey;
  size?: number;
  className?: string;
}

/**
 * Ikon vektor resmi (stroke tegas agar terbaca jelas di HP maupun desktop).
 */
export const PlatformIcon = ({
  platform,
  size = 18,
  className = "",
}: PlatformIconProps) => {
  if (platform === "instagram") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2" y="2" width="20" height="20" rx="5.5" ry="5.5" />
        <circle cx="12" cy="12" r="4.3" />
        <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (platform === "tiktok") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    );
  }

  // Threads @ mark (dipertebal & diperbesar proporsinya agar tajam terbaca)
  return (
    <svg
      width={Math.round(size * 1.12)}
      height={Math.round(size * 1.12)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d="M19.5 12c0-4.7-3.25-8-7.6-8C7.15 4 4.2 7.45 4.2 12s3.05 8 7.95 8c3.05 0 5.3-1.2 6.4-3.15" />
      <path d="M15.4 12.1c-.18-2.15-1.5-3.35-3.45-3.35-1.6 0-2.85.75-3.3 1.95" />
      <path d="M15.4 12.1c.15 1.85-.85 3.3-2.75 3.3-1.55 0-2.55-.88-2.55-2.1 0-1.3 1.12-2.1 2.85-2.1 1.45 0 2.75.46 3.75 1.3" />
      <path d="M15.4 12.1c.12 2.6-.6 4.2-2.2 4.8" />
    </svg>
  );
};
