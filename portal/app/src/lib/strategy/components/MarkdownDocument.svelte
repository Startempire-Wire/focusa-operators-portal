<script lang="ts">
  import InlineContent from './InlineContent.svelte';
  import ListItems from './ListItems.svelte';
  import { parseMarkdown, type KnowledgeLinkMap } from '../markdown';

  export let markdown: string;
  export let sourcePath: string;
  export let documentLinks: KnowledgeLinkMap;

  $: blocks = parseMarkdown(markdown, sourcePath, documentLinks);

  function renderedHeadingDepth(markdownDepth: number): 2 | 3 | 4 | 5 {
    return Math.min(markdownDepth + 1, 5) as 2 | 3 | 4 | 5;
  }
</script>

<article class="markdown-body">
  {#each blocks as block}
    {#if block.type === 'heading'}
      <svelte:element this={`h${renderedHeadingDepth(block.depth)}`} id={block.anchor}>
        <InlineContent tokens={block.tokens} />
      </svelte:element>
    {:else if block.type === 'paragraph'}
      <p><InlineContent tokens={block.tokens} /></p>
    {:else if block.type === 'quote'}
      <blockquote><InlineContent tokens={block.tokens} /></blockquote>
    {:else if block.type === 'code'}
      <pre aria-label={block.language ? `${block.language} code sample` : 'Code sample'}><code>{block.text}</code></pre>
    {:else if block.type === 'list'}
      {#if block.ordered}
        <ol><ListItems items={block.items} /></ol>
      {:else}
        <ul><ListItems items={block.items} /></ul>
      {/if}
    {:else if block.type === 'table'}
      <div class="table-scroll" role="region" aria-label="Scrollable document table">
        <table>
          <thead><tr>{#each block.headers as header}<th><InlineContent tokens={header} /></th>{/each}</tr></thead>
          <tbody>
            {#each block.rows as row}
              <tr>{#each row as cell}<td><InlineContent tokens={cell} /></td>{/each}</tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if block.type === 'rule'}
      <hr />
    {/if}
  {/each}
</article>

<style>
  .markdown-body { color:var(--text); font-size:var(--body-size); line-height:var(--reading-line); overflow-wrap:anywhere; }
  h2,h3,h4,h5 { color:var(--text); scroll-margin-top:1.5rem; letter-spacing:-.02em; }
  h2 { margin:0 0 var(--space); font-size:clamp(1.5rem,1rem + 2vw,2.75rem); line-height:1.15; }
  h3 { margin:calc(var(--space)*2) 0 var(--space); font-size:clamp(1.25rem,1rem + 1vw,2rem); }
  h4 { margin:var(--space) 0 .65rem; font-size:1.25rem; }
  h5 { margin:var(--space) 0 .55rem; font-size:1.05rem; }
  p { margin:var(--space) 0; }
  ul,ol { margin:var(--space) 0; padding-left:1.45rem; display:grid; gap:.35rem; }
  blockquote { margin:var(--space) 0; padding:var(--card-pad); border-left:3px solid var(--accent); background:var(--accent-bg); color:var(--text); }
  pre { max-width:100%; margin:var(--space) 0; padding:var(--card-pad); overflow:auto; border:1px solid var(--border); border-radius:var(--radius); background:var(--code-bg); color:var(--code); font-size:.875rem; line-height:1.55; }
  :global(.markdown-body :not(pre) > code) { padding:.12rem .35rem; border-radius:.35rem; background:var(--code-bg); color:var(--code); font-size:.9em; }
  :global(.markdown-body a) { color:var(--accent); text-decoration-thickness:.08em; text-underline-offset:.16em; }
  .table-scroll { max-width:100%; margin:var(--space) 0; overflow-x:auto; border:1px solid var(--border); border-radius:var(--radius); }
  table { width:100%; border-collapse:collapse; min-width:34rem; font-size:1rem; }
  th,td { padding:var(--control-pad); border-bottom:1px solid var(--border); text-align:left; vertical-align:top; }
  th { color:var(--text); background:var(--surface-alt); }
  tr:last-child td { border-bottom:0; }
  hr { height:1px; border:0; background:var(--border); margin:calc(var(--space)*2) 0; }
</style>
