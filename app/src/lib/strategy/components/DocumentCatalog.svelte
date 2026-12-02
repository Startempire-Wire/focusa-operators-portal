<script lang="ts">
  import { onMount } from 'svelte';
  import { knowledgeCategories, searchKnowledgeDocuments } from '../knowledgeCatalog';
  import type { KnowledgeCategory, KnowledgeDocument } from '../knowledgeTypes';
  import {
    previewBadge,
    readDocumentViewMode,
    toDocumentListItem,
    writeDocumentViewMode,
    type DocumentViewMode
  } from '../documentView';

  export let selectedSlug: string;
  export let query = '';
  export let category: 'all' | KnowledgeCategory = 'all';

  let viewMode: DocumentViewMode = 'list';

  onMount(() => {
    viewMode = readDocumentViewMode(window.localStorage);
  });

  function selectView(mode: DocumentViewMode) {
    viewMode = mode;
    writeDocumentViewMode(typeof window === 'undefined' ? null : window.localStorage, mode);
  }

  $: filteredDocuments = searchKnowledgeDocuments(query, category);
  $: items = filteredDocuments.map(toDocumentListItem);

  function matchParts(value: string): Array<{ text: string; match: boolean }> {
    const term = query.trim();
    if (!term) return [{ text: value, match: false }];
    const index = value.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());
    if (index < 0) return [{ text: value, match: false }];
    return [
      { text: value.slice(0, index), match: false },
      { text: value.slice(index, index + term.length), match: true },
      { text: value.slice(index + term.length), match: false }
    ].filter((part) => part.text);
  }

  function matchingHeading(document: KnowledgeDocument): string | undefined {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return undefined;
    return document.headings.find((heading) => heading.text.toLocaleLowerCase().includes(term))?.text;
  }

  $: summaries = Object.fromEntries(
    filteredDocuments.map((document) => [document.slug, matchingHeading(document) ?? document.summary])
  );
</script>

<div class="filters">
  <label>
    <span>Search approved knowledge</span>
    <input bind:value={query} type="search" placeholder="Priority, access, voice…" autocomplete="off" />
  </label>
  <label>
    <span>Category</span>
    <select bind:value={category}>
      {#each knowledgeCategories as option}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
  </label>
</div>

<div class="view-bar">
  <p class="result-count" aria-live="polite">{items.length} approved {items.length === 1 ? 'document' : 'documents'}</p>
  <div class="view-switch" role="group" aria-label="Document view">
    <button type="button" class:active={viewMode === 'list'} aria-pressed={viewMode === 'list'} on:click={() => selectView('list')}>
      List
    </button>
    <button type="button" class:active={viewMode === 'grid'} aria-pressed={viewMode === 'grid'} on:click={() => selectView('grid')}>
      Grid
    </button>
  </div>
</div>

<nav class="catalog" class:grid={viewMode === 'grid'} aria-label="Approved strategy and knowledge documents" aria-live="polite">
  {#each items as item}
    {@const document = filteredDocuments.find((entry) => entry.slug === item.slug)}
    <a class:active={selectedSlug === item.slug} href={`/strategy?doc=${encodeURIComponent(item.slug)}`}>
      {#if viewMode === 'grid'}
        <span class="preview" role="img" aria-label={`${item.type}. ${item.previewLabel}.`}>
          <span class="badge">{previewBadge(item)}</span>
          <span class="preview-note">{item.previewLabel}</span>
        </span>
      {/if}
      <span class="row"><small>{item.category}</small><i class={`status ${item.status}`}>{item.statusLabel}</i></span>
      <strong>{#each matchParts(item.title) as part}{#if part.match}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</strong>
      {#if viewMode === 'list'}
        <span class="summary">{summaries[item.slug]}</span>
        <span class="meta">
          <span>{item.type}</span>
          <span>{item.size}</span>
          <span>{item.date}</span>
          {#if item.related.length}<span>Related {item.related.join(', ')}</span>{/if}
        </span>
      {:else}
        <span class="meta"><span>{item.size}</span><span>{item.date}</span></span>
      {/if}
    </a>
  {:else}
    <div class="empty">No approved document matches this search.</div>
  {/each}
</nav>

<style>
  .filters { display:grid; gap:var(--space); }
  label { display:grid; gap:.35rem; color:var(--muted); font-size:.875rem; font-weight:750; }
  input,select { min-width:0; width:100%; border:1px solid var(--border); border-radius:.75rem; background:var(--input); color:var(--text); padding:var(--control-pad); }
  .view-bar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:.5rem; margin:var(--space) 0 .45rem; }
  .result-count { margin:0; color:var(--muted); font-size:.875rem; }
  .view-switch { display:inline-flex; border:1px solid var(--border); border-radius:.75rem; overflow:hidden; }
  .view-switch button { min-height:44px; padding:.4rem .85rem; border:0; background:transparent; color:var(--muted); font:inherit; font-size:.875rem; font-weight:750; cursor:pointer; }
  .view-switch button + button { border-left:1px solid var(--border); }
  .view-switch button.active { background:var(--accent); color:var(--on-accent); }
  .view-switch button:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
  .catalog { display:grid; gap:.4rem; }
  .catalog.grid { grid-template-columns:repeat(auto-fill,minmax(11rem,1fr)); gap:.6rem; }
  .catalog a { display:grid; gap:.4rem; min-height:44px; padding:var(--control-pad); border:1px solid transparent; border-radius:.75rem; text-decoration:none; color:var(--text); }
  .catalog a:hover,.catalog a.active { border-color:var(--border); background:var(--accent-bg); }
  .catalog a.active { box-shadow:inset 3px 0 var(--accent); }
  .catalog.grid a { border-color:var(--border); align-content:start; }
  .preview { display:grid; place-items:center; gap:.3rem; aspect-ratio:4/3; border:1px dashed var(--border); border-radius:.6rem; background:var(--surface-alt); padding:.4rem; text-align:center; }
  .badge { font-size:1.05rem; font-weight:800; letter-spacing:.08em; color:var(--muted); }
  .preview-note { font-size:.7rem; line-height:1.25; color:var(--muted); }
  .row { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:.5rem; }
  small { color:var(--muted); text-transform:uppercase; letter-spacing:.06em; font-size:.75rem; }
  i { font-style:normal; font-size:.75rem; border-radius:999px; padding:.15rem .42rem; color:var(--text); background:var(--surface-alt); }
  i.canonical { color:var(--on-accent); background:var(--accent); }
  i.provisional { color:var(--warning); background:var(--warning-bg); }
  strong { font-size:1rem; line-height:1.35; overflow-wrap:anywhere; }
  .summary { color:var(--muted); font-size:.875rem; line-height:var(--reading-line); }
  .meta { display:flex; flex-wrap:wrap; gap:.25rem .7rem; color:var(--muted); font-size:.75rem; }
  mark { color:var(--warning); background:var(--warning-bg); border-radius:.2rem; }
  .empty { padding:var(--card-pad); color:var(--muted); border:1px dashed var(--border); border-radius:.85rem; line-height:var(--reading-line); }
</style>
