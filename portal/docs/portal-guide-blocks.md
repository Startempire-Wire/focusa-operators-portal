# Styled, editable business guide

The guide keeps its approved paper-style presentation while its text remains editable in Settings and through the same typed agent controls. This increment is source development, not a published customer-guide migration or visual acceptance receipt.

## Compatible stored content

`PortalGuide` retains `{mode,title,intro,sections}`. Every section still requires `{id,title,kind,body}`. Optional `blocks` adds semantic presentation. When blocks exist the reader renders them, **not both blocks and body**. Old payloads are returned without inserted defaults; their canonical request hashes and original receipts remain unchanged. Retained body text is a fallback/archive copy, not hidden instructions and not a second visible document. An old body is not automatically guessed into notes or tables.

`mode:'legacy'` is internal compatibility for a preserved installation guide during migration. Settings offers no static-versus-editable choice. A migration must preserve the existing published document until its complete structured candidate has been independently checked. No guide asset, history or customer wording is copied into this neutral repository.

## Semantic parts

Every block has a stable section-local `id` and one type:

| Type | Editable fields |
| --- | --- |
| `paragraph`, `subheading` | `text`, optional `inlines` |
| `callout` | `text`, optional `title`, `inlines` |
| `ordered-list`, `unordered-list` | `items`, optional parallel `itemInlines` |
| `table` | `headers`, `rows`, optional `caption`, `cellLinks`, `cellInlines` |
| `link-list` | `links:[{label,href,description?}]` |

An inline run is `{text,emphasis?:'strong'|'em'|'code',href?}`. Runs concatenate exactly to their parent text. They preserve partial links and emphasis without HTML, a Markdown parser, or changing an entire paragraph into a link. Table formatting uses `{row,column,href}` or `{row,column,inlines}`. Coordinates are zero-based; one descriptor per valid cell. Header cells already retain semantic column-heading style. List inline arrays correspond exactly to each plain-text item. Editing run text also updates its matching plain-text field; agent patches must supply both if that text changes. Structure, identifiers and ordering survive ordinary text edits.

Names use only `{{portalName}}`, `{{assistantName}}`, `{{businessName}}`, substituted once. Links are not interpolated. Only approved local office paths or explicit HTTPS addresses are accepted. Credentials, protocol-relative URLs, arbitrary schemes, raw markup and unapproved query/fragment parameters are denied. Allowed query keys are narrowly `view`, `report`, `lang`, and `usp=sharing`. This is not permission to expose private or signed addresses.

The reader has the original green hero, 36/28 px main heading, 25/22 px section headings, 19 px subheadings, pale green callouts, alternating table rows, complete lists, mobile wrapping, dark palette and print layout. It never collapses the reading sections. At phone widths, table rows reflow into labelled values instead of squeezing links into narrow columns; larger screens retain the regular table. Text areas grow with their content. The page must not overflow. SourceLink supplies local link/file icons. CSS only, not customer text or embedded private fonts, was used to preserve the approved design.

## API, CLI and browser-agent controls

Existing `settings.publish`, `settings.guide.replace`, `settings.guide.section.add` and `.patch` accept optional blocks. The same SDK now exposes:

- `settings.guide.block.add`: `{expectedRevision,requestId,sectionId,value,index?}`
- `settings.guide.block.patch`: `{expectedRevision,requestId,sectionId,id,patch}`
- `settings.guide.block.remove`: `{expectedRevision,requestId,sectionId,id}`
- `settings.guide.block.reorder`: `{expectedRevision,requestId,sectionId,order}`

They transform into one revision-checked full settings publish, preserving unrelated fields. A patch cannot change block ID or type. The canonical block validator is authoritative; the catalog carries JSON Schema `oneOf` variants for consumers, and the SDK revalidates the complete transformed guide before any POST. No browser property grants authority. Typed CLI, browser SDK and optional WebMCP share these commands; no new endpoint, credentials or privilege fields are introduced. Original intent is retained privately, an independently read exact receipt confirms the result, and uncertain requests are never blindly replayed.

## Bounds and transport

`GUIDE_LIMITS` permits 24 sections, 120 blocks per section/1,200 total, 96,000 stored text characters, 160,000 serialized guide characters and 160,000 rendered text characters. Individual text/list/table/run limits are also enforced. Rendered text counts visible fallback once rather than counting each inline copy again. Both original body and structured/inline copies count toward stored limits. Oversized values fail; nothing is truncated.

`PORTAL_SETTINGS_MAX_BYTES` is **786,432 bytes (768 KiB)** in the settings HTTP handler, SDK preflight, typed settings CLI input and owner Settings form. The owner-form original-intent envelope allows another 4,096 bytes for its bounded receipt metadata; its payload still must fit the request limit. UTF-8 bytes, not JavaScript string length, determine transport/custody limits. The CLI intent journal's existing 2 MB file bound accommodates retained input plus transformed body. Browser SDK storage failures remain fail-closed before a request. Other routes and CLI inputs keep their own limits. Any reverse-proxy setting must be changed only for this exact settings path by its authorized operator; this source increment does not modify infrastructure.

## Acceptance before migration

Verify exact source text and order, names, every callout/list/table, partial link placement, old receipt/restore behavior, phone/desktop/dark rendering and no page overflow. Neutral offline fixtures cover 19 sections, 35 callouts, 5 tables, 15 numbered and 3 bullet lists, plus valid aggregate settings above the former 400/500 KB ceilings. Passing these fixtures is not proof of a specific installation's content migration or browser acceptance.
