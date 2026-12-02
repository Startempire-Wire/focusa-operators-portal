export type ProviderKind = 'llm' | 'transcription' | 'realtime_voice' | 'tts' | 'search' | 'connector';
export type ProviderCallStatus = 'planned' | 'started' | 'completed' | 'failed' | 'blocked_by_budget';

export type ProviderCall = {
  id: string;
  provider: string;
  model?: string;
  kind: ProviderKind;
  startedAt: string;
  completedAt?: string;
  status: ProviderCallStatus;
  estimatedCostUsd?: number;
  cacheKey?: string;
  cacheHit: boolean;
  auditEventId?: string;
};
