import type { AuditRiskLevel, VerificationStatus } from '$lib/audit/auditTypes';

export type WorkSessionStatus = 'planned' | 'active' | 'blocked' | 'verifying' | 'complete' | 'failed';

export type WorkSession = {
  id: string;
  title: string;
  ownerAgent: string;
  assignedIssueId?: string;
  businessContext: string;
  status: WorkSessionStatus;
  startedAt: string;
  lastUpdateAt: string;
  goal: string;
  currentStep: string;
  accomplishments: string[];
  blockers: string[];
  evidenceRefs: string[];
  changedFilesOrSystems: string[];
  nextStep: string;
  riskLevel: AuditRiskLevel;
  verificationStatus: VerificationStatus;
};
