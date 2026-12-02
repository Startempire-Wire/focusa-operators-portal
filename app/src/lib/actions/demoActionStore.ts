import { browser } from '$app/environment';
import { get, writable } from 'svelte/store';
import { buildDemoProposal, type DemoInput, type DemoProposal } from './demoProposal';

const state = writable<DemoProposal[]>([]);
export const demoProposals = { subscribe: state.subscribe };
export function addDemoProposal(input: DemoInput): string {
  if (!browser) return 'Local proposals are available only in the browser.';
  try {
    const proposal = buildDemoProposal(input, `local-demo-${crypto.randomUUID()}`, new Date().toISOString());
    const existing = get(state);
    if (existing.some(({ action }) => action.summary === proposal.action.summary &&
      action.sourceType === input.source && action.transcriptRef === input.transcriptRef)) {
      return 'That same proposal is already in the local Action Inbox.';
    }
    if (existing.length >= 20) return 'This tab has 20 local proposals. Clear them in the Action Inbox before adding more.';
    state.set([proposal, ...existing]);
    return 'Added to the local Action Inbox. Needs review; nothing was sent or executed.';
  } catch (error) {
    return error instanceof Error ? error.message : 'Could not create a local proposal.';
  }
}
export function clearDemoProposals() { if (browser) state.set([]); }
