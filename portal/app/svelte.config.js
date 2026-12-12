import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    // This protected runtime manifest intentionally has no static prerender response.
    prerender:{handleHttpError:({status,path})=>{if(status===404&&path==='/api/chat/portal-manifest')return;throw new Error(`Static page check failed: ${status} ${path}`);}},
    appDir: '_focusa_operators_portal_v1',
    adapter: adapter({
      pages: 'build',
      assets: 'build',
      fallback: 'index.html',
      precompress: true,
      strict: true
    })
  }
};

export default config;
