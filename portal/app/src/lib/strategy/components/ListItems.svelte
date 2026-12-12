<script lang="ts">
  import InlineContent from './InlineContent.svelte';
  import type { MarkdownListItem } from '../knowledgeTypes';

  export let items: MarkdownListItem[];
</script>

{#each items as item}
  <li>
    <InlineContent tokens={item.tokens} />
    {#each item.children ?? [] as child}
      {#if child.ordered}
        <ol><svelte:self items={child.items} /></ol>
      {:else}
        <ul><svelte:self items={child.items} /></ul>
      {/if}
    {/each}
  </li>
{/each}
