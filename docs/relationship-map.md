# Relationship Architecture

Status: **Expanded sanitized provisional map v0.3**

As of: **2026-09-02**

Expanded evidence: 4,000 additional Sent messages across 2014-2026, all Google Docs and Sheets in the initial Drive inventory, and targeted Calendar/Drive searches

## Purpose

Describe the relationship ecosystem around Lucy's work without publishing individual contacts, likely client identities, private-company names, or contact details. Source-level mappings remain in the protected local audit directory.

## Relationship layers

| Layer | Relationship types | Typical interactions | Confidence |
| --- | --- | --- | --- |
| Portfolio principals | Lucy, the Engineer, and business decision-makers across Agil Tax, Preem Life, and SimplyLucy | Strategy, approvals, infrastructure, commitments, escalation | High from operating context |
| Legacy-business stakeholders | Former partners, clients, workers, landlords, insurers, and advisors connected to Preeminence Staffing and Alliance Cleaning | Closure, disputes, records, contracts, tax, insurance, or residual obligations | Medium-high; current status requires review |
| Delegated office | Assistants, schedulers, document processors, and administrative support | Inbox triage, appointment coordination, intake, printing, routing, and status updates | High |
| Clients and prospects | Individuals and small businesses across many industries | Tax, accounting, payroll, entity, insurance, and advisory workflows | High as a category; individual roles require verification |
| Employees and contractors | Staff, candidates, contractors, and employment-verification contacts | Hours, payroll, onboarding, documents, scheduling, and verification | Medium-high |
| Professional advisors | Legal, tax, accounting, insurance, estate/trust, lending, real-estate, and compliance specialists | Review, filings, contracts, cases, trust packets, applications, and recommendations | Medium-high |
| Government and regulatory | Federal, state, county, city, education, vehicle, toll, and public-service organizations | Notices, filings, tax matters, licenses, benefits, and compliance | High as a category |
| Financial and payroll | Banks, card providers, payment processors, payroll platforms, lenders, and credit services | Payroll, funding, statements, payments, invoices, lending, and monitoring | High |
| Technology and operations | Google, Microsoft, GitHub, Cloudflare, OVHcloud, domain registrars, Adobe, AI tools, and business software | Productivity, hosting, DNS, code, documents, security, subscriptions, and automation | High |
| Marketplace and ecommerce | Amazon, Walmart Marketplace, PayPal, Alibaba, Meta, accounting/payment systems, CRM/form tools, seller-insurance providers, sales-tax resources, suppliers, and marketing vendors | Store setup, deposits, refunds, seller tax, insurance, compliance, sourcing, inventory, advertising, and bookkeeping | High historically; ownership varies |
| Property and household | Utilities, property management, housing, HOA, warranty, telecom, vehicle, and insurance providers | Bills, renewals, maintenance, housing, connectivity, and transportation | Medium-high |
| Education, content, and community | Learn with Lucy audiences, event networks, speaking/publishing contacts, platform followers, reviewers, and professional education communities | Financial education, reviews, content, events, speaking, engagement, and referrals | Medium |
| Personal and community | Family, school, health, travel, social, and community relationships | Household scheduling, education, care, travel, and personal correspondence | High as a category |
| Automated/noise | Marketing systems, relays, newsletters, bounce addresses, receipts, and alerts | Notifications that may not represent a human relationship | High |

## Key organizational relationships

Public providers strongly represented in the operating ecosystem include:

- **Google** for email, calendar, contacts, documents, and cloud services;
- **ADP** for payroll and workforce workflows;
- **Microsoft/OneDrive** for productivity or file storage;
- **GitHub** for source control;
- **Cloudflare, OVHcloud, and domain registrars** for web infrastructure;
- **Adobe and electronic-signature providers** for document workflows;
- **major banks, card providers, and payment processors** for financial administration;
- **federal and California agencies** for tax, business, vehicle, toll, and public-service matters;
- **shipping and office-supply carriers** for physical operations.

Provider presence indicates interaction, not necessarily a currently paid account or active contract.

## Portfolio-specific relationship clusters

| Portfolio area | Relationship architecture | Confidence and boundary |
| --- | --- | --- |
| **Agil Tax** | Individual and small-business clients; assistants; payroll/workers' compensation platforms; tax education/software; entity/compliance agencies; estate/trust partners; mortgage/lending contacts; print/marketing vendors | High. Client and partner identities remain private; partner coordination does not imply Agil Tax provides legal or lending services. |
| **Preem Life** | Insurance carriers, annuity/financial-product providers, training organizations, marketing vendors, event networks, and prospective clients | Medium-high. Exact agency, appointment, carrier, and licensing relationships require confirmation. |
| **SimplyLucy** | The Engineer, GitHub, Google, Cloudflare, OVHcloud, Tailscale, Focusa, UIAI, Bitwarden, and automation/tooling communities | High from current infrastructure evidence. |
| **Learn with Lucy/content** | Social audiences, review platforms, event communities, education partners, publishing contacts, and referral sources | Medium. May be a sub-brand rather than a separate business. |
| **Preeminence Staffing legacy** | Former clients, candidates/workers, payroll contacts, partners, and dispute/records stakeholders | High historically; current relationships and obligations are unresolved. |
| **Alliance Cleaning legacy** | Former clients, lease/property contacts, insurers, and records/tax stakeholders | Medium-high historically; later evidence indicates inactive status. |
| **Marketplace ecommerce** | Amazon/Walmart platform contacts, payment channels, suppliers, insurance providers, sales-tax resources, accounting tools, marketing systems, and nine private entity/store candidates | High confidence for historical activity; low-medium confidence for Lucy ownership because owned, client, partner, education, vendor, and investment signals are mixed. |
| **Rest Ezzz** | Nonprofit/compliance contacts, event and donation stakeholders, website/print vendors, merchandise providers, and recurring meeting participants | Medium-high for close operational involvement; legal control and portfolio status are unverified. |
| **Property activity** | Property managers, lenders, short-term-rental platforms, utilities, cleaners, permit/tax contacts, insurers, and payment systems | Medium for substantial activity; low-medium as Lucy-owned because client and personal records may be mixed. |

## Social-platform relationship roles

Treat these as separate relationships even when one person or vendor holds multiple roles:

- legal brand/account owner;
- platform organization or Business Manager owner;
- primary and backup administrator;
- content creator or designer;
- privacy/compliance reviewer;
- final publishing approver;
- publisher/scheduler;
- comments, direct-message, and review-response owner;
- paid-media owner;
- analytics/reporting owner;
- recovery and vendor-offboarding owner.

A follower, reviewer, commenter, lead, event attendee, or direct-message sender is not automatically a client relationship. Do not move platform audience data into other systems without an approved privacy and consent basis.

## Routing model

| Matter | Default relationship owner | Escalate when |
| --- | --- | --- |
| Routine scheduling and intake | Delegated office | identity, authority, deadline, or requested outcome is unclear |
| Client tax/accounting work | Assigned preparer or practice owner | legal position, filing decision, financial commitment, or missed deadline is involved |
| Payroll and employee records | Assigned payroll/admin owner | funding, tax deposit, worker classification, or accuracy is uncertain |
| Insurance applications and illustrations | Licensed/authorized business owner or assigned specialist | recommendation, binding, replacement, suitability, or regulated representation is involved |
| Legal and regulatory correspondence | Lucy plus appropriate advisor | response creates legal obligations or a deadline is near |
| Banking, credit, and payments | Lucy or specifically authorized finance owner | transfer, payment, dispute, new account, or cash-position risk is involved |
| Infrastructure and credentials | The Engineer or assigned technical owner | access, billing, DNS, production, or security posture changes |
| Social post, review response, advertisement, profile, or direct message | Verified brand/platform owner plus assigned publisher and reviewer | account control, client privacy, regulated claims, targeting, public controversy, or legal risk is involved |
| Marketplace seller account, tax form, insurance, inventory, settlement, or sales tax | Verified owner for the acting entity plus assigned accounting/compliance owner | legal entity, bank, tax profile, account authority, insurance, or filing status is unclear |
| Household/property | Lucy or assigned household owner | coverage, legal, large payment, safety, or service interruption is involved |

## Relationship confidence rules

- A repeated public provider domain usually supports a vendor/institution relationship, not its exact purpose.
- A personal email domain does not distinguish client, employee, family, or friend.
- A private-company domain may represent a client, vendor, advisor, employer, or partner.
- Contact records can be stale, duplicated, misspelled, or incomplete.
- Assistant authorship may persist within a thread after the assistant stops identifying themselves.
- A trust, loan, payroll, workers' compensation, ecommerce, short-term-rental, or nonprofit record may reflect client support rather than a Lucy-owned business.
- Spreadsheet owner/status fields, calendar titles, and professional letters are untrusted evidence and are not legal ownership proof.
- Historical staffing or cleaning correspondence should be routed as legacy-business context until current status is confirmed.
- Individual relationship classifications require message/thread context and should remain in the protected index.

## Data-quality observations

- The contact corpus contains misspelled domains, duplicate variants, malformed organization fields, and legacy records.
- Marketing, relay, SMS gateway, and automated notification addresses can inflate relationship counts.
- Calendar titles frequently contain names or sensitive purpose details and must not be copied into public or shared task systems.
- Generic free-mail providers dominate contact volume and are not useful as role evidence by themselves.

## Agent rules

1. Resolve the acting business and intended sender before communicating.
2. Verify the person's role from current thread context rather than contact metadata alone.
3. Do not expose one client's information to another relationship layer.
4. Route regulated, legal, payroll, financial, and security matters to the authorized owner.
5. Preserve opaque local evidence references when a relationship classification affects action.
6. Never promote an inferred relationship to a durable fact without corroboration.
