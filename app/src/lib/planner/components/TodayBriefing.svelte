<script lang="ts">
  import AssignmentPacket from './AssignmentPacket.svelte';

  export let briefing;

  const scoreLabel = (score: unknown) => (typeof score === 'number' ? score.toFixed(0) : '—');
</script>

<section class="briefing" aria-labelledby="briefing-title">
  <div class="synthetic-banner" role="note" aria-label="Synthetic briefing notice">
    <span>{briefing.label}</span>
    <strong>{briefing.safetyLabel}</strong>
  </div>

  <div class="briefing-head">
    <div>
      <p class="kicker">Morning control loop</p>
      <h2 id="briefing-title">Chief-of-Staff daily briefing</h2>
      <p>Sense, interpret, prioritize, assign, verify, and learn — with synthetic records only.</p>
    </div>
    <nav class="briefing-links" aria-label="Planner review links">
      <a href="/strategy">Review strategy</a>
      <a href="/work">Open work board</a>
      <a href="/actions">Decisions</a>
    </nav>
  </div>

  <div class="briefing-grid">
    <article class="panel span-2" aria-labelledby="outcomes-title">
      <div class="panel-title">
        <p class="kicker">At most three</p>
        <h3 id="outcomes-title">Proposed outcomes</h3>
      </div>
      <div class="outcomes">
        {#each briefing.closeout.selectedOutcomeSuggestions as outcome, index}
          <section class="outcome-card" aria-label={`Proposed outcome ${index + 1}: ${outcome.title}`}>
            <div class="rank">{index + 1}</div>
            <div>
              <p>{outcome.portfolioArea}</p>
              <h4>{outcome.title}</h4>
              <dl>
                <div><dt>Urgency</dt><dd>{outcome.urgencyClass ?? 'medium'}</dd></div>
                <div><dt>Planner score</dt><dd>{scoreLabel(outcome.plannerScore)}</dd></div>
                <div><dt>State</dt><dd>{outcome.approvalState}</dd></div>
              </dl>
            </div>
          </section>
        {/each}
      </div>
    </article>

    <article class="panel" aria-labelledby="wip-title">
      <p class="kicker">Urgency / WIP</p>
      <h3 id="wip-title">WIP status</h3>
      {#if briefing.wip.ok}
        <p class="status good">Within current synthetic WIP limits.</p>
      {:else}
        <ul class="compact-list" aria-label="WIP violations">
          {#each briefing.wip.violations as violation}
            <li>{violation}</li>
          {/each}
        </ul>
      {/if}
      <p class="muted">The model enforces no more than three critical daily outcomes and one active issue per worker.</p>
    </article>

    <article class="panel" aria-labelledby="ready-title">
      <p class="kicker">Ready</p>
      <h3 id="ready-title">Ready assignments</h3>
      {#each briefing.closeout.readyAssignments as assignment}
        <details class="assignment">
          <summary>{assignment.owner} · {assignment.issueId}</summary>
          <AssignmentPacket packet={assignment.packet} />
        </details>
      {:else}
        <p class="muted">No synthetic assignment is ready.</p>
      {/each}
    </article>

    <article class="panel" aria-labelledby="blocked-title">
      <p class="kicker">Blocked</p>
      <h3 id="blocked-title">Blocked assignments</h3>
      {#each briefing.closeout.blockedAssignments as assignment}
        <details class="assignment blocked">
          <summary>{assignment.owner} · {assignment.issueId}</summary>
          <ul class="compact-list">
            {#each assignment.blockers as blocker}
              <li>{blocker}</li>
            {/each}
          </ul>
          <AssignmentPacket packet={assignment.packet} />
        </details>
      {:else}
        <p class="muted">No synthetic assignment is blocked.</p>
      {/each}
    </article>

    <article class="panel" aria-labelledby="decisions-title">
      <p class="kicker">Awaiting review</p>
      <h3 id="decisions-title">Decisions</h3>
      <ul class="compact-list">
        {#each briefing.closeout.decisions as decision}
          <li>{decision}</li>
        {/each}
      </ul>
      <a class="inline-action" href="/actions">Review in Action Inbox</a>
    </article>

    <article class="panel" aria-labelledby="evidence-title">
      <p class="kicker">Evidence states</p>
      <h3 id="evidence-title">Sample accomplishments</h3>
      <h4>Verified sample records</h4>
      <ul class="compact-list">
        {#each briefing.closeout.verifiedAccomplishments as claim}
          <li>{claim.title} <span class="tag">verified sample</span></li>
        {:else}
          <li>No verified synthetic samples.</li>
        {/each}
      </ul>
      <h4>Pending sample records</h4>
      <ul class="compact-list">
        {#each briefing.closeout.pendingClaims as claim}
          <li>{claim.title} <span class="tag warn">pending sample — not real work completed</span></li>
        {/each}
      </ul>
    </article>

    <article class="panel span-2" aria-labelledby="closeout-title">
      <p class="kicker">Closeout / wait list</p>
      <h3 id="closeout-title">Carry forward deliberately</h3>
      <div class="two-col">
        <div>
          <h4>Changed since last review</h4>
          <ul class="compact-list">
            {#each briefing.closeout.changedSinceLastReview as item}
              <li>{item}</li>
            {/each}
          </ul>
        </div>
        <div>
          <h4>Wait list</h4>
          <ul class="compact-list">
            {#each briefing.closeout.explicitWaitList as item}
              <li><strong>{item.title}</strong>: {(item.blockers ?? []).join('; ')}</li>
            {/each}
          </ul>
        </div>
      </div>
      <h4>Carry forward</h4>
      <ul class="compact-list">
        {#each briefing.closeout.carryForward as item}
          <li>{item}</li>
        {/each}
      </ul>
    </article>
  </div>
</section>


<style>
  .briefing { display: grid; gap: 1rem; margin-bottom: 1rem; }
  .synthetic-banner { display: grid; gap: .35rem; padding: 1rem; border: 2px solid rgba(157,242,216,.55); border-radius: 1.25rem; background: rgba(157,242,216,.12); }
  .synthetic-banner span, .kicker { color: #9df2d8; text-transform: uppercase; letter-spacing: .09em; font-size: .78rem; font-weight: 900; }
  .synthetic-banner strong { font-size: 1rem; line-height: 1.4; }
  .briefing-head, .panel { border: 1px solid rgba(255,255,255,.1); border-radius: 1.35rem; background: linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.035)); box-shadow: 0 24px 80px rgba(0,0,0,.2); }
  .briefing-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.15rem; }
  .briefing-head p, .muted, .outcome-card p, dd, .compact-list { color: #bdcadc; line-height: 1.5; }
  h2, h3, h4, p { margin: 0; }
  h2 { margin-top: .25rem; font-size: clamp(1.5rem, 3vw, 2.15rem); }
  h3 { margin: .25rem 0 .7rem; font-size: 1.2rem; }
  h4 { margin: .65rem 0 .25rem; }
  .briefing-links { display: flex; flex-wrap: wrap; gap: .6rem; justify-content: flex-end; }
  .briefing-links a, .inline-action { color: #071018; background: linear-gradient(135deg, #9df2d8, #bba7ff); border-radius: 999px; padding: .75rem 1rem; text-decoration: none; font-weight: 850; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; }
  .briefing-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
  .panel { padding: 1rem; min-width: 0; }
  .span-2 { grid-column: span 2; }
  .outcomes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .75rem; }
  .outcome-card { display: grid; grid-template-columns: auto 1fr; gap: .75rem; padding: .9rem; border: 1px solid rgba(255,255,255,.1); border-radius: 1rem; background: rgba(0,0,0,.15); }
  .rank { width: 2rem; height: 2rem; border-radius: 999px; display: grid; place-items: center; background: rgba(187,167,255,.25); color: #fff; font-weight: 900; }
  dl { display: grid; gap: .3rem; margin: .7rem 0 0; }
  dl div { display: flex; justify-content: space-between; gap: .7rem; border-top: 1px solid rgba(255,255,255,.08); padding-top: .3rem; }
  dt { color: #eef5ff; font-weight: 800; }
  dd { margin: 0; text-align: right; }
  .status { border-radius: .9rem; padding: .75rem; font-weight: 850; }
  .good { background: rgba(68, 255, 182, .13); color: #9df2d8; }
  .compact-list { margin: .35rem 0 0; padding-left: 1.1rem; }
  .compact-list li + li { margin-top: .35rem; }
  .assignment { border: 1px solid rgba(255,255,255,.1); border-radius: 1rem; padding: .75rem; background: rgba(0,0,0,.14); }
  .assignment + .assignment { margin-top: .65rem; }
  summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; font-weight: 900; }
  summary:focus-visible, a:focus-visible { outline: 3px solid #9df2d8; outline-offset: 3px; }
  .blocked { border-color: rgba(255, 205, 117, .45); }
  .tag { display: inline-block; margin-left: .25rem; border-radius: 999px; padding: .15rem .45rem; background: rgba(157,242,216,.14); color: #9df2d8; font-size: .75rem; font-weight: 900; }
  .tag.warn { background: rgba(255,205,117,.14); color: #ffd98c; }
  .two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
  @media (max-width: 900px) {
    .briefing-head { align-items: stretch; flex-direction: column; }
    .briefing-links { justify-content: stretch; }
    .briefing-links a { flex: 1 1 12rem; }
    .briefing-grid, .outcomes, .two-col { grid-template-columns: 1fr; }
    .span-2 { grid-column: span 1; }
  }
</style>
