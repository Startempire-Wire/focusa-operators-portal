# Social Media Operations and Schedule Readiness

Status: **Planning foundation; publishing not enabled**

As of: **2026-09-04**

## Purpose

Define the controls and information required before SimplyLucy creates or operates a recurring update and marketing schedule.

This document does not approve account login, publishing, paid advertising, direct messaging, profile changes, account recovery, or deletion.

## Readiness gates

A brand may enter a publishing pilot only after all gates are complete:

1. legal brand and account owner confirmed;
2. official handle and URL confirmed;
3. platform administrator and backup administrator confirmed;
4. Bitwarden item linked or created through an approved credential workflow;
5. MFA and recovery ownership verified without storing secrets in Git;
6. personal and business accounts separated where appropriate;
7. approved bio, logo, links, office information, and call to action;
8. privacy, moderation, review-response, and direct-message rules approved;
9. tax/insurance/financial claims and disclaimer library approved;
10. analytics baseline and tracked-link convention recorded;
11. creator, reviewer, approver, publisher, and response owner assigned;
12. rollback, credential revocation, and vendor-offboarding process tested.

## Proposed channel priority

This priority is provisional until account control is verified.

| Priority | Brand | Initial channels | Reason |
| --- | --- | --- | --- |
| 1 | Agil Tax | Google Business Profile/reviews, Instagram, Facebook | Existing local/review evidence, seasonal demand, and practical educational content |
| 1 | Learn with Lucy | Instagram plus one short-video channel | Documented handle and strong bilingual educational fit |
| 2 | Preem Life | Instagram, Facebook, short video, events/website | Strong assets but regulated-content approval is required |
| 2 | Author/speaker work | LinkedIn, YouTube/podcast, Instagram | Existing interview, speaking, and book material |
| 3 | Rest Ezzz | Website/QR and selected community social channels | Governance and legal control must be confirmed first |
| 3 | SimplyLucy | Website, GitHub, LinkedIn when product positioning is approved | Current priority is infrastructure and service definition |
| Hold | Legacy staffing and cleaning brands | Existing channels only | Confirm active/legal status before revival, redirect, archive, or deletion |

Do not launch all channels simultaneously. Begin with two or three verified priority channels and a 30-day pilot.

## Brand content matrix

| Brand | Primary audience | Core promise | Content pillars | Default call to action |
| --- | --- | --- | --- | --- |
| Agil Tax | Individuals and small-business owners | Clear, practical tax and business readiness | Deadlines, checklists, bookkeeping, payroll, entity compliance, ecommerce tax, bilingual FAQs | Use approved secure intake or booking route |
| Learn with Lucy | Bilingual community and aspiring business owners | Practical education in a warm, direct voice | Short explainers, myth-busting, preparation tips, speaking clips, event excerpts | Follow, learn, or use approved booking/education link |
| Preem Life | Families and business owners | Understand protection and planning choices | Insurance basics, living benefits, legacy, retirement education, family finance | Request review from the authorized licensed professional |
| Rest Ezzz | Community supporters | Mission-centered support and resources | Education, resources, events, donation updates, merchandise | Attend, share, or use approved donation/event route |
| Author/speaker | Professional and community audiences | Experience-grounded education and advocacy | Book progress, resilience, speaking clips, reflections, event recaps | Watch, subscribe, attend, or request speaking information |
| Ecommerce education | Marketplace sellers | Better records and compliance readiness | Settlements, inventory, cost of goods, seller insurance, tax forms, nexus/sales tax | Request an approved bookkeeping/readiness review |

## Public voice rules

Apply `docs/lucy-voice-profile.md` with these additions:

- lead with one useful point;
- keep captions concise and conversational;
- use bilingual content intentionally, not as literal or random translation;
- use one primary call to action;
- educate without guarantees or fear-based pressure;
- never imitate accidental spelling or grammar errors for authenticity;
- never expose a client, case, return, policy, claim, result, account, or document;
- identify delegated staff responses appropriately;
- route sensitive conversations away from direct messages to an approved secure channel.

## Content lifecycle

Every content item should have:

1. brand;
2. audience;
3. campaign and content pillar;
4. source or subject-matter owner;
5. draft copy and asset;
6. privacy classification;
7. factual-source check;
8. tax/insurance/legal compliance review when applicable;
9. final approver;
10. planned platform/date/time;
11. tracked link and call to action;
12. publication evidence;
13. comment/review owner;
14. performance metrics;
15. archive or revision state.

Suggested states:

- `idea`
- `draft`
- `needs-source-review`
- `needs-compliance-review`
- `approved`
- `scheduled`
- `published`
- `responding`
- `measured`
- `archived`

## Approval matrix

| Content type | Required review |
| --- | --- |
| General education without regulated claims | Brand owner or assigned editor |
| Tax deadlines, deductions, credits, filing, payroll, or entity compliance | Current factual/source review plus Agil Tax approver |
| Insurance, annuity, retirement, living-benefit, replacement, or product content | Authorized licensed reviewer and approved disclosure |
| Client story, testimonial, review, screenshot, or result | Written consent, privacy review, and brand approval |
| Rest Ezzz mission, donation, beneficiary, or event content | Confirmed governance owner and privacy review |
| Ecommerce client/store example | Verified ownership context and written client consent if not portfolio-owned |
| Paid advertisement or lead form | Brand, compliance, privacy, budget, targeting, and landing-page approval |
| Crisis, complaint, legal, security, or regulatory response | Lucy plus the appropriate advisor/owner |

## Direct-message policy

Social direct messages may be used for general questions and routing only.

Never request or accept through social DMs:

- tax documents or taxpayer identifiers;
- identity documents;
- bank, card, payroll, or payment credentials;
- insurance applications, medical details, or policy documents;
- marketplace login, settlement, or tax documents;
- passwords, codes, recovery information, or authentication screenshots.

Reply with the approved secure-intake or booking route and record the handoff without copying sensitive DM content into Git.

## Reviews and reputation

- Ask for honest reviews without incentives or review gating.
- Do not ask only satisfied clients to post publicly.
- Never disclose client status or matter details in a public response.
- Acknowledge concerns briefly and move resolution to a private approved channel.
- Maintain a review-response log containing platform, date, risk class, owner, response status, and no unnecessary private text.
- Escalate threats, fraud claims, legal notices, discrimination concerns, or regulated complaints.

## Account security and vendor access

- Bitwarden remains the credential source of truth.
- Retrieve credentials only at runtime in an approved access-verification session.
- Record platform, brand, account owner, administrators, MFA method class, recovery owner, and last verification—never the secret itself.
- Prefer platform-native role delegation over password sharing.
- Remove former employees, assistants, agencies, and vendors promptly.
- Maintain two authorized administrators for critical business accounts where the platform permits.
- Review connected applications, ad accounts, pixels, catalogs, payment methods, and API tokens.
- Keep business assets in the appropriate Meta Business, Google Business, or equivalent organizational container rather than a personal-only dependency where feasible.

## Measurement foundation

Use a consistent campaign identifier and tracked-link convention. Capture:

- brand and platform;
- campaign and content pillar;
- post format and date;
- reach/impressions;
- engagement, saves, shares, and comments;
- video retention/watch time where available;
- profile/link clicks;
- landing-page sessions;
- form starts/completions;
- bookings or qualified leads;
- review requests and completed reviews;
- cost and conversion for approved paid campaigns;
- compliance or moderation incidents.

Never export unnecessary audience PII into the repository.

## Future 30-day pilot template

Do not populate dates or schedule posts until readiness gates are approved.

| Week | Education | Trust/reputation | Offer/conversion | Community/engagement |
| --- | --- | --- | --- | --- |
| 1 | One foundational explainer | One privacy-safe credibility post | One approved booking/intake CTA | One question or poll |
| 2 | One checklist or myth-buster | One process/behind-the-scenes post without client data | One event/resource CTA | One reply/community block |
| 3 | One timely or seasonal update | One approved review/testimonial theme | One service-readiness CTA | One bilingual engagement post |
| 4 | One deeper FAQ or short video | One founder/speaker/mission post | One next-month planning CTA | One recap and audience question |

The pilot should use no more than two or three priority platforms. Repurpose one approved core idea rather than creating unrelated content for every platform.

## Schedule design inputs still required

- confirmed active brands;
- verified platform/account registry;
- native analytics baseline;
- current audience and top-performing content;
- service capacity and appointment availability;
- approved offers and landing pages;
- major tax, insurance, event, and compliance dates;
- content-production capacity;
- bilingual review capacity;
- paid-media budget and authority, if any;
- final publishing and response owners.

## Tracked follow-up

- `simplylucy-m0q` — verify official social accounts, access, administrators, recovery ownership, and analytics baseline.
- `simplylucy-y37` — build the reviewed 30-day pilot schedule; blocked on account/access verification.

## Completion criteria for schedule readiness

- official account registry reviewed by the Engineer;
- critical accounts have verified administrators, MFA, and recovery ownership;
- brand architecture and account status are confirmed;
- approved bios, links, disclosures, and direct-message routing exist;
- content and approval workflow has owners and service-level expectations;
- 30-day pilot content is drafted and approved;
- analytics baseline and campaign tracking are operational;
- rollback and incident handling are documented.
