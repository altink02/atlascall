"use client";

import { safeExternalHref } from "@/lib/safe-url";

type Props = {
  href: string;
  className?: string | undefined;
  children: React.ReactNode;
};

/** Renders an external https link only after protocol/host validation. */
export function SafeExternalLink({ href, className, children }: Props) {
  const safe = safeExternalHref(href);
  if (!safe) return null;
  return (
    <a href={safe} target="_blank" rel="noreferrer noopener" className={className}>
      {children}
    </a>
  );
}
