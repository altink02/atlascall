# Lead Research — Sources

## Allowed (organize / import)

- First-party website forms
- Explicit callback / information requests
- Licensed lead providers (with contract + documented consent)
- Documented partner feeds
- Customer-provided lists with lawful basis evidence
- Datasets whose terms allow the intended processing

## Source types (enum)

`FIRST_PARTY_FORM` · `CALLBACK_REQUEST` · `PARTNER_FEED` · `LICENSED_PROVIDER` · `CSV` · `API` · `MANUAL` · `OTHER`

## Not built / not allowed

- CAPTCHA / login bypass
- Scraping private accounts or defeating paywalls
- Harvesting hidden personal data
- Fabricating consent or homeowner status
- Treating “found on Google” as calling permission

See CNIL guidance on reuse of data published online for commercial purposes.

## Implemented discovery adapters

| Source | Use | Notes |
|--------|-----|--------|
| [API Recherche d'entreprises](https://recherche-entreprises.api.gouv.fr/docs/) | Keyword + department; prefer newest via client `date_creation` sort | `POST /api/discover` — candidates only |
| [BAN api-adresse](https://api-adresse.data.gouv.fr/) | Address / geo polish | No phones |
| CSV import | Lawful lists with mapping | Can carry phone + consent evidence if present |

Open-data company/dirigeant hits stamp `foundAt` but stay `consent=UNKNOWN` / no phone until human evidence.
