import type { AuditRiskLevel } from '$lib/audit/auditTypes';

export type ActionStatus = 'new' | 'needs_review' | 'approved' | 'rejected' | 'scheduled' | 'completed' | 'blocked';
export type ActionSourceType = 'voice' | 'text' | 'customer_request' | 'email' | 'message' | 'calendar' | 'agent' | 'system' | 'demo';
export type ApprovalDecision = 'approved' | 'rejected' | 'edited' | 'requested_changes';
export type ApprovalRequirement = 'none' | 'lucy' | 'engineer' | 'licensed_owner' | 'customer_verification';

export type Approval = {
  id: string;
  actionItemId: string;
  actorUserId: string;
  actorEmail?: string;
  decision: ApprovalDecision;
  decisionAt: string;
  evidenceRef?: string;
  immutableSummary: string;
};

export type ActionItem = {
  id: string;
  title: string;
  summary: string;
  businessContext: 'SimplyLucy' | 'Agil Tax' | 'Preem Life' | 'Personal/Admin' | 'Unknown';
  sourceType: ActionSourceType;
  sourceRef?: string;
  transcriptRef?: string;
  riskLevel: AuditRiskLevel;
  status: ActionStatus;
  approvalRequired: ApprovalRequirement;
  createdBy: string;
  assignedTo?: string;
  dueAt?: string;
  evidenceRefs: string[];
  proposedNextStep: string;
};
