/** Explicit enums — never invent ownership or consent. */

export const HOMEOWNER_STATUSES = [
  "VERIFIED_OWNER",
  "VERIFIED_OWNER_OCCUPIER",
  "OWNER_SELF_DECLARED",
  "OCCUPIER_NOT_VERIFIED",
  "TENANT",
  "NOT_OWNER",
  "UNKNOWN",
] as const;

export const RESIDENCE_STATUSES = [
  "PRIMARY_RESIDENCE",
  "SECONDARY_RESIDENCE",
  "RENTED_OUT",
  "VACANT",
  "UNKNOWN",
] as const;

export const CONSENT_STATUSES = [
  "VALID",
  "EXPIRED",
  "WITHDRAWN",
  "NOT_PROVIDED",
  "UNKNOWN",
  "NEEDS_REVIEW",
] as const;

export const QUALIFICATION_STATUSES = [
  "NEW",
  "QUALIFIED",
  "NEEDS_REVIEW",
  "REJECTED",
  "DUPLICATE",
  "SUPPRESSED",
  "READY_FOR_EXPORT",
] as const;

export const CONTACTABILITY_STATUSES = [
  "CALLABLE",
  "NOT_CALLABLE",
  "UNKNOWN",
] as const;

export const SOURCE_TYPES = [
  "FIRST_PARTY_FORM",
  "CALLBACK_REQUEST",
  "PARTNER_FEED",
  "LICENSED_PROVIDER",
  "CSV",
  "API",
  "MANUAL",
  "OTHER",
] as const;

export const REVIEW_STATUSES = ["PENDING", "IN_PROGRESS", "DONE"] as const;

export type HomeownerStatus = (typeof HOMEOWNER_STATUSES)[number];
export type ResidenceStatus = (typeof RESIDENCE_STATUSES)[number];
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];
export type QualificationStatus = (typeof QUALIFICATION_STATUSES)[number];
export type ContactabilityStatus = (typeof CONTACTABILITY_STATUSES)[number];
