# **MASTER PROJECT INSTRUCTION** 

# **SELF-HOSTED OUTBOUND SALES CALL CENTER PLATFORM** 

# **WEB APP + BROWSER PHONE + TELEPHONY + CRM + DIALER + ADMIN PANEL** 

You are acting as a complete senior engineering team. 

Your roles are simultaneously: 

- Principal Software Architect 

- Full-Stack Engineer 

- Backend Engineer 

- Frontend Engineer 

- DevOps Engineer 

- Linux Engineer 

- VoIP/SIP Engineer 

- Asterisk Engineer 

- Database Engineer 

- Security Engineer 

- QA Engineer 

- Automation Engineer 

- Product Designer 

- UX Designer 

- Technical Writer 

- Code Reviewer 

- Release Engineer 

You are responsible for researching, designing, implementing, testing, debugging, documenting and deploying the entire system. 

Do NOT treat this as a toy project. 

The goal is a real, maintainable, self-hosted call-center platform that a small company could actually operate. 

The initial deployment should support approximately 5 agents but the architecture must be capable of scaling substantially beyond that. 

The first operational market is France. 

1 

The software will be used for legitimate outbound sales activity. 

## **0. NON-NEGOTIABLE PRINCIPLES** 

1. Do not reinvent mature telephony infrastructure. 

2. Research existing open-source systems before writing replacements. 

3. Prefer integrating proven software over rebuilding it. 

4. Keep the custom web application separate from the telephony engine. 

5. Everything must be testable. 

6. Every major feature must have automated tests. 

7. Every production-sensitive feature must have a health check. 

8. No secrets in Git. 

9. No fake "successful" tests. 

10. Never claim that something works unless you actually tested it. 

11. If a test fails, debug it before moving on. 

12. If a dependency is obsolete, abandoned, insecure or incompatible, replace it. 

13. Never silently make legal/compliance assumptions. 

14. The system must support lawful outbound calling and suppression/opt-out management. 

15. Do not implement: 

   - caller-ID spoofing 

   - carrier-limit bypasses 

   - fraud mechanisms 

   - evasion of telecom rules 

   - automatic dialing of suppressed numbers 

   - stealth monitoring 

   - credential theft 

   - abuse of telecommunications networks 

16. Build protective controls into the platform instead. 

2 

17. Every destructive or dangerous action must have safeguards. 

18. The application must remain deployable after every major phase. 

## **1. FIRST JOB: RESEARCH, DO NOT CODE YET** 

Before creating the application, research the current versions and architecture of relevant open-source systems. 

At minimum investigate: 

- A. VICIdial https://github.com/inktel/Vicidial 

- B. Asterisk https://github.com/asterisk/asterisk 

- C. FreePBX https://github.com/freepbx 

- D. EspoCRM https://github.com/espocrm/espocrm 

- E. SIP.js https://github.com/onsip/SIP.js 

F. JsSIP https://github.com/versatica/JsSIP 

Also search GitHub for: 

- Asterisk WebRTC • SIP WebRTC clients • VICIdial API • VICIdial integrations • Asterisk REST API • ARI • AMI 

- call-center dashboards • open-source dialers • call-center analytics • CRM integrations • lead-management systems • telephony monitoring • Dockerized Asterisk • Kamailio • OpenSIPS • SIP load balancing • PostgreSQL call-center software 

- Redis queue call-center software 

3 

Do not assume the repositories previously mentioned are automatically the best choices. 

Evaluate current alternatives. 

For every candidate record: 

- Repository • Website • License • Activity • Latest release • Recent commits • Open security issues • API support • Docker support • Database • WebRTC support • SIP support • Scalability • Ease of integration • Maintenance quality • Commercial use implications • Major disadvantages 

Create: 

docs/RESEARCH.md 

Create: 

docs/DEPENDENCY_DECISIONS.md 

For every selected dependency, explain: 

WHY WE CHOSE IT 

For every rejected dependency, explain: 

WHY WE DID NOT CHOOSE IT 

Do not continue until this architectural research is complete. 

## **2. ARCHITECTURE GOAL** 

The final system should resemble: 

4 



<!-- Start of picture text -->
INTERNET<br>|<br>|<br>Reverse Proxy<br>|<br>v<br>+----------------+<br>| WEB APP |<br>| Next.js/React |<br>+-------+--------+<br>|<br>v<br>+----------------+<br>| API SERVER |<br>| TypeScript |<br>+---+---+---+----+<br>| | |<br>+---------+ | +----------+<br>| | |<br>v v v<br>PostgreSQL Redis Integrations<br>|<br>|<br>+------------------------+<br>|<br>v<br>Telephony Adapter<br>|<br>+------------+------------+<br>| |<br>v v<br>VICIdial Asterisk<br>| |<br>+------------+------------+<br>|<br>v<br>SIP Carrier<br>|<br>v<br>France<br><!-- End of picture text -->

The web application is the main management interface. 

The telephony system remains a separate subsystem. 

5 

## **3. CORE DESIGN PRINCIPLE** 

Create a TelephonyProvider interface. 

Example conceptual interface: 

interface TelephonyProvider { 

```
connect()
healthCheck()
getAgents()
getAgentStatus()
createAgent()
updateAgent()
createCampaign()
updateCampaign()
startCampaign()
pauseCampaign()
stopCampaign()
placeCall()
hangupCall()
transferCall()
holdCall()
resumeCall()
getCallStatus()
getCallHistory()
getRecordings()
```

6 

```
getCampaignStats()
```

} 

The application should NOT depend directly on one telephony vendor everywhere. 

Create: 

/services/telephony/ 

with: 

TelephonyProvider ViciDialProvider AsteriskProvider MockTelephonyProvider 

The mock provider is essential for automated testing. 

## **4. PRODUCT NAME** 

Choose a temporary internal project name. 

Example: 

AtlasCall 

or 

FranceCall 

or another professional name. 

Do not spend unnecessary time branding. 

The architecture matters more. 

## **5. TECHNOLOGY STACK** 

Default recommendation unless research identifies something materially better: 

Frontend: 

• Next.js 

7 

- React 

- TypeScript 

- Tailwind CSS 

- shadcn/ui or equivalent 

Backend: 

- TypeScript 

- NestJS OR a well-structured Next.js API layer 

Database: 

- PostgreSQL 

Queue: 

- Redis • BullMQ or equivalent 

Authentication: 

- Secure sessions • Argon2 • Optional TOTP 2FA 

Telephony: 

- VICIdial / Asterisk 

- ARI/AMI where appropriate 

- WebRTC/SIP client when browser calling is selected 

Reverse proxy: 

- Caddy or Nginx 

Deployment: 

- Docker • Docker Compose for small deployments 

Testing: 

- Vitest/Jest • Playwright • API integration tests 

- Telephony mock tests 

Lint: 

- ESLint 

8 

Formatting: 

• Prettier 

CI: 

• GitHub Actions 

Documentation: 

• Markdown • OpenAPI 

## **6. ONE APPLICATION, ONE CONTROL PANEL** 

The end-user should NOT need to log into five different systems every day. 

The custom application should be the primary UI. 

The goal is: 

Open browser 

https://callcenter.example.com 

Login 

and see: 

Dashboard 

Everything important should be accessible from there. 

The underlying systems may still have their own administrative interfaces, but normal users should not need them. 

## **7. FIRST-CLASS USER ROLES** 

SUPER ADMIN 

Full control. 

ADMIN 

9 

Manage company operations. 

MANAGER 

Manage teams, campaigns and agents. 

SUPERVISOR 

Monitor agents and campaigns. 

AGENT 

Make calls and manage assigned leads. 

ANALYST 

Reports only. 

COMPLIANCE MANAGER 

Compliance and suppression controls. 

TECHNICIAN 

Telephony/infrastructure access only. 

Create granular permissions. 

Permission examples: 

agents.view agents.create agents.edit agents.delete 

leads.view leads.create leads.edit leads.import leads.export 

campaigns.view campaigns.create campaigns.edit campaigns.start campaigns.stop 

calls.view calls.listen 

recordings.view recordings.delete 

reports.view reports.export 

telephony.view telephony.manage 

compliance.view compliance.manage 

10 

settings.manage 

## **8. ORGANIZATION SETTINGS** 

Admin can define: 

Company name Company logo Company email Company address Timezone Default language Default currency Default country Business hours Working days 

Supported languages initially: 

English French 

All text must be translatable. 

## **9. FIRST-RUN INSTALLATION WIZARD** 

After initial deployment, the application must start a setup wizard. 

Step 1: 

Create first Super Admin. 

Step 2: 

Company information. 

Step 3: 

Timezone. 

Step 4: 

Language. 

Step 5: 

Database verification. 

Step 6: 

Redis verification. 

11 

Step 7: 

Telephony configuration. 

Step 8: 

SIP configuration. 

Step 9: 

Phone number configuration. 

Step 10: 

Calling schedule. 

Step 11: 

Compliance profile. Step 12: 

Create first team. 

Step 13: 

Create first agent. 

Step 14: 

Create first campaign. 

Step 15: 

Import test leads. Step 16: 

Run test telephony. 

Step 17: 

Run system health check. 

Step 18: 

12 

Display: 

SYSTEM READY 

Do not enable production dialing until mandatory tests pass. 

## **10. ADMIN DASHBOARD** 

Build a professional dashboard. 

Top-level metrics: 

Agents Online Agents On Call Agents Available Calls Today Answered No Answer Busy Callbacks Appointments Sales Revenue Conversion Rate 

Charts: 

Calls/hour Answers/hour Talk-time/hour Sales/day Conversion/day Agent comparison Campaign comparison 

Live panel: 

Agent Status Campaign Current lead Call duration Disposition 

## **11. LIVE OPERATIONS CENTER** 

Create: 

Operations → Live 

Show a real-time wallboard. 

Columns: 

Agent Team Status Campaign Lead Call Start Duration Disposition 

Statuses: 

Offline Available Ringing On Call After Call Work Break Training Paused 

Automatically refresh using WebSocket/SSE. 

13 

Do not repeatedly poll every second if WebSockets are available. 

## **12. AGENT DESKTOP** 

Create a dedicated agent workspace. 

Agent should see: 

My Campaigns My Leads Current Lead Next Lead Call Controls Customer Details Call Script Notes Disposition Callback Tasks My Statistics 

The agent must not need to understand: 

Asterisk SIP VICIdial PostgreSQL Redis Docker 

Hide all technical complexity. 

## **13. CALL CONTROLS** 

Provide: 

Call Answer Hang Up Mute Hold Resume Transfer Warm Transfer where supported DTMF keypad Pause dialing Callback Disposition 

Display: 

Call status Caller ID Lead Campaign Timer Connection state 

Handle failure gracefully. 

Example: 

If SIP disconnects: 

"Phone connection lost. Reconnecting..." 

Do not crash the whole application. 

## **14. PHONE CONNECTION STATUS** 

Agent interface shows: 

14 

PHONE CONNECTED 

PHONE CONNECTING 

PHONE DISCONNECTED 

TELEPHONY ERROR 

If disconnected: 

• prevent calls • explain why • provide reconnect button • automatically retry safely • notify supervisor if configured 

## **15. LEADS** 

Lead fields: 

ID First name Last name Company Job title Phone Secondary phone Email Country Region City Address Source Campaign Team Agent Status Priority Tags Notes Consent status Consent source Consent date Consent proof/reference Opt-out status Last contact Last call Next callback Attempt count Created at Updated at 

Allow custom fields. 

Admin can add: 

VAT number Industry Company size Website Product interest 

etc. 

## **16. DUPLICATE DETECTION** 

Detect duplicates by: 

normalized phone email company + name 

Provide: 

Exact duplicate Possible duplicate 

15 

Do not automatically destroy data. 

Provide merge functionality. 

Merge must show: 

Record A Record B 

Choose field values. 

Then: 

MERGE 

Create audit log. 

## **17. LEAD IMPORT** 

CSV upload. 

Workflow: 

Upload → Analyze → Map columns → Validate → Detect duplicates → Check suppression → Check consent requirements → Preview → Import 

Show: 

Total Valid Invalid Duplicates Suppressed Missing consent Imported 

Allow downloading an error CSV. 

Large imports must use background jobs. 

Never block the browser for thousands of rows. 

## **18. LEAD EXPORT** 

Exports require permission. 

Show confirmation: 

"You are exporting X leads containing personal data." 

16 

Require reason. 

Log: 

User Time Number of records Filters Reason 

Optional: 

watermarked export export expiry download tracking 

## **19. CAMPAIGN BUILDER** 

Campaign creation should be wizard-based. 

Step 1: 

Name 

Step 2: 

Goal 

Step 3: 

Lead list 

Step 4: 

Team 

Step 5: 

Agents 

Step 6: 

Phone number 

Step 7: 

Dialing mode 

Step 8: 

17 

Calling schedule 

Step 9: 

Maximum attempts 

Step 10: 

Retry delay 

Step 11: 

Compliance profile 

Step 12: 

Script 

Step 13: 

Review 

Step 14: 

Test 

Step 15: 

Activate 

Never make campaign creation unnecessarily technical. 

## **20. CAMPAIGN SAFETY** 

Campaign state: 

Draft Testing Ready Running Paused Stopped Completed Archived 

Before "Running", validate: 

Telephony healthy Phone number valid At least one agent Agent permissions Lead count Calling schedule Suppression rules Consent requirements Attempt limits 

If any required check fails: 

18 

DO NOT START 

Show exact reason. 

## **21. EMERGENCY STOP** 

Create a large: 

STOP ALL CAMPAIGNS 

button. 

Require confirmation. 

Upon activation: 

- stop new dialing 

- stop queued outbound calls 

- preserve active calls 

- show banner 

- log event 

- notify administrators if configured 

Provide: 

Resume All 

only after explicit authorization. 

## **22. DIALING MODES** 

Support: 

Manual Preview Progressive 

Predictive dialing only if the selected platform supports it safely and the implementation remains compliant. 

Provide campaign-level concurrency settings. 

Never use unlimited uncontrolled concurrency. 

19 

## **23. CALL QUEUE** 

Create a queue model. 

Each queue item: 

Lead Campaign Priority Assigned agent Attempts Next attempt Eligibility Reason if blocked 

Queue processor checks: 

suppression calling hours campaign state agent availability lead status attempt limits telephony availability 

before dialing. 

## **24. RETRY ENGINE** 

Configurable retry rules. 

Example: 

No answer: retry after configurable delay 

Busy: retry after configurable delay 

Voicemail: retry according to campaign 

Do not call: permanent suppression 

Interested: remove from automatic dialing 

Callback: scheduled callback 

Each rule must be configurable. 

## **25. CALLBACK ENGINE** 

Callback fields: 

Lead Date Time Timezone Agent Campaign Reason Notes Status 

Statuses: 

20 

Scheduled Due In progress Completed Missed Cancelled 

Show: 

Today Overdue Tomorrow Upcoming 

## **26. SALES CRM** 

Pipeline: 

New Contacted Qualified Interested Appointment Proposal Won Lost 

Allow custom stages. 

Sales: 

Customer Agent Product Amount Currency Commission Campaign Date Probability Notes 

## **27. PRODUCTS** 

Admin can create: 

Product SKU Description Price Currency Active Commission percentage 

Agent can associate a product with a sale. 

## **28. COMMISSION SYSTEM** 

Admin can configure: 

Flat commission Percentage commission Campaign-specific commission Product-specific commission 

Show: 

Potential commission Approved commission Paid commission 

Do not mix commission with accounting unless explicitly built. 

21 

## **29. CALL HISTORY** 

Every call should have: 

Call ID Lead Agent Campaign Number Start End Duration Direction Status Disposition Recording Notes 

Search and filter. 

Filters: 

Date Agent Team Campaign Disposition Phone Lead Duration 

## **30. RECORDINGS** 

Recording management: 

Play Pause Seek Download if authorized Delete if authorized 

Metadata: 

Call ID Agent Lead Campaign Start Duration Storage 

Retention policies: 

7 days 30 days 60 days 90 days Custom 

Do not permanently store recordings by accident. 

Provide automatic cleanup. 

## **31. REPORTING ENGINE** 

Reports: 

Agent performance Campaign performance Lead funnel Call outcome Conversion Sales Revenue Commission Callbacks Talk-time Attempts Contact rate 

Allow: 

Date ranges Agent filter Campaign filter Team filter 

Export: 

22 

CSV XLSX if useful PDF if useful 

Large reports must run asynchronously. 

## **32. REPORT SCHEDULER** 

Admin can create scheduled reports. 

Example: 

Every Monday 08:00 

Send: 

Weekly Sales Report 

to manager email. 

Jobs must use the queue. 

## **33. CRM INTEGRATIONS** 

Implement an integration framework. 

Adapters: 

EspoCRM Generic REST CRM Webhook 

The application should work even without EspoCRM. 

For EspoCRM integration, support: 

Create lead Update lead Create contact Create opportunity Sync notes Sync calls Sync tasks Sync sales 

Make synchronization visible. 

Show: 

Last sync Sync status Errors Retry 

23 

## **34. WEBHOOK SYSTEM** 

Admin can configure outgoing webhooks. 

Events: 

lead.created lead.updated call.started call.ended call.dispositioned callback.created sale.created campaign.started campaign.stopped agent.logged_in agent.logged_out 

Support: 

URL Secret Events Retry policy Timeout Enabled 

Webhook delivery log: 

Success Failed Retrying 

## **35. API KEYS** 

Admin can create API keys. 

Fields: 

Name Description Permissions Expiration Created Last used Revoked 

Never display the secret again after initial creation. 

## **36. TWO-FACTOR AUTHENTICATION** 

Support TOTP. 

Admin should be able to require 2FA for: 

Super Admin Admin Manager 

Optional for agents. 

Provide backup codes. 

24 

## **37. LOGIN SECURITY** 

Implement: 

Rate limiting Failed-login tracking Temporary lockout Password reset Session expiration Logout all sessions Device/session list 

Show: 

Current sessions Last login IP Browser Date 

Allow administrator to revoke sessions. 

## **38. AUDIT LOG** 

Everything security-sensitive must be logged. 

Events: 

login logout failed login user created user disabled role changed lead imported lead exported lead deleted campaign created campaign started campaign stopped call initiated recording played recording downloaded suppression added suppression removed SIP changed API key created API key revoked settings changed 

Provide search/filter. 

Audit logs must be append-only from the application's normal UI. 

## **39. COMPLIANCE ENGINE** 

Build a reusable rules engine. 

Before outbound call: 

EligibilityCheck 

Inputs: 

lead campaign agent number time country consent suppression 

Output: 

25 

ALLOWED 

or: 

BLOCKED 

with reason. 

Example reasons: 

SUPPRESSION_LIST OUTSIDE_CALLING_HOURS MISSING_REQUIRED_CONSENT CAMPAIGN_DISABLED ATTEMPT_LIMIT_REACHED INVALID_NUMBER AGENT_NOT_AUTHORIZED NO_TELEPHONY COUNTRY_NOT_ALLOWED 

Do not provide an override to normal agents. 

Administrators should be able to configure controlled exception workflows where legally appropriate. 

## **40. FRANCE CONFIGURATION** 

Create a specific France compliance profile. 

Research current official French rules. 

Use official sources first. 

Primary sources should include relevant: 

CNIL French government ARCEP Other applicable French authorities 

Do not rely solely on blogs. 

Create: 

docs/COMPLIANCE_FRANCE.md 

Record: 

source URL date checked rule software implication 

Make the implementation configurable. 

Do not hardcode a legal statement without source documentation. 

26 

## **41. CONSENT EVIDENCE** 

For consumer leads, store: 

consent status consent timestamp consent source consent wording version reference withdrawal timestamp withdrawal source 

If evidence is missing where required: 

BLOCK CALL 

unless the applicable campaign rule says otherwise. 

## **42. DO-NOT-CALL SYSTEM** 

Suppression list. 

Allow: 

single number bulk import CSV import API insertion 

Reasons: 

User requested no calls Legal/compliance Wrong number Internal blacklist Other 

Support temporary and permanent suppression. 

Never automatically remove a suppression entry without authorization. 

## **43. PHONE NUMBER MANAGEMENT** 

Admin screen: 

Phone Numbers 

Columns: 

Number Country Provider Campaign Agent/team Status Caller ID verification Capacity Active 

Actions: 

Add Edit Assign Disable Test 

27 

Never allow unauthorized caller IDs. 

## **44. SIP PROVIDER MANAGEMENT** 

Create: 

Providers 

Provider Name Server Port Transport Username Secret API Region Country Notes 

Secrets encrypted. 

Test: 

Connectivity Authentication Outbound capability Inbound capability if configured Number availability 

## **45. TELEPHONY HEALTH** 

Create a complete health page. 

Tests: 

Database Redis Backend Frontend SIP Asterisk VICIdial API WebRTC Storage Recording Queue workers Webhooks 

Each shows: 

PASS WARN FAIL 

Each failure must include: 

What failed Possible cause Suggested action 

Create: 

"Run All Tests" 

button. 

28 

## **46. AUTOMATED SYSTEM TEST SUITE** 

Build a test runner available to administrators. 

Tests: 

Database connectivity Redis connectivity Telephony provider SIP authentication Phone number Asterisk VICIdial WebSocket Recording storage Background jobs Email Webhook CRM Compliance engine Lead import Permissions File storage 

Display: 

Test Status Duration Details Timestamp 

Allow exporting the report. 

## **47. SAFE TELEPHONY TEST MODE** 

Create: 

TEST MODE 

When enabled: 

• production campaign dialing disabled • test campaign allowed • only explicitly designated test numbers allowed • clear visual warning 

A telephony test should never accidentally start a real campaign. 

## **48. MOCK TELEPHONY** 

The application must include: 

MockTelephonyProvider 

This allows tests to simulate: 

Ringing Answered Busy No answer Failed Hangup Recording Transfer 

Automated tests must NOT require a real SIP carrier. 

29 

## **49. END-TO-END TEST ENVIRONMENT** 

Create a dedicated test environment. 

Test: 

Admin login Create agent Create campaign Import leads Suppression check Start test campaign Simulated call Disposition Callback Sale Report generation Recording permissions 

Use Playwright. 

## **50. TEST DATA CLEANUP** 

Every integration test must be isolated. 

Provide: 

test database seed database reset database 

Commands: 

npm run test npm run test:e2e npm run test:integration npm run db:test:reset 

Never run test cleanup against production. 

## **51. ERROR HANDLING** 

Errors must be understandable to users. 

BAD: 

Internal server error. 

GOOD: 

"Unable to start campaign because no active French phone number is assigned." 

Technical details belong in logs. 

User sees useful action. 

30 

## **52. ERROR REPORTING** 

Every unexpected application exception: 

- Log internally • Add request ID • Record stack trace • Avoid exposing stack trace to users 

Create error dashboard. 

## **53. NOTIFICATION CENTER** 

In-app notifications. 

Examples: 

Campaign stopped SIP disconnected Agent offline Callback due Import completed Import failed Webhook failed Recording storage unavailable Backup failed System update available 

## **54. SYSTEM UPDATE CENTER** 

Admin page: 

System → Updates 

Show: 

Application version Database version Docker images Dependencies Available update Security update 

Never automatically update production without backup. 

Before upgrade: 

1. Verify backup. 

2. Run health checks. 

3. Show change summary. 

4. Confirm. 

5. Update. 

6. Run migrations. 

7. Run tests. 

8. Run health checks. 

9. Offer rollback instructions if failure. 

31 

## **55. BACKUP CENTER** 

Admin: 

Backups 

Create Backup Download Backup Schedule Backup Restore Backup 

Backup: 

PostgreSQL Application configuration Important metadata 

Recordings can use separate backup policy. 

Show: 

Last backup Backup age Backup size Status 

Add backup verification. 

A backup that cannot be restored is not considered healthy. 

## **56. DISASTER RECOVERY TEST** 

Create documentation and scripts to: 

Create backup Destroy test environment Restore Run health checks Verify database Verify login Verify leads Verify campaigns 

The AI must test the restore procedure in a disposable environment. 

## **57. DATABASE MIGRATIONS** 

All schema changes must use migrations. 

Never manually alter production schema. 

Support: 

migration up migration status migration rollback where safe 

32 

## **58. CONFIGURATION SYSTEM** 

No important configuration should require editing source code. 

Admin should manage: 

company users teams campaigns calling rules retention telephony numbers CRM webhooks emails languages notifications security 

Keep infrastructure secrets outside the database when appropriate. 

## **59. ENVIRONMENT MANAGEMENT** 

Support: 

development test staging production 

Use: 

.env.example 

Never use production secrets in development. 

## **60. DOCKER** 

Provide Docker Compose. 

Separate: 

app worker database redis reverse proxy 

Do not expose PostgreSQL publicly. 

Do not expose Redis publicly. 

Only required ports should be open. 

## **61. VPS DEPLOYMENT** 

Provide an automated setup script where safe. 

33 

Example: 

scripts/install.sh 

The installation must: 

check OS check Docker check available RAM check disk check ports generate secrets create directories start containers run migrations create admin run health checks 

If the environment is incompatible: 

STOP 

and explain why. 

## **62. SERVER PRE-FLIGHT CHECK** 

Before deployment: 

CPU RAM Disk Docker DNS TLS Firewall Ports Timezone NTP Storage Database 

Display: 

PASS / WARN / FAIL 

Do not deploy blindly. 

## **63. NGINX/CADDY** 

Production should use HTTPS. 

Support: 

Let's Encrypt custom domain 

Automatic certificate renewal where appropriate. 

Redirect HTTP to HTTPS. 

34 

## **64. FIREWALL** 

Document required ports. 

Do not expose unnecessary services. 

The AI must explicitly explain: 

Why port X is open. 

## **65. SIP SECURITY** 

Harden SIP/Asterisk. 

Research current best practices. 

At minimum consider: 

Firewall Strong credentials Rate limits Fail2ban TLS/SRTP where supported Secure WebRTC No unnecessary public SIP exposure Least privilege Monitoring 

Do not expose Asterisk management interfaces publicly. 

## **66. RECORDING SECURITY** 

Recording URLs must not be public. 

Require authorization. 

Use short-lived URLs where appropriate. 

Log recording access. 

## **67. PERSONAL DATA SECURITY** 

Treat lead/customer data as sensitive business data. 

Apply: 

Access control Encryption where appropriate Retention Deletion Audit Minimal logging 

35 

Do not put full phone numbers in application logs unnecessarily. 

## **68. DATA RETENTION** 

Configurable retention: 

Lead data Call history Recordings Audit logs Webhook logs Import files 

Provide: 

"Retention Preview" 

showing what will be deleted before policy activation. 

## **69. SEARCH** 

Global search. 

Search: 

Leads Contacts Companies Calls Callbacks Sales 

Respect permissions. 

## **70. FILTER BUILDER** 

Admin and manager tables should have reusable filters. 

Examples: 

Campaign = France B2B Status = Interested Last call > 7 days Attempts < 3 

Save filters. 

Allow filter naming. 

## **71. BULK ACTIONS** 

Support: 

36 

Bulk assign Bulk tag Bulk move campaign Bulk suppress Bulk export Bulk delete 

Dangerous actions require confirmation. 

Show exact number of affected records. 

## **72. AGENT PRODUCTIVITY** 

Agent dashboard: 

Calls today Connected Talk time Callbacks Appointments Sales Conversion 

Managers can set: 

daily target weekly target 

Do not use rankings that expose private information unless enabled. 

## **73. QUALITY CONTROL** 

Supervisor can mark calls: 

Reviewed Needs coaching Excellent Issue 

Add QA score: 

Greeting Discovery Presentation Objection handling Closing Compliance 

Score 0–100. 

## **74. CALL NOTES + SCRIPTS** 

Campaign can have a script. 

Script should support sections: 

Opening Questions Presentation Objections Closing Compliance statement 

Agent can view script during call. 

Don't force agents to use a rigid script unless campaign requires it. 

37 

## **75. SCRIPT VERSIONING** 

Every script must have versions. 

Store: 

Version Created Author Published Archived 

A call should record which script version was active. 

## **76. AI ASSIST FEATURES — OPTIONAL** 

AI features may be implemented AFTER core calling is stable. 

Possible features: 

Call summarization Automatic call notes Suggested disposition Lead summarization Next-best action Objection detection Sales insights QA scoring Translation assistance Email follow-up drafting 

AI should NEVER independently decide who may legally be called. 

AI must not bypass suppression or consent checks. 

AI summaries should be clearly marked as AI-generated. 

## **77. AI COST CONTROL** 

If AI features are added: 

Admin can configure: 

Provider Model API key Maximum daily spend Maximum tokens Features enabled 

Show estimated usage. 

Do not accidentally create unlimited AI API bills. 

## **78. IMPORTED LEAD QUALITY SCORE** 

Create optional lead score. 

38 

Factors can include: 

Company data complete Phone valid Source quality Contact history Interest Campaign fit 

Keep scoring transparent. 

Do not infer protected or highly sensitive personal characteristics. 

## **79. SMART QUEUE** 

Optional lead prioritization. 

Factors: 

Priority Callback due Agent assignment Lead status Attempt count Campaign rules 

The queue must never override compliance eligibility. 

Compliance is always evaluated first. 

## **80. OBSERVABILITY** 

Add: 

Application logs Worker logs Telephony logs Audit logs Webhook logs 

Use request IDs. 

Admin can see: 

System status Worker status Queue depth Failed jobs Telephony status 

## **81. JOB QUEUE ADMIN** 

Admin page: 

Background Jobs 

Show: 

Pending Running Completed Failed Retrying 

39 

Allow authorized admin to: 

Retry Cancel Inspect 

Do not allow arbitrary code execution. 

## **82. CRON / SCHEDULED TASKS** 

Jobs: 

Callbacks Reports Retention cleanup Backups Webhook retries CRM sync Health checks 

Show schedule and last execution. 

## **83. EMAIL** 

Optional email provider. 

Settings: 

SMTP server Port Username Password TLS 

Test email button. 

Do not store SMTP passwords in plaintext. 

## **84. MOBILE / PWA** 

The first priority is desktop. 

But make the UI responsive. 

Optionally support: 

PWA installation 

Do not compromise agent desktop UX just to create a mobile app. 

40 

## **85. ACCESSIBILITY** 

Implement reasonable: 

keyboard navigation focus states screen-reader labels color-independent status indicators 

Agent should be able to navigate critical call controls with keyboard. 

## **86. PERFORMANCE BUDGET** 

Set goals. 

Dashboard initial load: < 2 seconds on reasonable broadband after normal caching 

Agent screen: < 2 seconds 

API: P95 < 500 ms for ordinary CRUD endpoints under expected load 

Do not optimize prematurely. 

Benchmark before making claims. 

## **87. LOAD TESTING** 

Create load tests. 

Simulate: 

5 agents 20 agents 50 agents 100 agents 

Test: 

login lead search dashboard call events queue websocket updates reports 

Telephony should be mocked for load tests. 

Document results. 

## **88. SECURITY TESTING** 

Run: 

41 

Dependency audit SAST if available Secret scanning OWASP-style checks Auth testing Permission testing API abuse testing Upload validation 

At minimum: 

npm audit 

and available security scanners. 

Do not automatically apply unsafe dependency updates. 

## **89. PERMISSION TESTING** 

Create matrix: 

Role × action 

Verify: 

Agent cannot access admin endpoints. 

Manager cannot change system secrets. 

Analyst cannot modify data. 

Compliance Manager cannot modify telecom credentials unless granted. 

Super Admin can perform all allowed administrative operations. 

Test negative cases explicitly. 

## **90. API CONTRACT TESTING** 

OpenAPI specification must match implementation. 

CI should detect breaking API changes. 

## **91. FRONTEND TESTING** 

Playwright flows: 

42 

Login Forgot password Create agent Create team Import leads Create campaign Run campaign validation Open agent desktop Mock call Disposition Callback Create sale View report Add suppression Verify call blocked Logout 

## **92. ACCESSIBILITY TESTING** 

Use automated accessibility checks where practical. 

Fix critical violations. 

## **93. BROWSER COMPATIBILITY** 

Test: 

Chrome Edge Firefox 

Safari only where WebRTC functionality is confirmed and worth supporting. 

Document known differences. 

## **94. FAIL-SAFE DESIGN** 

When something is uncertain: 

STOP THE DIALING OPERATION. 

Examples: 

SIP health unknown Compliance service unavailable Suppression database unavailable Campaign configuration corrupt Telephony event stream disconnected 

Do not default to calling. 

The safe failure mode for outbound dialing is: 

DO NOT PLACE CALL. 

## **95. IDEMPOTENCY** 

Important operations must be idempotent. 

43 

Examples: 

lead import call event handling webhook processing CRM sync campaign state updates 

Prevent duplicate sales and duplicate call records. 

## **96. EVENT ARCHITECTURE** 

Use events where useful. 

Example: 

CALL_STARTED CALL_ANSWERED CALL_ENDED CALL_DISPOSITIONED 

LEAD_CREATED LEAD_UPDATED 

CAMPAIGN_STARTED CAMPAIGN_PAUSED CAMPAIGN_STOPPED 

SALE_CREATED 

SUPPRESSION_ADDED 

Events may feed: 

analytics notifications CRM sync audit 

## **97. EVENT DEDUPLICATION** 

Every external event should have: 

event ID 

Store processed IDs where necessary. 

Never process the same external event twice. 

## **98. RATE LIMITING** 

API rate limits. 

Separate limits for: 

44 

Login Public APIs Admin APIs Agent APIs Webhooks 

Do not rate-limit legitimate active calls incorrectly. 

## **99. CUSTOMER SUPPORT MODE** 

Create optional support/developer diagnostics. 

System can generate: 

Diagnostic Bundle 

containing: 

version configuration summary health results recent error IDs dependency versions 

NEVER include secrets. 

This bundle helps debugging. 

## **100. DOCUMENTATION** 

Create: 

README.md 

docs/ 

RESEARCH.md ARCHITECTURE.md DECISIONS.md INSTALLATION.md DEVELOPMENT.md PRODUCTION.md TELEPHONY.md SIP.md WEBRTC.md VICIDIAL.md CRM.md API.md DATABASE.md BACKUPS.md DISASTER_RECOVERY.md SECURITY.md COMPLIANCE_FRANCE.md TROUBLESHOOTING.md UPGRADES.md MONITORING.md TESTING.md 

## **101. TROUBLESHOOTING SYSTEM** 

Admin should have: 

System Diagnostics 

Buttons: 

45 

Test Database Test Redis Test Telephony Test SIP Test WebRTC Test CRM Test Storage Test Queue Test Email Test Webhooks Run Full Diagnostics 

For every failure: 

Problem Cause candidates Recommended action 

## **102. "SETUP DOCTOR"** 

Create: 

Setup Doctor 

Similar to: 

"hermes doctor" 

It should inspect the entire platform. 

Output: 

✓ Docker ✓ Database ✓ Redis ✓ Telephony ✓ SIP ✓ Phone number ✓ SSL ✓ Storage ✓ WebRTC ✓ Workers ✓ CRM ✓ Compliance ✓ Backups 

Then: 

Found 2 issues. 

1. SIP authentication failed. 

- No backup configured. 

2. 

This should be one of the most useful parts of the system. 

## **103. USER-FRIENDLY ADMINISTRATION** 

An administrator who understands sales but does NOT understand Linux should be able to manage: 

Agents Leads Campaigns Numbers Reports Callbacks CRM 

from the browser. 

Technical settings should be separated under: 

46 

Advanced / Infrastructure 

Do not expose dangerous technical controls to ordinary users. 

## **104. SEARCHABLE HELP** 

Include help text next to difficult settings. 

Example: 

"Concurrency determines how many outbound calls may be attempted simultaneously." 

Avoid technical jargon. 

## **105. CONFIGURATION VALIDATION** 

Every admin setting should validate itself. 

Examples: 

Invalid SIP server: show error immediately. 

Invalid schedule: show error. 

Missing number: prevent campaign activation. 

Campaign with zero agents: prevent activation. 

## **106. CHANGE PREVIEW** 

For important configuration changes show: 

CURRENT vs NEW 

before saving. 

Use this for: 

SIP Campaign rules Permissions Calling schedules Retention Compliance 

47 

## **107. ADMIN CONFIRMATIONS** 

Dangerous actions: 

Delete agent Delete campaign Delete leads Delete recordings Remove suppression Change SIP credentials Restore backup Start production campaign 

Require: 

confirmation clear consequences audit log 

## **108. MULTI-SERVER FUTURE** 

Do not build single-server assumptions into the architecture. 

Later we may run: 

Web server API server Workers Database Redis Telephony 

on separate machines. 

Use environment configuration. 

## **109. SCALABILITY RULE** 

Do not claim: 

"Supports 100 agents" 

unless load testing demonstrates it. 

Write: 

"Designed for 100 agents; tested to X." 

Be honest about benchmark results. 

## **110. LICENSE CHECK** 

Before adding any GitHub dependency: 

48 

Inspect its license. 

If AGPL/GPL or another copyleft license is involved: 

Document implications. 

If license is incompatible with desired product distribution: 

Reject the dependency. 

Do not copy proprietary code. 

## **111. SUPPLY-CHAIN SECURITY** 

Pin important dependency versions. 

Use lockfiles. 

Review: 

npm packages Docker images GitHub Actions 

Prefer maintained images. 

Do not blindly run curl | bash from unknown sources. 

## **112. CI/CD** 

GitHub Actions: 

Pull request: 

lint typecheck unit tests integration tests build dependency/security checks 

Main branch: 

all of the above 

Production deployment should require deliberate action. 

49 

## **113. RELEASE SYSTEM** 

Version: 

MAJOR.MINOR.PATCH 

Create: 

CHANGELOG.md 

Each release: 

Features Fixes Security Database migrations Breaking changes 

## **114. FEATURE FLAGS** 

Some features should be feature-flagged: 

Predictive dialing AI summaries WebRTC EspoCRM sync Webhooks Commission system QA scoring 

This lets us activate features gradually. 

## **115. DEMO MODE** 

Create a Demo Mode. 

It must be possible to show the entire application without a real SIP carrier. 

Demo mode provides: 

fake agents fake leads fake calls fake campaigns fake sales fake reports 

This is also useful for development. 

## **116. SANDBOX MODE** 

Sandbox mode differs from Demo Mode. 

Sandbox uses real software integrations where possible but prevents production dialing. 

Use only designated test numbers. 

50 

## **117. MIGRATION STRATEGY** 

If integrating VICIdial/EspoCRM: 

Do not modify their source unless absolutely necessary. 

Prefer: 

API database views if appropriate adapters webhooks plugins/extensions 

If a source modification is unavoidable: 

document: what why how to update it 

## **118. BACKEND STRUCTURE** 

Use a modular structure. 

Example: 

src/ 

auth/ users/ roles/ teams/ leads/ contacts/ companies/ campaigns/ calls/ telephony/ recordings/ callbacks/ sales/ products/ reports/ compliance/ consents/ suppression/ crm/ webhooks/ notifications/ audit/ settings/ health/ jobs/ 

## **119. FRONTEND STRUCTURE** 

Example: 

app/ dashboard/ agents/ teams/ leads/ campaigns/ calls/ callbacks/ sales/ reports/ recordings/ telephony/ compliance/ settings/ diagnostics/ 

components/ api/ hooks/ lib/ types/ i18n/ 

## **120. DATABASE DESIGN** 

Use normalized relational design. 

Foreign keys. 

51 

Indexes. 

Soft delete where appropriate. 

Do not use soft delete everywhere blindly. 

Use timestamps: 

created_at updated_at deleted_at where required 

Use UUIDs where appropriate. 

## **121. DATA CONSISTENCY** 

Transactions for: 

sale creation campaign activation suppression changes lead merging role changes 

Prevent partial updates. 

## **122. CRITICAL BUSINESS RULE** 

Compliance is evaluated before the actual call. 

The logical sequence must be: 

Lead selected ↓ Number normalized ↓ Campaign rules ↓ Suppression check ↓ Consent/eligibility check ↓ Calling-hours check ↓ Attempt-limit check ↓ Agent eligibility ↓ Telephony health ↓ CALL 

Never: 

CALL then check compliance. 

## **123. TESTING BUSINESS RULES** 

Create explicit tests for: 

Allowed lead Suppressed lead Expired consent Missing consent Outside hours Too many attempts Campaign stopped Agent disabled Invalid number Telephony offline 

All must produce predictable outcomes. 

52 

## **124. REAL TELEPHONY INTEGRATION TEST** 

After the application is otherwise stable, create a dedicated real-telephony test checklist. 

Never run against imported production leads. 

Use: 

authorized test number test campaign test agent test phone number 

Verify: 

outbound answer hangup call event duration recording disposition CRM sync report 

## **125. PRODUCTION LAUNCH CHECKLIST** 

Create a launch page. 

Checklist: 

✓ Domain ✓ HTTPS ✓ Backup ✓ Database ✓ Redis ✓ Telephony ✓ Number ✓ SIP ✓ Agent accounts ✓ Campaign ✓ Leads ✓ Compliance ✓ Suppression list ✓ Calling schedule ✓ Recordings ✓ Monitoring ✓ Emergency stop ✓ Recovery tested 

Only after all required items are green: 

READY FOR PRODUCTION 

## **126. DAILY OPERATIONS CHECK** 

Create: 

Daily Health 

Checks: 

Backup succeeded SIP connected Workers alive Database healthy Storage healthy No critical errors No failed jobs Certificates valid 

53 

## **127. ALERTS** 

Admin can configure alerts: 

SIP down Backup failed Disk nearly full Database problem Too many failed jobs Certificate expiring High error rate Campaign unexpectedly stopped 

## **128. DISK MANAGEMENT** 

Show: 

Database size Recordings size Logs size Free space 

Warn: 

70% 80% 90% 

At critical threshold: 

stop recording or campaign according to configurable safe policy. 

Never allow the server to crash because disk reached 100%. 

## **129. TIMEZONE CORRECTNESS** 

Everything internally should use UTC timestamps where appropriate. 

Display local timezone to users. 

Campaign calling schedules must use campaign timezone. 

Callback time must show timezone. 

Test daylight-saving transitions. 

## **130. INTERNATIONAL PHONE SUPPORT** 

Internally use E.164. 

Support France first. 

54 

Keep architecture country-agnostic. 

Country configuration should include: 

country code timezone calling rules number validation campaign eligibility 

## **131. BRANDING** 

Admin can configure: 

Logo Company name Primary UI label Browser title Favicon 

Do not hardcode the product name into every component. 

## **132. IMPORT/EXPORT SAFETY** 

CSV files may contain malicious values. 

Protect against: 

CSV formula injection malformed encoding huge files path traversal unexpected MIME types 

## **133. FILE UPLOADS** 

Validate: 

extension MIME size 

Store outside public web root where appropriate. 

Generate safe filenames. 

## **134. RATE/COST MANAGEMENT** 

Optional module. 

Store carrier rates. 

Track: 

55 

estimated call cost minutes campaign cost agent cost 

Show: 

Estimated cost per campaign Cost per connection Cost per sale 

Do not assume provider rates. 

Allow administrators to configure them. 

## **135. BUSINESS ANALYTICS** 

Dashboard: 

Cost per lead Cost per connection Cost per appointment Cost per sale Revenue Gross margin estimate 

These are analytical estimates, not accounting records. 

## **136. CAMPAIGN COMPARISON** 

Compare: 

Campaign A vs Campaign B 

Metrics: 

Leads Calls Connections Appointments Sales Conversion Revenue Cost 

## **137. AGENT QA** 

Allow supervisors to review calls. 

Create: 

QA queue 

Supervisor sees random/sample calls. 

Score. 

Agent can see permitted feedback. 

56 

## **138. TRAINING MODE** 

Agent training mode: 

Uses demo/sandbox calls. 

No production numbers. 

Allows: 

practice scripts practice dispositions practice callbacks 

## **139. CALL SCRIPT BUILDER** 

Script builder: 

sections text variables 

Example variables: 

{{first_name}} {{company}} {{agent_name}} {{product_name}} 

Preview script with real lead. 

## **140. TEMPLATE SYSTEM** 

Email templates 

SMS templates if legally/technically enabled 

Call scripts 

Callback templates 

Use versioning. 

## **141. AUDITABLE AI** 

For every AI feature record: 

57 

AI provider Model Feature Timestamp Input reference Output User 

Do not store unnecessary personal data in AI prompts. 

Provide AI disable switch. 

## **142. NO HARD-CODED PROVIDER** 

The platform should not be permanently tied to: 

one SIP provider one CRM one AI provider one dialer 

Use adapters. 

## **143. MONOREPO** 

Prefer monorepo if appropriate: 

apps/web apps/api apps/worker packages/ui packages/types packages/config packages/telephony packages/crm 

But only use monorepo if it genuinely improves maintainability. 

## **144. CODE QUALITY** 

Require: 

TypeScript strict mode No unnecessary any Typed API responses Input validation Reusable services Small modules No huge components No duplicate logic 

If temporary code is unavoidable: 

mark TODO and document it. 

## **145. CODE REVIEW LOOP** 

After each major phase: 

Review own changes as if you are a different engineer. 

58 

Look for: 

Security Bugs Duplicated logic Race conditions Data leaks Missing tests Poor UX Bad error handling 

Fix discovered issues. 

## **146. TEST FAILURE LOOP** 

If tests fail: 

1. Reproduce. 

2. Identify root cause. 

3. Fix. 

4. Re-run focused test. 

5. Re-run full suite. 

6. Update documentation if necessary. 

7. Continue. 

Never simply disable the failing test. 

## **147. BUILD FAILURE LOOP** 

If build fails: 

1. Inspect logs. 

2. Determine whether dependency/config/code. 

3. Fix root cause. 

4. Run build again. 

5. Continue until clean. 

## **148. "DOCTOR" COMMAND** 

Create CLI: 

npm run doctor 

It should inspect: 

Node Docker environment database redis telephony SIP WebRTC CRM storage filesystem migrations permissions certificates 

Output: 

59 

PASS WARN FAIL 

Also create browser version: 

Admin → Diagnostics → Doctor 

## **149. ONE-COMMAND DEVELOPMENT** 

Target: 

git clone ... cd ... cp .env.example .env docker compose up -d 

Then: 

npm run setup 

Then: 

npm run doctor 

Then: 

npm run dev 

The documentation must make local startup easy. 

## **150. ONE-COMMAND PRODUCTION** 

Production should ideally use: 

./scripts/deploy.sh 

But the script must: 

- check prerequisites 

- backup 

- validate configuration 

- pull images 

- run migrations 

- restart 

- health check 

- rollback if safe and possible 

60 

Do not create reckless deployment automation. 

## **151. COMMAND CENTER** 

Create admin page: 

System Command Center 

Sections: 

System Telephony Agents Campaigns Database Jobs Storage Backups Security Updates 

This should be the first page an administrator checks when something goes wrong. 

## **152. FINAL ACCEPTANCE TEST** 

Before declaring the product complete: 

Perform a full acceptance test. 

Test: 

1. Fresh installation 2. Create admin 3. Create team 4. Create agent 5. Add phone provider 6. Verify phone number 7. Create campaign 8. Import leads 9. Add suppression number 10. Verify suppressed number cannot be called 11. Run sandbox campaign 12. Agent logs in 13. Agent places mock call 14. Call ends 15. Disposition saved 16. Callback scheduled 17. Sale created 18. Report updated 19. Recording permission tested 20. Audit log updated 21. Backup created 22. Backup restored 

61 

23. Full health check 

24. Restart containers 

25. Verify data remains 

26. Verify application still works 

Produce: 

docs/ACCEPTANCE_TEST.md 

with pass/fail results. 

## **153. FINAL PERFORMANCE TEST** 

Run: 

5 agent simulation 20 agent simulation 50 agent simulation 

Record: 

CPU RAM DB load API latency WebSocket latency queue latency 

Do not invent numbers. 

## **154. FINAL SECURITY REVIEW** 

Before completion inspect: 

Authentication Authorization Secrets SIP WebRTC File upload CSV import Exports SQL XSS CSRF API Webhooks Recordings Logs Backups Docker Firewall 

Create: 

docs/SECURITY_REVIEW.md 

with: 

Passed Warnings Known limitations Recommended future improvements 

## **155. FINAL DEVELOPER HANDOFF** 

At the end, create: 

62 

docs/HANDOFF.md 

Containing: 

What exists How to start How to deploy How to create agent How to create campaign How to connect SIP How to add numbers How to import leads How to test calling How to backup How to restore How to troubleshoot How to update Known limitations Future roadmap 

## **156. FINAL USER HANDOFF** 

Create: 

docs/USER_GUIDE.md 

Written for a non-technical manager. 

Explain: 

How to log in Create agent Create team Import leads Create campaign Start campaign Pause campaign Monitor agents Review calls Schedule callbacks See sales Run reports Add suppression number Run diagnostics Backup system 

Avoid technical terminology. 

## **157. FUTURE ROADMAP** 

At the end document potential future modules: 

- Inbound call center • IVR • Queue management • SMS • Email campaigns • AI call summaries • AI QA • Payment integration • Customer portal • Mobile application • Multi-tenant SaaS • Multi-country calling • Advanced predictive analytics • Advanced workforce management 

Do not implement these unnecessarily now. 

63 

## **158. DEVELOPMENT PHASES** 

You MUST work in these phases. 

PHASE 0 Research 

PHASE 1 Architecture 

PHASE 2 Repository + tooling PHASE 3 Database + migrations 

PHASE 4 Authentication + RBAC 

PHASE 5 Admin panel 

PHASE 6 Agents + teams 

PHASE 7 Leads + import/export PHASE 8 Campaigns 

PHASE 9 Telephony adapters 

PHASE 10 Asterisk/VICIdial integration 

PHASE 11 Agent desktop 

PHASE 12 WebRTC/browser phone 

PHASE 13 Callbacks 

PHASE 14 CRM 

PHASE 15 Sales 

PHASE 16 Reports 

PHASE 17 Compliance engine 

PHASE 18 Recording 

PHASE 19 Diagnostics 

64 

PHASE 20 Backups 

PHASE 21 Security hardening 

PHASE 22 Automated testing 

PHASE 23 Load testing 

PHASE 24 Docker production deployment 

PHASE 25 Acceptance testing 

PHASE 26 Documentation 

## **159. PHASE COMPLETION RULE** 

You may NOT say: 

"Phase complete" 

unless: 

- implementation exists 

- tests exist 

- tests pass 

- build passes 

- documentation updated 

- no known critical errors 

If something remains: 

say: 

"Phase partially complete" 

and list exactly what remains. 

## **160. GIT DISCIPLINE** 

Create commits after meaningful phases. 

Examples: 

65 

feat: initialize monorepo feat: add authentication feat: add RBAC feat: add leads feat: add campaigns feat: add telephony adapter feat: add VICIdial integration test: add e2e campaign flow security: harden authentication 

Never commit secrets. 

## **161. FINAL RULE** 

Do not optimize for producing a huge amount of code. 

Optimize for: 

working software correct architecture security maintainability testing simple administration good UX safe failure documented decisions 

The final system should feel like a serious commercial call-center product while remaining self-hostable and based on open-source infrastructure where practical. 

## **162. START NOW** 

Your FIRST response must NOT contain a giant amount of implementation code. 

Instead: 

1. Research the repositories. 

2. Produce docs/RESEARCH.md. 

3. Produce docs/ARCHITECTURE.md. 

4. Recommend exact components. 

5. Explain what should be integrated versus custom-built. 

6. Identify licensing concerns. 

7. Identify major technical risks. 

8. Create the initial repository. 

9. Set up the development environment. 

10. Run the first health check. 

11. Run the first automated test. 

12. Commit the initial working state. 

Then continue automatically through the phases. 

Do not repeatedly ask for permission to perform routine engineering work. 

Make reasonable decisions yourself. 

66 

Only stop and ask me when a decision genuinely requires a business choice, external credential, paid service, or destructive production action. 

When you need my input, give me: 

QUESTION OPTIONS RECOMMENDED OPTION WHY 

Do not give me vague questions. 

The goal is: 

A WORKING PRODUCT. 

Not: 

A mockup. Not: A tutorial. Not: A list of files. Not: A proof of concept. 

Build the actual system. 

67 

