<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import DocumentCatalog from '$lib/strategy/components/DocumentCatalog.svelte';
  import DocumentMeta from '$lib/strategy/components/DocumentMeta.svelte';
  import MarkdownDocument from '$lib/strategy/components/MarkdownDocument.svelte';
  import TableOfContents from '$lib/strategy/components/TableOfContents.svelte';
  import {
    DEFAULT_KNOWLEDGE_SLUG,
    getKnowledgeDocument,
    knowledgeBuild,
    knowledgeDocuments,
    sourcePathToSlug
  } from '$lib/strategy/knowledgeCatalog';
  import type { KnowledgeCategory } from '$lib/strategy/knowledgeTypes';
  import { brand } from '$lib/brand';

  let query = '';
  let category: 'all' | KnowledgeCategory = 'all';
  let requestedSlug = DEFAULT_KNOWLEDGE_SLUG;
  let catalogOpen = false;

  afterNavigate(() => {
    requestedSlug = new URL(window.location.href).searchParams.get('doc') ?? DEFAULT_KNOWLEDGE_SLUG;
    catalogOpen = window.matchMedia('(min-width: 1024px)').matches;
  });

  $: activeDocument = getKnowledgeDocument(requestedSlug);
</script>

<svelte:head>
  <title>{activeDocument ? `${activeDocument.title} · ${$brand.shortName} Strategy` : `Knowledge not found · ${$brand.shortName}`}</title>
</svelte:head>

<PageHeader
  eyebrow={$brand.shortName}
  title="Operating knowledge"
  subtitle="Approved strategy and operating documents, with source revisions and review dates."
/>

<section class="trust-strip" aria-label="Knowledge viewer controls">
  <span><strong>{knowledgeDocuments.length}</strong> approved source documents</span>
  <span><strong>{knowledgeBuild.buildRevision}</strong> build revision</span>
  <span><strong>Document search</strong> · title and content</span>
</section>

<div class="viewer">
  <aside class="catalog-panel">
    <div class="sticky">
      <div class="panel-heading">
        <p>Official knowledge</p>
        <span>Generated {knowledgeBuild.generatedAt.slice(0, 10)}</span>
      </div>
      <details class="catalog-disclosure" bind:open={catalogOpen}>
        <summary>Browse or search approved documents</summary>
        <DocumentCatalog bind:query bind:category selectedSlug={requestedSlug} />
      </details>
    </div>
  </aside>

  <section class="document-panel" aria-label="Selected knowledge document">
    {#if activeDocument}
      <div class="document-intro">
        <p>{activeDocument.summary}</p>
        <DocumentMeta document={activeDocument} />
      </div>
      <details class="mobile-toc">
        <summary>On this page · {activeDocument.headings.filter((heading) => heading.depth >= 2 && heading.depth <= 3).length} sections</summary>
        <TableOfContents headings={activeDocument.headings} />
      </details>
      <MarkdownDocument markdown={activeDocument.markdown} sourcePath={activeDocument.sourcePath} documentLinks={sourcePathToSlug} />
    {:else}
      <section class="not-found" role="alert">
        <p>Unknown knowledge document</p>
        <h2>This document is not in the reviewed allowlist.</h2>
        <span>The requested slug was rejected without reading a file or contacting a network service.</span>
        <a href={`/strategy?doc=${DEFAULT_KNOWLEDGE_SLUG}`}>Open the canonical Chief-of-Staff strategy</a>
      </section>
    {/if}
  </section>

  <aside class="toc-panel">
    <div class="sticky">
      {#if activeDocument}
        <TableOfContents headings={activeDocument.headings} />
      {:else}
        <p class="muted">Select an approved document.</p>
      {/if}
    </div>
  </aside>
</div>

<style>
  .trust-strip { display:flex; flex-wrap:wrap; gap:.5rem; margin:0 0 var(--space); }
  .trust-strip span { padding:.42rem .68rem; border:1px solid var(--border); border-radius:999px; color:var(--muted); background:var(--accent-bg); font-size:.8rem; overflow-wrap:anywhere; }
  .trust-strip strong { color:var(--accent); }
  .viewer { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space); align-items:start; }
  .catalog-panel,.document-panel,.toc-panel { min-width:0; border:1px solid var(--border); border-radius:var(--radius); background:var(--surface); padding:var(--card-pad); }
  .catalog-panel { max-height:60dvh; overflow:auto; }
  .toc-panel { display:none; }
  .catalog-disclosure summary { cursor:pointer; color:var(--accent); padding-block:.6rem; }
  .panel-heading { margin-bottom:var(--space); }
  .panel-heading p { margin:0; color:var(--text); font-size:1rem; font-weight:850; }
  .panel-heading span { color:var(--muted); font-size:.8rem; }
  .document-intro { display:grid; gap:var(--space); margin-bottom:var(--space); }
  .document-intro > p { margin:0; color:var(--muted); line-height:var(--reading-line); }
  .mobile-toc { margin-bottom:var(--space); border:1px solid var(--border); border-radius:.85rem; padding:var(--control-pad); }
  .mobile-toc summary { color:var(--accent); cursor:pointer; font-weight:800; padding-block:.6rem; }
  .not-found { display:grid; gap:var(--space); align-content:center; justify-items:start; }
  .not-found p { margin:0; color:var(--warning); text-transform:uppercase; letter-spacing:.1em; font-size:.8rem; font-weight:850; }
  .not-found h2 { margin:0; font-size:clamp(1.5rem,1rem + 2vw,2.5rem); }
  .not-found span { color:var(--muted); line-height:var(--reading-line); }
  .not-found a { display:flex; align-items:center; min-height:44px; padding:.7rem .9rem; border-radius:999px; background:var(--accent); color:var(--on-accent); text-decoration:none; font-weight:850; }
  .muted { color:var(--muted); font-size:.875rem; }
  @media(min-width:1024px) {
    .viewer { grid-template-columns:minmax(12rem,16rem) minmax(0,1fr); }
    .catalog-panel { position:sticky; top:var(--space); max-height:calc(100dvh - 2*var(--space)); }
  }
  @media(min-width:1440px) {
    .viewer { grid-template-columns:minmax(13rem,17rem) minmax(0,1fr) minmax(10rem,12rem); }
    .toc-panel { display:block; position:sticky; top:var(--space); }
    .mobile-toc { display:none; }
  }
</style>
