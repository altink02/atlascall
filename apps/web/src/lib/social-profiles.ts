/**
 * Public social profiles for marketing surfaces (footer, etc.).
 * Override with NEXT_PUBLIC_LINKEDIN_URL / NEXT_PUBLIC_X_URL when handles change.
 */
export type SocialProfile = {
  id: "linkedin" | "x";
  label: string;
  href: string;
};

export const SOCIAL_PROFILES: readonly SocialProfile[] = [
  {
    id: "linkedin",
    label: "LinkedIn",
    href:
      process.env.NEXT_PUBLIC_LINKEDIN_URL?.trim() ||
      "https://www.linkedin.com/company/chezrelais-ak",
  },
  {
    id: "x",
    label: "X (Twitter)",
    href: process.env.NEXT_PUBLIC_X_URL?.trim() || "https://x.com/chezrelaisak",
  },
];
