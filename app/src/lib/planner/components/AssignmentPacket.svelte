<script lang="ts">
  export let packet;

  const rows = [
    ['Outcome', 'outcome'],
    ['Issue and owner', 'issueAndOwner'],
    ['Business context', 'businessContext'],
    ['Scope', 'scope'],
    ['Exclusions', 'exclusions'],
    ['Authority', 'authority'],
    ['Worktree/resource ownership', 'worktreeResourceOwnership'],
    ['Inputs', 'inputs'],
    ['Acceptance criteria', 'acceptanceCriteria'],
    ['Evidence and reporting', 'evidenceAndReporting'],
    ['Handoff', 'handoff']
  ];
</script>

<dl class="packet" aria-label="Inspectable assignment packet">
  {#each rows as [label, key]}
    <div>
      <dt>{label}</dt>
      <dd>{packet[key]}</dd>
    </div>
  {/each}
</dl>

<style>
  .packet { display: grid; gap: .55rem; margin: .75rem 0 0; }
  .packet div { border-top: 1px solid rgba(255,255,255,.08); padding-top: .55rem; }
  dt { color: #eef5ff; font-weight: 900; }
  dd { margin: .2rem 0 0; color: #bdcadc; line-height: 1.45; overflow-wrap: anywhere; }
</style>
