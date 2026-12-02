# Google Workspace Integration

SimplyLucy uses [Gog CLI](https://github.com/openclaw/gogcli) as its standard command-line and agent interface for Google services.

## Connected identity

- Google account: `agiltax@gmail.com`
- Gog alias: `lucy`
- Google Cloud project: `simplylucy-executive-2026`
- OAuth application: **SimplyLucy Executive Assistant**
- OAuth audience: External, published/In production
- OAuth client type: Desktop app
- Gog CLI installed: `v0.38.1` (`v0.38.2` upgrade pending)
- Google Cloud SDK installed: `582.0.0` (`583.0.0` upgrade pending)

## Authorized services

The Windows control workstation has a valid, refreshable Gog OAuth grant for:

- Gmail (`gmail.modify`, basic settings, and sharing settings)
- Google Calendar
- Google Drive
- Google Docs
- Google Sheets
- Contacts/People, other contacts, and directory lookup
- OpenID and account-email identity

The corresponding Gmail, Calendar, Drive, Docs, Sheets, and People APIs are enabled in the dedicated Cloud project.

Slides, Forms, Tasks, and other Google services are not part of the current Gog grant. Add them only when an approved workflow requires them, preserving the existing service list during reauthorization.

## Credential storage

- Gog normalized the Desktop OAuth credentials into its per-user configuration.
- The OAuth client secret and refresh token are protected by the Windows keyring/Credential Manager backend.
- `gog auth doctor --check --json` verifies that the keyring opens and refresh-token exchange succeeds.
- The downloaded plaintext `client_secret_*.json` was deleted after secure import.
- OAuth URLs, callback codes, access tokens, refresh tokens, and client secrets must never be committed or copied into documentation or chat.
- The VPS has Gog installed but is **not yet authorized**. It must use its own encrypted headless keyring with its password injected at runtime from Bitwarden/`rbw` or another approved secret broker.

## Authority model

Simply Lucy is an empowered executive assistant. The installed standard Gog binary retains the capabilities needed for delegated Gmail, Calendar, Drive, Docs, Sheets, and Contacts work; no custom globally read-only Gog binary is installed.

A particular assignment may still be observational—for example, the initial voice and business audit—without reducing Lucy's overall authorized capability. Use `--no-input`, JSON output, content sanitization, and untrusted-content wrapping where appropriate. Consequential or destructive actions follow the Engineer's standing rules and must remain auditable and recoverable.

## Verification completed

Verified on the Windows control workstation on 2026-09-02:

- `gog auth list --check --json` reports `agiltax@gmail.com` valid for all six services.
- `gog auth doctor --check --json` reports status `ok` and successful token refresh.
- Gmail search/count succeeds.
- Calendar listing succeeds.
- Drive listing succeeds.
- Contacts listing succeeds.
- Docs metadata access succeeds against an existing Google Doc.
- Sheets metadata access succeeds against an existing Google Sheet.

The verification emitted only bounded status/count information; message bodies, contact data, filenames, and document contents were not written to Git or repository logs.

## Executive-context audit use

The authorized observational audit has now covered:

- metadata for all 6,554 Sent messages;
- an original 300-message stratified sample;
- a separate 60-message voice holdout;
- 4,000 additional Sent messages sampled across 2014-2026 for expanded business discovery;
- 8,067 Calendar events in the 2023-2027 audit window plus 24 targeted searches across 2013-2027;
- 200 Drive inventory items, 22 targeted Drive searches, all 45 Google Docs, metadata for all 69 Google Sheets, bounded previews from all 121 Sheet tabs, and all 36 PDF/Office/CSV files where text extraction was possible;
- 3,271 personal Contacts and 1,645 Other Contacts;
- a capped 500-thread recent Gmail inventory and 180 protected recent-thread reviews.

Private corpora and source-ID mappings are stored only under the user-protected local audit directory. Git contains sanitized summaries and opaque references, not raw messages, contacts, filenames, calendar titles, spreadsheet values, or document bodies. Mail expansion downloaded no attachments, and all Drive/Docs/Sheets/Calendar inspection was read-only.

The follow-on social-platform audit screened the protected Google evidence for platform, account, brand, content, campaign, review, event, and cadence signals. It did not use Google data to log in to any platform or perform profile, publishing, messaging, advertising, or recovery actions.

## Operational examples

```powershell
gog auth list --check --json
gog auth doctor --check --json
gog --account lucy --no-input --wrap-untrusted --json gmail search "newer_than:1d" --max 10
gog --account lucy --no-input --wrap-untrusted --json calendar events --today
gog --account lucy --no-input --wrap-untrusted --json drive ls --max 20
```

Use explicit `--account lucy` routing in automation even though only one account is currently connected.

## Revocation and recovery

If the grant or machine is suspected compromised:

1. Revoke **SimplyLucy Executive Assistant** from the Google Account's third-party connections.
2. Remove the affected Gog token from the local keyring.
3. Rotate or replace the OAuth Desktop client in Google Cloud if its client secret may have escaped.
4. Reauthorize with the complete intended service list and `--force-consent`.
5. Re-run auth doctor and all six non-destructive service checks.

## Remaining work

1. Upgrade Gog to `v0.38.2` and Google Cloud SDK to `583.0.0` while preserving and revalidating protected OAuth state.
2. Review and confirm the expanded Executive Context and social-platform outputs, including exact business status, official account ownership, access roles, and candidate open-loop dispositions.
3. Configure a separately protected Gog keyring on `simplylucy-vps` after `rbw` is operational.
4. Establish scheduled token/service-health checks that never log token material or private content.
5. Add additional Google services only for documented business workflows.
