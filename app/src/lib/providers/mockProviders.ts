import type { ProviderCall } from './providerTypes';

export const mockProviderCalls: ProviderCall[] = [
  {
    id: 'provider_demo_cache',
    provider: 'demo-cache',
    kind: 'transcription',
    startedAt: '2026-09-04T20:00:00Z',
    completedAt: '2026-09-04T20:00:00Z',
    status: 'completed',
    estimatedCostUsd: 0,
    cacheKey: 'demo:no-audio',
    cacheHit: true,
    auditEventId: 'audit_plan_pwa'
  }
];
