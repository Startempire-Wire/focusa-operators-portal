# Portable historical report publication

`server/sent_report_publisher.py` provides the optional standard-library Python
`SentReportPublisher` object for an **existing authorized report producer**.
It projects a verified already-sent report into the same archive consumed by
`published-report-card-reader.mjs`. It never sends mail, reads credentials,
opens a provider session, starts a schedule or claims a fresh delivery check.

This reusable mechanism was previously excluded together with a private
publishing wrapper. The neutral extraction retains MIME/plain-text and safe
HTML-text handling, sender/audience verification, original dates, scoped IDs,
body hashes, atomic no-overwrite publication and original-conflict detection.
The old fixed customer account, recipients, report-title rules, timezone,
provider command and storage path are **not** copied.

## Explicit installation inputs

The constructor requires `installation_id`, `provider`, `account`, `root`,
`allowed_senders`, `allowed_cc`, `timezone`, `classify_title(title)` and
`verify_source(request)`. There are no customer, provider, recipient, title-policy
or storage defaults. The classifier may return only `morning`, `weekly` or
`weekend`; an unrelated message must not become a report by arrival date.

The source owner's verifier must attest `verified: true`, the exact
`installationId`, `provider`, `account`, `messageId` and a nonempty `sourceRef`.
That trusted callback must verify the actual authorized source. A caller-supplied
SENT label or report title alone is not proof. This is a server-side producer
contract, not a browser publication endpoint.

Only a report sent to the bound account, from an approved sender, with approved
CC recipients and no hidden BCC audience is eligible. Invalid source scope,
duplicate headers, unqualified/future times, malformed MIME, oversized bodies
and unsupported titles fail before a storage directory is created.

The protected store is installation/provider/account-bound, rejects symlinks
and broad permissions, and appends originals with atomic no-overwrite semantics.
Replaying an identical original does not rewrite it. Changed body/title/time
or source identity conflicts rather than replacing history. Existing unbound
archives require an explicit reviewed migration; the object does not silently
adopt another installation's history.

## Verification and runtime requirement

The optional publisher requires Python 3.10+ with the standard library and
system timezone data. The JavaScript portal remains Node 24+. Development tests
use `python3`; no Python packages are downloaded.

```sh
python3 tests/sent-report-publisher.test.py
node --test tests/sent-report-publisher.test.mjs
```

The Python regressions use synthetic messages and disposable storage. The JS
integration test writes through the real Python object, then reads that exact
file through the existing report-library consumer and its body/hash contract.
This does not enroll an account, publish a customer report or activate a producer.
