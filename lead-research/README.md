# Lead Research (local)

Simple local tool to find / import people, then export for calling.

```bash
cd lead-research
npm install
npm run dev:all
```

- UI: http://localhost:5177  
- API: http://127.0.0.1:4177  

## How to use (3 steps)

1. **Search** — pick a department; the app searches every city and saves progress until done.  
2. **Import CSV** — paste people with **phones** (best for calling).  
3. **Export** — only rows with a valid phone.

**Options** — department, speed, address cleanup.

Tabs: **All** · **With phone** · **Ready to export**. Sort/filter by zone in the list.

## Modules (already in code)

| Module | Role |
|--------|------|
| Discovery (people) | Walks communes, open residential data |
| Geography | Postal → dept / region / zone |
| Phone normalize | FR E.164 |
| Enrichment stubs | Ready to plug licensed phone lookup later |
| Import / Export | CSV in/out |

The program runs the search — you don’t scrape by hand. Open data often has **addresses only**; phones come from Import or a licensed module later.
