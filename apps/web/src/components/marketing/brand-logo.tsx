import styles from "../../app/page.module.css";

type Props = { className?: string };

export function BrandLogo({ className }: Props) {
  return (
    <svg className={className ?? styles.logoSvg} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="url(#logoGrad)" />
      <path
        d="M10 12.5a6 6 0 0 1 12 0v1.5a6 6 0 0 1-12 0v-1.5Z"
        stroke="#fff"
        strokeWidth="1.5"
      />
      <path d="M16 20v2M12 22h8" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M13 10.5h6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      <defs>
        <linearGradient id="logoGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4f6ef7" />
          <stop offset="1" stopColor="#6366f1" />
        </linearGradient>
      </defs>
    </svg>
  );
}
