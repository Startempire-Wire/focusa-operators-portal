export type VoiceMode = 'placeholder' | 'browser_local' | 'openclaw_transcription' | 'openclaw_realtime' | 'phone_call';
export type TranscriptStatus = 'draft' | 'final' | 'corrected' | 'discarded';

export type VoiceTranscript = {
  id: string;
  capturedAt: string;
  actorId: string;
  sourceChannel: 'web' | 'mobile_pwa' | 'phone' | 'openclaw_talk' | 'demo';
  mode: VoiceMode;
  language: string;
  transcriptText: string;
  correctedText?: string;
  confidence?: number;
  status: TranscriptStatus;
  provider?: string;
  audioRef?: string;
  retentionPolicy: 'no_audio' | 'temporary_audio' | 'protected_audio';
};
