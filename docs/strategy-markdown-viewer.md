# Strategy and Markdown Knowledge Viewer

Status: **Implementation specification v0.1**

Beads issue: `simplylucy-1qv`

Target: SimplyLucy SvelteKit PWA

## Purpose

Make the Chief-of-Staff strategy and approved operating knowledge easy to see in the private app without exposing the repository, filesystem, raw audit evidence, or secrets.

The first implementation should add a curated `/strategy` route. It should coexist with the active `/today`, `/actions`, `/talk`, `/work`, `/activity`, and `/settings` lanes.

## Product experience

The default view opens `docs/chief-of-staff-operating-strategy.md` and shows:

- strategy status and last review date;
- North star;
- Now / Next / Later;
- strategic pillars;
- portfolio priorities;
- related Beads issues;
- table of contents;
- document search and category filters;
- related official documents;
- source Git revision or build revision;
- freshness/staleness indicator.

Desktop layout:

```text
+-------------------+--------------------------------------+----------------+
| Document catalog  | Document title/status                | On this page   |
| Search/filter     | Rendered approved Markdown           | Heading links  |
| Categories        | Related issues/docs                  | Freshness      |
+-------------------+--------------------------------------+----------------+
```

Mobile layout:

- compact document picker;
- title/status/freshness card;
- collapsible table of contents;
- readable single-column content;
- related documents and issues after content.

## Initial allowlisted catalog

The build-time catalog should start with:

### Strategy

- `docs/chief-of-staff-operating-strategy.md`
- `docs/simplylucy-pwa-openclaw-roadmap.md`
- `docs/multi-agent-implementation-plan.md`

### Portfolio

- `docs/business-portfolio.md`
- `docs/ecommerce-activity.md`
- `docs/social-media-platform-audit.md`
- `docs/social-media-operations.md`
- `docs/relationship-map.md`
- `docs/open-loop-register.md`

### Communication and interaction

- `docs/lucy-voice-profile.md`
- `docs/simplylucy-action-inbox-mvp.md`
- `docs/voice-first-assistant-architecture.md`
- `docs/openclaw-business-partner-interface.md`
- `docs/global-customer-interaction.md`

### Platform and operations

- `docs/infrastructure.md`
- `docs/bootstrap-status.md`
- `docs/google-workspace.md`
- `docs/assistant-auth-architecture.md`
- `docs/public-assistant-ui-deployment.md`
- `docs/vps-web-surfaces.md`
- `docs/software-inventory.md`

Adding a document requires a reviewed allowlist change. The viewer must never automatically include every Markdown file.

## Content model

Use an explicit catalog type independent from storage:

```ts
export type KnowledgeCategory =
  | 'strategy'
  | 'portfolio'
  | 'communication'
  | 'product'
  | 'operations'
  | 'security';

export type KnowledgeDocument = {
  slug: string;
  title: string;
  category: KnowledgeCategory;
  status: 'canonical' | 'active' | 'provisional' | 'reference' | 'superseded';
  owner: string;
  reviewedAt?: string;
  sourcePath: string;
  sourceRevision: string;
  summary: string;
  relatedIssueIds: string[];
  relatedDocumentSlugs: string[];
  headings: Array<{ depth: number; text: string; anchor: string }>;
  markdown: string;
};
```

Future server-backed knowledge may replace the source adapter without changing this UI model.

## Static MVP architecture

The app currently uses a static adapter, so repository documents should be converted at build time.

Recommended flow:

```text
allowlisted catalog definition
  -> Node build script reads exact repository docs
  -> validates path remains under repository docs/
  -> strips or rejects raw HTML
  -> extracts title/status/date/headings/related issues
  -> writes generated JSON or TypeScript under app build inputs
  -> Svelte /strategy route renders generated content
```

Suggested owned files for the implementation lane:

```text
app/scripts/build-knowledge-index.mjs
app/src/lib/strategy/knowledgeTypes.ts
app/src/lib/strategy/knowledgeCatalog.ts
app/src/lib/strategy/markdown.ts
app/src/lib/strategy/components/DocumentCatalog.svelte
app/src/lib/strategy/components/DocumentMeta.svelte
app/src/lib/strategy/components/MarkdownDocument.svelte
app/src/lib/strategy/components/TableOfContents.svelte
app/src/routes/strategy/+page.svelte
```

Shared files requiring lead coordination:

```text
app/package.json
app/src/lib/shell/navigation.ts
app/src/routes/today/+page.svelte
```

Do not edit active `/work`, `/talk`, or `/actions` lane files.

## Rendering and security

Required controls:

- only exact allowlisted source paths;
- canonical path validation prevents `..`, symlink escape, and arbitrary path access;
- no route parameter may become a filesystem path;
- raw HTML is disabled or sanitized with an approved library;
- scripts, event handlers, iframes, forms, embeds, and unsafe protocols are removed;
- external links use safe protocol checks and `rel="noreferrer noopener"`;
- no network fetch of arbitrary Markdown URLs;
- no rendering of LocalAppData audit directories, `.beads` internals, secrets, logs, patches, temp files, or Git internals;
- generated artifacts contain only the approved sanitized docs;
- no source maps or build output should embed unrelated filesystem content;
- viewer search indexes only the approved catalog;
- preserve Cloudflare Access protection for the private app.

Do not use unfiltered `{@html}` with parser output.

## Metadata and freshness

The catalog should expose:

- document status;
- owner;
- last reviewed date when present;
- build/Git revision;
- related Beads issues;
- warning when the review date exceeds a configurable threshold;
- provisional or unresolved status prominently.

The viewer should distinguish:

- **canonical** — governing strategy or approved policy;
- **active** — current implementation/operating plan;
- **provisional** — evidence-based but awaiting confirmation;
- **reference** — durable supporting information;
- **superseded** — retained for history but not current guidance.

## Navigation integration

Add:

```ts
{ href: '/strategy', label: 'Strategy', description: 'Chief of Staff plan and operating knowledge' }
```

Preferred global order:

```text
Today
Strategy
Talk
Actions
Work
Activity
Settings
```

The `/today` page should link to:

- current North star;
- three critical outcomes;
- strategy version/freshness;
- current Now / Next / Later;
- open review questions.

This integration must be coordinated with the owner of the active `/today` implementation.

## Search behavior

MVP search can operate locally over the generated catalog:

- title;
- summary;
- category;
- headings;
- rendered text;
- related issue IDs.

Search should not call a remote model or index private evidence. Highlight results safely as text, not injected HTML.

## Beads and work integration

MVP may show issue IDs and static build-time status labels. Later, a read-only Beads adapter can populate:

- related issue title/status/priority;
- owner/agent;
- blockers/dependencies;
- latest verified accomplishment;
- next step.

The viewer is not an issue editor. Work mutation belongs in a separately approved adapter and UI.

## Future `/memory` relationship

Recommended progression:

### MVP

- `/strategy` hosts strategy plus the curated official-document catalog.
- No separate `/memory` implementation required.

### Later

- `/strategy` remains outcome and direction focused.
- `/memory` presents approved structured facts, decisions, relationships, and context.
- Both use the same knowledge adapter and provenance model.

## Accessibility and usability

- semantic heading hierarchy;
- keyboard-accessible catalog and table of contents;
- visible focus states;
- sufficient contrast;
- anchor links with scroll offset;
- readable line length;
- no horizontal scrolling for ordinary content;
- tables become scrollable or card-based on small screens;
- status does not rely on color alone;
- respect reduced motion.

## Verification

Required checks:

1. `npm run check`
2. `npm run build`
3. `/strategy` opens the Chief-of-Staff strategy by default.
4. Every catalog entry resolves.
5. Disallowed path and unknown slug fail closed.
6. Raw HTML/script/unsafe-link fixtures do not execute.
7. Search works without network access.
8. Mobile and desktop layouts are usable.
9. No protected audit path, secret pattern, private evidence, or unrelated file appears in build output.
10. Existing routes and navigation still work.

Use UIAI/browser verification when available and retain only sanitized evidence summaries.

## Rollout

1. Implement against synthetic/static approved docs in a dedicated worktree.
2. Rebase after active shell/Today/Work lanes land.
3. Resolve shared navigation/package changes through lead integration.
4. Verify static build and browser behavior locally.
5. Deploy only through the existing protected assistant preview process.
6. Add live knowledge/Beads adapters only in separate reviewed tasks.

## Non-goals

- unrestricted repository browser;
- document editor;
- raw evidence viewer;
- secret viewer;
- arbitrary URL Markdown renderer;
- direct Beads mutation;
- live Google/Bitwarden content rendering;
- public publication of internal strategy.
