<script lang="ts">
  import type { WorkSession } from '$lib/work/workTypes';

  export let session: WorkSession;
  const label = (value: string) => value.replaceAll('_', ' ');
  const timestamp = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Time unavailable' : new Intl.DateTimeFormat('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
    }).format(date) + ' UTC';
  };
</script>

<article class="session" aria-labelledby={`${session.id}-title`}>
  <header>
    <div class="identity"><span>{session.businessContext}</span><span class="badge" class:complete={session.status === 'complete'} class:warning={session.status === 'blocked' || session.status === 'failed'}>{label(session.status)}</span></div>
    <h3 id={`${session.id}-title`}>{session.title}</h3>
    <p class="goal">{session.goal}</p>
    <dl class="metadata">
      <div><dt>Owner</dt><dd>{session.ownerAgent}</dd></div>
      <div><dt>Issue</dt><dd>{session.assignedIssueId ?? 'Not assigned'}</dd></div>
      <div><dt>Risk</dt><dd class="risk">{session.riskLevel}</dd></div>
    </dl>
  </header>

  <section class="current" aria-label="Current step">
    <h4>Current step</h4><p>{session.currentStep || 'No current step recorded.'}</p>
  </section>

  <div class="report-grid">
    <section>
      <h4>Accomplishments <span class="count">{session.accomplishments.length}</span></h4>
      {#if session.accomplishments.length}<ul>{#each session.accomplishments as accomplishment}<li>{accomplishment}</li>{/each}</ul>
      {:else}<p class="muted">No accomplishments recorded yet.</p>{/if}
    </section>
    <section>
      <h4>Changed files & systems</h4>
      {#if session.changedFilesOrSystems.length}<ul class="refs">{#each session.changedFilesOrSystems as changed}<li><code>{changed}</code></li>{/each}</ul>
      {:else}<p class="muted">No changes recorded.</p>{/if}
    </section>
  </div>

  <section class="verification">
    <div class="section-heading"><h4>Verification</h4><span class="badge" class:complete={session.verificationStatus === 'verified'} class:warning={session.verificationStatus !== 'verified' && session.verificationStatus !== 'not_required'}>{label(session.verificationStatus)}</span></div>
    <p class="muted">Recorded in the synthetic dataset; not independently checked by this preview.</p>
    <details>
      <summary>Evidence references ({session.evidenceRefs.length})</summary>
      {#if session.evidenceRefs.length}<ul class="refs">{#each session.evidenceRefs as ref}<li><code>{ref}</code></li>{/each}</ul>
      {:else}<p class="muted">No evidence references recorded.</p>{/if}
      <p class="muted">Reference labels only. No evidence files are opened or fetched.</p>
    </details>
  </section>

  <section class="blockers" class:has-blockers={session.blockers.length > 0}>
    <h4>Blockers <span class="count">{session.blockers.length}</span></h4>
    {#if session.blockers.length}<ul>{#each session.blockers as blocker}<li>{blocker}</li>{/each}</ul>
    {:else}<p class="muted">No blockers recorded.</p>{/if}
  </section>

  <section class="next"><span aria-hidden="true">↗</span><div><h4>Next step / handoff</h4><p>{session.nextStep || 'No next step recorded.'}</p></div></section>
  <footer>
    <span>Started <time datetime={session.startedAt}>{timestamp(session.startedAt)}</time></span>
    <span>Updated <time datetime={session.lastUpdateAt}>{timestamp(session.lastUpdateAt)}</time></span>
  </footer>
</article>

<style>
  .session { min-width: 0; border: 1px solid #334151; border-radius: 1.35rem; background: linear-gradient(145deg, #18212f, #101722); overflow: hidden; box-shadow: 0 16px 40px #0002; }
  header, .report-grid, .verification, .blockers { padding: 1.35rem; }
  .identity, .section-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .65rem; }
  .identity { color: #bba7ff; font-size: .8rem; font-weight: 650; }
  .badge { display: inline-block; border: 1px solid #576278; background: #293346; color: #e2e8ff; border-radius: 2rem; padding: .3rem .65rem; font-size: .73rem; text-transform: capitalize; }
  .badge.complete { color: #a7f4da; background: #173b35; border-color: #37665c; }
  .badge.warning { color: #ffdda2; background: #3a3021; border-color: #776040; }
  h3 { margin: .85rem 0 .5rem; font-size: 1.35rem; letter-spacing: -.025em; }
  h4 { margin: 0 0 .6rem; font-size: .83rem; font-weight: 700; color: #e7edf7; }
  p, li { font-size: .88rem; line-height: 1.6; overflow-wrap: anywhere; }
  p { margin: 0; }
  .goal, .muted { color: #b5c3d6; }
  .metadata { display: flex; flex-wrap: wrap; gap: .8rem 1.6rem; margin: 1.15rem 0 0; font-size: .76rem; }
  dt { color: #a0b2ca; margin-bottom: .25rem; } dd { margin: 0; overflow-wrap: anywhere; } .risk { text-transform: capitalize; }
  .current { margin: 0 1.35rem; padding: 1rem; border-left: 2px solid #bba7ff; background: #ffffff05; border-radius: 0 .65rem .65rem 0; }
  .report-grid { display: grid; gap: 1.25rem; }
  ul { margin: .5rem 0 0; padding-left: 1.15rem; color: #c6d3e4; } li + li { margin-top: .4rem; } li::marker { color: #91cbbd; }
  .count { color: #9cacc4; font-weight: 400; margin-left: .35rem; }
  .refs { list-style: none; padding: 0; } code { font-size: .79rem; color: #cbbcff; overflow-wrap: anywhere; }
  .verification, .blockers { border-top: 1px solid #ffffff10; }
  .section-heading { margin-bottom: .65rem; } .section-heading h4 { margin: 0; }
  summary { cursor: pointer; padding: .8rem 0; color: #d5c8ff; font-size: .84rem; min-height: 44px; }
  summary:focus-visible { outline: 2px solid #9df2d8; outline-offset: 3px; border-radius: .25rem; }
  .has-blockers { background: #ffcc7709; } .has-blockers h4, .has-blockers li::marker { color: #ffdda2; }
  .next { display: flex; align-items: flex-start; gap: .85rem; padding: 1.2rem 1.35rem; background: #9df2d808; border-top: 1px solid #9df2d820; }
  .next > span { color: #9df2d8; font-size: 1.4rem; } .next p { color: #c8e5de; }
  footer { display: flex; flex-wrap: wrap; gap: .55rem 1rem; padding: 1rem 1.35rem; color: #a6b6cd; font-size: .7rem; line-height: 1.5; }
  @media (min-width: 1500px) { .report-grid { grid-template-columns: 1.4fr 1fr; } }
</style>
