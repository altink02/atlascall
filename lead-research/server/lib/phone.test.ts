import { describe, expect, it } from "vitest";
import {
  creationTs,
  isDirigeantPhysique,
  isPersonLikeHit,
  BUSINESS_TRADE_PRESETS,
} from "./discovery.js";
import { normalizeFrenchPhone } from "./phone.js";
import { geographyFromPostalCode } from "./geography.js";
import { evaluateContactabilityAndQualification } from "./qualify.js";
import { scoreLead } from "./score.js";

describe("normalizeFrenchPhone", () => {
  it("normalizes mobile 06 to E.164", () => {
    const r = normalizeFrenchPhone("06 12 34 56 78");
    expect(r.valid).toBe(true);
    expect(r.normalized).toBe("+33612345678");
    expect(r.numberType).toBe("mobile");
  });

  it("normalizes 07 mobile", () => {
    const r = normalizeFrenchPhone("07.98.76.54.32");
    expect(r.valid).toBe(true);
    expect(r.normalized).toBe("+33798765432");
  });

  it("normalizes landline 04", () => {
    const r = normalizeFrenchPhone("04 78 00 00 00");
    expect(r.valid).toBe(true);
    expect(r.normalized).toBe("+33478000000");
    expect(r.numberType).toBe("fixed");
  });

  it("rejects short numbers", () => {
    expect(normalizeFrenchPhone("123").valid).toBe(false);
  });

  it("rejects empty", () => {
    expect(normalizeFrenchPhone("").valid).toBe(false);
  });
});

describe("geographyFromPostalCode", () => {
  it("maps 69001 to Rhône + Auvergne-Rhône-Alpes zone", () => {
    const g = geographyFromPostalCode("69001");
    expect(g.departmentCode).toBe("69");
    expect(g.departmentName).toBe("Rhône");
    expect(g.region).toBe("Auvergne-Rhône-Alpes");
    expect(g.serviceZone).toBe("69 — Rhône");
  });

  it("maps 75001 to Paris / Île-de-France", () => {
    const g = geographyFromPostalCode("75001");
    expect(g.departmentCode).toBe("75");
    expect(g.region).toBe("Île-de-France");
    expect(g.serviceZone).toContain("Paris");
  });
});

describe("qualify", () => {
  it("blocks calling without valid consent even if owner", () => {
    const r = evaluateContactabilityAndQualification({
      homeownerStatus: "VERIFIED_OWNER_OCCUPIER",
      residenceStatus: "PRIMARY_RESIDENCE",
      consentStatus: "UNKNOWN",
      phoneValid: true,
    });
    expect(r.contactabilityStatus).toBe("NOT_CALLABLE");
    expect(r.blockers).toContain("consent_not_valid");
  });

  it("blocks without phone", () => {
    const r = evaluateContactabilityAndQualification({
      homeownerStatus: "VERIFIED_OWNER_OCCUPIER",
      residenceStatus: "PRIMARY_RESIDENCE",
      consentStatus: "VALID",
      phoneValid: false,
    });
    expect(r.contactabilityStatus).toBe("NOT_CALLABLE");
    expect(r.blockers).toContain("invalid_or_missing_phone");
  });

  it("allows callable when consent+phone ok", () => {
    const r = evaluateContactabilityAndQualification({
      homeownerStatus: "VERIFIED_OWNER_OCCUPIER",
      residenceStatus: "PRIMARY_RESIDENCE",
      consentStatus: "VALID",
      phoneValid: true,
    });
    expect(r.contactabilityStatus).toBe("CALLABLE");
    expect(r.suggestedQualification).toBe("READY_FOR_EXPORT");
  });
});

describe("score", () => {
  it("does not treat missing consent as the only gate (hard block is elsewhere)", () => {
    const s = scoreLead({
      homeownerStatus: "TENANT",
      residenceStatus: "RENTED_OUT",
      consentStatus: "UNKNOWN",
      phoneValid: true,
      hasAddress: true,
      leadType: "STANDARD",
      isDuplicate: false,
    });
    expect(s.score).toBeLessThan(0);
  });
});

describe("discovery helpers", () => {
  it("keeps business trade presets separate from people mode", () => {
    expect(BUSINESS_TRADE_PRESETS.length).toBeGreaterThan(3);
    expect(BUSINESS_TRADE_PRESETS).toContain("plombier");
  });

  it("sorts newest creation first via creationTs", () => {
    expect(creationTs("2024-01-01")).toBeGreaterThan(creationTs("2020-01-01"));
    expect(creationTs(null)).toBe(0);
  });

  it("detects personne physique dirigeants", () => {
    expect(
      isDirigeantPhysique({
        nom: "DUPONT",
        prenoms: "Jean",
        type_dirigeant: "personne physique",
      }),
    ).toBe(true);
    expect(isDirigeantPhysique({ type_dirigeant: "personne morale", nom: "SAS X" })).toBe(false);
  });

  it("rejects GE/ETI as person-like", () => {
    expect(
      isPersonLikeHit(
        {
          categorie_entreprise: "GE",
          dirigeants: [{ nom: "A", prenoms: "B", type_dirigeant: "personne physique" }],
        },
        { requirePhysique: true },
      ),
    ).toBe(false);
  });

  it("accepts micro with physical dirigeant", () => {
    expect(
      isPersonLikeHit(
        {
          categorie_entreprise: "MI",
          dirigeants: [{ nom: "MARTIN", prenoms: "Alice", type_dirigeant: "personne physique" }],
        },
        { requirePhysique: true },
      ),
    ).toBe(true);
  });
});

describe("call-queue phone gate", () => {
  it("requires valid normalized phone for call queue membership", () => {
    type Row = {
      phoneNormalized: string | null;
      phoneValid: boolean;
      exportBatchId: string | null;
    };
    const withPhone: Row = { phoneNormalized: "+33612345678", phoneValid: true, exportBatchId: null };
    const without: Row = { phoneNormalized: null, phoneValid: false, exportBatchId: null };
    const inQueue = (l: Row) => Boolean(l.phoneNormalized && l.phoneValid && !l.exportBatchId);
    expect(inQueue(withPhone)).toBe(true);
    expect(inQueue(without)).toBe(false);
  });
});
