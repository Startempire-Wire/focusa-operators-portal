<script lang="ts">
  import type { AuditEvent } from './auditTypes';

  export let events: AuditEvent[] = [];
</script>

<section class="timeline" aria-label="Audit timeline">
  {#each events as event}
    <article>
      <div class="pin"></div>
      <div>
        <div class="row"><strong>{event.eventType.replaceAll('_', ' ')}</strong><time>{new Date(event.occurredAt).toLocaleString()}</time></div>
        <p>{event.summary}</p>
        <small>{event.businessContext} · {event.verificationStatus} · {event.evidenceRef ?? 'no evidence ref'}</small>
      </div>
    </article>
  {/each}
</section>

<style>
  .timeline { display: grid; gap: .8rem; }
  article { display: grid; grid-template-columns: 1rem 1fr; gap: .75rem; }
  .pin { width: .75rem; height: .75rem; border-radius: 99px; margin-top: .3rem; background: #9df2d8; box-shadow: 0 0 18px rgba(157,242,216,.55); }
  .row { display: flex; justify-content: space-between; gap: 1rem; align-items: baseline; }
  strong { text-transform: capitalize; }
  time, small { color: #9fb0c8; }
  p { margin: .25rem 0; color: #d5e2f4; line-height: 1.45; }
</style>
