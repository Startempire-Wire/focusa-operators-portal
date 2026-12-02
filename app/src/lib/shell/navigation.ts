export type NavItem = {
  href: string;
  label: string;
  description: string;
};

export const navItems: NavItem[] = [
  { href: '/today', label: 'Today', description: 'Current system and work overview' },
  { href: '/strategy', label: 'Knowledge', description: 'Approved operating documents and strategy' },
  { href: '/talk', label: 'Talk', description: 'Voice and text command center' },
  { href: '/actions', label: 'Actions', description: 'Approval inbox' },
  { href: '/work', label: 'Work', description: 'Tracked issues and current ownership' },
  { href: '/activity', label: 'Activity', description: 'Audit timeline' },
  { href: '/settings', label: 'Settings', description: 'Integrations, auth, voice, spend' }
];
