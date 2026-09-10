import type { ConsentStatus, ContactabilityStatus, QualificationStatus } from "./enums.js";

export type QualifyInput = {
  homeownerStatus: string;
  residenceStatus: string;
  consentStatus: string;
  phoneValid: boolean | null | undefined;
  qualificationStatus?: string;
  reviewStatus?: string;
  requireOwnerOccupier?: boolean;
  requirePrimaryResidence?: boolean;
};

export type QualifyResult = {
  contactabilityStatus: ContactabilityStatus;
  suggestedQualification: QualificationStatus;
  blockers: string[];
};

/**
 * Contactability ≠ qualification.
 * Missing/invalid authorization is a HARD blocker (not a score deduction).
 */
export function evaluateContactabilityAndQualification(input: QualifyInput): QualifyResult {
  const blockers: string[] = [];
  const consent = input.consentStatus as ConsentStatus;

  if (consent === "VALID") {
    // ok
  } else if (consent === "WITHDRAWN" || consent === "EXPIRED") {
    blockers.push(`consent_${consent.toLowerCase()}`);
  } else {
    blockers.push("consent_not_valid");
  }

  if (!input.phoneValid) blockers.push("invalid_or_missing_phone");

  if (input.requireOwnerOccupier) {
    if (
      input.homeownerStatus !== "VERIFIED_OWNER_OCCUPIER" &&
      input.homeownerStatus !== "VERIFIED_OWNER"
    ) {
      blockers.push("homeowner_not_verified");
    }
  }

  if (input.requirePrimaryResidence && input.residenceStatus !== "PRIMARY_RESIDENCE") {
    blockers.push("residence_not_primary");
  }

  const contactabilityStatus: ContactabilityStatus =
    blockers.some((b) => b.startsWith("consent_") || b === "invalid_or_missing_phone")
      ? "NOT_CALLABLE"
      : blockers.length === 0
        ? "CALLABLE"
        : "NOT_CALLABLE";

  let suggestedQualification: QualificationStatus = "NEEDS_REVIEW";
  if (input.qualificationStatus === "REJECTED" || input.qualificationStatus === "SUPPRESSED") {
    suggestedQualification = input.qualificationStatus as QualificationStatus;
  } else if (
    (input.homeownerStatus === "VERIFIED_OWNER_OCCUPIER" ||
      input.homeownerStatus === "VERIFIED_OWNER") &&
    input.residenceStatus === "PRIMARY_RESIDENCE" &&
    consent === "VALID" &&
    input.phoneValid
  ) {
    suggestedQualification = "READY_FOR_EXPORT";
  } else if (
    input.homeownerStatus === "TENANT" ||
    input.homeownerStatus === "NOT_OWNER" ||
    input.residenceStatus === "RENTED_OUT"
  ) {
    suggestedQualification = "REJECTED";
  } else if (
    input.homeownerStatus === "UNKNOWN" ||
    input.residenceStatus === "UNKNOWN" ||
    consent === "UNKNOWN" ||
    consent === "NEEDS_REVIEW" ||
    consent === "NOT_PROVIDED"
  ) {
    suggestedQualification = "NEEDS_REVIEW";
  } else {
    suggestedQualification = "QUALIFIED";
  }

  return { contactabilityStatus, suggestedQualification, blockers };
}
