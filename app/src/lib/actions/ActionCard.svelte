<script lang="ts">
  import type { ActionItem } from './actionTypes';

  export let item: ActionItem;

  const statusLabel: Record<ActionItem['status'], string> = {
    new: 'New',
    needs_review: 'Needs review',
    approved: 'Approved',
    rejected: 'Rejected',
    scheduled: 'Scheduled',
    completed: 'Completed',
    blocked: 'Blocked'
  };
</script>

<article class="card" data-risk={item.riskLevel}>
  <div class="stripe"></div>
  <div class="content">
    <div class="meta">
      <span>{item.businessContext}</span>
      <span>{item.sourceType.replace('_', ' ')}</span>
      <span class="risk">{item.riskLevel} risk</span>
    </div>
    <h3>{item.title}</h3>
    <p>{item.summary}</p>
    <div class="proposal">
      <strong>Proposed next step</strong>
      <span>{item.proposedNextStep}</span>
    </div>
    <div class="refs" aria-label="Evidence references">
      {#each item.evidenceRefs as ref}
        <code>{ref}</code>
      {/each}
    </div>
  </div>
  <div class="controls">
    <span class="status">{statusLabel[item.status]}</span>
    <button class="primary" disabled={item.status === 'blocked'}>Review</button>
    <button>Edit</button>
    <button>Show source</button>
  </div>
</article>

<style>
  .card { position: relative; display: grid; grid-template-columns: .5rem minmax(0, 1fr) minmax(11rem, auto); gap: 1rem; padding: 1rem; border: 1px solid rgba(255,255,255,.1); border-radius: 1.35rem; background: linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.035)); box-shadow: 0 20px 60px rgba(0,0,0,.18); overflow: hidden; }
  .stripe { border-radius: 99px; background: #9df2d8; box-shadow: 0 0 22px rgba(157,242,216,.55); }
  .card[data-risk='medium'] .stripe { background: #ffd38a; box-shadow: 0 0 22px rgba(255,211,138,.45); }
  .card[data-risk='high'] .stripe, .card[data-risk='critical'] .stripe { background: #ff8fa3; box-shadow: 0 0 22px rgba(255,143,163,.5); }
  .content { min-width: 0; }
  .meta { display: flex; flex-wrap: wrap; gap: .45rem; color: #9fb0c8; font-size: .78rem; text-transform: uppercase; letter-spacing: .08em; font-weight: 750; }
  .risk { color: #fff; }
  h3 { margin: .55rem 0 .4rem; font-size: 1.22rem; }
  p { margin: 0; color: #c6d3e7; line-height: 1.5; }
  .proposal { margin-top: .9rem; padding: .85rem; border-radius: 1rem; background: rgba(0,0,0,.16); border: 1px solid rgba(255,255,255,.08); display: grid; gap: .25rem; }
  .proposal strong { font-size: .78rem; color: #9df2d8; text-transform: uppercase; letter-spacing: .08em; }
  .proposal span { color: #dce8f8; }
  .refs { display: flex; flex-wrap: wrap; gap: .45rem; margin-top: .75rem; }
  code { color: #bba7ff; background: rgba(187,167,255,.1); border: 1px solid rgba(187,167,255,.22); border-radius: .7rem; padding: .25rem .45rem; }
  .controls { display: flex; flex-direction: column; align-items: stretch; gap: .55rem; min-width: 10.5rem; }
  .status { text-align: center; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.06); color: #fff; border-radius: 999px; padding: .45rem .7rem; font-size: .84rem; font-weight: 750; }
  button { border: 1px solid rgba(255,255,255,.13); border-radius: .9rem; padding: .72rem .8rem; color: #eef4ff; background: rgba(255,255,255,.055); font-weight: 750; cursor: pointer; }
  button.primary { background: linear-gradient(135deg, #9df2d8, #bba7ff); color: #071018; border: 0; }
  button:disabled { opacity: .45; cursor: not-allowed; }
  @media (max-width: 780px) { .card { grid-template-columns: .45rem 1fr; } .controls { grid-column: 2; flex-direction: row; flex-wrap: wrap; } }
</style>
