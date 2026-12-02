import type { ActionItem } from './actionTypes';
import type { AuditEvent } from '../audit/auditTypes';

export type DemoInput = { text: string; source: 'text' | 'voice'; transcriptRef?: string };
export type DemoProposal = { action: ActionItem; event: AuditEvent };
export function buildDemoProposal(input: DemoInput, id: string, occurredAt: string): DemoProposal {
  const text = input.text.trim();
  if (!text) throw new Error('Enter or review some synthetic text first.');
  if (input.text.length > 10000) throw new Error('Use no more than 10,000 characters.');
  if (input.source !== 'text' && input.source !== 'voice') throw new Error('Unsupported demo source.');
  const action: ActionItem = {
    id, title: input.source === 'voice' ? 'Local demo · reviewed transcript' : 'Local demo · text request',
    summary: text, businessContext: 'Unknown', sourceType: input.source,
    transcriptRef: input.transcriptRef, sourceRef: input.transcriptRef ?? 'local-demo-text',
    riskLevel: 'high', status: 'needs_review', approvalRequired: 'engineer',
    createdBy: 'local-demo-actor-unverified', evidenceRefs: [],
    proposedNextStep: 'Review the supplied words and assess intent, business context, and risk. No interpretation, approval, or execution has occurred.'
  };
  return { action, event: {
    id: `${id}-created`, occurredAt, actorType: 'system', actorId: 'local-demo-actor-unverified',
    channel: 'web', eventType: 'proposal_created', targetType: 'action_item', targetRef: id,
    summary: 'Local demo proposal created for review; no action executed. This is not a durable audit record.',
    businessContext: 'Unknown', publicSafeSummary: 'Synthetic proposal added in this tab only.',
    riskLevel: 'high', verificationStatus: 'pending'
  } };
}
