# Portable portal: mobile and responsive acceptance standard

This is a repeatable acceptance contract, not a completed test report. Run it on the actual protected installation through the established cloud UIAI Engine. A source build, fixture render, successful request or screenshot transport alone does not prove that the owner's portal works.

## 1. Bind the check to the right installation

- Record the product source revision, any reviewed source overlays, installed build identity, authenticated role and observation time.
- Use the existing approved UIAI session and sign-in route. Do not weaken protection, substitute another customer's account, start a replacement browser, wake an endpoint, or copy cookies to make a check pass.
- Read the installation's authorized business snapshot through its existing route. Keep its revision, source dates, checked time and ordering mode separate from the browser-read time.
- Keep customer records, screenshots, private addresses, account bindings, proof references and credentials outside this product repository. Retain only protected evidence references in the installation's private QA record.
- A blocked sign-in or missing source is a recorded blocker, not permission to invent a successful check or create a second installation.

## 2. Required viewport matrix

The widths below are CSS pixels. Record actual viewport, document client width, height and device scale; do not confuse image pixels or `innerWidth` with the fixed layout's available width when a scrollbar is present.

| Check | Viewport target | Priority |
| --- | --- | --- |
| Phone portrait | 365 × 844 | First; all primary work must remain usable |
| Tablet portrait | 768 × 1024 | Confirm content-sized columns and navigation |
| Large tablet portrait | 1024 × 1366 | Confirm useful hierarchy without stretched empty cards |
| Wide portrait | 1440 × 1920 | Confirm the same business order and readable line lengths |

Run the baseline matrix in Light and Dark. Also check Compact versus Spacious at phone and wide widths, increased text/zoom, and the phone's on-screen keyboard where relevant. The exact height may change for the real device or browser chrome; record the observed value rather than claiming an untested size.

## 3. Content and priority must match the source

- Compare visible card and row order with the same authorized API revision. In automatic mode, use the server's admitted priority categories and original dates. A current screen-read time must not make an old source current or urgent.
- In manual mode, the explicitly saved order remains authoritative until the owner deliberately resets it. A refresh must not silently undo manual order or move a focused control during an interaction.
- Match card identity, original title, state, next actor, next step, amounts, date basis and source qualification. Do not infer an owner decision, payment, legal deadline, accepted appointment or completed service from a title, a saved note, a numeric count or an agent's reported finish.
- Distinguish work prepared, request accepted, work in progress, verified effect and verified business outcome. Technical checks belong to an established operating partner; they are not automatically owner homework.
- Keep genuine financial, legal, security and service uncertainty visible in business language. Moving technical detail into an operator view must not hide the business consequence or change the original state/date.
- A count must have a useful, source-qualified meaning. Preview counts describe the admitted rows in this view, not completed business work or all records elsewhere.
- Check variable-length content, real source dates, missing values, a deliberate pause and a genuine unavailable/error state. Missing or unavailable information is not zero, success, or proof that no records exist.

## 4. Shared visual and semantic anatomy

Every active or intentionally inspected inactive card uses the same structure:

1. A consistent decorative SVG icon, semantic title and short description of the function.
2. Useful business content or one honest state explanation; no empty metric or fabricated agent update.
3. Original state, responsible next actor and next step where established.
4. An admitted record/action link or a bounded preview control when useful.
5. Quiet source date and checked-time information, with fuller evidence available in the appropriate detail view.

Use heading levels that match the page structure; the same visual style does not require every nested card to be an h2. Do not duplicate the title in multiple competing header blocks. Preserve descriptive icon/link labels for assistive technology.

The business/assistant identity and page title must establish context before the global utilities in both reading order and visible hierarchy. Guide, Search and Talk are primary utilities. Appearance is a separate quiet icon, not a competing primary action or a large tray.

## 5. Layout, scrolling and controls

- Reading mode uses the native responsive grid and natural content height. The DOM retains the approved reading order. Do not implement a second client-side priority sort, CSS order tricks, or a viewport-specific server order that changes the business meaning after hydration.
- Check initial server-rendered, loading, hydrated and refreshed states. There must not be two competing grid layouts, duplicate cards, repeated IDs or a flash of another customer's names/content.
- No page-level horizontal scrolling. Card edges, text, icons, menus and fields fit the document's available client width; allow only a documented one-pixel rounding tolerance, not real clipping.
- No fixed-height business-card body with its own vertical scrollbar. Long details expand naturally; previews can reveal more rows deliberately and collapse again. A dialog, canonical guide document or chat message pane may have its own clearly bounded scrolling area; this exception must not become a nested card trap.
- Responsive columns follow the available content width, including the sidebar. Do not force several tiny columns merely because the device viewport is wide.
- All interactive targets remain at least 44 × 44 CSS pixels for this product. A discreet 16-pixel appearance icon still has a 44-pixel hit target. Compact mode changes real spacing/type/control geometry, not only its selected label.
- Keep body text and input text legible. Check the resolved business palette in both themes; project baselines are at least 4.5:1 for normal text and 3:1 for large text and meaningful non-text controls. Do not fade an entire inactive card and thereby fade its still-active links or explanatory text.
- Test visible focus, keyboard activation, sensible tab order and focus return. Native buttons must work with Enter/Space. Opened details must not trap focus or displace the next useful control unpredictably.

## 6. Required interaction checks

### Guide

Open the canonical installation guide as the intended overlay, not a new unprotected page. Confirm its content actually renders under the real frame/security headers. Close/Escape returns focus and preserves the underlying page. Test a long guide at phone and wide widths.

### Search

Open the real scoped search. Confirm results, empty state, source scope and errors. Closing removes its temporary view/listeners. Do not claim document-body or global-message search unless those sources were actually exercised. A search must not expose another business's records.

### Talk

Before explicit open, there is no live chat instance or automatic microphone/message request. Open Talk, enter an unsent draft, navigate between authorized pages and the Talk route, minimize and reopen: exactly one conversation instance and the same draft/history remain. Test keyboard-open viewport sizing and scrollbar-bearing layouts; the composer must stay reachable above the keyboard/navigation. Do not send a real business message merely to prove visual interaction.

### Settings and arrangement

Confirm authorized public branding changes, personal theme/density synchronization, semantic titles and relevant display controls. Settings that have no effect on a card type must be absent or deliberately supported. Only an authorized reversible test change may be submitted. Preserve the original request ID and exact payload; an uncertain save is checked by its original receipt, never replayed. Verify readback and the intended reload behavior separately from merely receiving HTTP success.

### Links and work actions

Recognized Excel, PDF, Google Docs and Google Sheets objects have the correct icon from actual metadata or recognized source routes. Generic office pages are not mislabeled as files. External links have a visible pointer and accessible new-tab notice. A file icon is not access proof. Role/scope and safe-link admission still apply, and reading must not trigger a send, payment, filing or other business effect.

## 7. Evidence and release result

For every meaningful UI batch, retain real authenticated UIAI screenshots with the source/build/revision and viewport/theme/density that produced them. At minimum include phone and wide views for the changed screens, plus the required baseline matrix and changed interactions. Keep screenshots containing private business information in protected installation evidence, not in this neutral repository or a public report.

A private receipt should identify:

- What was tested, by which authorized role, on which installation/build, and when.
- Actual viewport/client width, theme, density, API revision, ordering mode and original source dates.
- Observed completed/total checks, individual passed/failed/blocked/unknown results and protected evidence references.
- Any defect's visible business effect, exact reproduction, responsible operator and next verification condition.
- The independent post-repair readback or browser check. A code commit, queue acceptance or successful build is not a launched repair.

Do not mark the installation fully accepted while a required interaction is blocked or unverified. Preserve the unfinished check and the exact resume condition. Do not create new monitors, schedules, paid resources, test customers or outside messages as a side effect of QA.
