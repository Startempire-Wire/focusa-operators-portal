import type { Component } from 'svelte';
export const GLOBAL_UTILITIES = Symbol('portal-global-utilities');
export type UtilityComponent = { component: Component<any>; props?: Record<string, unknown> };
export type UtilityLoader = () => Promise<UtilityComponent>;
export type GlobalUtilityActions = { openChat: () => void };
