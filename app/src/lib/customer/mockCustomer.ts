import type { CustomerRequest } from './customerTypes';

export const mockCustomerRequests: CustomerRequest[] = [
  {
    id: 'cust_demo_001',
    receivedAt: '2026-09-04T20:00:00Z',
    channel: 'public_web',
    identityStatus: 'contact_captured',
    businessContext: 'Agil Tax',
    transcriptOrMessageSummary: 'Customer wants to know what documents are needed before an appointment.',
    requestedOutcome: 'Get checklist and request callback.',
    riskLevel: 'medium',
    suggestedNextStep: 'Send approved checklist language or queue callback after review.',
    assignedTo: 'user_lucy_preview',
    actionInboxItemId: 'act_customer_callback'
  }
];
