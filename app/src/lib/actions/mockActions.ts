import type { ActionItem, Approval } from './actionTypes';

export const mockActionItems: ActionItem[] = [
  {
    id: 'act_voice_briefing_review',
    title: 'Review voice command interpretation',
    summary: 'Lucy asked for a morning summary. SimplyLucy prepared a briefing structure and is waiting for transcript confirmation.',
    businessContext: 'SimplyLucy',
    sourceType: 'voice',
    sourceRef: 'demo_voice_001',
    transcriptRef: 'tr_voice_001',
    riskLevel: 'low',
    status: 'needs_review',
    approvalRequired: 'lucy',
    createdBy: 'user_lucy_preview',
    assignedTo: 'user_lucy_preview',
    evidenceRefs: ['demo:uiai:voice-placeholder'],
    proposedNextStep: 'Confirm the transcript, then generate a private briefing item.'
  },
  {
    id: 'act_customer_callback',
    title: 'Prepare callback request for review',
    summary: 'A future customer intake request should become a private Action Inbox item rather than an automatic commitment.',
    businessContext: 'Agil Tax',
    sourceType: 'customer_request',
    riskLevel: 'medium',
    status: 'new',
    approvalRequired: 'lucy',
    createdBy: 'system_preview',
    assignedTo: 'user_lucy_preview',
    evidenceRefs: ['demo:customer:intake'],
    proposedNextStep: 'Verify customer identity and decide whether to schedule or request more information.'
  },
  {
    id: 'act_send_gate',
    title: 'Keep live message sending blocked',
    summary: 'OpenMessage, SMS, WhatsApp, Signal, and agent-send capabilities remain draft-only until approval and audit gates are implemented.',
    businessContext: 'SimplyLucy',
    sourceType: 'system',
    riskLevel: 'high',
    status: 'blocked',
    approvalRequired: 'engineer',
    createdBy: 'system_preview',
    evidenceRefs: ['docs:simplylucy-action-inbox-mvp'],
    proposedNextStep: 'Complete connector demo evaluation before enabling any real send capability.'
  }
];

export const mockApprovals: Approval[] = [];
