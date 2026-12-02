# Versioning — Focusa Operators Portal

Semantic versioning, strict. This is core IP.

Format: MAJOR.MINOR.PATCH. Tags: `portal-vX.Y.Z` on main.

- MAJOR: breaking white-label contract, config migration required, or Focusa/UIAI integration break.
- MINOR: new portal capability, new route, new white-label field, updater improvement. Backwards compatible.
- PATCH: fix, docs, theme, copy. No contract change.

Rules:
- Every main push that ships to clients gets a tag.
- `app/package.json` version and tag always match.
- `app/static/version.json` is emitted at build with same version.
- CHANGELOG.md updated on every MINOR/MAJOR, and for notable PATCH.
- Updater reads version.json. Rollback keeps previous tag live.
