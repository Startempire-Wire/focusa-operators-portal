# Compact layout acceptance

Compact is a content-first presentation, not a scale transform.

- Preserve record content, amounts, uncertainty, dates, source links and decision controls.
- Fold secondary layout controls behind a labelled Layout toggle; keep them open while editing. Spacious keeps its existing controls.
- Use a shorter identity header and inline mobile view tabs; omit redundant introduction, card-purpose and order-explanation copy in Compact only.
- Keep interactive touch targets at least 44px and inputs at least 16px.
- Test authenticated cloud-browser rendering at 365, 390, 768 and 1440px in both densities. Compare actual first-record positions, not just card edges. At default phone settings the first record should begin within 390px, with no horizontal overflow or nested business-card scrolling.
- Check both themes and secondary routes. Layout controls are tested only where the authenticated role is allowed to use them; read-only sessions are not editing proof.

Private installation screenshots and measured receipts belong outside the reusable source.

## Phone content-first correction

Card-edge or first-record position alone is not acceptance. At 365–390 × 844, measure the bottom of the first actionable next step (under 500px) and the beginning of the next meaningful business section (under 650px). Inspect the screenshot above the fixed navigation.

Compact phones initially show one record per rich card; Show more reveals three additional records at a time, and Show fewer restores the short preview. Full records stay linked. Background explanation and per-record source/check dates remain in Details & source rather than repeating in a tall card footer. Keep amounts, unresolved state, due dates, and next steps in the main preview. Live connection warnings remain visible; routine connection/read-time chatter is omitted. Spacious and larger-screen previews keep their configured row limit and fuller explanation. Verify density changes, expandable detail/source content and Show more/Show fewer in the real browser without writing business data.

## Control geometry and phone chrome

- Do not apply field or full-button min-height/padding to radio/checkbox glyphs or switch tracks. Use 18px native radio/checkbox glyphs and 44×26px switch tracks, with their label as the surrounding touch target.
- Compact phone chrome is one 45px row: configured identity/menu followed by accessible icon utilities. Utility labels stay in the accessible name; glyphs keep 44px targets. Larger screens and Spacious keep labelled utilities.
- Compact record source links and details share a row. Preserve the ability to expand source information without page-level overflow.
- Check real rendered radio and switch dimensions in both densities. A correctly sized synthetic control is not proof that real settings or record-filter controls are correct.
- In the native business-record adapter, compact phone filters open on demand with a labelled toggle and active-filter indication; selected filtering is not cleared when folded. The adapter is installation-specific, separate from reusable core styling.
