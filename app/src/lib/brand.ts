import { writable } from 'svelte/store';
import { browser } from '$app/environment';

export type Brand = {
  portalName: string;
  shortName: string;
  mark: string;
  tagline: string;
  description: string;
  guardrail: string;
  themeColor: string;
  backgroundColor: string;
  assistantName: string;
};

// Build-time defaults. Must match static/brand.json; the updater copies
// brand.json forward and loadBrand() applies it at runtime.
const defaults: Brand = {
  portalName: 'Focusa Operators Portal',
  shortName: 'Focusa Portal',
  mark: 'FO',
  tagline: 'Portable operator portal',
  description:
    'Portable white-label operator portal. Today, knowledge, work, actions, activity, talk, settings with approvals and audit.',
  guardrail: 'Private portal · sign-in required',
  themeColor: '#22d3ee',
  backgroundColor: '#070a11',
  assistantName: 'Lucy'
};

export const brand = writable<Brand>(defaults);

/** Fetch /brand.json once in the browser and apply name + theme meta. */
export async function loadBrand(): Promise<void> {
  if (!browser) return;
  try {
    const response = await fetch('/brand.json', { cache: 'no-store' });
    if (!response.ok) return;
    const next = (await response.json()) as Partial<Brand>;
    brand.update((current) => {
      const merged = { ...current, ...next };
      document.title = document.title.replace(current.shortName, merged.shortName);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', merged.themeColor);
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute('content', merged.description);
      return merged;
    });
  } catch {
    // Keep compiled-in defaults; portal still renders.
  }
}
