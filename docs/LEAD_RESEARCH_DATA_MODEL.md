# Lead Research — Data Model

SQLite tables in `lead-research/data/lead-research.db`.

## `leads`

Core research row. Key groups:

| Group | Fields |
|-------|--------|
| Identity | firstName, lastName, fullName, email |
| Phone | phoneRaw, phoneNormalized, phoneValid, phoneNumberType, phoneNationalPrefix, phonePrefixMetadata |
| Property | address, postalCode, commune, inseeCommuneCode, departmentCode/Name, region, serviceZone, lat/lng, geoSource |
| Ownership | homeownerStatus, ownershipSource/Evidence/Confidence/VerifiedAt |
| Residence | residenceStatus, residenceSource/Evidence/Confidence/VerifiedAt |
| Source | sourceType, sourceProvider, externalLeadId, originalSource, sourceUrl, importedAt |
| Consent | consentStatus/Date/Source/Scope/Purpose/Evidence/Version |
| Requested callback | leadType, requestDate, requestedService, requestEvidence, callbackDeadline |
| Qualification | leadScore, scoreBreakdown, qualificationStatus, contactabilityStatus, rejectionReason, reviewStatus |
| Campaign | campaign, exportBatchId, tags, researchNotes |
| Dedupe | duplicateOfId, duplicateKind |

### Critical distinctions

- `qualificationStatus` ≠ `contactabilityStatus`
- Homeowner/consent default to **UNKNOWN** — never auto `true`
- Phone prefix metadata is research-only (no obsolete geographic dial rules)

## `audit_events`

Import, edit, review, export, bulk actions.

## `export_batches`

Who/when/count/preset/filters for each export.

## `saved_views`

Named filter JSON (P0 basic).
