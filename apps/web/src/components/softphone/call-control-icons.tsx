/** Call-control SVGs (softphone / agent desk) — no emoji. */

type IconProps = {
  className?: string | undefined;
  title?: string | undefined;
};

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
  focusable: false as const,
};

export function IconMic({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
      <path d="M19 11a7 7 0 0 1-14 0" />
      <path d="M12 18v3" />
      <path d="M8 21h8" />
    </svg>
  );
}

/** Microphone with slash — mute / mic off. */
export function IconMicOff({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <path d="M15 9.34V6a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 11" />
      <path d="M19 11a6.9 6.9 0 0 1-.4 2.3" />
      <path d="M12 19v2" />
      <path d="M8 21h8" />
      <path d="M2 2l20 20" />
    </svg>
  );
}

export function IconHold({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

export function IconPlay({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M7 4v16l13-8Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconPhone({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.37 1.9.72 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.35 1.85.59 2.81.72A2 2 0 0 1 22 16.92Z" />
    </svg>
  );
}

export function IconPhoneOff({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.35 1.85.59 2.81.72a2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.4 19.4 0 0 1-3.33-2.55" />
      <path d="M7.36 11.1A19.7 19.7 0 0 1 5.12 8.1 19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.37 1.9.72 2.81a2 2 0 0 1-.45 2.11L8.09 9.91" />
      <path d="M22 2 2 22" />
    </svg>
  );
}

export function IconTransfer({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M17 3v6h-6" />
      <path d="m21 7-8 8" />
      <path d="M7 21v-6h6" />
      <path d="m3 17 8-8" />
    </svg>
  );
}

export function IconKeypad({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="4" y="4" width="4" height="4" rx="0.75" />
      <rect x="10" y="4" width="4" height="4" rx="0.75" />
      <rect x="16" y="4" width="4" height="4" rx="0.75" />
      <rect x="4" y="10" width="4" height="4" rx="0.75" />
      <rect x="10" y="10" width="4" height="4" rx="0.75" />
      <rect x="16" y="10" width="4" height="4" rx="0.75" />
      <rect x="4" y="16" width="4" height="4" rx="0.75" />
      <rect x="10" y="16" width="4" height="4" rx="0.75" />
      <rect x="16" y="16" width="4" height="4" rx="0.75" />
    </svg>
  );
}

export function IconPen({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}
