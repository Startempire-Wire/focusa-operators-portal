<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import { mockActionItems, mockAuditEvents, mockWorkSessions, mockVoiceTranscripts } from '$lib/domain';

  const needsReview = mockActionItems.filter((item) => item.status === 'new' || item.status === 'needs_review');
  const latestAudit = mockAuditEvents[0];
  const latestWork = mockWorkSessions[0];
  const latestTranscript = mockVoiceTranscripts[0];
</script>

<PageHeader
  eyebrow="Focusa Portal private preview"
  title="A calm command center for Lucy's assistant work"
  subtitle="This slice is static, synthetic, and approval-first. It previews the future private assistant hub without exposing live messages, customer data, OpenClaw, OpenMessage, Focusa, Gog, MCP, or shell services."
/>

<section class="grid" aria-label="Today summary">
  <a class="feature" href="/actions">
    <span>Action Inbox</span>
    <strong>{needsReview.length} items need review</strong>
    <p>Review drafted decisions, requested approvals, risk posture, and supporting synthetic evidence.</p>
  </a>
  <a class="feature" href="/talk">
    <span>Talk</span>
    <strong>{latestTranscript?.transcriptText.slice(0, 54) ?? 'Transcript review'}</strong>
    <p>Voice-first commands will become transcripts before any approval or execution path.</p>
  </a>
  <a class="feature" href="/work">
    <span>Work</span>
    <strong>{latestWork?.title ?? 'Work history'}</strong>
    <p>Track what agents changed, verified, blocked, and plan to do next.</p>
  </a>
</section>

<section class="panel">
  <div>
    <p class="kicker">Latest transparent activity</p>
    <h2>{latestAudit?.summary}</h2>
    <p>{latestAudit?.businessContext} · {latestAudit?.verificationStatus}</p>
  </div>
  <a href="/activity">Open activity timeline</a>
</section>

<style>
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; margin-bottom: 1rem; }
  .feature, .panel { border: 1px solid rgba(255,255,255,.1); border-radius: 1.35rem; background: linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.035)); box-shadow: 0 24px 80px rgba(0,0,0,.2); }
  .feature { display: grid; gap: .6rem; min-height: 12rem; padding: 1.1rem; color: inherit; text-decoration: none; }
  .feature span, .kicker { margin: 0; color: #9df2d8; text-transform: uppercase; letter-spacing: .09em; font-size: .78rem; font-weight: 800; }
  .feature strong { font-size: 1.35rem; line-height: 1.15; }
  .feature p, .panel p { color: #bdcadc; line-height: 1.5; margin: 0; }
  .panel { display: flex; justify-content: space-between; gap: 1rem; align-items: center; padding: 1.15rem; }
  h2 { margin: .35rem 0; font-size: 1.35rem; }
  .panel a { color: #071018; background: linear-gradient(135deg, #9df2d8, #bba7ff); border-radius: 999px; padding: .75rem 1rem; text-decoration: none; font-weight: 850; white-space: nowrap; }
  @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } .panel { align-items: stretch; flex-direction: column; } .panel a { text-align: center; } }
</style>
