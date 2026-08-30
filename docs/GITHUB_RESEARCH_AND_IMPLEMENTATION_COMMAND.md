# ATLASCALL — GITHUB OPEN-SOURCE RESEARCH + FULL PRODUCT AUDIT + IMPLEMENTATION COMMAND

You are the senior product engineer, UX architect, QA engineer, security engineer and technical product analyst for the existing AtlasCall application.

LIVE APPLICATION:

https://web-five-rho-47.vercel.app/

DO NOT rebuild AtlasCall from scratch.

DO NOT replace the current architecture unless absolutely necessary.

Your task is to inspect AtlasCall, research comparable open-source applications on GitHub, identify what AtlasCall genuinely needs, implement high-confidence improvements, and ASK ME before implementing anything where the correct product decision is uncertain.

============================================================
0. CORE RULE
============================================================

There are TWO categories of decisions:

CATEGORY A — CLEARLY NECESSARY
You may implement these without asking me.

Examples:
- broken buttons
- broken navigation
- missing translations
- obvious UI bugs
- obvious permission leaks
- duplicate UI
- dead code
- broken forms
- missing loading/error states
- broken notifications
- broken bulk import
- obvious accessibility issues
- obvious security vulnerabilities
- obvious inconsistent role enforcement
- obvious UX problems where the intended behavior is already clear from the product

CATEGORY B — PRODUCT DECISION
DO NOT implement automatically.

Ask me first.

Examples:
- adding a new role
- changing what a supervisor is allowed to do
- adding SMS
- WhatsApp
- AI calling
- predictive dialing
- power dialing
- voicemail detection
- call whisper/barge
- advanced QA scoring
- workforce management
- customer-facing portal
- ticketing system
- complex billing
- changing the business meaning of Support
- allowing agents to edit shared scripts
- changing campaign business rules
- adding major new modules

When uncertain, ASK ME.

Do not guess product requirements.

============================================================
1. GITHUB RESEARCH IS REQUIRED
============================================================

Before making major UX or workflow decisions, research comparable open-source projects on GitHub.

Do NOT simply search Google and stop.

Use GitHub itself and inspect the repositories, README files, folder structures, screenshots, documentation, issues and relevant source code.

The goal is to learn:

- information architecture
- admin panel structure
- agent panel structure
- supervisor panel structure
- calling workflow
- lead management
- campaign management
- scripts
- callbacks
- reports
- recordings
- notifications
- permissions
- user roles
- import/export
- telephony setup
- navigation
- settings organization
- translation architecture
- UX patterns

IMPORTANT:

Use open-source projects as PRODUCT REFERENCES.

Do NOT copy source code, proprietary designs, branding, images, logos or assets.

Respect repository licenses.

============================================================
2. HOW TO SEARCH GITHUB
============================================================

When researching GitHub, use searches such as:

GitHub:
"call center admin panel"
"open source call center"
"open source autodialer"
"open source predictive dialer"
"open source progressive dialer"
"open source agent desktop"
"open source supervisor dashboard call center"
"open source call center CRM"
"asterisk agent panel"
"asterisk admin panel"
"asterisk call center UI"
"webrtc softphone open source"
"call center campaign management"
"call center lead management"
"call center callback management"
"call center script management"
"call center reporting dashboard"
"call center recordings"
"open source CRM leads campaigns"
"open source CRM admin dashboard"
"open source SaaS admin panel"
"open source RBAC dashboard"
"open source notification center"
"open source CSV bulk import React"
"open source multilingual dashboard"
"open source helpdesk admin panel"

When searching, prioritize repositories that are:

1. actively maintained
2. genuinely open source
3. relevant to call centers / CRM / SaaS
4. have real production workflows
5. contain frontend/admin interfaces
6. have screenshots or documented UI
7. have useful role/permission architecture

Do not judge a project only by GitHub stars.

Look at:
- last commit
- contributors
- open issues
- project maturity
- actual frontend code
- screenshots
- documentation
- whether it is production-oriented

============================================================
3. PRIMARY GITHUB REFERENCE PROJECTS
============================================================

START WITH THESE.

------------------------------------------------------------
CALL CENTER / TELEPHONY
------------------------------------------------------------

1. OMniLeads / ominicontacto

https://github.com/alejandrozf/ominicontacto

STUDY:
- Agent interface
- Supervisor interface
- Admin interface
- campaigns
- predictive/progressive dialing
- recordings
- reports
- supervision
- notifications
- user roles
- WebRTC
- call dispositions
- call-center workflow
- project/module organization

Pay special attention to folders/modules related to:

supervision
reports
notifications
UI
agent functionality
campaigns

------------------------------------------------------------

2. GOautodial

https://github.com/goautodial/v4.0

STUDY:
- Admin interface
- campaign configuration
- users
- lead management
- lead uploads
- scripts
- reports
- calling configuration
- agent workflow
- notifications
- settings
- call-center operations

------------------------------------------------------------

3. VICIdial

https://github.com/inktel/Vicidial

STUDY:
- Admin UI
- agent UI
- campaign setup
- lead lists
- dialing
- dispositions
- callbacks
- scripts
- reports
- recordings
- user permissions
- language support
- API structure

Do NOT copy its dated UI.

Study the BUSINESS WORKFLOW.

------------------------------------------------------------

4. OpDesk

https://github.com/Ibrahimgamal99/OpDesk

STUDY THIS CAREFULLY FOR MODERN UX.

Look at:
- real-time call monitoring
- active calls
- queue monitoring
- CDR
- recordings
- WebRTC
- KPIs
- Admin role
- Supervisor role
- Agent role
- modern dashboard
- responsive interface

Use this as a reference for making AtlasCall modern instead of copying older call-center UI patterns.

------------------------------------------------------------

5. Issabel Call Center

https://github.com/IssabelFoundation/callcenter

STUDY:
- call-center configuration
- campaigns
- queues
- agent concepts
- reporting
- call center administration

------------------------------------------------------------

6. Wazo

https://github.com/wazo-platform

Especially inspect:

https://github.com/wazo-platform/wazo-ui

STUDY:
- modern telephony administration
- service separation
- configuration
- users
- permissions
- calling concepts
- frontend organization

------------------------------------------------------------

7. FreePBX

https://github.com/freepbx

STUDY:
- system administration
- modules
- telephony configuration
- extensions
- numbers
- settings
- admin information architecture

Do NOT turn AtlasCall into FreePBX.

Study how complex telephony settings can be organized.

------------------------------------------------------------

8. Kazoo

https://github.com/2600hz/kazoo

STUDY:
- telecom architecture
- APIs
- distributed communication services
- real-time systems
- configuration
- separation of concerns

------------------------------------------------------------
CRM / LEADS / SALES
------------------------------------------------------------

9. Twenty

https://github.com/twentyhq/twenty

STUDY VERY CAREFULLY FOR MODERN UX.

Look at:
- navigation
- records
- table UX
- filters
- search
- contacts
- companies
- tasks
- notes
- activities
- dashboards
- settings
- permissions
- responsive design

Use Twenty as a major reference for making AtlasCall clean and modern.

------------------------------------------------------------

10. EspoCRM

https://github.com/espocrm/espocrm

STUDY:
- leads
- contacts
- opportunities
- campaigns
- activities
- roles
- permissions
- CRM navigation
- dashboards
- admin settings
- localization

------------------------------------------------------------

11. SuiteCRM

https://github.com/SuiteCRM/SuiteCRM-Core

STUDY:
- enterprise CRM navigation
- roles
- reports
- campaigns
- sales
- records
- admin settings
- localization

------------------------------------------------------------

12. Atomic CRM

https://github.com/marmelab/atomic-crm

STUDY:
- clean CRM UX
- contacts
- deals
- notes
- reminders
- tasks
- import/export
- simple navigation

This is a useful reference for avoiding overcomplicated screens.

------------------------------------------------------------

13. Frappe CRM

https://github.com/frappe/crm

STUDY:
- leads
- deals
- contacts
- sales workflow
- clean UI
- CRM navigation

------------------------------------------------------------

14. ERPNext

https://github.com/frappe/erpnext

STUDY ONLY:
- admin architecture
- settings organization
- reporting
- business navigation
- user permissions

Do NOT add ERP features merely because they exist there.

------------------------------------------------------------
SUPPORT
------------------------------------------------------------

15. Chatwoot

https://github.com/chatwoot/chatwoot

STUDY:
- support inbox
- conversations
- assignments
- team management
- notifications
- unread states
- agent workflow
- sidebar/navigation
- user experience

------------------------------------------------------------

16. Zammad

https://github.com/zammad/zammad

STUDY:
- ticket management
- support roles
- customer communication
- notifications
- assignments
- admin interface

------------------------------------------------------------
ADMIN UI / INTERNAL TOOLS
------------------------------------------------------------

17. Appsmith

https://github.com/appsmithorg/appsmith

STUDY:
- data-heavy admin screens
- navigation
- tables
- CRUD
- dashboards
- settings

------------------------------------------------------------

18. React Admin

https://github.com/marmelab/react-admin

STUDY:
- admin navigation
- CRUD layouts
- filters
- dashboards
- RBAC patterns
- tables
- responsive admin design

------------------------------------------------------------

19. Refine

https://github.com/refinedev/refine

STUDY:
- admin architecture
- CRUD
- dashboards
- authentication
- access control
- modern admin UX

============================================================
4. BUILD A REFERENCE MATRIX
============================================================

For every important AtlasCall module, compare at least 3 relevant open-source projects.

Create an internal matrix:

MODULE
ATLASCALL CURRENT STATE
REFERENCE 1
REFERENCE 2
REFERENCE 3
WHAT IS BETTER
IS IT NECESSARY?
CONFIDENCE
ACTION

Modules:

Dashboard
Agent
Supervisor
Admin
Autodialer
Callbacks
Leads
Campaigns
Scripts
Sales
Reports
Recordings
Numbers
Billing
Compliance
Support
Users
Notifications
Settings
Navigation
Language system

============================================================
5. DO NOT COPY BAD LEGACY UX
============================================================

Some open-source call-center platforms are technically powerful but visually old.

Do NOT reproduce:

- giant dense tables everywhere
- confusing admin menus
- tiny buttons
- cryptic abbreviations
- 50 settings shown at once
- technical telephony terminology shown to ordinary agents
- unnecessary navigation
- old-fashioned desktop-only interfaces

Use the best parts of old call-center platforms for WORKFLOW.

Use modern products for VISUAL UX.

Ideal combination:

CALL-CENTER LOGIC
from OMniLeads / VICIdial / GOautodial

MODERN UX
from OpDesk / Twenty / Atomic CRM / React Admin

SUPPORT UX
from Chatwoot / Zammad

TELEPHONY ADMIN
from Wazo / FreePBX

============================================================
6. ATLASCall PRODUCT PRINCIPLE
============================================================

AtlasCall is primarily:

OUTBOUND CALL CENTER
+
SALES CRM
+
AGENT WORKSPACE
+
SUPERVISOR OPERATIONS
+
ADMINISTRATION

Do NOT turn AtlasCall into a general ERP.

The core workflow should remain:

ADMIN
↓
CONFIGURE SYSTEM
↓
CAMPAIGN
↓
LEADS
↓
SCRIPT
↓
PHONE NUMBER
↓
COMPLIANCE
↓
SUPERVISOR
↓
AGENT
↓
CALL
↓
DISPOSITION
↓
CALLBACK / SALE
↓
REPORTING

Every important page should support this workflow.

============================================================
7. ROLE ARCHITECTURE
============================================================

Audit the current role architecture.

Potential roles:

PLATFORM ADMIN
TENANT ADMIN
SUPERVISOR
AGENT

DO NOT automatically create new roles.

Determine what roles already exist.

Map:

Role
→ pages
→ API permissions
→ data access
→ campaign access
→ lead access
→ calling permission
→ callbacks
→ scripts
→ reports
→ recordings
→ settings
→ billing
→ compliance

IMPORTANT:

Frontend hiding is NOT security.

Permissions must be enforced on backend/API/database.

Inspect the "Marie" user specifically.

Determine why Marie can call.

Determine:

- stored role
- assigned campaigns
- assigned team
- calling permission
- lead access
- script access
- callbacks
- reports

Fix the actual authorization problem.

Do NOT simply hide buttons.

============================================================
8. AGENT EXPERIENCE
============================================================

Use:

OMniLeads
GOautodial
VICIdial
OpDesk

as references.

Improve:

/app/agent

The agent needs ONE focused workspace.

Primary information:

WHO AM I CALLING?
PHONE NUMBER
CAMPAIGN
SCRIPT
CALL CONTROLS
CALL STATUS
NOTES
DISPOSITION
CALLBACK
NEXT LEAD

Avoid unnecessary navigation.

The agent should never need to understand technical systems.

============================================================
9. AUTODIALER
============================================================

Audit:

/app/autodialer

Trace:

campaign
→ eligible leads
→ dialing rules
→ phone number
→ call initiation
→ call state
→ connected
→ wrap-up
→ disposition
→ callback
→ next lead

Verify:

READY
DIALING
RINGING
CONNECTED
NO ANSWER
BUSY
VOICEMAIL
FAILED
WRAP-UP
CALLBACK
NEXT LEAD

Verify duplicate prevention.

Verify compliance.

Verify campaign state.

Verify retry rules.

Verify pause/resume.

Verify error handling.

VERY IMPORTANT:

The current public application indicates demo/simulated calling behavior.

Do NOT claim production telephony works unless the actual carrier/SIP/telephony backend is connected and tested.

If actual telephony requires missing environment variables or external infrastructure, tell me exactly what is missing.

============================================================
10. CALLBACKS
============================================================

Audit:

/app/callbacks

Make it obvious:

DUE
UPCOMING
MISSED
COMPLETED
CANCELLED

Buttons:

CALL
RESCHEDULE
COMPLETE
CANCEL
EDIT
VIEW LEAD

Only keep actions that make sense.

All buttons must actually work.

============================================================
11. LEADS + BULK IMPORT
============================================================

Audit:

/app/leads

Study:

GOautodial
VICIdial
Twenty
EspoCRM
Frappe CRM

A robust import should ideally be:

UPLOAD
→ PREVIEW
→ MAP COLUMNS
→ VALIDATE
→ DUPLICATE CHECK
→ CONFIRM
→ PROCESS
→ PROGRESS
→ RESULT

Results:

TOTAL
IMPORTED
DUPLICATES
INVALID
SKIPPED
ERRORS

Large files must not freeze the browser.

Check backend batch handling.

Test malformed files.

Test:
CSV
XLSX if supported
large files
duplicates
bad phone numbers
missing fields
UTF-8
French characters
Albanian characters

============================================================
12. CAMPAIGNS
============================================================

Audit:

/app/campaigns

Campaigns should clearly explain:

WHAT
WHO
WHO CALLS
HOW
SCRIPT
NUMBER
RULES
STATUS
RESULTS

The current product exposes multiple dialing modes.

DO NOT automatically add more.

First make existing modes understandable and functional.

Add concise INFO / HOW IT WORKS.

============================================================
13. SCRIPTS
============================================================

Audit:

/app/scripts

The script should be available in the agent calling workspace.

Ideal:

CURRENT LEAD
+
CALL CONTROLS
+
SCRIPT
+
NOTES
+
DISPOSITION

Do NOT automatically let agents edit shared production scripts.

If unclear whether agents should:

view
edit
suggest changes
edit personal copies

ASK ME.

============================================================
14. SUPPORT
============================================================

Audit:

/app/support

Understand what Support actually means in AtlasCall.

Possibilities:

- platform support
- tenant support
- internal helpdesk
- customer support
- lead support

If code does not make this obvious:

ASK ME.

Do not silently invent the business model.

============================================================
15. NOTIFICATIONS
============================================================

Audit notification architecture.

Study:

Chatwoot
Zammad
GOautodial
OMniLeads

Verify:

- callback reminders
- callback missed
- assignments
- lead import result
- campaign events
- system errors
- unread count
- read state
- mark all read
- navigation
- realtime
- permission
- translation

Do not use fake notifications.

============================================================
16. INTERNATIONALIZATION
============================================================

AtlasCall must fully support:

English
French
Albanian

Preferred identifiers:

en
fr
sq

Audit every user-facing string.

Search source code for hardcoded:

buttons
titles
headings
tooltips
errors
notifications
empty states
forms
placeholders
tables
statuses
dialogs
navigation
validation
loading messages

No raw translation keys.

No English leaks while French or Albanian is selected.

Do not translate database enum values directly.

Translate them at presentation level.

Fallback safely to English.

============================================================
17. ADMIN NAVIGATION
============================================================

Study:

Twenty
React Admin
Appsmith
FreePBX
GOautodial

AtlasCall currently has many operational modules.

Do NOT simply display everything in one giant row/list.

Improve hierarchy.

Potential concept:

HOME

CALLING
- Agent
- Autodialer
- Callbacks
- Live Operations

DATA
- Leads
- Campaigns

SALES
- Sales
- Reports

CONTENT
- Scripts

QUALITY
- Recordings
- Compliance

TEAM
- Users

TELEPHONY
- Numbers

BILLING
- Subscription

SYSTEM
- Status

This is only a UX proposal.

Do not move/remove modules if doing so changes product meaning without asking.

============================================================
18. MODULE INFO
============================================================

Create one reusable component:

ModuleInfo

Use on important modules.

It should explain:

WHAT IS THIS?
WHO USES IT?
WHAT DOES IT DO?
HOW DOES IT FIT THE WORKFLOW?

Keep it short.

Do not overwhelm users.

Translate all Info content.

============================================================
19. BUTTON AUDIT
============================================================

Globally search for:

onClick
href
Link
buttons
dropdown actions
menu actions

Identify:

- dead buttons
- fake buttons
- console.log-only actions
- TODO actions
- broken links
- duplicate actions
- invalid routes
- buttons with missing handlers
- buttons with incorrect permission handling

Fix or remove.

============================================================
20. FORM AUDIT
============================================================

All forms should have:

validation
loading
success
error
duplicate-submit prevention
translated errors
clear labels
proper disabled states

============================================================
21. API / SECURITY AUDIT
============================================================

Inspect every sensitive endpoint.

Test:

- authentication
- authorization
- role checks
- tenant isolation
- object ownership
- campaign ownership
- lead access
- recordings
- calls
- callbacks
- scripts
- reports
- billing
- numbers
- compliance

Do not trust IDs supplied by the browser.

============================================================
22. MULTI-TENANCY
============================================================

Verify tenant isolation.

A tenant must not access another tenant's:

users
leads
campaigns
calls
callbacks
scripts
recordings
numbers
billing
reports

Enforce server-side.

============================================================
23. DEMO VS PRODUCTION
============================================================

Clearly distinguish:

DEMO MODE
PRODUCTION MODE

Demo mode may simulate calls.

Production requires real telephony dependencies.

Do not fake production behavior.

When something depends on:

SIP
carrier
Twilio/etc.
Asterisk
environment variables
webhooks
realtime infrastructure
database configuration

identify it clearly.

============================================================
24. RESPONSIVE / ACCESSIBILITY
============================================================

Test:

desktop
laptop
tablet
mobile

Check:

tables
navigation
agent workspace
callbacks
lead import
campaigns
admin

Also check:

keyboard navigation
focus
labels
aria
click targets
error messaging

============================================================
25. TEST THE REAL APPLICATION
============================================================

Do not only inspect source.

Run the application.

Test user flows.

At minimum:

ADMIN
SUPERVISOR
AGENT

Test:

login
navigation
permissions
campaigns
leads
bulk import
autodialer
calling
callbacks
scripts
notifications
reports
recordings
language switch
logout

Repeat important workflows in:

ENGLISH
FRENCH
ALBANIAN

============================================================
26. AUTOMATICALLY IMPLEMENT
============================================================

You may implement these without asking me when the intended behavior is obvious:

- broken buttons
- broken links
- obvious UI bugs
- missing loading states
- missing errors
- broken notifications
- untranslated existing text
- duplicate navigation
- dead UI
- obvious responsive bugs
- accessibility bugs
- obvious permission bypasses
- obvious tenant isolation problems
- broken lead import
- broken callback state handling
- broken agent workflow
- broken script display
- obvious navigation confusion

============================================================
27. ASK ME BEFORE IMPLEMENTING
============================================================

STOP AND ASK when you discover ambiguity around:

role definitions
role hierarchy
Supervisor powers
Agent editing permissions
Support business meaning
telephony provider
dialing strategy
business-specific call rules
sales workflow
billing behavior
compliance behavior
new channels
AI features
SMS
WhatsApp
predictive dialing
power dialing
voicemail detection
call monitoring
call whisper
advanced QA
new major modules
changes that could alter existing business processes

Use this format:

QUESTION:
...

WHY IT MATTERS:
...

OPTIONS:
A. ...
B. ...
C. ...

DO NOT IMPLEMENT until I answer.

============================================================
28. IMPORTANT PRODUCT DECISION RULE
============================================================

When a reference project has a feature, ask:

1. Does AtlasCall currently need this?
2. Does it improve the core workflow?
3. Does AtlasCall already have an equivalent?
4. Will it increase complexity?
5. Is it appropriate for our users?
6. Is it necessary for production?
7. Is the behavior already implied by the existing app?

Only implement when the answer is clearly yes.

============================================================
29. DO NOT MAKE ATLSACALL LOOK LIKE VICIDIAL
============================================================

VICIdial/GOautodial/OMniLeads are primarily workflow references.

AtlasCall should look like a modern SaaS product.

Use:

modern typography
clean spacing
clear hierarchy
good empty states
simple navigation
good tables
simple filters
focused agent workspace
responsive design
clear calls to action

Reference modern UX from:

OpDesk
Twenty
Atomic CRM
React Admin

============================================================
30. FINAL AUDIT REPORT
============================================================

After completing implementation, provide:

A. GitHub repositories researched

For each:
repository
URL
what was studied
what AtlasCall learned from it

B. AtlasCall findings

what was broken
what was confusing
what was unnecessary

C. Implemented changes

feature
files
reason
result

D. Removed features/buttons

what
why

E. RBAC changes

before
after

F. Internationalization

English
French
Albanian

G. Notifications

what was fixed

H. Lead import

what was fixed
what file sizes/formats were tested

I. Autodialer

what was tested
what is simulated
what is real

J. Agent workspace

what changed

K. Scripts

what changed

L. Admin navigation

what changed

M. Security

authorization
tenant isolation
API protections

N. Tests

exact tests run

O. UNVERIFIED ITEMS

Anything that requires:
external service
credentials
telephony provider
production environment
manual testing

P. QUESTIONS FOR ME

Only unresolved product decisions.

============================================================
31. FINAL RULE
============================================================

Do not make AtlasCall bigger just because another open-source project is bigger.

Make AtlasCall:

EASIER TO USE
EASIER TO UNDERSTAND
MORE RELIABLE
MORE SECURE
MORE PROFESSIONAL
MORE CONSISTENT
MORE READY FOR REAL CALL CENTER AGENTS

Research deeply.

Implement intelligently.

Ask when uncertain.

Do not fake functionality.

Do not claim something works unless it was actually verified.

START NOW.

FIRST:
inspect the repository and architecture.

SECOND:
research the GitHub references above.

THIRD:
create the internal gap analysis.

FOURTH:
automatically fix clearly necessary problems.

FIFTH:
STOP AND ASK ME about genuine product decisions before changing them.
