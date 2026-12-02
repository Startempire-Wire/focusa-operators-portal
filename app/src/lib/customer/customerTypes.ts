import type { AuditRiskLevel } from '$lib/audit/auditTypes';

export type CustomerIdentityStatus = 'anonymous' | 'contact_captured' | 'email_verified' | 'sms_verified' | 'portal_authenticated';

export type CustomerRequest = {
  id: string;
  receivedAt: string;
  channel: 'public_web' | 'voice' | 'sms' | 'whatsapp' | 'email' | 'phone';
  identityStatus: CustomerIdentityStatus;
  businessContext: 'Agil Tax' | 'Preem Life' | 'SimplyLucy' | 'Unknown';
  transcriptOrMessageSummary: string;
  requestedOutcome: string;
  riskLevel: AuditRiskLevel;
  suggestedNextStep: string;
  assignedTo?: string;
  actionInboxItemId?: string;
};
