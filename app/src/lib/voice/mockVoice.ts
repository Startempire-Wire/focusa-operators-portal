import type { VoiceTranscript } from './voiceTypes';

export const mockVoiceTranscripts: VoiceTranscript[] = [
  {
    id: 'tr_voice_001',
    capturedAt: '2026-09-04T20:00:00Z',
    actorId: 'user_lucy_preview',
    sourceChannel: 'demo',
    mode: 'placeholder',
    language: 'en-US',
    transcriptText: 'What needs my attention today?',
    confidence: 0.98,
    status: 'final',
    provider: 'demo',
    retentionPolicy: 'no_audio'
  }
];
