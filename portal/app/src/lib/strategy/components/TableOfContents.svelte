<script lang="ts">
  import type { KnowledgeHeading } from '../knowledgeTypes';
  export let headings: KnowledgeHeading[];

  $: visibleHeadings = headings.filter((heading) => heading.depth >= 2 && heading.depth <= 3);
</script>

<nav class="toc" aria-label="On this page">
  <strong>On this page</strong>
  {#if visibleHeadings.length}
    <ol>
      {#each visibleHeadings as heading}
        <li class:subheading={heading.depth === 3}><a href={`#${heading.anchor}`}>{heading.text}</a></li>
      {/each}
    </ol>
  {:else}
    <p>No section headings.</p>
  {/if}
</nav>

<style>
  .toc strong { display:block; color:var(--text); font-size:.875rem; margin-bottom:var(--space); }
  ol { list-style:none; margin:0; padding:0; display:grid; gap:.15rem; max-height:60dvh; overflow:auto; }
  li.subheading { padding-left:.75rem; }
  a { display:flex; align-items:center; min-height:44px; padding:var(--control-pad) .45rem; border-radius:.45rem; color:var(--muted); font-size:.875rem; line-height:1.4; text-decoration:none; }
  a:hover,a:focus-visible { color:var(--accent); background:var(--accent-bg); }
  p { color:var(--muted); font-size:.875rem; }
</style>
