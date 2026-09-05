import styles from "./brand.module.css";

type Props = { className?: string; size?: "md" | "lg" };

export function BrandLogo({ className, size = "md" }: Props) {
  const sizeClass = size === "lg" ? styles.logoSvgLg : styles.logoSvg;

  return (
    <svg
      className={className ?? sizeClass}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cr-bg" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2a1810" />
          <stop offset="1" stopColor="#120c08" />
        </linearGradient>
        <linearGradient id="cr-warm" x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f0c878" />
          <stop offset="0.55" stopColor="#e8a54b" />
          <stop offset="1" stopColor="#d4654a" />
        </linearGradient>
        <radialGradient id="cr-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(20 22) rotate(90) scale(14)">
          <stop stopColor="#f0c878" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f0c878" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="40" height="40" rx="11" fill="url(#cr-bg)" />
      <circle cx="20" cy="22" r="14" fill="url(#cr-glow)" />

      {/* Relay arcs — signal leaving the hearth */}
      <path
        d="M20 24c-4.2 0-7.5 2.4-7.5 5.4M20 24c4.2 0 7.5 2.4 7.5 5.4M20 24c-6.4 0-11.5 3.6-11.5 8.1M20 24c6.4 0 11.5 3.6 11.5 8.1"
        stroke="url(#cr-warm)"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.9"
      />

      {/* Hearth / home roof — chez */}
      <path
        d="M12 18.5 20 11.5 28 18.5"
        stroke="url(#cr-warm)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 18.5V24a1.2 1.2 0 0 0 1.2 1.2h8.6A1.2 1.2 0 0 0 25.5 24v-5.5"
        stroke="url(#cr-warm)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Center relay node */}
      <circle cx="20" cy="22.5" r="2.2" fill="url(#cr-warm)" />
    </svg>
  );
}
