import { version } from '$app/environment';
import { pwaBinding } from '$lib/portal/pwa-binding';
export const prerender = true;
export const GET = () => new Response('self.__PWA_DEPLOYMENT__='+JSON.stringify({ schema: 'pwa-deployment.v1', appId: pwaBinding.appId, version })+';\n', {headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'}});
