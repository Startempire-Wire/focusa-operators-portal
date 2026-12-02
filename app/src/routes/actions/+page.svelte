<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import ActionCard from '$lib/actions/ActionCard.svelte';
  import AuditTimeline from '$lib/audit/AuditTimeline.svelte';
  import { mockActionItems, mockAuditEvents } from '$lib/domain';

  const blockedCount = mockActionItems.filter((item) => item.status === 'blocked').length;
  const reviewCount = mockActionItems.filter((item) => item.status === 'needs_review' || item.status === 'new').length;
</script>

<PageHeader
  eyebrow="Private preview · Action Inbox"
  title="Decisions, drafts, and agent work in one trusted queue"
  subtitle="Focusa Portal turns voice notes, customer requests, messages, and agent proposals into reviewable actions. This public preview uses synthetic data only: no live messaging, no OpenMessage, no MCP, and no external sends."
/>

<section class="hero-grid" aria-label="Action inbox metrics">
  <div><strong>{mockActionItems.length}</strong><span>sample actions</span></div>
  <div><strong>{reviewCount}</strong><span>awaiting review</span></div>
  <div><strong>{blockedCount}</strong><span>blocked by policy</span></div>
</section>

<div class="layout">
  <section class="queue" aria-label="Pending actions">
    {#each mockActionItems as item}
      <ActionCard {item} />
    {/each}
  </section>

  <aside class="side">
    <section class="panel">
      <h2>Approval posture</h2>
      <ul>
        <li>Drafts and summaries are allowed.</li>
        <li>Real sends, filings, payments, publishing, and infrastructure changes require approval.</li>
        <li>Voice commands become transcripts and actions before execution.</li>
        <li>OpenClaw/OpenMessage/Gog/Focusa services are not exposed in this slice.</li>
      </ul>
    </section>

    <section class="panel">
      <h2>Transparent activity</h2>
      <AuditTimeline events={mockAuditEvents} />
    </section>
  </aside>
</div>

<style>
  .hero-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .9rem; margin: 0 0 1.25rem; max-width: 62rem; }
  .hero-grid div, .panel { border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.055); border-radius: 1.25rem; padding: 1rem; box-shadow: 0 20px 70px rgba(0,0,0,.18); }
  .hero-grid strong { display: block; font-size: 2rem; line-height: 1; }
  .hero-grid span, li { color: #b8c5d8; }
  .layout { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(20rem, .55fr); gap: 1rem; align-items: start; }
  .queue, .side { display: grid; gap: 1rem; }
  h2 { margin: 0 0 .75rem; }
  ul { margin: 0; padding-left: 1.15rem; display: grid; gap: .45rem; }
  @media (max-width: 980px) { .layout, .hero-grid { grid-template-columns: 1fr; } }
</style>
