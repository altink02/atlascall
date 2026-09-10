export type ScoreInput = {
  homeownerStatus: string;
  residenceStatus: string;
  consentStatus: string;
  phoneValid: boolean;
  hasAddress: boolean;
  leadType: string;
  isDuplicate: boolean;
};

export type ScoreResult = {
  score: number;
  breakdown: Record<string, number>;
  version: string;
};

/** Soft scoring. Authorization blockers are handled separately in qualify.ts. */
export function scoreLead(input: ScoreInput): ScoreResult {
  const breakdown: Record<string, number> = {};
  let score = 0;

  const add = (k: string, v: number) => {
    breakdown[k] = v;
    score += v;
  };

  if (input.homeownerStatus === "VERIFIED_OWNER_OCCUPIER") add("verified_owner_occupier", 55);
  else if (input.homeownerStatus === "VERIFIED_OWNER") add("verified_owner", 30);
  else if (input.homeownerStatus === "OWNER_SELF_DECLARED") add("owner_self_declared", 10);
  else if (input.homeownerStatus === "TENANT" || input.homeownerStatus === "NOT_OWNER")
    add("not_owner", -50);

  if (input.residenceStatus === "PRIMARY_RESIDENCE") add("primary_residence", 20);
  else if (input.residenceStatus === "RENTED_OUT") add("rented_out", -40);
  else if (input.residenceStatus === "VACANT") add("vacant", -20);

  if (input.leadType === "REQUESTED_CALLBACK") add("requested_callback", 50);
  if (input.phoneValid) add("valid_phone", 10);
  if (input.hasAddress) add("complete_address", 10);
  if (input.isDuplicate) add("duplicate", -30);

  // Consent does NOT add points that unlock calling — missing consent is a hard blocker elsewhere.
  if (input.consentStatus === "VALID") add("consent_present", 5);

  return { score, breakdown, version: "score_v1" };
}
