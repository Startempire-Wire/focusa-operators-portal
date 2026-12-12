# Source-backed worker work links

Workers may expose `workDescription` and `targets` alongside their existing identity and assignment state. These fields describe the approved work and its destination; they are not evidence that the latest change has been deployed or accepted.

A target has exactly:

```ts
{
  id, label, url,
  visibility: 'public' | 'protected',
  kind: 'website' | 'preview' | 'document',
  description, observedAt, sourceRef
}
```

`shared/work-targets.mjs` validates bounded plain descriptions, unique target identities/URLs, original source observation time and source reference. It rejects plaintext URLs, embedded credentials, queries/fragments, local/private-origin spellings, IP literals, known private-address wildcard hosts and unexpected fields. This is response validation, not an authority or URL-discovery service. The trusted source owner must still bind the exact approved destination; a syntactically valid domain is not permission to use it.

Installation bindings derive targets only from actual approved project/deployment/work-mandate metadata. They never extract a link from a bot name, email, user task text or worker-produced prose. A context with no source-backed destination returns an empty list. Do not create a plausible preview URL, attach a different business's website, or relabel a live site as a preview.

The interface shows a short label and work description in business language. Machine consumers retain the full source reference and observation time. Protected links stay visibly distinct from public ones; a link does not establish the current user's access to its contents.

Target metadata uses a stable source revision/time, not each query's clock, so ordinary reads do not manufacture change events. Source-binding changes invalidate through the existing worker/business live owner. No new database, worker registry, scheduler, public-site effect or employee activation is introduced.

Focused verification: `node --test tests/work-targets.test.mjs tests/worker-activity.test.mjs`. Installation acceptance additionally verifies actual mandate/project bindings, actor isolation, public/protected target class, source-to-worker identity, stable revisions and the rendered links in the final authenticated workspace.
