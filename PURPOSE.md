# Focusa Operators Portal — Purpose

Official name: Focusa Operators Portal.

This is a portable, white-labelable operator portal PWA for clients.
- SvelteKit + static build, installable, standalone.
- Routes: today, work, actions, activity, talk, settings.
- Neutral product profile: portal name and guide are white-label fields, separate from the Talk assistant name.
- Client gets their own name, guide, and theme. Core stays the same.

This lives outside Wirebot. Wirebot stays the operator's Chief of Staff.
Ideas we reuse into Wirebot Go: Action Inbox approvals, Today/Work/Activity flow, audit readback, Talk voice loop. No Wirebot code moves here.

Planned home: https://portal.focusa.dev/ (currently free, no DNS, no content as of Dec 1 2026 check).
Work is incremental. Each release stays portable. Clients can update to newer versions without rebuilds.

## Offering position (Dec 1 2026, Sir V3)
- Part of the Focusa operator setup. We keep offering it, price goes up later as it improves.
- Sovereign Wirebot use: a Sovereign box can run this portal standalone. It does not need a connection to Sir V3's current hosted service version of Wirebot.
- Service version stays separate. No client portal gets live service credentials.

## Module portability (Dec 1 2026)
- Modules lift from Portal to Wirebot App and Wirebot Go. Only GUI skin changes. No shared runtime.
