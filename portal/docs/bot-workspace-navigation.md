# Bot workspace navigation

The layout renders a desktop list below Office and a compact mobile dialog picker. Both navigate to the same worker location:

`/today?view=desk&section=workforce&bot=<encoded-public-reference>`

These are ordinary route links, not ARIA tabs with a second selection model. The selected link follows the current URL. Worker names stay on one line; the mobile picker has a bounded task preview, status, profile and business context. Its close operation returns focus to the picker trigger.

`BotWorkspaceNav.svelte` is props-only. It never reads accounts, calls providers, starts workers, polls, invents workers or maintains a canonical worker registry. Add controls appear only when the source says `canAdd`; an `onAdd` callback can open the existing assignment UI. The default add link routes to the workforce page with `assign=1`.

The layout exposes `BOT_WORKSPACE_NAV` through the Svelte context. A validated authenticated source publishes a disposable navigation projection:

```ts
workerNav?.publish({
  scope: value.saveScope,
  bots: [{id: publicRef, name, status, task, profileName, businessLabel}],
  canAdd: value.canAssign === true
});
```

The same public reference must resolve the worker detail, profile, assignment, business scope, native session and results. Never generate a new session from navigation. Source updates use the existing live owner; the navigation component adds no timer or source reader.

Call `clear(oldScope)` on identity change or denied source access. Do not clear only because a user changes ordinary routes; the persistent layout can retain the last authenticated navigation projection until its source updates or clears it. This view is not a substitute for current source authorization, revocation or stale-state classification. The source owns those decisions.

The component, context types and neutral route template are portable. Installation/private worker identities, protected paths, business assignments and credentials are not part of the component or source payload. Rendered geometry, focus, navigation and source-to-detail identity are verified separately against the final installed artifact.
