export type ActorType = 'lucy' | 'engineer' | 'assistant' | 'agent' | 'customer' | 'system';
export type AuditRiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type VerificationStatus = 'not_required' | 'pending' | 'verified' | 'failed' | 'blocked';
export type AuditEventType =
  | 'plan_created'
  | 'task_claimed'
  | 'voice_captured'
  | 'transcript_created'
  | 'proposal_created'
  | 'approval_requested'
  | 'approval_granted'
  | 'approval_rejected'
  | 'action_started'
  | 'action_completed'
  | 'verification_completed'
  | 'blocked'
  | 'handoff_created';

export type AuditEvent = {
  id: string;
  occurredAt: string;
  actorType: ActorType;
  actorId: string;
  actorEmail?: string;
  channel: 'web' | 'voice' | 'openclaw' | 'system' | 'customer_web' | 'message';
  eventType: AuditEventType;
  targetType: 'action_item' | 'work_session' | 'voice_transcript' | 'customer_request' | 'system';
  targetRef: string;
  summary: string;
  businessContext: string;
  publicSafeSummary: string;
  riskLevel: AuditRiskLevel;
  approvalId?: string;
  evidenceRef?: string;
  verificationStatus: VerificationStatus;
};
