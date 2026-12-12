<script lang="ts">
  import type { InlineToken } from '../knowledgeTypes';
  export let tokens: InlineToken[];
</script>

{#each tokens as token}
  {#if token.type === 'code'}
    <code>{token.text}</code>
  {:else if token.type === 'strong'}
    <strong>{token.text}</strong>
  {:else if token.type === 'emphasis'}
    <em>{token.text}</em>
  {:else if token.type === 'link' && token.href}
    <a href={token.href.startsWith('/strategy?doc=')?token.href.replace('/strategy?','/team/reference?'):token.href} target={token.external ? '_blank' : undefined} rel={token.external ? 'noreferrer noopener' : undefined}>{token.text}</a>
  {:else}
    {token.text}
  {/if}
{/each}
