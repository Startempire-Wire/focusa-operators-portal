import type { AuditEvent } from './auditTypes';

export const mockAuditEvents: AuditEvent[] = [
  {
    id: 'audit_plan_pwa',
    occurredAt: '2026-09-04T20:10:00Z',
    actorType: 'agent',
    actorId: 'lead',
    channel: 'system',
    eventType: 'plan_created',
    targetType: 'system',
    targetRef: 'docs/simplylucy-pwa-openclaw-roadmap.md',
    summary: 'Created the SvelteKit PWA plus OpenClaw adapter roadmap.',
    businessContext: 'SimplyLucy',
    publicSafeSummary: 'PWA/OpenClaw roadmap created.',
    riskLevel: 'low',
    evidenceRef: 'git:e2169d0',
    verificationStatus: 'verified'
  },
  {
    id: 'audit_scaffold',
    occurredAt: '2026-09-04T20:23:00Z',
    actorType: 'agent',
    actorId: 'agent-pwa-shell',
    channel: 'system',
    eventType: 'verification_completed',
    targetType: 'work_session',
    targetRef: 'simplylucy-fcz',
    summary: 'Scaffolded and verified the SvelteKit private PWA shell.',
    businessContext: 'SimplyLucy',
    publicSafeSummary: 'PWA shell scaffold verified.',
    riskLevel: 'low',
    evidenceRef: 'npm:check+build',
    verificationStatus: 'verified'
  }
];
