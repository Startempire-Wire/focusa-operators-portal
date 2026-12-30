# Focusa.dev — fresh build-agent entry point
**Owner direction: December 12, 2026.** This handoff is self-contained; no ChatGPT conversation history is required. The assignment is to modernize the existing Focusa.dev website from source discovery through staged implementation, functional parity, visual review and authorized release. Do not deploy the static review pages as a replacement for the existing WordPress business machinery.

## Read in this order
1. [BUILD-AGENT-HANDOFF.md](BUILD-AGENT-HANDOFF.md) — governing implementation and preservation contract.
2. [Production acceptance ledger](data/production-acceptance.v1.json) — 38 requirements, all initially not_run. Record actual evidence; do not mark them passed because this document exists.
3. [Operator Deployment product/continuity contract](../docs/operator-deployment-product-contract-v2.md) — 38-module commercial scope, required portal, existing-customer protections and proposed terms.
4. [Positioning baseline](../docs/operator-deployment-positioning-v1.md) — Make intelligence a business asset; two adoption paths; FDE and Private AI Operations.
5. [Website review README](README.md) — prototype, broader audit, video and launch assets.
6. Four review pages ([home](index.html), [software](product.html), [deployment](operator-deployment.html), [FAQ](faqs.html)), [BOM](data/deployment-bom.json), [FAQ data](data/buyer-faq.json), [CSS](assets/site.css), [JS](assets/site.js).
7. [WPUIAI lifetime license allocation PR #16](https://github.com/WPUIAI/wpuiai-ai-cloud-admin/pull/16) — true sales vs test records, owner-approved reconciliation, and the authoritative 50-unit counter.
8. [Focusa install-site reconciliation PR #762](https://github.com/Startempire-Wire/focusa/pull/762) — installer aliases, current release, activation, purchase/lease recovery, blue design, first verified work and lifecycle continuity. Coordinate actual source work with the website and WPUIAI merchant.
9. [Integrated experience and launch-quality contract](INTEGRATED-EXPERIENCE-CONTRACT.md) — cross-domain customer journey, shared facts, visual quality rubric, agent discovery, operational readiness and acceptance.
10. [Typography, iconography and visual rhythm standard](TYPOGRAPHY-ICONOGRAPHY-RHYTHM.md) — binding type roles, headline composition, consistent SVG icons, semantic spacing and cross-site visual acceptance.
11. [FAQ editorial and claim review](FAQ-EDITORIAL-REVIEW.md), then [copyable server prompt](SERVER-PROMPT.md).

Authority order: existing signed customer agreements and real merchant/license/provider contracts remain authoritative for live rights and effects; owner's latest explicit directions govern the design and planned scope; the handoff governs implementation; the prototype is illustrative source material, not an exhaustive migration or approved production theme. Proposed new prices, quantities, timeline, support and milestone terms require commercial approval before publication. No new approval is needed to perform ordinary authorized discovery, archiving, implementation and isolated staging/testing. The original blue identity (sky blue, darker blue, navy, grayscale) supersedes all earlier green mockups.

## Verified pre-handoff inventory (source inspection, not live acceptance)
Verified candidate inventory (updated after the FAQ and lifetime-counter revisions):
- 94 distinct FAQ records; all 55 historical identities from Focusa PR #726's proposed dataset at f8dc34ff925265a098bca1699385d9015ad91de8 are present. All 65 prior candidate Q&As were editorially reviewed/reworked; 29 more added, for 39 additions over the original 55. All 94 HTML records are synchronized with the JSON, with original question and section anchors preserved. Reconcile current live WP export and supported claims before publication.
- 38 distinct module IDs, all present in deployment HTML; OD-013 Core, qualified release required.
- Four static pages and shared blue/neutral CSS and JS; not tested on actual WordPress or in a browser by the author of this handoff.
- 38 acceptance requirements, all not_run. Required widths 365/767/1024/1440, fluid clamp/grid interpolation and accessibility checks.
- Complete content/route migration ledgers are NOT yet populated from the actual site. They are explicit first-stage deliverables for the build agent.

## Seed content crosswalk — expand from real source, do not treat as complete
The following is a minimum mapping of the observed old public content to its intended destination. Start with the live site and authorized WP export, not just these examples. Retain original text/media in a restricted archive, preserve meaning and upgrade weak wording, structure, diagrams, placement and interactions. Keep useful material that was not included in the shorter candidate pages.

| Existing content or function | Target treatment |
|---|---|
| Homepage mission cohesion: mission, context, project, progress, proof, next action | Rewrite with clearer brand promise; keep substantive software explanation on homepage and dedicated software path. |
| Existing recorded explainer, transcript/captions and ten-stage walkthrough | Preserve functioning original until verified better film/walkthrough; improve captions, controls, labels and layout; no unsupported claim of recorded proof. |
| Drift, false done, lost context, comparison without/with Focusa | Retain/improve as readable problem and continuity/evidence visuals. |
| Project Identity, Workpoints, Trajectory, Evidence, Session Transfer, Drift Recovery, Agent X-Ray, Mission Firewall, Workstreams, Context Authority, Work Loops, Silent Sessions | Preserve relevant capabilities and terminology in progressive product explanation, linking to verified owning-product docs; reconcile maturity before promoting a capability. Do not discard technical depth just to shorten the homepage. |
| Digital employee responsibility, engineering/operations/recurring work examples | Retain and improve; distinguish software capability from service deployment. |
| Responsibility and authority, safe absence, approvals/escalation, owner leverage | Preserve on product/deployment pages; diagrams plus real or explicitly illustrative evidence. |
| Founder story about time and leverage | Retain and strengthen, with accurate attribution; link About. |
| Two adoption paths and builder audience | Retain with earlier clear routing; separate software evaluation/licensing from done-for-you deployment. |
| LTD offer cards, bundle, plan chooser, direct checkout and QR | Preserve verified live offer authority, functionality, license rights and direct paths; visual upgrade only unless separately authorized. |
| Homepage concise buyer questions and final CTAs | Retain and improve; link exact questions/anchors in full FAQ; keep valid evaluation, purchase and deployment paths. |
| Deployment problem, outcome and six original deliverable areas | Deepen into 38-item public-safe BOM, seven capability pillars, package quantities, scope/exclusions and portal-centered architecture. |
| Existing deployment methodology, technology stack, authority states, acceptance test | Retain meaning, improve diagrams and explanations, link technical detail; don't promise unqualified functionality. |
| Deployment audience, twelve-month Operator Success, commercial model | Retain current agreement rights; proposed new offer terms only after approval; separate software and provider costs. |
| Apply/See a Deployment and existing meetings | Preserve actual application and booking provider, working links, availability/timezones and confirmation/recovery; no invented replacement or mandatory meeting for software purchases. |
| Buyer FAQ all original topics, questions and conditions | Reconcile live export with 94-record candidate; preserve all material questions, nuanced answers, IDs/anchors and links; rewrite outdated claims only against authority. |
| Legacy /home/, About, blog, authors, events, documentation, support/status/checksums, licensing/evaluation/activation/manage, terms/privacy/payment, shop/success and every other public URL | Full inventory, preserve substantive content and working actions; upgrade consistent design; canonical redirect/retire only with explicit rationale and preserved archive. |

## Completion behavior
First locate actual owning WordPress source, merchant, meetings and licensing paths; create verified archive/restore and populate migration ledgers. Continue immediately into implementation and staging. Use the existing blue brand, the four widths, real responsive browser screenshots and the handoff acceptance rules. Compare original and candidate at equal widths and themes. Carry forward all relevant content and business functionality, including anything missing in this seed crosswalk. Do not create another planning-only PR when implementation is possible; make owning-repository code PRs, cross-reference #4 and return exact preview and test receipts. No external user-testing prerequisite. Avoid live payment/calendar/customer effects in testing; use existing sandbox/fixture routes. If a real prerequisite is absent, isolate it, assign its owner, and continue unaffected work. Do not wait for another prompt.

A fresh agent should begin by reading this directory on the PR branch, not main or the historical portal application. This is a requirements package, not completed production implementation.

## December 13 owner refinement — execute with the current build
Read [purpose-led conversion and editorial reconciliation](CONVERSION-EDITORIAL-JOURNEYS.md) and [value-exchange editorial standard](VALUE-EXCHANGE-EDITORIAL-STANDARD.md) before implementing copy and journey changes. These are mandatory follow-on requirements, not a separate redesign or planning gate. Audit every substantive sentence and UI state for intended meaning, implied value, audience, evidence and next action; the examples of free consultation and paid discovery are not an exhaustive word list. Preserve direct purchase, all valid actions, customer rights and existing commercial authority. Use Discovery as the ordinary service name and Discuss your deployment for mutual fit; disclose applicable costs at the decision point. Reconcile in-flight source and return actual implementation receipts.

## December 13 refinement — smaller commissioned capabilities
Read [commissioned capability offer architecture](COMMISSIONED-CAPABILITY-OFFER-ARCHITECTURE.md) as part of the same active website build. Preserve two adoption paths, the full Operator Deployment v2 contract and all legacy rights. Surface Agent Commissioning (existing agent-only setup) and Workflow Engineering (existing pilot) prominently; departmental work is a custom scoped composition, not another fixed deployment tier. New fee candidates are not approved; stage quote-only copy and preserve existing price authority. Add CE-01–08 to the existing acceptance requirements, implement in actual owning source, and return source/staging receipts. No separate planning round or production release implied.

## December 13 live-page implementation refinement — mandatory placement and routing
Read [live-page implementation contract](COMMISSIONED-CAPABILITY-LIVE-PAGE-IMPLEMENTATION.md) immediately after the commissioned capability architecture. It compares the current public site on 11 routes, identifies 66 section-level changes/locators, sets exact copy, ordering, target anchors, existing intake keys and new department alias, plus LC-01–13 tests. It governs the narrower-offer placement and routing within the existing editorial work. Preserve all original requirements and commercial gates; execute in owning source, not another prototype. No price approval is implied.


## December 29 commercial refinement — read before pricing implementation
Read the [December 29 private AI Agent Setup refinement](COMMISSIONED-CAPABILITY-LIVE-PAGE-IMPLEMENTATION.md#december-29-owner-refinement--accessible-private-ai-agent-setup-commercial-candidate) and PA-01–06 alongside the earlier architecture/placement contracts. It is the latest **proposal**, not approved live pricing. Stage a bounded $1,500 starter configuration under the existing Agent Commissioning identity; retire the $2,999 historical internal candidate as a competing starter price. Until commercial approval, retain quote-only public wording and the existing Discovery policy. After approval, apply the narrow readiness/orientation exception consistently on all affected routes, not to bespoke work. Keep $300–$500 monthly care/content planning internal until cost and service boundaries are approved. Preserve all existing full deployment, support, merchant, license, provider and customer rights. Continue unaffected source work; no new site, SKU, or duplicate intake.


## December 29 refinement — The Last One Percent
Include [The Last One Percent placement and acceptance refinement](COMMISSIONED-CAPABILITY-LIVE-PAGE-IMPLEMENTATION.md#december-29-refinement--the-last-one-percent) in the same owning WordPress website implementation. Add the branded quote-only completion/repair path to Focusa's existing professional engineering and Custom applications journey, without depending on Philoveracity, changing existing prices or duplicating intake. Run LP-01–05 alongside all existing acceptance gates. No production publication or new price approval implied.


## December 29 — ReadySetShip product direction

Owner selected ReadySetShip and intends to personally acquire readysetship.dev. [ReadySetShip product and commercialization plan](READYSETSHIP-PRODUCT-PLAN.md) now governs the named productization proposal and supersedes earlier undecided brand language. The Last 1% remains Focusa's acquisition campaign. Preserve the existing quote-only engineering route and all approved offers/rights. Ready/Set/Ship, optional Stay, RS-01–06 acceptance, first-party dogfood and reuse-first execution are required for the proposed product. No domain registration, production publication, new SKU, approved pricing or runtime readiness is implied. Keep existing website implementation moving independently.
