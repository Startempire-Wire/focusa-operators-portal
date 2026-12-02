export type UserRole = 'owner' | 'lucy' | 'engineer' | 'assistant' | 'agent' | 'viewer' | 'customer';
export type UserStatus = 'active' | 'disabled' | 'pending';
export type IdentitySource = 'cloudflare_access' | 'better_auth' | 'openclaw_profile' | 'imported' | 'anonymous_customer';

export type User = {
  id: string;
  email?: string;
  displayName: string;
  roles: UserRole[];
  source: IdentitySource;
  status: UserStatus;
};

export const lucyPreviewUser: User = {
  id: 'user_lucy_preview',
  email: 'lucy@example.invalid',
  displayName: 'Lucy',
  roles: ['lucy', 'owner'],
  source: 'cloudflare_access',
  status: 'active'
};
