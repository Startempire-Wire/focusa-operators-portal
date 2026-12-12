# Editable white-label names and guide

Independent-product integration: the neutral shell passes current name/guide props, uses the shared protected manifest, and ordinary Help/welcome Guide links open `/guide`. The same-origin HTML path is retained only for explicit legacy archive use. The integration-boundary notes below also describe predecessor responsibilities; no customer guide/history was imported.

The portal and the assistant have separate presentation names. The neutral product profile uses Focusa Operators Portal, with Your assistant as its unconfigured assistant label; a business can white-label both. Optional `portalName` names the office, browser title and installed PWA. Existing `assistantName` names the partner in Talk and Ask controls. Both are business-wide settings; neither changes authenticated actors, accounts, permissions, provider selection, app ID, conversation identity or prior reports. Old saved revisions without `portalName` display their existing assistant name as the portal name, without changing the stored revision or its original request hash.

## Guide contract

Styled semantic blocks are now supported alongside unchanged legacy bodies. See [the styled guide contract](portal-guide-blocks.md) for the current block, inline, editor and transport rules. The original plain section example below remains accepted unchanged.

The additive optional `guide` settings/profile field is:

```js
{
  mode: 'configured', // 'legacy' is internal compatibility during an existing-guide migration
  title: 'Your {{portalName}} guide',
  intro: 'Work with {{assistantName}} at {{businessName}}.',
  sections: [{id:'start', title:'Start here', kind:'steps', body:['Open the office.']}]
}
```

Kinds are `paragraphs`, `steps` and `checklist`. Limits are 24 sections, 40 text items per section, 160 characters per heading, 1,200 in the introduction, 2,000 per text item with aggregate stored/rendered/serialized limits defined in `GUIDE_LIMITS` (see the styled-guide contract). Each section has a unique safe ID. Sections can be moved earlier/later with ordinary buttons. Content is safe text and typed semantic presentation; no arbitrary HTML, scripts, account, permission or credential fields are accepted. Secure link fields exist only in the validated block formats. Only `{{portalName}}`, `{{assistantName}}` and `{{businessName}}` placeholders are accepted. Substitution is literal and single-pass; an inserted name never becomes a new template or markup.

`shared/portal-guide.mjs` exports neutral `DEFAULT_GUIDE`, `validatePortalGuide`, `portalDisplayName`, `guideBrandNames`, `interpolateGuideText` and `renderPortalGuide`. The defaults contain no installation/customer names. A valid zero-section guide is allowed only in explicit legacy mode. The guide is instructional presentation—not new execution authority or proof that a feature is connected.

`GuideView.svelte` renders the current guide directly with safe Svelte text, real ordered/check lists and an internal section menu. Each instance has distinct section IDs. Incomplete editor drafts show a helpful preview note rather than breaking the page. `GlobalUtilities` uses GuideView for normal guides and retains its safe same-origin iframe path only when `guide.mode === 'legacy'`. Historical HTML guides and reports are not edited, renamed or overwritten.

## Editing and custody

Business Settings adds separate portal/assistant fields and an everyday-guide editor/preview. The entire guide uses the existing publish/restore operation, optimistic revision comparison, canonical original payload hash and actor/installation-scoped receipt. Adding optional fields does not normalize or rewrite older saved payloads. The same original can still reconcile after later guide/name changes; a different reused original rejects. Restore publishes an exact old revision as a new version, including the absence of optional fields.

Existing typed agent controls gain `portalName` in `settings.branding.patch`, optional complete `guide` in publication, and:

- `settings.guide.replace`: complete typed guide as `value`.
- `settings.guide.patch`: selected mode/title/intro fields in `patch`.
- `settings.guide.section.add`: one complete section as `value`.
- `settings.guide.section.patch`: saved section `id` and title/kind/body `patch`.
- `settings.guide.section.remove`: saved section `id`.
- `settings.guide.reorder`: every saved section ID once in `order`.

All writes retain `expectedRevision` and original `requestId`, preserve other settings groups, require an existing settings editor/operator and independently verify the original receipt. Missing guide starts from the neutral default only when a deliberate guide edit is prepared. No separate scheduler, content database, provider call or identity configuration is introduced.

## Integration boundary

The integrating owner must pass `portalName`, `guide` and `guideHref` from the current protected profile into GlobalUtilities. Main layout/sidebar/application metadata and non-conversation page titles should use `portalProfile.portalName || portalProfile.assistantName`. Talk, Ask, request-composer and assistant-connection labels continue using `assistantName`. `portal-manifest-reader` and InstallControls already use portal-name fallback; PWA ID/start/scope and icons remain unchanged.

Ordinary standalone Guide actions open the configured `/guide` view. The existing local archive remains available only for internal migration compatibility. No guide content is inferred from branding fixtures. Existing installation content should be imported through its authorized CMS publish operation, preserving the original archive and its actual business wording rather than silently replacing it with generic claims.

## Verification

Offline tests cover two businesses and names, exact legacy fallback, safe interpolation, forbidden fields/HTML/URLs/placeholders, section order, guide edits through typed agent controls, original receipt/CAS/atomicity/restore, manifest identity and actual GuideView rendering. These checks are not a live deployment or permission to publish an installation migration. The integrating owner retains live settings import and phone/desktop UIAI acceptance.
