# CALL-CENTER PLATFORM MASTER BUILD / FIX SPEC
## Cursor implementation prompt

### Context

I have built my own call-center platform and I do NOT want the product to depend on another hosted call-center SaaS.

The product must behave like a real multi-tenant call-center SaaS / telecom management platform where:

- I am the **Global / Super Admin**.
- Global Admin can create and manage customer organizations/accounts.
- Each customer can have one or more customer-side admins/managers.
- Customer admins can create/manage their own agents and permitted users.
- Global Admin controls exactly how many admins, agents, campaigns, numbers, channels, minutes/credits, and features each customer can use.
- Customers can be sold plans, prepaid balance/coins, packages, subscriptions, or pure pay-per-use.
- Usage must consume balance/credits according to configured rates.
- My software handles the application/call-center experience; SIP/telephony providers are infrastructure underneath it.
- Do NOT add seat-based SaaS restrictions just because other SaaS products use them. The platform must support flexible limits that I control.

This project is currently incomplete. A critical example is that the UI/backend is missing obvious management actions such as buttons/workflows to create admins or agents. Do not assume existing screens are complete.

Your job is to **audit the entire repository, identify missing platform functionality, and implement the missing pieces end-to-end**.

---

# 1. NON-NEGOTIABLE WORKING RULES

Before writing code:

1. Inspect the complete existing project:
   - frontend
   - backend
   - routing
   - authentication
   - authorization
   - database/schema
   - migrations
   - API layer
   - telephony/SIP layer
   - billing
   - plans
   - users
   - campaigns
   - leads
   - calls
   - recordings
   - settings
   - dashboards
   - tests

2. Determine the actual stack from the repository. Do NOT assume Next.js, Laravel, Django, etc.

3. Find the existing architecture and extend it instead of replacing it unnecessarily.

4. Search the repository for:
   - TODO
   - FIXME
   - placeholder pages
   - mock data
   - hardcoded values
   - disabled buttons
   - empty handlers
   - fake success states
   - unimplemented API endpoints
   - unfinished forms
   - missing migrations
   - permission checks that exist only in frontend
   - routes with no backend enforcement
   - pages that render data but cannot create/edit/delete it
   - workflows that stop halfway

5. Build features end-to-end:
   - database/schema
   - migration
   - backend/service layer
   - authorization
   - API
   - frontend
   - validation
   - error handling
   - audit log
   - tests

6. Never solve a missing feature by only adding a button.

7. Never rely on frontend checks for security or quota enforcement.

8. Preserve existing working functionality.

9. Avoid giant rewrites unless the current implementation makes the required architecture impossible.

10. Keep business rules centralized in services/policies rather than duplicating logic across pages.

11. Every destructive or financial operation must have proper authorization, validation, auditability, and transactional safety.

12. Do not implement payment-provider secrets or real money movement unless an integration already exists. Build the internal billing/ledger model and provider abstraction correctly.

---

# 2. THE REQUIRED TENANCY / ACCOUNT MODEL

The platform needs a clear hierarchy.

Recommended conceptual model:

Global Platform
└── Customer Organization / Account
    ├── Customer Admin(s)
    ├── Managers / Supervisors
    ├── Agents
    ├── Campaigns
    ├── Leads / Lists
    ├── DIDs / Caller IDs
    ├── SIP / Telephony configuration
    ├── Wallet / Balance
    ├── Plan / Package
    ├── Usage
    ├── Calls / CDRs
    └── Reports

Global Admin is outside normal tenant restrictions and can manage all tenants.

A user must not accidentally gain access to another tenant's records.

Every tenant-owned record needs a reliable tenant/org/account relationship.

---

# 3. USER TYPES / ROLES

Implement explicit roles, not vague "admin" booleans.

Minimum roles:

### GLOBAL_ADMIN
Full platform control.

Can:
- create/edit/suspend/delete customers
- create/edit/suspend/delete customer admins
- create/edit/suspend/delete agents
- manage plans
- manage pricing
- manage balances
- add/remove credits
- configure packages
- define quotas
- assign numbers
- assign trunks/providers
- configure rates
- view all calls/CDRs
- view all tenants
- view all financial transactions
- impersonate/support users if the current security model permits it
- manage global settings
- manage feature flags
- manage permissions
- manage audit logs

### CUSTOMER_OWNER
Top-level customer-side account owner.

Can manage their own tenant but cannot:
- access other tenants
- alter global pricing
- alter global limits
- change carrier credentials
- create global admins
- grant global permissions

### CUSTOMER_ADMIN
Customer operational admin.

Can, according to permissions granted:
- create agents
- deactivate agents
- manage campaigns
- upload leads
- manage lists
- manage assigned numbers
- view allowed reports
- manage team settings

### SUPERVISOR / MANAGER
Can:
- monitor agents
- view campaign data
- manage permitted operational settings
- listen/whisper/barge if allowed
- view reports scoped to their tenant/campaigns

### AGENT
Can:
- login to agent workspace
- make/receive permitted calls
- view assigned leads
- complete dispositions
- schedule callbacks
- follow scripts
- view their own permitted statistics

### VIEWER / REPORTS_ONLY
Read-only access where useful.

The authorization system must support both:
- role-based permissions
- resource/tenant/campaign scoping

Do not hardcode "if admin then everything".

---

# 4. GLOBAL ADMIN USER MANAGEMENT

Create a complete Global Admin "Users" section.

It must contain real visible actions/buttons:

- + Create User
- + Create Customer Admin
- + Create Agent
- + Create Manager/Supervisor
- Edit
- Suspend
- Activate
- Reset password
- Force logout
- Change role
- Change tenant
- View account
- View usage
- View audit activity

Add search/filtering by:
- name
- email
- role
- tenant
- status
- created date

The Global Admin must be able to create a customer and its first owner/admin in a coherent workflow.

---

# 5. CUSTOMER / TENANT MANAGEMENT

Create a full Global Admin customer management area.

Each customer should have:

- organization name
- legal/business name
- status
- primary contact
- email
- phone
- country
- timezone
- currency
- plan
- billing mode
- wallet/balance
- credit limit
- low-balance threshold
- user limits
- agent limits
- admin limits
- campaign limits
- channel/concurrency limit
- number/DID limits
- calling minutes/usage limits
- allowed providers/trunks
- allowed caller IDs
- feature flags
- created date
- suspension reason/status
- notes

Actions:
- create
- edit
- suspend
- activate
- archive
- top up
- deduct
- assign plan
- override limits
- view users
- view campaigns
- view calls
- view billing
- view usage
- view audit history

---

# 6. IMPORTANT: USER CREATION LIMITS MUST BE CONFIGURABLE

This is a core business rule.

Global Admin must be able to decide what a customer can create.

Example:

Plan A:
- 1 customer admin
- 5 agents
- 2 campaigns
- 2 concurrent calls
- 1 DID
- pay-per-use enabled

Plan B:
- 5 customer admins
- 50 agents
- 20 campaigns
- 20 concurrent calls
- 10 DIDs
- included minutes

Plan C:
- unlimited agents
- unlimited campaigns
- 50 concurrent calls
- prepaid wallet

But this must NOT be hardcoded.

Create configurable limits/entitlements.

Potential resource types:
- admins
- managers
- agents
- total users
- campaigns
- lists
- leads
- DIDs
- caller IDs
- SIP trunks
- concurrent calls
- daily calls
- monthly calls
- monthly minutes
- storage
- recordings
- API calls
- webhooks

Every limit must have:
- configured maximum
- current usage
- available remaining
- optional unlimited mode
- optional hard block
- optional soft warning

Most importantly:

### Enforce limits on the SERVER.

If customer admin tries to create the 6th agent while the plan allows 5, backend must reject it even if the frontend is bypassed.

Use one centralized quota/entitlement service so all create/increase operations use the same logic.

---

# 7. PLAN / PACKAGE SYSTEM

Implement plans as data, not hardcoded constants.

A plan can contain:

- name
- description
- active/inactive
- billing type
- base recurring price
- currency
- billing interval
- included minutes
- included SMS if later supported
- included credits
- max admins
- max agents
- max managers
- max campaigns
- max DIDs
- max concurrent calls
- max calls/day
- max calls/month
- allowed call modes
- allowed telephony providers
- feature flags
- overage behavior
- suspension behavior
- grace period
- minimum wallet balance
- auto-top-up option
- custom per-resource overrides

Support:
- unlimited
- numeric limit
- disabled

Global Admin can create/edit/archive plans.

---

# 8. PREPAID WALLET / BALANCE / COINS

This is a major missing feature.

Do NOT represent a balance only as a mutable number.

Implement a proper wallet + transaction ledger.

Conceptual tables:

wallets
- id
- tenant_id / owner_id
- currency
- balance
- status
- minimum_balance
- credit_limit
- created_at
- updated_at

wallet_transactions
- id
- wallet_id
- type
- amount
- balance_before
- balance_after
- currency
- reference_type
- reference_id
- description
- metadata
- created_by
- created_at

Possible transaction types:
- TOPUP
- MANUAL_CREDIT
- MANUAL_DEBIT
- CALL_CHARGE
- PACKAGE_PURCHASE
- PACKAGE_CREDIT
- REFUND
- ADJUSTMENT
- BONUS
- EXPIRATION
- RESERVATION
- RELEASE

The ledger must be auditable.

Do not silently overwrite balances without recording the transaction.

Use integer minor units where money is involved (for example cents).

---

# 9. GLOBAL ADMIN TOP-UP / CREDIT CONTROLS

Global Admin needs actual UI for:

### Add Balance
- choose customer
- amount
- currency
- reason/note
- optional expiration
- reference
- confirm

### Deduct Balance
- choose customer
- amount
- reason
- confirmation

### Give Bonus Credits
- amount
- expiration
- reason

### Refund
- amount
- original transaction/reference
- reason

### Manual Adjustment
- positive/negative
- mandatory reason
- audit entry

Never allow silent balance mutation.

Financial operations should be transactional and idempotent where applicable.

---

# 10. PAY-PER-USE BILLING

This is required.

The system must support customers with NO subscription package, only usage-based billing.

Example:

Customer wallet = €100

Rates:
- France fixed = €0.008/min
- France mobile = €0.050/min

Call:
- destination = +33...
- duration = 3m12s
- rated cost = €0.1600

Wallet becomes:
€100.0000 - €0.1600 = €99.8400

Create a charge transaction and link it to the call/CDR.

Support:
- per minute
- per second
- connection fee
- minimum duration if required
- minimum charge if configured
- destination-specific pricing
- carrier-specific cost
- customer markup
- rounded billable duration
- free included minutes
- package minutes first, wallet second (configurable)
- wallet only
- reject when insufficient balance

---

# 11. BALANCE ENFORCEMENT BEFORE CALLING

Before starting an outbound call:

1. determine customer/tenant
2. determine provider/trunk
3. determine destination
4. calculate estimated minimum charge
5. verify customer is allowed to use this route/provider
6. verify caller ID permission
7. verify concurrency quota
8. verify wallet/package balance
9. reserve funds if the billing architecture needs reservation
10. initiate call
11. finalize actual charge from CDR
12. release any unused reservation
13. write immutable transaction
14. update usage counters

If balance is too low:
- block call
- show clear reason
- do not create a fake "calling" state
- write an audit/blocked-call event

Add:
- minimum balance
- low balance threshold
- optional automatic suspension
- optional grace/credit limit

---

# 12. USAGE METERING

Track usage independently from financial transactions.

At minimum:

usage_daily
usage_monthly
usage_by_customer
usage_by_user
usage_by_campaign
usage_by_destination
usage_by_provider
usage_by_call_direction

Track:
- calls
- answered calls
- failed calls
- billable seconds
- minutes
- cost
- revenue
- concurrent peak
- average duration

Usage counters should be derived or maintained safely enough to prevent quota bypass.

---

# 13. CALL / CDR BILLING MODEL

Every completed call should have:

- customer/tenant
- agent
- campaign
- lead
- provider
- trunk
- destination
- caller ID
- start time
- answer time
- end time
- duration
- billable duration
- hangup cause
- provider call ID
- recording ID if recorded
- customer charge
- provider cost if available
- gross margin if available

Do not store call state only in frontend memory.

---

# 14. CALL-CENTER MANAGEMENT FEATURES

Audit the existing product against these.

### Agents
- create
- edit
- suspend
- activate
- reset password
- assign campaign
- assign role/group
- set timezone
- set status
- set extension/phone identity
- set allowed call modes
- view current state
- force logout

### Agent states
- offline
- available
- ringing
- in call
- wrap-up
- paused
- break
- training
- suspended

### Pause / break codes
Global Admin/customer admin can configure:
- lunch
- break
- meeting
- training
- technical issue
- after-call work

### Campaigns
- create
- edit
- activate/deactivate
- assign agents/groups
- assign lists
- assign numbers/caller IDs
- set dialing mode
- set concurrency/autodial level
- set schedules
- set scripts
- set dispositions
- set callbacks
- set retry rules
- set DNC rules
- set geographic/timezone rules

### Dialing modes
At minimum where supported by current architecture:
- manual
- click-to-call
- preview
- progressive
- power
- predictive (only if current telephony architecture supports it)

Never pretend predictive dialing exists if it does not actually work.

---

# 15. CAMPAIGN / AGENT SCOPING

A user should only see resources they are allowed to access.

Examples:
- customer A cannot see customer B
- agent A cannot see customer B's campaigns
- customer admin can only manage their own tenant
- manager can only see assigned campaigns
- agent sees only assigned campaigns

Support:
- user groups / teams
- campaign assignments
- campaign-specific permissions
- report-specific permissions

This is a security boundary, not only a UI filter.

---

# 16. DNC / COMPLIANCE FEATURES

Add a proper framework for:

- Do Not Call list
- blacklist
- blocked numbers
- country restrictions
- allowed destinations
- calling windows/timezones
- campaign-level restrictions
- caller ID authorization
- number ownership/assignment
- compliance notes

The system should prevent calls that violate configured customer/campaign rules.

---

# 17. TELEPHONY / SIP PROVIDER LAYER

Keep telephony abstracted behind providers.

Suggested concept:

TelephonyProvider
- register/configure
- makeCall
- hangup
- getCallStatus
- transfer
- hold
- resume
- recording hooks
- DTMF
- caller ID validation

Provider implementations can include:
- CommPeak
- Twilio
- other SIP/voice providers later

Do not hardcode one carrier throughout the application.

Customer should have:
- provider assignment
- trunk assignment
- allowed caller IDs
- allowed routes
- channel limits
- credentials stored securely

Never expose SIP passwords in normal UI/API responses.

---

# 18. PROVIDER / TRUNK ADMINISTRATION

Global Admin must be able to:

- add provider
- edit provider
- activate/deactivate
- define hostname
- port
- transport
- authentication mode
- username
- encrypted secret
- IP ACL
- channel limit
- health/status
- cost model
- routes

Then map provider/trunk → customer/tenant.

Support an allocation model such as:

Global Provider
└── Trunk
    ├── Customer A allocation
    ├── Customer B allocation
    └── Customer C allocation

Do not let tenant admins see credentials they do not own.

---

# 19. RATE CARD / DESTINATION PRICING

Build a proper rate system.

Rate fields can include:

- country
- country code
- prefix
- destination type
- provider
- customer plan
- buying cost
- selling rate
- billing increment
- connection fee
- enabled
- effective date

Example:

France fixed:
buy = €0.006
sell = €0.009

France mobile:
buy = €0.035
sell = €0.050

Support prefix matching.

Global Admin must be able to update rates without deploying code.

---

# 20. CUSTOMER RATE / MARKUP OVERRIDES

Allow:

Global default rates
→ Plan rates
→ Customer-specific override
→ Optional destination override

The final effective rate should be traceable.

For every rated call, store which rate version/rule was used.

Never calculate historical billing from today's rate table.

---

# 21. PACKAGE MINUTES + WALLET

Support combinations such as:

Plan:
- 1,000 France fixed minutes included
- 100 France mobile minutes included

After included minutes are exhausted:
- charge wallet

Or:

Customer has:
- 500 prepaid minutes
- €50 wallet

Or:

Pure wallet:
- no included minutes

Package counters need:
- original quantity
- remaining quantity
- destination scope
- expiration
- priority
- consumed usage

Do not mutate package balances without usage records.

---

# 22. RESELLER / SUB-ADMIN MODEL

The architecture should support a hierarchy later:

Global Admin
└── Reseller / Customer
    └── Sub-admins
        └── Agents

A reseller/customer admin must only create users if:
- their permissions allow it
- their tenant permits it
- they have remaining quota

Example:
Plan permits 10 agents.
Current agents = 8.
Customer admin sees:
"Agents: 8 / 10"
"2 seats remaining"

At 10/10:
"Create agent" can be disabled for usability, BUT backend must also reject it.

Support optional delegated quotas:

Global gives Customer A:
- max 100 agents

Customer A owner can decide:
- Team X max 20
- Team Y max 30
- Team Z max 10

But total must never exceed global/customer limits.

---

# 23. CUSTOM PERMISSIONS

Add a permissions matrix.

Examples:

users.view
users.create
users.edit
users.suspend
users.delete

agents.view
agents.create
agents.edit
agents.assign

campaigns.view
campaigns.create
campaigns.edit
campaigns.delete

calls.view
calls.export
calls.recordings

billing.view
billing.topup
billing.adjust
billing.refund

telephony.view
telephony.use
telephony.manage

reports.view
reports.export

settings.view
settings.manage

system.admin

Global Admin can assign permissions to roles/groups.

Avoid a single giant boolean like is_admin.

---

# 24. AUDIT LOG

This is mandatory.

Record actions such as:

- login
- logout
- user created
- user suspended
- role changed
- campaign created
- campaign deleted
- plan assigned
- quota changed
- wallet credited
- wallet debited
- refund
- rate changed
- trunk changed
- caller ID assigned
- provider changed
- call blocked
- call rated
- impersonation/support login if implemented
- API key created/revoked

Each event should include:

- actor
- tenant context
- action
- resource type
- resource ID
- timestamp
- before/after where appropriate
- IP if available
- user agent if available
- metadata/reason

Financial audit records must not be casually editable.

---

# 25. GLOBAL ADMIN DASHBOARD

Dashboard should answer:

- total customers
- active customers
- suspended customers
- total admins
- total agents
- agents online
- active calls
- calls today
- minutes today
- revenue today
- carrier cost today if available
- margin today
- total wallet balances
- customers below low balance
- top customers by spend
- top destinations
- provider health
- failed call percentage
- API/webhook failures
- recently created users
- recent billing events

Clicking metrics should navigate to the underlying filtered data.

---

# 26. CUSTOMER ADMIN DASHBOARD

Customer admins should see only their tenant:

- total agents
- active agents
- campaigns
- calls today
- answered calls
- minutes
- spend
- wallet balance
- package remaining
- remaining quotas
- low balance warning
- active calls
- agent status
- recent activity

---

# 27. AGENT DASHBOARD

Agent view should not show financial/global admin controls.

Agent should see:
- current status
- assigned campaign
- lead
- call controls
- disposition
- callback
- notes
- recent calls
- personal performance if enabled

---

# 28. NUMBER / CALLER-ID MANAGEMENT

Build a first-class number inventory.

For each number:

- phone number
- country
- type
- provider
- status
- tenant
- allowed campaigns
- caller ID status
- verification/compliance status
- assigned agent/team if applicable

Global Admin:
- create/import number
- assign
- unassign
- suspend
- configure caller-ID permissions

Customer:
- see only numbers assigned to them
- use only permitted numbers

Do not implement arbitrary caller-ID spoofing.

Caller ID must be constrained to numbers the system/provider legitimately authorizes.

---

# 29. SUBSCRIPTIONS / BILLING

Keep plan billing separate from usage billing.

Support:
- free
- fixed monthly
- prepaid
- pay-per-use
- hybrid

Track:
- subscription status
- start/end
- renewal
- cancellation
- grace period
- plan version
- historical price
- invoices
- payments
- adjustments

Do not delete financial history when changing plans.

---

# 30. INVOICES / RECEIPTS

Build a structure for:

- invoice number
- tenant
- period
- subtotal
- usage charges
- plan fee
- credits
- taxes (architecture only if tax logic not yet implemented)
- total
- paid/unpaid/void
- PDF later if current system supports document generation

---

# 31. TOP-UP METHODS

Create a payment-provider abstraction, even if only manual top-up is implemented initially.

Possible methods:
- manual admin top-up
- bank transfer
- Stripe
- PayPal
- crypto later
- coupon
- voucher

Never couple the wallet ledger directly to one payment provider.

A successful payment should create a wallet transaction exactly once.

Webhook processing must be idempotent.

---

# 32. VOUCHERS / PROMO CREDITS

Support optional:

- voucher code
- credit amount
- usage limits
- customer eligibility
- expiration
- one-time use
- campaign/plan-specific promotions

Global Admin can issue vouchers.

---

# 33. API KEYS + WEBHOOKS

Global Admin and customers should have controlled API access.

Support:

- API key creation
- API key hashing/masking
- scopes
- revoke
- last used
- created by
- audit

Webhooks:
- call.started
- call.answered
- call.ended
- call.failed
- user.created
- user.suspended
- wallet.credited
- wallet.debited
- low_balance
- plan.changed

Webhook delivery:
- signatures
- retry
- idempotency
- delivery history

---

# 34. REPORTS

Global Admin reports:
- customers
- users
- calls
- spend
- revenue
- carrier cost
- margin
- usage
- wallet transactions
- plan utilization
- quota violations
- blocked calls

Customer reports:
- calls
- agents
- campaigns
- dispositions
- spend
- balance
- usage

Agent reports:
- own permitted stats

Exports:
- CSV
- XLSX if existing stack supports it easily

All reports must respect permissions and tenant scope.

---

# 35. SYSTEM SETTINGS

Central admin settings should include:

- default currency
- default timezone
- minimum balance policy
- default call timeout
- default call recording policy
- default retention
- default rate policy
- default quotas
- registration policy
- password policy
- session settings
- API rate limits
- maintenance mode
- feature flags

---

# 36. SEARCH / FILTER / BULK ACTIONS

Large admin tables need:

- search
- filtering
- sorting
- pagination
- column selection where appropriate
- bulk activate/deactivate
- bulk assign
- bulk import/export

But destructive bulk actions must have confirmation.

---

# 37. NOTIFICATIONS

Add notification framework for:

- new user
- user created
- user suspended
- low balance
- quota nearly full
- quota exceeded
- plan expiring
- provider down
- payment success/failure
- webhook failure
- call quality/provider problems if measurable

Channels can start with in-app/email architecture and add others later.

---

# 38. SECURITY / ABUSE CONTROLS

At minimum:

- rate limiting
- login protection
- password hashing
- session revocation
- CSRF protection where applicable
- secure cookies where applicable
- secret encryption
- authorization middleware/policies
- tenant isolation
- audit logging
- API key hashing
- no plaintext SIP/provider secrets in logs
- no unrestricted arbitrary SQL access through user input
- idempotency for financial/webhook operations

Also add configurable:
- max concurrent calls
- max calls/minute
- max calls/day
- max spend/day
- destination restrictions
- blocked high-cost destinations

---

# 39. DATA INTEGRITY

Use database transactions for:

- wallet credit/debit
- call charge finalization
- plan assignment if entitlements update
- quota reservations where necessary
- user creation if provisioning multiple related records
- payment webhook application

Use row locking / atomic operations where the current DB supports it.

Prevent double charging.

Prevent double top-up from duplicate webhook delivery.

Prevent race conditions where two agents consume the last available quota simultaneously.

---

# 40. UI / UX REQUIREMENTS

The application must visibly expose all core workflows.

Do not hide essential admin actions because a page only shows a list.

Examples:

Customers page:
[+ Create Customer]

Users page:
[+ Create User]

Agents page:
[+ Create Agent]

Admins page:
[+ Create Admin]

Plans page:
[+ Create Plan]

Wallet:
[+ Add Balance]
[− Deduct Balance]
[+ Bonus Credit]

Numbers:
[+ Add Number]
[Assign]

Providers:
[+ Add Provider]

Campaigns:
[+ Create Campaign]

Permissions:
[+ Create Role]
[Manage Permissions]

Buttons must be connected to working handlers and real backend endpoints.

---

# 41. EMPTY STATES

Every important list needs an empty state.

Examples:

"No agents yet"
[Create Agent]

"No customers yet"
[Create Customer]

"No campaigns yet"
[Create Campaign]

"No SIP providers configured"
[Add Provider]

"No rates configured"
[Add Rate]

Do not leave blank screens that look broken.

---

# 42. VALIDATION / ERROR MESSAGES

Errors must explain what happened.

Bad:
"Request failed."

Good:
"Agent limit reached. This customer is allowed 10 agents and currently has 10. Increase the plan limit or upgrade the customer."

Billing:
"Insufficient balance. Estimated minimum call charge is €0.05; available balance is €0.02."

Permission:
"You do not have permission to create agents in this tenant."

Caller ID:
"This caller ID is not assigned or authorized for this customer."

---

# 43. FEATURE / ENTITLEMENT SERVICE

Create one central service/module that answers questions like:

canCreateUser(tenant, role)
canCreateCampaign(tenant)
canUseProvider(tenant, provider)
canUseCallerId(tenant, number)
canStartCall(tenant, destination, estimatedCost)
canUseFeature(tenant, feature)
getQuota(tenant, resource)
getRemainingQuota(tenant, resource)
getEffectiveRate(tenant, destination)

Do not duplicate these rules inside React components/controllers.

---

# 44. PLAN OVERRIDES

Global Admin must be able to override plan limits for an individual customer.

Example:

Plan = 10 agents
Customer override = 25 agents

Final effective quota = 25.

Store:
- plan limit
- override
- effective value

Show where the value came from in admin UI.

---

# 45. SOFT LIMITS / WARNINGS

Support threshold warnings.

Examples:
- 80% agents used
- 90% balance consumed
- 80% monthly minutes
- 95% concurrent calls

Send notification and show banner.

Do not hard-block unless the configured rule says so.

---

# 46. SUSPENSION STATES

Customer and user status must be explicit.

Customer:
- active
- trial
- suspended
- overdue
- archived

User:
- active
- invited
- suspended
- disabled

A suspended customer should have clearly defined behavior:
- login blocked or read-only
- new calls blocked
- existing calls handled safely
- API access blocked if configured

Do not let a suspended customer continue making billable calls accidentally.

---

# 47. SUPPORT / IMPERSONATION

Optional but recommended for Global Admin:

"Login as customer admin"

Requirements:
- explicit confirmation
- audit trail
- no access to secrets
- visible "Support mode" banner
- easy exit
- session expiry

Do not silently impersonate.

---

# 48. IMPORT / EXPORT

Users:
- CSV import
- CSV export

Agents:
- import/export

Leads:
- import/export

Customers:
- export

Rates:
- import/export

Wallet transactions:
- export

Imports must validate and report failed rows rather than partially failing silently.

---

# 49. TEST COVERAGE REQUIREMENTS

Add tests for the highest-risk workflows.

Mandatory:

### Authorization
- global admin can manage all
- customer admin cannot access another tenant
- agent cannot access admin endpoints
- role permissions work

### Quotas
- creating allowed user succeeds
- creating above limit fails
- backend enforcement works even without frontend
- global overrides work
- unlimited works

### Wallet
- credit
- debit
- balance consistency
- negative balance rules
- insufficient balance
- concurrent debit protection

### Billing
- correct rating
- package minutes consumed
- wallet fallback
- call charge linked to CDR
- no duplicate billing

### Webhooks
- duplicate event doesn't double-credit
- invalid signature rejected

### Calls
- blocked by insufficient funds
- blocked by concurrency
- successful charge finalization
- failed call does not incorrectly charge if policy says no charge

### Tenant isolation
- cross-tenant queries fail
- cross-tenant IDs cannot be exploited to read/edit records

---

# 50. DATABASE / MIGRATION EXPECTATIONS

Use existing migration system.

Add or modify schema for concepts actually needed.

Potential entities:

organizations / tenants
users
roles
permissions
role_permissions
user_roles
teams / user_groups
customers
subscriptions
plans
plan_limits
plan_features
tenant_overrides
wallets
wallet_transactions
packages
package_counters
usage_counters
rate_plans
rates
providers
sip_trunks
provider_assignments
phone_numbers
caller_id_assignments
campaigns
campaign_agents
leads
call_records / cdrs
call_charges
audit_logs
notifications
api_keys
webhook_endpoints
webhook_deliveries
vouchers

Do NOT create duplicate concepts if the repository already has equivalent tables.

Map existing tables to this architecture first.

---

# 51. ADMIN NAVIGATION REQUIREMENTS

Audit and fix navigation.

At Global Admin level, expect something approximately like:

Dashboard

Customers
- All Customers
- Create Customer
- Plans
- Packages
- Quotas
- Wallets
- Transactions

Users
- All Users
- Admins
- Managers
- Agents
- Roles
- Permissions
- User Groups

Telephony
- Providers
- SIP Trunks
- Numbers
- Caller IDs
- Rates
- Routes

Call Center
- Campaigns
- Lists
- Leads
- Dialing
- Queues / Inbound
- Dispositions
- Callbacks
- Recordings

Reports
- Calls/CDRs
- Usage
- Billing
- Revenue
- Costs
- Margin
- Agent performance
- Campaign performance

System
- Settings
- Feature Flags
- Audit Logs
- API Keys
- Webhooks
- Notifications
- Health

This does NOT mean every item must be a separate page if the current architecture groups things sensibly. The requirement is that the corresponding functionality is reachable and complete.

---

# 52. CUSTOMER ADMIN NAVIGATION

Expected:

Dashboard
Users
- Agents
- Managers

Call Center
- Campaigns
- Leads/Lists
- Numbers
- Calling

Reports
Billing
- Balance
- Usage
- Transactions
- Plan

Settings
- Team
- Permissions where allowed

Customer admins must never see Global Admin-only controls.

---

# 53. AGENT NAVIGATION

Expected:

Agent Workspace
- Call
- Current Lead
- Disposition
- Callback
- Notes
- Call History
- Personal Stats

Keep agent UI focused.

---

# 54. GLOBAL FEATURE FLAGS

Implement feature flags if architecture does not already have them.

Examples:

feature.predictive_dialer
feature.progressive_dialer
feature.recording
feature.sms
feature.inbound
feature.api
feature.webhooks
feature.bulk_import
feature.resellers
feature.wallets
feature.packages

Features may be:
- globally enabled
- plan enabled
- customer override
- user permission controlled

---

# 55. OBSERVABILITY

Add useful logs/metrics around:

- call attempts
- call failures
- provider errors
- wallet operations
- quota violations
- auth failures
- webhook failures

Avoid logging secrets, passwords, SIP credentials, tokens, or full sensitive payloads unnecessarily.

---

# 56. IMPLEMENTATION ORDER

Do not try to do everything randomly.

Recommended priority:

## P0 — critical
1. Audit architecture
2. Global Admin user management
3. Customer/tenant management
4. Customer admin creation
5. Agent creation
6. Roles + permissions
7. Tenant isolation
8. Plan model
9. Quota/entitlement service
10. Wallet + immutable transaction ledger
11. Top-up/adjustment UI
12. Pay-per-use call charging
13. Call pre-authorization
14. CDR + charge linkage
15. Audit log
16. Navigation / missing buttons / complete CRUD workflows

## P1 — important
17. Campaign management
18. User groups/teams
19. Provider/trunk management
20. Caller ID/number management
21. Rate engine
22. Package minutes
23. Usage dashboards
24. Reports
25. API keys
26. Webhooks
27. Notifications
28. DNC/blacklist
29. concurrency/rate/spend limits

## P2 — scale / polish
30. reseller hierarchy
31. vouchers
32. automated payments
33. invoices
34. bulk import/export
35. impersonation/support mode
36. advanced predictive dialing
37. advanced analytics
38. feature flag management
39. advanced billing reconciliation

---

# 57. CRITICAL: DO NOT FAKE FEATURES

Do NOT:

- add a button that only shows a toast
- add fake DB rows
- return hardcoded success
- use mock balances in production code
- store balance only in frontend state
- enforce quotas only in UI
- hide an unfinished page and call it done
- claim "predictive dialing" if it is not implemented
- store SIP passwords in logs
- use arbitrary caller-ID spoofing

---

# 58. "DONE" DEFINITION

A feature is only done when:

1. It exists in the correct admin UI.
2. There is a visible workflow/button.
3. The route/API exists.
4. Backend authorization exists.
5. Database state exists if needed.
6. Validation exists.
7. Errors are handled.
8. Audit log exists where appropriate.
9. Tenant scoping exists.
10. Tests exist for critical behavior.
11. Existing pages refresh/update correctly.
12. No dead-end workflow remains.

---

# 59. FIRST TASK: BUILD A GAP AUDIT

Before changing the code substantially, inspect the repository and produce a gap matrix in:

`docs/CALL_CENTER_PLATFORM_GAP_AUDIT.md`

Use columns:

- Area
- Existing
- Missing
- Broken
- Security risk
- Business impact
- Proposed fix
- Priority
- Files/modules affected

Include every major module you find.

Then immediately start implementing P0. Do not stop after writing the audit.

---

# 60. THIS PROMPT MUST BE SAVED

Save this master specification in the repository as:

`docs/CALL_CENTER_PLATFORM_MASTER_PROMPT.md`

If the file already exists, update it rather than creating duplicates.

Also create/update:

`docs/CALL_CENTER_PLATFORM_GAP_AUDIT.md`

and, if useful:

`docs/CALL_CENTER_PLATFORM_IMPLEMENTATION_PROGRESS.md`

Track what was implemented and what remains.

---

# 61. RESEARCH REFERENCES / DESIGN INSPIRATION

Use these projects as architecture references only. Do not copy proprietary code or blindly reproduce their implementation.

### VICIdial
Useful patterns:
- user levels / permissions
- user groups
- campaign access control
- agent management
- reports
- manager monitoring

Official:
https://www.vicidial.org/vicidial.php

GitHub ecosystem:
https://github.com/inktel/Vicidial

### GOautodial
Useful patterns:
- multi-tenant contact-center structure
- campaigns
- lead management
- predictive/auto dialing
- supervisor features

GitHub:
https://github.com/GOautodial-Contact-Center

### Yeti Switch
Especially useful for:
- customer accounts
- balances
- minimum balance blocking
- maximum/usage limits
- destination rate limits
- payments
- transactions
- package counters
- services
- invoices
- Admin API / Customer API separation

GitHub:
https://github.com/yeti-switch

Documentation:
https://yeti-switch.org/docs/

### MagnusBilling
Useful for:
- prepaid/postpaid
- rates
- rate plans
- trunks
- providers
- SIP/PJSIP accounts
- DIDs
- refills
- vouchers
- reseller administration
- invoices
- reports

GitHub:
https://github.com/magnussolution/magnusbilling8

### ASTPP
Useful for:
- prepaid/postpaid
- credit control
- reseller model
- LCR
- DID management
- SIP termination
- packages

GitHub:
https://github.com/iNextrix/ASTPP

### Wazo
Useful for:
- users
- groups
- policies
- tenants
- fine-grained authorization

GitHub:
https://github.com/wazo-platform/wazo-auth

### FreePBX
Useful for:
- user management
- extensions
- WebRTC
- modular PBX administration

GitHub:
https://github.com/FreePBX/userman

### Newfies-Dialer
Useful for:
- multi-tenancy
- customer-level dialer settings
- trunks/gateway assignment
- campaign and phonebook permissions
- user ACL

GitHub:
https://github.com/newfies-dialer/newfies-dialer

### Wallet / ledger references
Useful pattern:
- append-only wallet transactions
- atomic balance operations
- credit/debit categories
- usage credits
- avoiding a mutable balance as the only source of truth

GitHub:
https://github.com/rameerez/wallets
https://github.com/rameerez/usage_credits

---

# 62. FINAL EXECUTION INSTRUCTION TO CURSOR

Start now.

DO NOT ask me to manually list missing features.

You have the repository. Inspect it.

First:
1. Identify stack and architecture.
2. Build `docs/CALL_CENTER_PLATFORM_GAP_AUDIT.md`.
3. Build/update `docs/CALL_CENTER_PLATFORM_MASTER_PROMPT.md`.
4. Fix the P0 architecture and workflows.
5. Add the missing Global Admin creation buttons/workflows.
6. Implement actual Customer Admin and Agent creation.
7. Implement roles/permissions and tenant isolation.
8. Implement configurable plans and quotas.
9. Implement wallet + ledger + top-up/adjustment.
10. Implement pay-per-use charging with CDR linkage.
11. Implement audit logs.
12. Then continue through P1 and P2 where the current codebase supports them.

At the end of each major phase:
- run tests
- run lint/type checks if available
- fix errors
- update implementation progress docs

Do not leave the repository in a half-connected state.

When a required feature conflicts with an existing design, prefer the cleanest maintainable architecture and document the decision.

The final result should feel like a real platform I can operate as the Global Admin:
I can create customers, create admins, create agents, sell/assign plans, control quotas, add balance, configure pay-per-use, assign telephony resources, and see exactly what every customer is allowed to use.
