export type NavItem = {
  href: string;
  label: string;
  description: string;
};

export const navItems: NavItem[] = [
  { href: '/today', label: 'Today', description: 'Briefing and priorities' },
  { href: '/talk', label: 'Talk', description: 'Voice and text command center' },
  { href: '/actions', label: 'Actions', description: 'Approval inbox' },
  { href: '/work', label: 'Work', description: 'Agent sessions and accomplishments' },
  { href: '/activity', label: 'Activity', description: 'Audit timeline' },
  { href: '/settings', label: 'Settings', description: 'Integrations, auth, voice, spend' }
];
