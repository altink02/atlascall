# AtlasCall Feature Audit & Missing Features Report

**Generated:** 2026-08-28
**Status:** Comprehensive Gap Analysis Complete

---

## Executive Summary

AtlasCall is a call-center platform with a well-structured monorepo but **95%+ of functionality is stub/demo code**. All pages render hardcoded seed data. There is no real database, no real auth, no CRUD API, no import/export, no call scripts, no notes system, and no mobile-friendly UI.

---

## Module-by-Module Gap Analysis

### 1. LEADS MODULE (apps/web/src/app/app/leads/)
**Status: STUB ONLY**

**Currently exists:**
- Static table rendering DEMO_LEADS array
- Basic columns: Name, Company, Phone, Status, Attempts

**Missing - REQUIRED FEATURES:**
- [ ] **CSV Bulk Import** - Multi-step wizard: Upload → Analyze → Column mapping → Validation → Duplicate check → Suppression check → Preview → Import (background job)
- [ ] **Duplicate Detection** - By phone (normalized), email, company+name combination
- [ ] **Merge Leads** - Side-by-side field selection, audit log
- [ ] **Custom Fields** - Admin-defined lead fields (VAT, industry, company size, etc.)
- [ ] **Lead Statuses** - new, contacted, qualified, interested, appointment, proposal, won, lost, callback, no_answer, busy, do_not_call
- [ ] **Bulk Actions** - Bulk assign to agent/team, bulk tag, bulk campaign move, bulk suppress, bulk export, bulk delete
- [ ] **Lead Quality Score** - Optional scoring based on data completeness, source quality, contact history
- [ ] **Lead Search + Filter Builder** - Reusable saved filters, filter by campaign/status/attempts/last contact
- [ ] **Lead Export** - Permission-gated, reason required, audit logged, watermarked optional
- [ ] **Lead Consent Management** - consent status, consent source, consent date, consent proof, opt-out
- [ ] **Tags & Priority** - Lead tagging, priority levels
- [ ] **Lead Timeline** - All activities on a lead (calls, notes, callbacks, dispositions)
- [ ] **Lead Notes** - Add/edit notes on each lead (non-call notes)
- [ ] **Lead Import History** - Who imported, when, how many, errors

---

### 2. AGENT DESKTOP MODULE (apps/web/src/app/app/agent/)
**Status: STUB WITH MINIMAL UI**

**Currently exists:**
- Shows static demo lead
- Static metrics display
- Link to autodialer

**Missing - REQUIRED FEATURES:**
- [ ] **Call Controls** - Answer, Hang Up, Mute, Hold, Resume, Transfer, DTMF Keypad, Pause dialing, Callback
- [ ] **WebRTC Phone Integration** - Browser-based phone using SIP.js or JsSIP
- [ ] **Call Script Panel** - View campaign script during call with sections (opening, discovery, presentation, objections, closing, compliance)
- [ ] **Agent Notes Panel** - "Notes for this call" text area - saved per-call, viewable in call history. Agents write notes, scripts, talking points
- [ ] **Lead Info Panel** - Full lead details, custom fields, consent status, call history, previous notes
- [ ] **Disposition Panel** - Select disposition after call, add notes, schedule callback, create sale
- [ ] **Callback Scheduler** - Schedule callbacks with date/time/agent assignment
- [ ] **Next Lead Preview** - Show next lead info without auto-dialing
- [ ] **Call Timer** - Live call duration display
- [ ] **Call Status Indicator** - Ringing, Connected, On Hold, Transferring, Disconnected
- [ ] **Phone Connection Status** - Connected/Connecting/Disconnected/Error with reconnect button
- [ ] **My Statistics** - Agent's own dashboard: calls today, talk time, conversions, callbacks due
- [ ] **Personal Target Tracking** - Daily/weekly targets set by manager
- [ ] **Training Mode** - Demo calls with sandbox numbers only

---

### 3. CAMPAIGNS MODULE (apps/web/src/app/app/campaigns/)
**Status: STUB TABLE**

**Missing - REQUIRED FEATURES:**
- [ ] **Campaign Builder Wizard** (14-step wizard as specified in SPEC)
- [ ] **Campaign States** - Draft → Testing → Ready → Running → Paused → Stopped → Completed → Archived
- [ ] **Pre-activation Validation** - Telephony healthy, phone number valid, at least one agent, lead count > 0, calling schedule set, suppression rules configured, consent requirements met, attempt limits set
- [ ] **Emergency Stop Button** - "STOP ALL CAMPAIGNS" with confirmation, preserves active calls
- [ ] **Dialing Modes** - Manual, Preview, Progressive, (Predictive with safety guard)
- [ ] **Concurrency Settings** - Campaign-level max simultaneous calls
- [ ] **Calling Schedule** - Business hours per day, timezone-aware
- [ ] **Retry Rules** - Configurable per disposition (no answer, busy, voicemail, etc.)
- [ ] **Max Attempts** - Per-lead attempt limit
- [ ] **Script Association** - Assign call script to campaign
- [ ] **Campaign Comparison** - Side-by-side metric comparison
- [ ] **Campaign Cloning** - Clone campaign configuration

---

### 4. AUTODIALER MODULE (apps/web/src/app/app/autodialer/)
**Status: MINIMAL UI ONLY**

**Missing - REQUIRED FEATURES:**
- [ ] **Real Dialer Engine** - Queue processing with suppression/compliance checks
- [ ] **Manual Dial** - Agent clicks to dial
- [ ] **Preview Dial** - Agent previews lead then dials
- [ ] **Progressive Dial** - Auto-dial next lead after disposition
- [ ] **Call Queue Management** - Priority queue, eligibility checking, blocked reason display
- [ ] **Smart Queue** - Lead prioritization based on priority, callback due, agent assignment, campaign rules
- [ ] **Live Call Events** - WebSocket updates for call status

---

### 5. CALLBACKS MODULE (apps/web/src/app/app/callbacks/)
**Status: BASIC PAGE**

**Missing - REQUIRED FEATURES:**
- [ ] **Callback CRUD** - Create, edit, delete callbacks
- [ ] **Callback Statuses** - Scheduled, Due, In Progress, Completed, Missed, Cancelled
- [ ] **Callback Filters** - Today, Overdue, Tomorrow, Upcoming, All
- [ ] **Agent Assignment** - Assign callback to specific agent
- [ ] **Automatic Callback Creation** - From call disposition
- [ ] **Callback Queue** - View all due/overdue callbacks
- [ ] **Callback Reminders** - In-app notification when callback is due

---

### 6. SALES MODULE (apps/web/src/app/app/sales/)
**Status: STUB TABLE**

**Missing - REQUIRED FEATURES:**
- [ ] **Sale CRUD** - Create, edit, delete sales
- [ ] **CRM Pipeline** - Kanban view with stages: New, Contacted, Qualified, Interested, Appointment, Proposal, Won, Lost
- [ ] **Custom Pipeline Stages** - Admin-defined stages
- [ ] **Products Catalog** - SKU, description, price, currency, commission percentage
- [ ] **Commission Tracking** - Per sale, per agent, flat/percentage, campaign-specific, product-specific
- [ ] **Commission Dashboard** - Potential, Approved, Paid commission views
- [ ] **Sale Timeline** - All activities on a sale

---

### 7. REPORTS MODULE (apps/web/src/app/app/reports/)
**Status: STUB TABLE**

**Missing - REQUIRED FEATURES:**
- [ ] **Agent Performance Report** - Calls, connections, talk time, conversions, sales per agent
- [ ] **Campaign Performance Report** - Leads, calls, answers, conversion, cost per campaign
- [ ] **Lead Funnel Report** - Conversion through stages
- [ ] **Call Outcome Report** - Disposition distribution
- [ ] **Revenue Report** - Sales, revenue, commission
- [ ] **Callbacks Report** - Scheduled, completed, missed rates
- [ ] **Talk-Time Report** - Average talk time, after call work time
- [ ] **Date Range Filter** - Custom date ranges
- [ ] **Agent/Campaign/Team Filters** - Multi-dimensional filtering
- [ ] **Export: CSV, XLSX** - Async for large reports
- [ ] **Scheduled Reports** - Weekly/daily email delivery via queue
- [ ] **Report Builder** - Custom report creation

---

### 8. RECORDINGS MODULE (apps/web/src/app/app/recordings/)
**Status: HAS PLAYER STUB**

**Missing - REQUIRED FEATURES:**
- [ ] **Recording Playback** - Play, pause, seek, volume control
- [ ] **Recording List** - Filterable by agent, campaign, date, duration
- [ ] **Recording Metadata** - Call ID, agent, lead, campaign, start time, duration, storage
- [ ] **Retention Policies** - 7/30/60/90 days or custom
- [ ] **Auto Cleanup** - Scheduled job to delete expired recordings
- [ ] **Download** - Authorized download with logging
- [ ] **Delete** - Authorized deletion with confirmation
- [ ] **Secure URLs** - Short-lived signed URLs, no public access
- [ ] **Storage Management** - Show recording storage size, warn at thresholds

---

### 9. LIVE OPERATIONS MODULE (apps/web/src/app/app/live/)
**Status: STUB**

**Missing - REQUIRED FEATURES:**
- [ ] **Real-time Wallboard** - WebSocket-powered live agent status
- [ ] **Agent Status Columns** - Offline, Available, Ringing, On Call, After Call Work, Break, Training, Paused
- [ ] **Live Data Columns** - Agent, Team, Status, Campaign, Lead, Call Start, Duration, Disposition
- [ ] **Auto-refresh** - WebSocket (not polling every second)
- [ ] **Supervisor Controls** - Barge in (listen), whisper, transfer
- [ ] **Campaign Status** - Running/paused indicators

---

### 10. COMPLIANCE MODULE (apps/web/src/app/app/compliance/)
**Status: BASIC PAGE**

**Missing - REQUIRED FEATURES:**
- [ ] **Do-Not-Call / Suppression List** - Single add, bulk import, CSV import, API insertion
- [ ] **Suppression Reasons** - User requested, legal, wrong number, internal blacklist, other
- [ ] **Temporary/Permanent Suppression** - Time-limited suppression entries
- [ ] **Compliance Profile Configuration** - France-specific rules (CNIL, ARCEP)
- [ ] **Consent Management** - Evidence storage, withdrawal tracking
- [ ] **Eligibility Check Engine** - Before-call compliance verification with reason codes
- [ ] **France Compliance Docs** - docs/COMPLIANCE_FRANCE.md with sources

---

### 11. NUMBERS MODULE (apps/web/src/app/app/numbers/)
**Status: PARTIAL - Uses package**

**Missing - REQUIRED FEATURES:**
- [ ] **Number CRUD** - Add, edit, assign, disable, test numbers
- [ ] **Number Assignment** - Assign to campaign, agent, or team
- [ ] **Caller ID Verification** - Verified/not verified status
- [ ] **Capacity Management** - Concurrent call limit per number
- [ ] **Provider Management** - SIP provider configuration
- [ ] **DID Number Catalog** - Browse available DID numbers
- [ ] **Number Porting Request** - Request to port existing numbers

---

### 12. USERS/TEAMS MODULE (apps/web/src/app/app/users/)
**Status: HAS ROLE SWITCHER UI**

**Missing - REQUIRED FEATURES:**
- [ ] **User CRUD** - Create, edit, deactivate, delete users
- [ ] **Team CRUD** - Create, edit, delete teams
- [ ] **Role Assignment** - Assign roles with permission checks
- [ ] **Invitation Flow** - Invite by email, set role, expiration
- [ ] **Agent-to-Team Assignment** - Assign agents to teams
- [ ] **User Status** - Active, invited, disabled
- [ ] **Bulk User Import** - CSV import for agents

---

### 13. BILLING MODULE (apps/web/src/app/app/billing/)
**Status: HAS API + BASIC PAGE**

**Missing - REQUIRED FEATURES:**
- [ ] **Usage Tracking** - Minutes, calls, agents per billing period
- [ ] **Invoice Generation** - Generate and display invoices
- [ ] **Plan Management** - Starter/Growth/Scale plans
- [ ] **Payment Methods** - Add/remove payment methods
- [ ] **Billing History** - List of all invoices and payments
- [ ] **Cost Tracking** - Per-campaign cost estimation
- [ ] **Cost Alerts** - Alert when approaching spend limits

---

### 14. INTEGRATIONS MODULE (apps/web/src/app/app/admin/integrations/)
**Status: HAS PAGE**

**Missing - REQUIRED FEATURES:**
- [ ] **CRM Adapters** - EspoCRM integration, Generic REST CRM
- [ ] **CRM Sync** - Bidirectional sync of leads, contacts, opportunities, notes, calls, tasks, sales
- [ ] **Webhook System** - Configurable outgoing webhooks with events, retry policy
- [ ] **Webhook Events** - All entity events (lead.*, call.*, campaign.*, etc.)
- [ ] **Webhook Delivery Log** - Success, failed, retrying with details
- [ ] **API Keys Management** - Create, view permissions, expiration, revocation
- [ ] **CRM Sync Status** - Last sync, errors, retry controls

---

### 15. PLATFORM CONSOLE (apps/web/src/app/platform/)
**Status: HAS UI**

**Missing - REQUIRED FEATURES:**
- [ ] **Tenant Management** - CRUD for tenants/organizations
- [ ] **Global System Health** - All tenants' system status
- [ ] **Global Billing View** - All tenants' billing
- [ ] **Platform-level Reports** - Cross-tenant analytics
- [ ] **System Configuration** - Global settings management

---

### 16. HEALTH / DIAGNOSTICS MODULE
**Status: HAS BASIC PAGE**

**Missing - REQUIRED FEATURES:**
- [ ] **System Doctor** - Comprehensive health checks (Docker, DB, Redis, Telephony, SIP, WebRTC, Storage, Workers, Webhooks, CRM, Compliance, Backups)
- [ ] **Per-check Status** - PASS / WARN / FAIL with details
- [ ] **Run All Tests Button** - Trigger all health checks
- [ ] **Health Check History** - Historical health results
- [ ] **Automated Test Suite** - Runnable by admin (DB, Redis, Telephony, SIP, WebSocket, Recording storage, Jobs, Email, Webhooks, CRM, Compliance, Lead import, Permissions)
- [ ] **Diagnostic Bundle Generation** - For support (no secrets)

---

### 17. AUTHENTICATION & SECURITY
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **Login/Logout** - Session-based auth with Argon2
- [ ] **Password Reset** - Email-based reset flow
- [ ] **TOTP 2FA** - Google Authenticator support with backup codes
- [ ] **Session Management** - List sessions, revoke sessions, last login info
- [ ] **Rate Limiting** - Login, API endpoints
- [ ] **Failed Login Tracking** - Temporary lockout after N failures
- [ ] **RBAC Enforcement** - Middleware to check permissions on all API routes
- [ ] **API Key Auth** - For API-based access
- [ ] **CSRF Protection** - On all state-changing endpoints
- [ ] **Input Validation** - Zod validation on all API inputs
- [ ] **SQL Injection Prevention** - Prisma parameterized queries
- [ ] **XSS Prevention** - React's built-in escaping + CSP headers
- [ ] **Security Headers** - CSP, HSTS, X-Frame-Options, etc.

---

### 18. DATABASE & MODELS
**Status: EMPTY - No Prisma schema**

**Missing - REQUIRED FEATURES:**
- [ ] **Prisma Schema** - All models per SPEC section 120
- [ ] **Database Migrations** - Prisma migrations for schema changes
- [ ] **Seed Data** - Development/test seed
- [ ] **Soft Deletes** - Where appropriate (leads, campaigns, recordings)
- [ ] **UUID Primary Keys** - For all models
- [ ] **Indexes** - On frequently queried fields
- [ ] **Audit Log Table** - Append-only audit trail
- [ ] **Data Retention** - Automatic cleanup of old data

---

### 19. BACKGROUND JOBS
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **Job Queue** - BullMQ with Redis
- [ ] **Lead Import Jobs** - Background processing for large CSV imports
- [ ] **Report Generation Jobs** - Async large reports
- [ ] **Retention Cleanup Jobs** - Scheduled recording/data deletion
- [ ] **Callback Scheduler Jobs** - Due callback notifications
- [ ] **CRM Sync Jobs** - Scheduled synchronization
- [ ] **Webhook Delivery Jobs** - Async webhook processing with retry
- [ ] **Backup Jobs** - Scheduled database backups
- [ ] **Health Check Jobs** - Periodic system health monitoring
- [ ] **Job Admin UI** - View pending, running, completed, failed, retry/cancel

---

### 20. NOTIFICATIONS
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **In-App Notifications** - Bell icon, notification center
- [ ] **Notification Types** - Campaign events, telephony, imports, webhooks, system
- [ ] **Notification Preferences** - Per-type enable/disable
- [ ] **Email Notifications** - Optional email alerts

---

### 21. SCRIPTS & TEMPLATES
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **Script Builder** - Create scripts with sections (Opening, Discovery, Presentation, Objections, Closing, Compliance)
- [ ] **Script Variables** - {{first_name}}, {{company}}, {{agent_name}}, {{product_name}}
- [ ] **Script Versioning** - Version history, publish/archive
- [ ] **Script Preview** - Preview with real lead data
- [ ] **Template System** - Email templates, SMS templates (if enabled), callback templates
- [ ] **Template Versioning** - Version history

---

### 22. QA & QUALITY CONTROL
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **Call Review** - Supervisor reviews recordings
- [ ] **QA Score** - Greeting, Discovery, Presentation, Objection handling, Closing, Compliance (0-100)
- [ ] **Review Status** - Mark as: Reviewed, Needs Coaching, Excellent, Issue
- [ ] **QA Queue** - Random/sample calls for review
- [ ] **Agent Feedback** - Show permitted feedback to agents
- [ ] **Agent Scorecards** - Aggregate QA scores per agent

---

### 23. AI FEATURES (Optional but planned)
**Status: NOT IMPLEMENTED**

**Missing - FEATURES (when enabled):**
- [ ] **Call Summarization** - AI-generated call summary
- [ ] **Auto Call Notes** - Extract key points from call
- [ ] **Suggested Disposition** - AI suggests best disposition
- [ ] **Lead Summarization** - Quick lead overview
- [ ] **Objection Detection** - Real-time objection flagging
- [ ] **Email Drafting** - AI-generated follow-up emails
- [ ] **AI Cost Control** - Daily spend limit, per-feature toggle

---

### 24. MOBILE / RESPONSIVE UI
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **Responsive Layout** - Mobile-first CSS for all pages
- [ ] **Agent Desktop Mobile** - Touch-friendly call controls, large buttons
- [ ] **Notes Panel Mobile** - Easy note-taking on phone during calls
- [ ] **PWA Support** - Service worker, manifest, installable
- [ ] **Touch-friendly Controls** - Large tap targets, swipe gestures

---

### 25. GLOBAL SEARCH
**Status: NOT IMPLEMENTED**

**Missing - REQUIRED FEATURES:**
- [ ] **Search Bar** - Global search across leads, contacts, companies, calls, callbacks, sales
- [ ] **Permission-filtered** - Only search what user has access to
- [ ] **Keyboard Shortcut** - Cmd/Ctrl+K to open search

---

## Priority Implementation Order

### Tier 1 - CRITICAL (Must have before any real use)
1. Database setup (Prisma + migrations)
2. Authentication (Login, sessions, RBAC middleware)
3. Leads Module (CRUD + CSV import)
4. Agent Desktop (Real WebRTC phone + call controls)
5. Call Scripts + Notes (per-call notes panel)
6. Campaigns (CRUD + wizard)
7. Callbacks (CRUD)
8. Compliance Engine (Eligibility checks)

### Tier 2 - IMPORTANT (Real operations)
9. Live Operations (WebSocket wallboard)
10. Recordings (Secure playback + retention)
11. Reports (Agent + campaign reports)
12. Sales / CRM (Pipeline + products + commission)
13. Background Jobs (BullMQ)
14. Notifications
15. Phone Number Management

### Tier 3 - NICE TO HAVE
16. QA/Quality Control
17. AI Features
18. Scheduled Reports
19. Webhooks
20. CRM Integration
21. Mobile UI / PWA
22. Demo Mode enhancements
23. Load Testing
24. Full documentation

---

## Security Vulnerabilities to Fix
- [ ] No CSRF protection on state-changing endpoints
- [ ] No input validation (Zod) on API routes
- [ ] Recording URLs are public data URIs (should be signed)
- [ ] No rate limiting on any endpoint
- [ ] No audit logging implemented
- [ ] Sensitive data potentially in logs
- [ ] CSV formula injection risk in import
- [ ] File upload path traversal risk
- [ ] No CSP headers
- [ ] API keys never expire (no expiration field enforcement)

---

## Bugs Found
- app-shell.tsx imports from wrong path: `"../app/app/app.module.css"` (triple `app/app/app`)
- All pages use static DEMO_* data — no real database queries
- No error boundaries on any page
- No loading states / skeletons
- Language switcher and role switcher are present but may not be wired to real i18n
- Prisma directory exists but has no schema file
- Worker app exists but is likely empty
