# Brand-first portable shell

The shared `PortalTitleBar` places the configured portal title and logo before the secondary Guide / Search / Talk row. Appearance remains its quiet separate icon. The product keeps neutral defaults until its own protected settings load; no customer identity, source, authentication or conversation adapter is imported with the title bar.

The phone shell uses the shared compact responsive layer: brand and four accessible utility targets in one row, four primary destinations plus a More sheet, measured chrome and a viewport-owned dock. The sheet preserves the full configured visible menu and Bits UI focus/close behavior. The standalone title-bar menu-button API remains compatible. Canonical Guide, disconnected Search/Talk defaults and private settings behavior retain their existing owners; actual installation acceptance still requires UIAI evidence.

## Authenticated typed controls without a native browser extension

`startPortalAgentTools` installs the existing page-local `window.portalOperator` facade after an authenticated same-origin board/scope read with the explicit canonical actorScope. The neutral technical bootstrap uses its existing core health identity; it does not import native engineering authentication. Native WebMCP registration is an optional additional facade, not a prerequisite. Missing native support or a failed optional registration must not remove the already authorized page-local bridge.

This does not provide authentication or grant a server role. Each bound facade operation rechecks that same actor identity before forwarding; mutation tools additionally require an actual negative/positive data-free expected-scope handshake and the server request precondition. Silent header stripping leaves writes unavailable; missing identity proof disables writes, and drift/denial invalidates held handles. Returned saveScope values remain pinned independently per resource, never assumed equal across domains. Every SDK operation still reaches the existing protected typed endpoint, uses its original intent/receipt rules and is authorized by that endpoint. A visible technical catalog cannot override an HTTP denial.

The layout derives technical catalog scope from both the existing `/team/computers` route and an explicit authorized network-read capability. Portable sessions/history/reference routes use a separate technical shell; their presence never grants access, and every existing protected endpoint retains its explicit actor checks. Route or capability changes abort and dispose the old scope before keeping its replacement. Capability refresh uses the existing settings/live events, coalesces concurrent local health reads and adds no polling schedule. A failed or unavailable capability read does not retain a positive technical-scope assumption.

The neutral product does not import a native authentication, chat or customer-search adapter to obtain these controls. Secrets, actor assignment, source roots and identity remain protected installation composition. Renaming the title or logo cannot choose an installation or permission.

## Bounded verification

```sh
node --test tests/portal-agent-tools-loader.test.mjs
node --test app/src/lib/shell/portal-title-bar.test.mjs
npm run check
npm test
npm run build
```

Loader tests use mocked authenticated reads only: ordinary-browser bridge without native WebMCP, denied/insecure/invalid scope, failed optional registration, cancellation, backend refusal despite a visible technical catalog, and old-scope disposal. Component tests inspect the actual shell composition and render two unrelated configured titles/logos, menu attributes and escaped text. Build output can verify neutral initial hierarchy, not a live private sign-in or business outcome.

Source closure and provenance retain the original extraction history and identify the separately reviewed neutral title-bar/loader imports. Current product hashes are not a claim that a customer installation, operator admission or live browser test completed. Follow `mobile-portal-qa-standard.md` for actual delivery evidence.
