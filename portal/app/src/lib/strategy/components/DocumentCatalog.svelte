<script lang="ts">
  import { knowledgeCategories, searchKnowledgeDocuments } from '../knowledgeCatalog';
  import type { KnowledgeCategory, KnowledgeDocument } from '../knowledgeTypes';

  export let selectedSlug: string;
  export let query = '';
  export let category: 'all' | KnowledgeCategory = 'all';

  $: filteredDocuments = searchKnowledgeDocuments(query, category);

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
</script>

<div class="filters">
  <label>
    <span>Search repository references</span>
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

<p class="result-count" aria-live="polite">{filteredDocuments.length} allowlisted {filteredDocuments.length === 1 ? 'document' : 'documents'}</p>

<nav class="catalog" aria-label="Allowlisted repository references">
  {#each filteredDocuments as document}
    <a class:active={selectedSlug === document.slug} href={`/team/reference?doc=${encodeURIComponent(document.slug)}`}>
      <span class="row"><small>{document.category}</small><i class={`status ${document.status}`}>{document.status}</i></span>
      <strong>{#each matchParts(document.title) as part}{#if part.match}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</strong>
      <span class="summary">{matchingHeading(document) ?? document.summary}</span>
    </a>
  {:else}
    <div class="empty">No allowlisted reference matches this search.</div>
  {/each}
</nav>

<style>
  .filters { display:grid; gap:var(--space); }
  label { display:grid; gap:.35rem; color:var(--muted); font-size:.875rem; font-weight:750; }
  input,select { min-width:0; width:100%; border:1px solid var(--border); border-radius:.75rem; background:var(--input); color:var(--text); padding:var(--control-pad); }
  .result-count { margin:var(--space) 0 .45rem; color:var(--muted); font-size:.875rem; }
  .catalog { display:grid; gap:.4rem; }
  .catalog a { display:grid; gap:.4rem; min-height:44px; padding:var(--control-pad); border:1px solid transparent; border-radius:.75rem; text-decoration:none; color:var(--text); }
  .catalog a:hover,.catalog a.active { border-color:var(--border); background:var(--accent-bg); }
  .catalog a.active { box-shadow:inset 3px 0 var(--accent); }
  .row { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:.5rem; }
  small { color:var(--muted); text-transform:uppercase; letter-spacing:.06em; font-size:.75rem; }
  i { font-style:normal; font-size:.75rem; border-radius:999px; padding:.15rem .42rem; color:var(--text); background:var(--surface-alt); }
  i.canonical { color:var(--on-accent); background:var(--accent); }
  i.provisional { color:var(--warning); background:var(--warning-bg); }
  strong { font-size:1rem; line-height:1.35; }
  .summary { color:var(--muted); font-size:.875rem; line-height:var(--reading-line); }
  mark { color:var(--warning); background:var(--warning-bg); border-radius:.2rem; }
  .empty { padding:var(--card-pad); color:var(--muted); border:1px dashed var(--border); border-radius:.85rem; line-height:var(--reading-line); }
</style>
