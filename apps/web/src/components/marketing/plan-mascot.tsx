type PlanCode = "starter" | "growth" | "scale" | "enterprise";

type Props = {
  plan: PlanCode;
  className?: string | undefined;
};

/** Friendly cartoon mascot per subscription tier */
export function PlanMascot({ plan, className }: Props) {
  if (plan === "starter") {
    return (
      <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="#dbeafe" />
        <circle cx="60" cy="52" r="28" fill="#93c5fd" />
        <circle cx="50" cy="48" r="4" fill="#1e3a5f" />
        <circle cx="70" cy="48" r="4" fill="#1e3a5f" />
        <path d="M48 58 Q60 68 72 58" stroke="#1e3a5f" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <rect x="38" y="72" width="44" height="28" rx="10" fill="#60a5fa" />
        <path d="M30 78 L38 72 M90 72 L98 78" stroke="#60a5fa" strokeWidth="6" strokeLinecap="round" />
        <circle cx="88" cy="34" r="10" fill="#fde68a" stroke="#f59e0b" strokeWidth="2" />
        <path d="M84 34 L88 38 L94 30" stroke="#f59e0b" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  if (plan === "growth") {
    return (
      <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="#dcfce7" />
        <ellipse cx="60" cy="88" rx="22" ry="8" fill="#86efac" opacity="0.5" />
        <path d="M60 88 L60 42" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" />
        <path d="M60 50 L78 68 L60 62 L42 68 Z" fill="#f97316" />
        <circle cx="60" cy="38" r="14" fill="#fde68a" />
        <circle cx="55" cy="36" r="2.5" fill="#1e3a5f" />
        <circle cx="65" cy="36" r="2.5" fill="#1e3a5f" />
        <path d="M55 42 Q60 46 65 42" stroke="#1e3a5f" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M78 30 L88 18 L92 28 L102 24" stroke="#6366f1" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (plan === "scale") {
    return (
      <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="#ede9fe" />
        <rect x="28" y="70" width="64" height="24" rx="8" fill="#a78bfa" />
        <circle cx="44" cy="58" r="16" fill="#c4b5fd" />
        <circle cx="76" cy="58" r="16" fill="#c4b5fd" />
        <circle cx="60" cy="46" r="18" fill="#ddd6fe" />
        <circle cx="38" cy="54" r="3" fill="#1e3a5f" />
        <circle cx="50" cy="54" r="3" fill="#1e3a5f" />
        <circle cx="54" cy="42" r="3" fill="#1e3a5f" />
        <circle cx="66" cy="42" r="3" fill="#1e3a5f" />
        <circle cx="70" cy="54" r="3" fill="#1e3a5f" />
        <circle cx="82" cy="54" r="3" fill="#1e3a5f" />
        <path d="M52 48 Q60 54 68 48" stroke="#1e3a5f" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M34 52 Q44 58 54 52" stroke="#1e3a5f" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <path d="M66 52 Q76 58 86 52" stroke="#1e3a5f" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#fef3c7" />
      <rect x="34" y="44" width="52" height="40" rx="8" fill="#fcd34d" />
      <circle cx="48" cy="58" r="4" fill="#1e3a5f" />
      <circle cx="72" cy="58" r="4" fill="#1e3a5f" />
      <path d="M48 68 Q60 76 72 68" stroke="#1e3a5f" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M60 44 L60 28" stroke="#f59e0b" strokeWidth="3" />
      <circle cx="60" cy="24" r="6" fill="#ef4444" />
    </svg>
  );
}
