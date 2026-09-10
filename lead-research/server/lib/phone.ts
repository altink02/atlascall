export type PhoneMeta = {
  raw: string | null;
  normalized: string | null;
  valid: boolean;
  country: string;
  numberType: "mobile" | "fixed" | "special" | "unknown";
  nationalPrefix: string | null;
  numberCategory: string | null;
  prefixMetadata: string;
};

/**
 * French phone normalization to E.164.
 * Prefix metadata is RESEARCH ONLY — do not encode obsolete geographic-prefix call rules.
 */
export function normalizeFrenchPhone(input: string | null | undefined): PhoneMeta {
  const raw = (input ?? "").trim();
  if (!raw) {
    return {
      raw: null,
      normalized: null,
      valid: false,
      country: "FR",
      numberType: "unknown",
      nationalPrefix: null,
      numberCategory: null,
      prefixMetadata: "empty",
    };
  }

  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (digits.startsWith("+33")) digits = `+33${digits.slice(3).replace(/\D/g, "")}`;
  else if (digits.startsWith("33") && digits.length >= 11) digits = `+${digits}`;
  else if (digits.startsWith("0")) digits = `+33${digits.slice(1)}`;
  else if (/^\d{9}$/.test(digits)) digits = `+33${digits}`;
  else if (!digits.startsWith("+")) digits = raw.replace(/[^\d]/g, "");

  const e164 = digits.startsWith("+") ? digits : null;
  const national = e164?.startsWith("+33") ? e164.slice(3) : null;
  const valid = Boolean(national && /^[1-9]\d{8}$/.test(national));

  let numberType: PhoneMeta["numberType"] = "unknown";
  let nationalPrefix: string | null = null;
  let numberCategory: string | null = null;

  if (national && valid) {
    nationalPrefix = national[0]!;
    if (nationalPrefix === "6" || nationalPrefix === "7") {
      numberType = "mobile";
      numberCategory = "FR_MOBILE";
    } else if ("12345".includes(nationalPrefix)) {
      numberType = "fixed";
      numberCategory = "FR_GEOGRAPHIC_OR_VOIP_FIXED";
    } else if (nationalPrefix === "8" || nationalPrefix === "9") {
      numberType = "special";
      numberCategory = "FR_SPECIAL_OR_NONGEO";
    }
  }

  return {
    raw,
    normalized: valid && e164 ? e164 : null,
    valid,
    country: "FR",
    numberType,
    nationalPrefix,
    numberCategory,
    prefixMetadata: JSON.stringify({
      nationalPrefix,
      note: "Research/sort metadata only. ARCEP: 01–05 no geographic-location constraint since 2023-01-01.",
    }),
  };
}
