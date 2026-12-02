<script lang="ts">
  import type { VoiceTranscript } from '../voiceTypes';
  import { addDemoProposal } from '$lib/actions/demoActionStore';
  let handoffNotice = $state('');
  $effect(() => { draft; transcript.id; handoffNotice = ''; });

  let { transcript, draft, oncorrect, onreset }: {
    transcript: VoiceTranscript;
    draft: string;
    oncorrect: (text: string) => void;
    onreset: () => void;
  } = $props();

  const baseline = $derived(transcript.correctedText ?? transcript.transcriptText);
  const changed = $derived(draft !== baseline);
  const captured = $derived(new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'
  }).format(new Date(transcript.capturedAt)));
  const readable = (value: string) => value.replaceAll('_', ' ');
</script>

<header>
  <div><p class="eyebrow">Review before action</p><h2>Transcript review</h2></div>
  <span class="badge">Synthetic sample</span>
</header>

<dl class="metadata">
  <div><dt>Captured (sample time)</dt><dd><time datetime={transcript.capturedAt}>{captured} UTC</time></dd></div>
  <div><dt>Language</dt><dd>{transcript.language}</dd></div>
  <div><dt>Source / mode</dt><dd>{readable(transcript.sourceChannel)} / {readable(transcript.mode)}</dd></div>
  <div><dt>Provider</dt><dd>{transcript.provider ?? 'Not specified'} · not connected</dd></div>
  <div><dt>Sample confidence</dt><dd>{transcript.confidence === undefined ? 'Not provided' : `${Math.round(transcript.confidence * 100)}% · illustrative only`}</dd></div>
  <div><dt>Source status</dt><dd>{readable(transcript.status)}</dd></div>
</dl>

<section aria-labelledby="original-title" class="original">
  <h3 id="original-title">Original transcript</h3>
  <blockquote>{transcript.transcriptText || 'No original text provided.'}</blockquote>
  {#if transcript.correctedText !== undefined}
    <p class="hint">This sample includes a correction; the draft starts with that corrected text.</p>
  {/if}
</section>

<div class="editor">
  <div class="editor-heading">
    <label for="transcript-draft">Draft correction</label>
    <span class:changed>{changed ? 'Edited locally · not saved' : 'Unchanged sample'}</span>
  </div>
  <p id="draft-help" class="hint">Correct the words below. Edits stay in page memory only and do not change the original sample. Use synthetic text, not private information.</p>
  <textarea
    id="transcript-draft"
    value={draft}
    oninput={(event) => oncorrect(event.currentTarget.value)}
    rows="6"
    maxlength="10000"
    autocomplete="off"
    spellcheck="false"
    aria-describedby="draft-help draft-limit draft-state"
    placeholder="Type a synthetic correction…"
  ></textarea>
  <div class="editor-footer">
    <p id="draft-limit" class="hint">{draft.length.toLocaleString('en-US')} / 10,000 characters</p>
    <button type="button" onclick={onreset} disabled={!changed}>Reset to sample</button>
  </div>
  <p id="draft-state" class="draft-state" role="status">{draft.trim() ? 'Preview draft only. Nothing is saved, submitted, or interpreted.' : 'Your draft is empty. Type a correction or reset to the sample.'}</p>
</div>

<footer>
  <h3>What happens next?</h3>
  <p>After reviewing the words, explicitly add a synthetic proposal to this tab’s Action Inbox. No interpretation, approval, or execution occurs. Reload discards local proposals.</p>
  <button type="button" disabled={!draft.trim()} onclick={() => handoffNotice = addDemoProposal({ text: draft, source: 'voice', transcriptRef: transcript.id })}>Create local transcript proposal</button>
  <p role="status">{handoffNotice}</p>
  <a href="/actions">Explore the sample Action Inbox <span aria-hidden="true">→</span></a>
  <details>
    <summary>Sample record details</summary>
    <dl class="record">
      <div><dt>Transcript ID</dt><dd>{transcript.id}</dd></div>
      <div><dt>Sample actor ID</dt><dd>{transcript.actorId}</dd></div>
      <div><dt>Sample retention policy</dt><dd>{readable(transcript.retentionPolicy)}</dd></div>
    </dl>
    <p class="hint">These are fixture values, not a verified session identity or a live retention service. This page captures no audio.</p>
  </details>
</footer>

<style>
  header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
  .eyebrow { color: #c2b4f5; text-transform: uppercase; letter-spacing: .12em; font-size: .72rem; font-weight: 700; margin: 0 0 .5rem; }
  h2 { font-size: 1.4rem; margin: 0; }
  h3 { font-size: .9rem; margin: 0 0 .75rem; }
  .badge { color: #c2b4f5; background: #26243c; border: 1px solid #5a5179; padding: .4rem .65rem; border-radius: 2rem; font-size: .78rem; }
  .metadata { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.1rem 1.5rem; padding: 1.5rem 0; margin: 0; }
  dt { font-size: .76rem; color: #aebcd0; margin-bottom: .3rem; }
  dd { font-size: .87rem; margin: 0; color: #e0e8f6; overflow-wrap: anywhere; line-height: 1.5; }
  .original { border-left: 3px solid #a2f0d9; border-radius: 0 .75rem .75rem 0; padding: 1.1rem; background: #192631; }
  .original h3 { color: #b8c5d8; }
  blockquote { margin: 0; font-size: 1.18rem; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
  .editor { margin-top: 1.75rem; }
  .editor-heading, .editor-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .75rem; }
  label { font-weight: 650; }
  .editor-heading span { color: #aebcd0; font-size: .78rem; }
  .editor-heading .changed { color: #a2f0d9; }
  .hint { color: #aebcd0; font-size: .82rem; line-height: 1.65; margin: .65rem 0; }
  textarea { display: block; width: 100%; resize: vertical; min-height: 10rem; border: 1px solid #67748b; border-radius: .8rem; background: #0b111d; color: #eef4ff; padding: 1rem; font: inherit; line-height: 1.7; margin: .9rem 0; }
  textarea::placeholder { color: #9dabc1; }
  button { min-height: 2.75rem; border: 1px solid #67748b; border-radius: .65rem; padding: .6rem .9rem; font: inherit; font-size: .88rem; background: #202d40; color: #eef4ff; cursor: pointer; }
  button:hover:not(:disabled) { background: #30415a; }
  button:disabled { opacity: .5; cursor: not-allowed; }
  button:focus-visible, textarea:focus-visible, a:focus-visible, summary:focus-visible { outline: 3px solid #c2b4f5; outline-offset: 4px; }
  .draft-state { color: #b8c5d8; font-size: .82rem; line-height: 1.65; margin: 1rem 0 0; }
  footer { border-top: 1px solid #343e50; padding-top: 1.5rem; margin-top: 1.5rem; }
  footer p { color: #b8c5d8; font-size: .88rem; line-height: 1.65; }
  a { display: inline-block; color: #a2f0d9; padding: .7rem 0; text-underline-offset: .25rem; font-size: .9rem; }
  details { margin-top: 1rem; }
  summary { cursor: pointer; color: #b8c5d8; font-size: .85rem; padding: .75rem 0; }
  .record { display: grid; gap: .9rem; }
  @media (max-width: 480px) { .metadata { grid-template-columns: 1fr; } .editor-footer button { width: 100%; } }
</style>
