# Portable guide sections

Two recurring guide sections — a per-business map and a numbered list of quick wins — are built by `shared/portal-guide-templates.mjs`. The module is framework code: it holds structure, bounds and validation, and **no customer wording**. An installation supplies its own records at publish time, so the same code serves every installation without a fork.

## Why this exists

A portal guide is installation content, stored in that installation's settings. Copying one business's rows into the product source would ship that business's records to every future installation and would make the framework bespoke. The builders keep the pattern portable and the content private.

## Builders

### `businessMapSection(input)`

| Field | Required | Notes |
| --- | --- | --- |
| `businesses` | yes | 1–8 records of `{name, purpose?, asked, working, open}` |
| `id` | no | default `business-map`; `^[-A-Za-z0-9_]{1,60}$` |
| `title` | no | default `Every business, what it asked for, what works` |
| `intro` | no | one plain sentence above the table |
| `caption` | no | table caption |
| `provenance` | no | `{title,text}` callout recording where the list came from |
| `headers` | no | exactly four labels; defaults to Business / What it asked for / What works today / Still open |

Emits an optional provenance callout followed by one `table` block. A record with `purpose` renders as `Name — Purpose`.

### `quickWinsSection(input)`

| Field | Required | Notes |
| --- | --- | --- |
| `wins` | yes | 1–8 strings or `{text}` records |
| `id` | no | default `quick-wins` |
| `title` | no | default `Five things worth doing this month` |
| `intro` | no | defaults to wording that labels these as suggestions, not commitments |
| `note` | no | `{title,text}` closing callout |

Emits one `ordered-list` block and, when supplied, a closing callout.

## Rules the builders enforce

- Text passes `validateGuideText`: no markup, no addresses, and only the three approved placeholders (`{{portalName}}`, `{{assistantName}}`, `{{businessName}}`). An unknown placeholder or a raw URL is rejected rather than repaired.
- Every emitted block passes `validateGuideBlock` before it is returned, so a rejected section never reaches a publish call.
- Counts, ids and lengths are bounded; a payload that exceeds them throws a named code (`invalid_business_count`, `invalid_win_count`, `too_many_blocks`, …) instead of truncating.
- The builders never read the network, storage or settings. Publishing stays with the typed controls (`settings.guide.section.add`, `settings.guide.section.patch`, `settings.guide.reorder`).

## Example

```js
import {businessMapSection, quickWinsSection} from '../../shared/portal-guide-templates.mjs';

const section = businessMapSection({
  businesses: [
    {name: 'Example Services', purpose: 'Bookkeeping', asked: 'Monthly close.', working: 'Checks arrive each weekday.', open: 'Period sign-off.'}
  ],
  provenance: {title: 'Where this list came from', text: 'Rebuilt from saved records; corrections welcome.'}
});
```

## Installation content is not framework content

A live installation's rows, names and figures belong in that installation's saved guide. They are published through the typed controls and verified by reading the saved revision back. A test in `shared/portal-guide-templates.test.mjs` asserts that no installation wording ships with the module.

## Verification

`node --test shared/portal-guide-templates.test.mjs` covers valid construction, bounds, placeholder rejection, whole-guide validation, cross-installation rendering and the absence of installation wording.
