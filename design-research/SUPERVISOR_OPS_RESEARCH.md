# Supervisor Operations Research

**Purpose:** Inform AtlasCall supervisor UX — what they need every second, every 5 minutes, end of day.

## Every second (live floor)

| Need | Pattern source | AtlasCall demo v3 |
|------|----------------|-------------------|
| Who is on a call right now | Aircall Live Activity Feed, VICIdial real-time | Wallboard tiles with duration + lead |
| Who is available vs break vs ACW | Five9 adherence, OMniLeads supervisor | Status color + label on each tile |
| Queue depth / longest wait | Dialpad wallboard, Kavkom live stats | KPI strip: queue, longest wait, abandoned |
| Which campaign is hot | Campaign-level counters | Campaign filter on wallboard |
| Alert: agent stuck in wrap-up | VICIdial stale DISPO detection | Amber tile if ACW > 2 min |

## Every 5 minutes (tactical)

| Need | Pattern | Demo v3 |
|------|---------|---------|
| Campaign answer rate dropping | Kavkom statistics | Live campaign mini-table |
| Callbacks due soon | OMniLeads callback lists | Supervisor callbacks widget |
| Agent needing coach | Whisper/barge (Dialpad) | "Monitor" action on tile (UI only) |
| Lead pool running low | VICIdial hopper alerts | Campaign leads remaining column |

## End of day (strategic)

| Need | Pattern | Demo v3 |
|------|---------|---------|
| Agent performance summary | Reports agent perf | Link to Reports from Live |
| Recording review queue | QA workflows | Recordings filter by today |
| Compliance blocks count | Suppression hits | Compliance KPI on dashboard |
| Missed callbacks | Callback missed tab | Supervisor dashboard missed count |

## Design decision

Supervisor **default landing = Live operations**, not generic dashboard cards. Dashboard remains for admins; supervisors get `/live` as home when role=supervisor.
