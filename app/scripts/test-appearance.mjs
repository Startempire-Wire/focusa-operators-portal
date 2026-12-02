import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const source=readFileSync(new URL('../static/appearance.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/lib/shell/appearance.css',import.meta.url),'utf8');
function boot(values={},dark=false,blocked=false){
 const root={dataset:{}};const meta={setAttribute(){}};
 runInNewContext(source,{document:{documentElement:root,querySelector:()=>meta},localStorage:{getItem:key=>{if(blocked)throw Error('Storage blocked');return values[key]??null;}},matchMedia:()=>({matches:dark})});
 return root.dataset;
}
test('appearance before-paint defaults, saved preferences, invalid and blocked storage',()=>{
 assert.deepEqual({...boot()},{theme:'light',density:'spaced'});
 assert.deepEqual({...boot({},true)},{theme:'dark',density:'spaced'});
 assert.deepEqual({...boot({'sl-theme':'light','sl-density':'compact'},true)},{theme:'light',density:'compact'});
 assert.deepEqual({...boot({'sl-theme':'invalid','sl-density':'invalid'},true)},{theme:'dark',density:'spaced'});
 assert.deepEqual({...boot({},true,true)},{theme:'dark',density:'spaced'});
});
function tokens(block){return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6})/gi)].map(m=>[m[1],m[2]]));}
function luminance(hex){const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test('semantic foregrounds meet WCAG AA and control borders remain distinguishable',()=>{
 const light=tokens(css.match(/:root\s*\{([^}]+)\}/)[1]);
 const dark={...light,...tokens(css.match(/:root\[data-theme='dark'\]\s*\{([^}]+)\}/)[1])};
 for(const [name,t] of Object.entries({light,dark})){
  for(const fg of ['text','muted','accent','error','warning'])for(const bg of ['bg','surface','surface-alt'])assert(contrast(t[fg],t[bg])>=4.5,`${name} ${fg}/${bg}`);
  for(const [fg,bg] of [['on-accent','accent'],['code','code-bg'],['warning','warning-bg'],['text','accent-bg'],['text','user-message']])assert(contrast(t[fg],t[bg])>=4.5,`${name} ${fg}/${bg}`);
  assert(contrast(t.border,t.input)>=3,`${name} input border`);
 }
});
test('active components use semantic themes and agreed width breakpoints',()=>{
 const files=['routes/+layout.svelte','routes/strategy/+page.svelte','lib/system/SystemView.svelte','lib/shell/PageHeader.svelte','lib/shell/AppearanceControls.svelte','lib/voice/components/LiveChat.svelte',...['DocumentCatalog','DocumentMeta','MarkdownDocument','TableOfContents'].map(n=>`lib/strategy/components/${n}.svelte`)];
 for(const file of files){const text=readFileSync(new URL('../src/'+file,import.meta.url),'utf8');const style=text.match(/<style>([\s\S]*?)<\/style>/)?.[1]??'';assert(!/#[\da-f]{3,8}\b|rgba?\(/i.test(style),'Hardcoded theme in '+file);for(const m of style.matchAll(/(?:min|max)-width:\s*(\d+)px/g))assert([375,768,1024,1440].includes(+m[1]),`Unapproved breakpoint in ${file}`);}
 assert(css.includes('clamp('));assert(css.includes('min-height: 44px'));assert(css.includes('prefers-reduced-motion'));
});
