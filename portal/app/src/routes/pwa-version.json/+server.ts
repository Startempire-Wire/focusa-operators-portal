import { version } from '$app/environment';
import { pwaBinding } from '$lib/portal/pwa-binding';
export const prerender = true;
import { deploymentResponse } from '../../../../shared/pwa-updates/server.mjs';
export const GET = () => deploymentResponse({ schema: 'pwa-deployment.v1', appId: pwaBinding.appId, version });
