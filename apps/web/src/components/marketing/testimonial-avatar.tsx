type Props = {
  name: string;
  index: number;
  className?: string | undefined;
};

const PALETTES = [
  { bg: "#dbeafe", skin: "#fde68a", hair: "#475569", shirt: "#6366f1" },
  { bg: "#dcfce7", skin: "#fcd34d", hair: "#1e293b", shirt: "#22c55e" },
  { bg: "#ede9fe", skin: "#fdba74", hair: "#78350f", shirt: "#a78bfa" },
] as const;

/** Cartoon avatar — no stock photos */
export function TestimonialAvatar({ name, index, className }: Props) {
  const palette = PALETTES[index % PALETTES.length]!;
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill={palette.bg} />
      <circle cx="24" cy="20" r="11" fill={palette.skin} />
      <path d="M12 18 Q24 8 36 18" fill={palette.hair} />
      <circle cx="20" cy="20" r="1.8" fill="#1e293b" />
      <circle cx="28" cy="20" r="1.8" fill="#1e293b" />
      <path d="M20 24 Q24 27 28 24" stroke="#1e293b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <rect x="14" y="30" width="20" height="12" rx="6" fill={palette.shirt} />
      <text x="24" y="37" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700" fontFamily="system-ui, sans-serif">
        {initial}
      </text>
    </svg>
  );
}
