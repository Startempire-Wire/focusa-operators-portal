import type { WorkSession } from './workTypes';

export const mockWorkSessions: WorkSession[] = [
  {
    id: 'work_pwa_shell',
    title: 'SvelteKit PWA shell',
    ownerAgent: 'agent-pwa-shell',
    assignedIssueId: 'simplylucy-fcz',
    businessContext: 'SimplyLucy',
    status: 'complete',
    startedAt: '2026-09-04T20:18:00Z',
    lastUpdateAt: '2026-09-04T20:23:00Z',
    goal: 'Create installable private assistant shell routes.',
    currentStep: 'Merged to main; ready for model/UI lanes.',
    accomplishments: ['Created SvelteKit app under app/', 'Added six route skeletons', 'Configured static adapter and manifest', 'Verified check and build'],
    blockers: [],
    evidenceRefs: ['git:agent/fcz-svelte-shell'],
    changedFilesOrSystems: ['app/', '.gitignore'],
    nextStep: 'Layer domain models and Action Inbox UI over the shell.',
    riskLevel: 'low',
    verificationStatus: 'verified'
  },
  {
    id: 'work_cloudflare_access',
    title: 'Cloudflare Access private gate',
    ownerAgent: 'agent-cloudflare-access',
    assignedIssueId: 'simplylucy-gv3',
    businessContext: 'SimplyLucy',
    status: 'active',
    startedAt: '2026-09-04T20:18:00Z',
    lastUpdateAt: '2026-09-04T20:18:00Z',
    goal: 'Protect assistant.simplylucy.app before public preview content is served.',
    currentStep: 'Awaiting Dashboard/Access configuration and verification.',
    accomplishments: ['Lane assigned and isolated worktree created'],
    blockers: ['Needs Cloudflare Access policy configuration'],
    evidenceRefs: ['docs:assistant-auth-architecture'],
    changedFilesOrSystems: [],
    nextStep: 'Create Access application/policy and verify challenge.',
    riskLevel: 'medium',
    verificationStatus: 'pending'
  }
];
