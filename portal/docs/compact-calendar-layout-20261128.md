# Compact homepage agenda and mobile navigation

Acceptance: the compact homepage calendar remains a single local horizontal agenda strip; its heading contains event-navigation controls instead of a separate toolbar. Event titles link to their approved originals, source/date/time remain visible, and full event details stay on Calendar. Keep source failures, checked-time and partial-window warnings; do not convert unknown sources to empty successes.

The installation shell mounts mobile navigation in a viewport-owned portal, outside the reading grid. Use five equal columns for four destinations plus More, without wrapping; retain safe-area padding, 44px-or-larger touch targets and content clearance. Desktop navigation remains unchanged. The portable generated shell already mounts its four-destination navigation outside its content grid and does not use the installation More control.

Verification: source diagnostics and calendar/provider regression tests, followed by authenticated installed screenshots and real navigation interactions at narrow phone, phone, tablet and desktop widths in both themes and densities. Check page overflow separately from intentional agenda scrolling, fixed menu geometry after document scrolling, More open/close, event advance and dedicated Calendar routing. Private ad-hoc screenshots are visual QA, not sealed EPWA acceptance or Engineer approval.

Rollout must be based on the actual installed frontend revision. Pending settings/sharing work must not be activated by a layout-only repair. Preserve prior assets/guides and the immutable frontend rollback pointer; no backend, credential, scheduler or source-permission change.
