import {validateMenu,type MenuEntry} from '../../../../shared/portal-presentation.mjs';
export type NavItem = {
  href: string;
  label: string;
  description: string;
  mobileLabel?: string;
  icon: 'calendar'|'today'|'briefings'|'chat'|'work'|'knowledge'|'decision'|'history'|'activity'|'settings'|'search';
  section?: 'primary' | 'secondary';
};

export const navItems: NavItem[] = [
  { href: '/today', label: 'Office', icon: 'today', description: 'Current commitments, checks and requests', section: 'primary' },
  { href: '/calendar', label: 'Calendar', icon: 'calendar', description: 'Upcoming events and original calendar records', section: 'primary' },
  { href: '/briefings', label: 'Reports', icon: 'briefings', description: 'Read verified copies of your emailed reports', section: 'primary' },
  { href: '/work', label: 'Work', icon: 'work', description: 'Incoming records and original requests', section: 'primary' },
  { href: '/money', label: 'Bills & payments', mobileLabel: 'Money', icon: 'decision', description: 'Recorded bills and payment reports, with their evidence', section: 'primary' },
  { href: '/knowledge', label: 'Records', icon: 'knowledge', description: 'Find and open your source documents', section: 'primary' },
  { href: '/search', label: 'Search records', icon: 'search', description: 'Find connected work, reports and source documents', section: 'secondary' },
  { href: '/talk', label: 'Ask your assistant', icon: 'chat', description: 'Delegate work and continue your conversation', section: 'secondary' },
  { href: '/help', label: 'Help', icon: 'knowledge', description: 'Office help and contact details', section: 'secondary' },
  { href: '/settings', label: 'Settings', icon: 'settings', description: 'Appearance, notifications and preferences', section: 'secondary' }
];

export const defaultMenu=():MenuEntry[]=>navItems.map(({href,label})=>({href,label,visible:true}));
export function configuredNavigation(menu?:MenuEntry[]):NavItem[]{
 if(menu===undefined)return navItems.map(item=>({...item}));
 return validateMenu(menu).filter(item=>item.visible).map(item=>{const original=navItems.find(n=>n.href===item.href)!;return {...original,label:item.label,...item.label!==original.label?{mobileLabel:item.label}: {}};});
}

const LEGACY_SECTIONS:Record<string,string> = {
  '/actions':'/work',
  '/activity':'/knowledge',
  '/strategy':'/knowledge',
  '/conversations':'/work'
};

export function navigationSection(path:string):string {
  // /work/<opaque-ref> and /money/<opaque-ref> belong to their destination,
  // so the current section stays highlighted on a contextual detail link.
  const first = '/' + (path.split('/').filter(Boolean)[0] ?? '');
  if (first === '/talk') return '/talk';
  if (first === '/settings') return '/settings';
  if (first === '/search') return '/search';
  return LEGACY_SECTIONS[first] ?? (navItems.some(item => item.href === first) ? first : path);
}
