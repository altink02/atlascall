import styles from "./showcase-illustration.module.css";

/** Single friendly cartoon instead of stock photo grid */
export function ShowcaseIllustration() {
  return (
    <div className={styles.wrap} aria-hidden="true">
      <svg className={styles.svg} viewBox="0 0 480 320">
        <defs>
          <linearGradient id="deskGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <rect x="20" y="20" width="440" height="280" rx="24" fill="url(#deskGrad)" />
        <rect x="60" y="200" width="360" height="16" rx="8" fill="#94a3b8" opacity="0.35" />
        <rect x="100" y="140" width="120" height="72" rx="12" fill="#1e293b" />
        <rect x="108" y="148" width="104" height="56" rx="6" fill="#334155" />
        <rect x="260" y="130" width="140" height="90" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        <rect x="272" y="148" width="116" height="8" rx="4" fill="#cbd5e1" />
        <rect x="272" y="164" width="90" height="8" rx="4" fill="#e2e8f0" />
        <rect x="272" y="180" width="100" height="8" rx="4" fill="#e2e8f0" />
        <circle cx="160" cy="108" r="34" fill="#fde68a" />
        <circle cx="148" cy="102" r="4" fill="#1e293b" />
        <circle cx="172" cy="102" r="4" fill="#1e293b" />
        <path d="M148 114 Q160 122 172 114" stroke="#1e293b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M126 108 Q118 92 128 78" stroke="#475569" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="128" cy="74" r="10" fill="#475569" />
        <rect x="132" y="138" width="56" height="48" rx="16" fill="#6366f1" />
        <circle cx="330" cy="100" r="28" fill="#bbf7d0" />
        <circle cx="322" cy="96" r="3.5" fill="#1e293b" />
        <circle cx="338" cy="96" r="3.5" fill="#1e293b" />
        <path d="M322 106 Q330 112 338 106" stroke="#1e293b" strokeWidth="2" fill="none" strokeLinecap="round" />
        <rect x="308" y="124" width="44" height="36" rx="12" fill="#22c55e" />
        <path d="M380 88 L392 72 L400 88" fill="#f97316" />
        <circle cx="392" cy="68" r="8" fill="#fbbf24" />
        <text x="240" y="280" textAnchor="middle" fill="#64748b" fontSize="13" fontFamily="system-ui, sans-serif">
          Agents · Scripts · Live stats
        </text>
      </svg>
    </div>
  );
}
