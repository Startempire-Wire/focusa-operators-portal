<script lang="ts">
  import type { KnowledgeDocument } from '../knowledgeTypes';

  export let document: KnowledgeDocument;
  export let documents: KnowledgeDocument[] = [];

  $: reviewedDate = document.reviewedAt ? new Date(`${document.reviewedAt}T00:00:00Z`) : undefined;
  $: ageDays = reviewedDate ? Math.max(0, Math.floor((Date.now() - reviewedDate.getTime()) / 86_400_000)) : undefined;
  $: staleAfter = document.status === 'canonical' ? 45 : document.status === 'provisional' ? 60 : 120;
  $: freshness = ageDays === undefined ? 'Review date unavailable' : ageDays > staleAfter ? `Review overdue · ${ageDays} days` : `Reviewed ${ageDays} days ago`;
  $: isStale = ageDays === undefined || ageDays > staleAfter;
  $: relatedDocuments = document.relatedDocumentSlugs.map(slug => documents.find(item => item.slug === slug)).filter((item): item is KnowledgeDocument => Boolean(item));
</script>

<section class="meta" aria-label="Document status and provenance">
  <div class="primary">
    <span class={`status ${document.status}`}>{document.status}</span>
    <span class:stale={isStale} class="freshness">{freshness}</span>
  </div>
  <dl>
    <div><dt>Owner</dt><dd>{document.owner}</dd></div>
    <div><dt>Source</dt><dd><code>{document.sourcePath}</code></dd></div>
    <div><dt>Revision</dt><dd><code>{document.sourceRevision}</code></dd></div>
    {#if document.reviewedAt}<div><dt>Reviewed</dt><dd>{document.reviewedAt}</dd></div>{/if}
  </dl>
  {#if document.relatedIssueIds.length}
    <div class="related">
      <strong>Related Beads</strong>
      <p>{document.relatedIssueIds.join(' · ')}</p>
    </div>
  {/if}
  {#if relatedDocuments.length}
    <div class="related">
      <strong>Related knowledge</strong>
      <div class="links">
        {#each relatedDocuments as related}
          <a href={`/team/reference?doc=${encodeURIComponent(related.slug)}`}>{related.title}</a>
        {/each}
      </div>
    </div>
  {/if}
</section>

<style>
  .meta { display:grid; gap:var(--space); padding:var(--card-pad); border:1px solid var(--border); border-radius:var(--radius); background:var(--surface-alt); }
  .primary { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; }
  .status,.freshness { border-radius:999px; padding:.28rem .58rem; font-size:.8rem; font-weight:800; }
  .status { color:var(--text); background:var(--surface); text-transform:uppercase; letter-spacing:.05em; }
  .status.canonical { background:var(--accent); color:var(--on-accent); }
  .status.provisional { background:var(--warning-bg); color:var(--warning); }
  .freshness { color:var(--accent); border:1px solid var(--accent); }
  .freshness.stale { color:var(--warning); border-color:var(--warning); }
  dl { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space); margin:0; }
  dl div { min-width:0; }
  dt { color:var(--muted); font-size:.75rem; text-transform:uppercase; letter-spacing:.06em; }
  dd { margin:.15rem 0 0; color:var(--text); font-size:.875rem; overflow-wrap:anywhere; }
  code { font-size:.875rem; color:var(--code); }
  .related { padding-top:var(--space); border-top:1px solid var(--border); }
  .related strong { font-size:.875rem; color:var(--muted); }
  .related p { margin:.32rem 0 0; color:var(--code); font:.875rem ui-monospace,SFMono-Regular,Consolas,monospace; overflow-wrap:anywhere; }
  .links { display:grid; gap:.3rem; margin-top:.4rem; }
  .links a { display:flex; align-items:center; min-height:44px; font-size:.875rem; line-height:1.4; }
  @media(min-width:768px) { dl { grid-template-columns:repeat(2,minmax(0,1fr)); } }
</style>
