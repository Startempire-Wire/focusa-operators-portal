# Readable archive context under partial failure

The archive adapter remains read-only and uses the installation's existing
actor-authorized report owner. Each displayed excerpt must independently pass
installation, report identity, original sent-time and body-hash verification.
Neither an index row nor the availability of a neighboring report authorizes a
report body.

The bounded selection is ordered by the actual original sent instant (including
timezone offsets), with deterministic identity tie-breaking. Repeated report
identities do not consume multiple places in that selection. Future originals
remain excluded. A body-read failure omits only that original; other independently
verified originals can still provide useful historical context. An index failure
or no readable originals still produces an explicit unavailable/empty result.

The interface shows omissions, distinguishes the archive-check date from the
original source date, and warns that the latest readable report may not be the
latest report. Every displayed original, including earlier context, has its own
source-navigation link. An unavailable archive remains visible; it is not an
all-clear, an absent-obligations claim or a new forecast. Technical source repair
stays with the operating partner.

## Verification boundary

Offline adapter checks cover independent partial failures, body tampering,
foreign identities, actual timestamp ordering, bounded duplicate selection and
honest disconnected state. The focused native integration checks retain actor
denials and immutable native-object projection. Product source checks and a
disposable cloud-browser fixture do not establish installed behavior, original
report destination acceptance, native prediction issuance or sealed EPWA.

Installation acceptance must independently verify the assigned actor and stream,
open both latest and earlier original-report links, compare their actual bodies
and hashes, and check phone/desktop behavior without replacing newer shell,
conversation or guide code. No tenant binding or private report is shipped in
this product change.
