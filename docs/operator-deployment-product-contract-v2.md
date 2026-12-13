# Focusa Operator Deployment — product and continuity contract v2

**Record date:** December 12, 2026 (Pacific). **Private review draft; not a live offer, price change, license amendment, deployment instruction or customer notification.**

## 1. Decision and authority

Owner direction, Dec 12: the Focusa Operators Portal is a central, mandatory part of the standard Operator Deployment. Improve it as the white-label control surface for the entire contracted private installation, with explicit commercial boundaries and continuity for existing installations. This changes the Dec 7 engagement BOM OD-013 from Hold → Select to **Core deliverable, release qualification required**. Core means mandatory for a new standard engagement, not a claim of readiness or permission to install. If no qualified portal baseline satisfies the agreement, resolve the deficiency before committing to a delivery promise; do not silently omit the portal or substitute an unrelated chat client.

Retain the Dec 7 historical offer/repricing and 38-module engagement BOM as provenance; do not fork canonical software identities or rewrite signed agreements. This is the proposed commercial successor and portal-specific requirements contract. The parent repository owns the shared portable product. [PURPOSE](../PURPOSE.md), [product audit](operators-portal-product-audit.md), [portable product](../portal/README.md), [object model](../portal/docs/object-model.md), [adapter contracts](../portal/docs/adapter-contracts.md) and [operations](../ops/README.md) govern implementation. Resolve older root-app/update instructions against the current portal/ and ops/ product; never deploy historical root app over current product. Coordinate with PR #3; do not replace its baseline or assume its tests prove live acceptance.

## 2. Commercial identity

- **Offering:** Focusa Operator Deployment (also called Operator Setup).
- **Discipline:** Forward-Deployed AI Engineering for small and medium businesses, adapted to the customer's actual operations.
- **Customer asset:** A configured, private, branded digital office with an approved AI operator and bounded, demonstrably working business workflows.
- **Software roles:** Portal = owner-facing operational interface; Focusa = work/context/governance/evidence authority where licensed; UIAI Engine = separately entitled browser execution/evidence where needed; Wirebot, Pi, OpenClaw or qualified runtime = execution/operator capacity according to selected stack and rights. Portal is not Wirebot Go, an additional scheduler, permission authority or replacement for native owners.
- **Delivery model:** fixed-scope engineering, reusable deployment modules, customer-specific configuration. No unlimited engineering retainer; no founder-hosted service dependency by default. Customer controls and funds infrastructure and retains their data, brand, account custody and approved access; shared product IP/license rights remain governed separately.

The brand promise is a usable business operating environment rather than a software installation or generic chat assistant. Sell an operational outcome and named deliverables, not unrestricted access to every possible future feature.

## 3. Package definition and commercial limits

The Dec 7 amounts and quantities below are carried forward as **proposals**, not newly approved tariffs. Each proposal becomes a fixed fee only for a signed, enumerated statement of work (SOW). No public price change until the offer is approved and the old offer archived.

| Scope | Standard ($15,000 proposed) | Advanced ($22,500 proposed) | Multi-business ($30,000+ proposed) |
|---|---|---|---|
| Business boundary | 1 | 1, multiple functions | 2+ named |
| Production environment | 1 | 1; staging only if agreed | Named topology |
| Customer-facing operator portal | 1 private branded instance, Core | 1 private branded instance, Core | Named isolated office instances/boundaries |
| Primary AI operator | 1 | 1 | Named per business |
| Specialist roles | Up to 2, entitled | Up to 4, entitled | Named |
| Standard integrations | Up to 3 | Up to 6 | Named |
| Accepted priority workflows | Up to 3 | Up to 6 | Up to 10 as agreed |
| Custom code | Bounded adaptations only; no bespoke apps | Named small adapters only | Separately estimated engineering |
| Training, recovery, handoff | Included | Included | Per estate |
| Operator Success | Bounded written allowance; proposed 12 months | Written allowance | Written allowance |

Standard delivery includes discovery/process map (OD-001); one customer-owned VPS or approved existing host (002); private network (003); appropriate domain/TLS/protected ingress (005); customer-controlled credentials (006); pinned runtime/services (007); backup/restore (008); monitoring (009); Focusa foundation (011, entitlement separate); **Operators Portal (013)**; primary operator (014); selected integrations/roles (015, 017–020, 027 etc.); schedules/alarms only as needed for named workflows (025); workflow engineering (028); release and rollback (035); documentation/training (036); contracted support (037). Browser automation (012), local workstation (004), additional entry sites (010), voice (026), Autonomy Guard (016), advanced software (029–034), and additional estate (038) are not unconditional standard deliverables. Select only qualified, entitled modules.

### Countable unit definitions

- Integration: one named system/account/source boundary, one qualified standard adapter with agreed read/write operations and permission/exception tests. Email plus Calendar = two integrations. Multiple accounts, custom auth, unusual APIs, migration, bulk import, compliance engineering or custom adapter development require an explicit estimate. No double-charging shared work.
- Workflow: one named business outcome, defined trigger, inputs, outputs, allowed systems, action policy, exception/recovery, measurable acceptance, owner and evidence. Several timers supporting the same outcome do not become separate workflows. A workflow can be rejected as nonstandard before contracting if it requires bespoke logic, several unqualified dependencies or consequential automation outside approved scope. Failed acceptance is not an extra billable unit.
- Specialist role: one named job/authority definition with tested assignment and result/exception path, not an arbitrary number of ephemeral sessions or unlimited model use.
- Portal instance: one branded private digital office at an agreed installation boundary; named authorized actors, source bindings, supported views, approved controls, version, update channel and recovery. It is an operator interface, not a full bespoke website, customer-facing application, mobile store release, unlimited data enrollment or multi-tenant hosted SaaS.
- Standard branding: approved business/portal name, separate assistant identity, logo/icon, color/theme, guide, domain/manifest, supported presentation settings. New layouts/components or custom UX beyond supported parameters are separate engineering. Customer-specific configuration never becomes shared defaults.

### Commercial separation and open decisions

Software rights, subscriptions, inference, VPS, provider costs, storage, travel and taxes as applicable are separately itemized unless expressly included. Payment plan is allowed only against a signed fixed scope and milestone schedule. No recurring hosting/inference assumed, no implied Expression upgrade. No full custom app, migration, on-site work, extra business/host/workstation, additional connector/workflow, regulated operation, bespoke compliance or unlimited support in Standard.

**Before publish:** owner approves exact prices, limits, support allowance, schedule and milestone terms; delivery owner validates costs and capacity. Proposed starting defaults for review (new proposals, not historical decisions): 40% at signed scope/reservation, 40% at staged contracted-environment demonstration, 20% at accepted handoff; target 30 business days from satisfied prerequisites for a qualified standard scope, with named dependencies and written schedule; 12 months of Operator Success with 12 total hours for troubleshooting/refinement of accepted workflows, not new development. Corrections necessary to meet contracted acceptance are not deducted from a discretionary support allowance. Response window, renewal pricing and any warranty obligations must be stated in SOW. Do not imply SLA/24x7 operation. Do not hold up specification or synthetic engineering on customer participation: customer-specific enrollment and acceptance happen at actual fulfillment.

A narrower modified agent-only setup (e.g., Pi with an existing model subscription) and bespoke FDE engagements may be separate offers; neither silently receives or redefines this standard package. No finalized price or entitlement for those variants here.

## 4. Portal as the control surface of the deployed private office

Every contracted module must have an owner-facing place in the portal: a first-class view, scoped control, source-qualified read-only projection, or authenticated link with status and clear handoff. Maintain a capability-to-route/adapter/entitlement/acceptance manifest. Do not require the owner to learn unrelated dashboards for normal in-scope work when a qualified native interface can be integrated. Do not claim parity with uncontracted systems or invent data/controls. Extend shared components, not per-customer forks.

| Operational area | Minimum owner-facing responsibility | Authority / boundary |
|---|---|---|
| Office/Today | Commitments, active work, next decision, alerts, first-run progress, freshness | Real assigned sources, no fabricated metrics |
| Business / portfolio / Strategy | Named business, priorities, plans, decisions, lessons, records; approved scope and owners | Focusa/native sources retain authority; missing data shown as disconnected |
| Work / workforce / bots & workflows | Assigned agents, roles, task/workstream progress, schedules, runs, results; authorized start/steer/cancel | Native execution owner, exact original identities and idempotent reconciliation; no duplicate scheduler |
| Actions / approvals | Requests, consequence, scope, approve/reject/escalate, result/evidence | Explicit actor grants; no authority via branding/guide or UI-only status |
| Talk / conversations / Team | Assigned operator communication, scoped history and correspondence | Separate identity, isolated retained records, transport failures visible |
| Activity / evidence / reports | Source receipts, outcome records, reports, browser verification and errors | Evidence linked to originating owner, accepted vs running vs delivered vs verified distinct |
| Calendar / commitments | Assigned calendars and authorized scheduling/booking if contracted | Scoped provider rights; read-only is not write-enabled |
| Knowledge / records / search | Enrolled documents and sources; scoped links and provenance | No cross-business read, no fabricated index |
| Foresight / Money | Only source-qualified forecasts and financial projections/readbacks when contracted | No unsupported forecasts, payment authority or financial correctness claims |
| Settings / connections | Brand, guide, roles/readback, provider enrollment state, supported account controls | Privileged binding remains server-side and explicit; no raw secrets or arbitrary paths |
| System / computers / operations | Enrolled devices, service/release/backup health, private network, update/rollback and help | Safe status projection; privileged maintenance actions only through qualified scoped adapter |
| Support and handoff | Contracted scope, inventory, guide, recovery procedures, issue/acceptance state, support terms | Customer-visible manifest, access custody, no disclosure of secrets |

A core portal baseline must support signed access, safe branding, working Office/Work/Actions/Activity, at least one real contracted workflow and result/evidence, visible integration state, operational health, handoff and update/recovery path. Other surfaces remain clearly read-only, needs setup, delayed, unavailable or unentitled until qualified. A standard engagement cannot be called accepted if a mandatory contracted capability is missing; available optional views are not implied purchased features. For each optional contracted module, prove its portal path, not just successful standalone deployment.

Use existing PortalApplication/core/full composition, typed adapter and native-owner contracts. Provider adapters fail closed when scope is missing. State and secrets stay outside Git. API/CLI/browser controls use the same actor-bound authority as UI. UIAI verifies actual pixels and interactions in approved isolated sessions; HTTP 200, unit tests or a green build do not establish signed-in device acceptance.

## 5. Existing customer protection and continuity covenant

**No retroactive repricing, scope reduction, forced migration or intentional second-class core portal.** Preserve the terms, licenses, support, workflows, business configurations, data and existing functionality of every earlier deployment. Customers who already received or purchased the portal must have a fair path to the improved shared core under their existing rights. They should not be required to purchase the new $15k+ deployment just to regain or retain the capabilities already delivered.

- Inventory each existing installation separately against its original agreement, current working features, customizations, dependencies, release, data/schema, identity/branding, credentials, receipts, enabled workflows and known issues. Do not infer rights solely from current public pricing. Keep manifests restricted per customer.
- Preserve existing installation and working release as-is until a qualified upgrade is available and that customer's appropriate authorization is obtained. The legacy environment is a downstream reference, not a source of new parent development or a testbed. Do not write there as part of this specification, copy its state to another customer or reintroduce private data into parent.
- Existing portal users receive compatible core improvements, security fixes and defect corrections under existing rights, without a new setup purchase or artificial feature withholding. Honor existing update/support promises; the proposed policy is to make ordinary core upgrades available to eligible earlier customers, including a documented safe upgrade path. Do not silently impose a new subscription. If a legacy customer's agreement is broader, honor it.
- Separate a product update from a new engineering engagement: new business boundaries, separately licensed products, new paid provider usage, custom integration/migration work outside existing obligations and additional workflows may be quoted prospectively after explaining the difference. Do not charge to correct contracted delivery defects or restore functionality lost in an upgrade. Never treat existing data/branding/custom functionality as disposable. Any proposed fee or major migration assistance beyond existing rights must be explicitly agreed; do not assume it.
- Create a per-installation parity map: preserve / improve / migrate safely / optional replacement approved / unresolved. Compare original working behavior, including workflows and controls, not only route names. A replacement may not remove a prior capability without consent and an agreed equivalent or retention plan. If an upgrade cannot preserve value, keep a supported compatible path while resolving it.
- Roll out in staged order: synthetic clean office, synthetic legacy upgrade, internal trial/canary, then individually authorized customer rollout. No forced deadline or bulk auto-upgrade. New instances and legacy instances use the same qualified core release where compatible, with separately maintained configuration and module entitlements. Track exceptions and plan remediation.
- Before any upgrade: verified independent backup including state, schema and configuration, inventory/version/hash, rollback plan and recovery drill, release-specific migration, original-writer fencing, approved window and access. Preserve same-installation identity, guide, theme, user grants, records, preferences and workflow history in place or through reviewed reversible migration. Do not blindly copy secrets, credentials, mutable state or permissions into a new tenant. Rebind only when explicitly required and authorized. Never confuse isolated test restores with live failover.
- Stage immutable artifact, check signatures/digests and compatibility, run old/new parity and smoke tests, switch atomically, verify signed-in customer-relevant paths and source/receipt integrity, record upgrade acceptance and monitor. Roll back app and state coherently if needed; never discard post-upgrade writes. Publish migration notes, known limitations and how to decline/defer. Continue serving prior good release if cutover fails.
- Customer communications: emphasize improved shared product and preservation of their earlier investment; no public client names, private evidence or payment details. No notification sent by this draft.

## 6. Acceptance and release gates (not claims of completion)

| Gate | Evidence required |
|---|---|
| Commercial scope | Signed module quantities, baseline, exclusions, licenses, costs, support and acceptance tests |
| Clean installation | Reviewed parent release from portal/ + ops/ on clean supported host, customer-specific bindings only, no inherited defaults, pinned artifact |
| Security/isolation | Two separate synthetic offices, denied foreign actor/tenant/credential/record access, authorized read/write tests, no hidden provider default |
| White-label/PWA | Distinct brands, names, logos/icons, themes, guide, manifest, install/reload, responsive views and keyboard/accessibility |
| Real outcome | At least one actual approved workflow end to end; every contracted workflow individually tested; task, owner, admission, result, receipt, exception and recovery |
| Control safety | Read-only/blocked/unavailable distinct, explicit grants, no arbitrary targets, stable original IDs, duplicate/uncertain-effect reconciliation |
| Operations | Staged release, backup + independent restore, health/freshness, update/rollback, no fake HA claims |
| Legacy continuity | Representative legacy synthetic upgrade retaining working functions and private state; separate per-customer parity and authorization before production |
| Handoff | Customer-readable as-contracted/as-installed/as-accepted BOM, evidence, access custody, owner guide/training, support, open obligations and responsible owner |

Use 320, 365, 390, 768, 1024 and 1440 CSS-pixel widths as the existing audit specifies; verify device install, offline behavior, themes, keyboard and actual interaction. Complete scope through real evidence, not check counts. The current audit has real gaps in provider coverage, write dispatch, notifications, financial/report reads, conversations and host failover. Do not advertise unsupported capabilities as working. Qualify ordinary operation and recovery before promising advanced availability.

## 7. Productization and ownership of records

Keep three noncompeting records: canonical SOVOS/Wirebot software BOM and expression contracts; engagement module BOM (OD-001–038, with OD-013 Core); each customer's as-contracted/as-installed/as-accepted BOM. The customer manifest includes module/quantity, exact release/rights, dependencies, ownership/cost, authority, tested outcomes and open items. Keep actual secrets/state out of Git. Add machine-readable capability/module mappings to shared product once reviewed; do not invent canonical SW IDs. Productize parameterized packages, test fixtures and safe updates; each new deployment improves shared machinery without copying customer-specific business logic or state.

## 8. Website and sales handoff

Proposed headline: **Give AI a real job. We'll engineer the workplace.** Subheading: **A private AI-powered digital office, engineered around your business.** Explain Operator Deployment as forward-deployed AI engineering; show a qualified white-label portal with truthful example scenarios, fixed package quantities, separately itemized software/infra, milestones, support, scope exclusions, and application/quote path. Use synthetic screenshots or expressly authorized demos. No screenshot of live private client records.

Preserve old public page, checkout, terms and prior source/history before changing marketing; no backdating, no change to old contracts, no outdated checkout path after approved cutover. Update homepage, deployment page, FAQs, offer/quote authority, relevant sales collateral and support terms together. Retain direct software purchase path; explicitly differentiate self-service license from deployment. Archive and verify before/after dates, approval, rollback, desktop/mobile and noncharging quote path. This PR makes no live website change.

## 9. Implementation order

1. Finish corrected portable baseline in PR #3 and reconcile any active source work without overwriting parent improvements. Keep historical reference separate.
2. Build the capability-to-portal coverage manifest from deployed module catalog, product audit and typed adapters. Classify core/select/held, read-only/write, owner/receipt, prerequisites and proof.
3. Prove standard end-to-end portal deployment and operator outcome, white-label and role isolation, backup/restore, staged updater/rollback. Close missing contracted adapters in prioritized order, not speculative feature expansion.
4. Define legacy parity and migration procedure against synthetic fixtures and authorized read-only manifests; preserve current clients, then offer individually approved upgrades.
5. Confirm actual module fulfillment cost, review scope/pricing/support proposals, archive historical offer and prepare separate website PR. No source qualification delay prevents drafting copy or internal specifications; no public claim or customer effect precedes its actual evidence.

**Verification boundary:** this document is a requirements and commercial review draft only. It does not claim a new release, signed-in browser acceptance, deployment, migration, customer consent, new pricing approval or customer communication. Source tests reported in PR #3 are evidence for that branch only. No changes to existing customer installations are authorized by this PR.

## 10. Commercial rollout companion — paid discovery and premium pipeline

Owner direction (Dec 12): formalize separately paid discovery as an independent professional service and pursue a higher-tier deployment immediately while hill-climbing with bounded entry engagements and permissioned proof. [Commercial rollout and website implementation handoff](operator-deployment-commercial-rollout.md) supplies proposed pricing, scope/acceptance, two-lane targeting, profitability and evidence rules, website routes/CTAs and build acceptance. Read together with this contract; the companion extends the commercial path, not the standard package or legacy obligations. Exact new fees and release terms remain subject to owner approval; do not publish or charge against drafts. The website build agent must reconcile the original handoff against both documents and return source-owned implementation PRs and verification receipts.

## 11. Professional agreements, secure commerce and adoption
For new engagements apply the [legal/commerce and adoption contract](operator-engagement-legal-and-commerce-contract.md) and [agreement templates](operator-engagement-agreement-templates.md), subject to counsel and owner release approval. Customer collaboration, RAG/source knowledge transfer, training and phased operational maturity are explicitly scoped; technical acceptance, functional outcomes and maturity are distinct. No implied model fine-tuning, year-long unlimited engineering or retroactive changes to legacy rights. Signed source grants and applicable privacy/security schedules precede audits; independently authorized implementation follows discovery. The proposed private client engagement room is separate from installed OD-013. Preserve native merchant/identity and signed evidence; no live invoice, publication or customer effect authorized here.

## 12. Business-language product boundary and shared customer obligations
All new OD scopes and customer-facing materials use [the shared plain-language differentiation library §7](operator-deployment-infrastructure-differentiation.md#7-plain-business-language-message-library-and-expectation-handoff) and [the complete legal/adoption pack](operator-engagement-legal-and-commerce-contract.md). A prompt-built prototype and a professionally commissioned capability are different scopes of work, not universally different intelligence. Focusa supplies purpose-built continuity/knowledge/work governance; UIAI supplies agent-first computer/browser execution and evidence where qualified. We engineer and test only named modules. Client supplies business knowledge, lawful access, process owners, feedback and decisions; provider delivers contracted engineering and corrects in-scope deficiencies. Separate technical handoff, workflow acceptance, retrieval evaluation, adoption and continued enhancement. Material maturity can take months/year-plus, not guaranteed; support remains bounded by signed agreement. Use T06-A with T06 before binding implementation, T01/T02/T05 before applicable disclosures/reads, T03/T07 and T08/T09/T10 for scope/change/acceptance/payment. Preserve all 38 OD modules, independent software rights, OD-013, original proposals and legacy obligations. No commercial release or runtime claim by this update.

## 13. Initial operational value and the owner-led adoption commitment
New full Operator Deployment engagements require the business owner/accountable executive sponsor to personally engage for a minimum six months, with a six-to-twelve-month adoption plan (longer as appropriate), specified in T06/T06-A and the signed SOW. Design the initial contracted, verified capabilities for immediate practical use upon commissioning; do not delay useful first outcomes until maturation. Compounding value requires regular real task delegation, source knowledge, corrections, review, feedback and tested workflow development by the customer; installation or payment alone is insufficient. A designated operational lead can support daily use but does not remove sponsor responsibility. Separately record commissioned/accepted capabilities and ongoing adoption/maturity evidence. Use legal/commerce §9 cadence, measures and re-engagement path. No guaranteed trajectory, noncancelable term, automatic fees, indefinite implementation or unlimited support. Existing support promises, correction obligations and legacy agreements unchanged; actual new terms require counsel and owner approval. No external client participation prerequisite for building/test fixtures.

## 14. Developing software and professional delivery standard
Apply T06 maturity acknowledgment and differentiation §7.8. Modern practical agentic AI accelerated in 2024, with prior foundations; both our software and its upstream model/provider interfaces continue evolving. Do not promise perfect or error-free behavior, unlimited autonomy or guaranteed future capabilities. Identify exact qualified release, known limitations, unsupported paths, human-review boundaries, update/rollback and support commitments. Initial contracted capabilities still require actual verification and acceptance, and in-scope defects remain provider responsibility. Six-to-twelve-month active adoption is customer collaboration, not an excuse for unfinished contracted delivery, an automatic beta program or additional fees. Maintain legacy rights and existing 38-module scope and commercial terms.

## 15. Concrete capability and early-adopter acceptance boundaries
Apply T06 explicit early-adopter expectations and legal/commerce §11. Enumerate actual text/push-to-talk/continuous voice mode if contracted, source coverage and retrieval evidence, named workflows, performance acceptance, oversight, failure/recovery, limitations and support. Never substitute a fallback for a contracted deliverable without agreed change control. Disclose the opportunity and downside of adopting developing technology without promising perfect operation or competitive gain. Initial verified capability and minimum six months of hands-on owner participation under a six-to-twelve-month plan are separate obligations; provider remains responsible for contracted delivery and correction. No retroactive changes, new charges or waiver.
