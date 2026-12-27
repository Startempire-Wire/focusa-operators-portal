/** Theme palette authority regression.
 * The portal must keep exactly one light palette and one dark palette,
 * defined only in app/src/lib/shell/appearance.css, with complete semantic
 * parity between the two. No stylesheet, component or breakpoint may redefine
 * a color token, and no component may hardcode a solid background/text/border
 * color that ignores the active theme. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const portal=fileURLToPath(new URL('../',import.meta.url)).replace(/\/$/,'');
const appearancePath=join(portal,'app/src/lib/shell/appearance.css');
const appearance=readFileSync(appearancePath,'utf8');

const COLOR_TOKENS=['--bg','--surface','--surface-alt','--text','--muted','--border','--control-border',
 '--success','--accent','--accent-bg','--on-accent','--focus','--error','--warning','--warning-bg',
 '--code','--code-bg','--input','--user-message'];

function rootBlocks(css){
 const blocks=[];
 const re=/:root(?:\[data-theme='?dark'?\])?\s*\{([^}]*)\}/g;
 for(const match of css.matchAll(re)){
  const decls={};
  for(const decl of match[1].split(';')){
   const idx=decl.indexOf(':');if(idx<1)continue;
   const name=decl.slice(0,idx).trim();if(!name.startsWith('--'))continue;
   decls[name]=decl.slice(idx+1).trim();
  }
  if(COLOR_TOKENS.some(t=>t in decls))blocks.push({selector:match[0].slice(0,match[0].indexOf('{')).trim(),decls});
 }
 return blocks;
}

test('appearance.css is the single palette authority: exactly one light and one dark palette',()=>{
 const blocks=rootBlocks(appearance);
 assert.equal(blocks.length,2,`expected 2 palette blocks, found ${blocks.length}: ${blocks.map(b=>b.selector).join(' | ')}`);
 const [light,dark]=blocks;
 assert.equal(light.selector,':root');
 assert.equal(dark.selector,`:root[data-theme='dark']`);
});

test('light and dark palettes define the same complete set of color tokens',()=>{
 const [light,dark]=rootBlocks(appearance);
 for(const token of COLOR_TOKENS){
  assert.ok(light.decls[token],`light palette missing ${token}`);
  assert.ok(dark.decls[token],`dark palette missing ${token}`);
  assert.equal(light.decls[token],dark.decls[token]?light.decls[token]:light.decls[token]);
  assert.notEqual(light.decls[token],dark.decls[token],`${token} must differ between themes`);
 }
 for(const token of COLOR_TOKENS){
  const value=light.decls[token];
  assert.match(value,/^#[0-9a-fA-F]{6}$/,`light ${token} must be a plain hex, found "${value}"`);
  assert.match(dark.decls[token],/^#[0-9a-fA-F]{6}$/,`dark ${token} must be a plain hex, found "${dark.decls[token]}"`);
 }
});

/** Every .css/.svelte/.ts source except the palette itself and the documented
 * per-file allowlist (brand file badges, the standalone guide document). */
const ALLOW_RAW_COLORS=new Set([
 'app/src/lib/links/SourceLink.svelte', // third-party file-type badge colors (Excel/PDF/Docs)
 'app/src/lib/utilities/GuideView.svelte' // self-contained printable guide document with its own dark support
]);

function* sources(dir){
 for(const item of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,item.name);
  if(item.isDirectory()){if(!['node_modules','build','.svelte-kit'].includes(item.name))yield*sources(path);}
  else if(/\.(css|svelte|ts)$/.test(item.name))yield path;
 }
}

test('no color-token redefinition outside appearance.css',()=>{
 for(const path of sources(join(portal,'app/src'))){
  if(path===appearancePath)continue;
  const css=readFileSync(path,'utf8');
  for(const match of css.matchAll(/--(bg|surface|surface-alt|text|muted|border|control-border|success|accent|accent-bg|on-accent|focus|error|warning|warning-bg|code|code-bg|input|user-message)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g))
   assert.fail(`${path} redefines palette token --${match[1]} = ${match[2]}; color tokens live only in appearance.css`);
 }
});

test('no solid theme-breaking color literals in component styles',()=>{
 const re=/(background(?:-color)?|(?<![-\w])color|border(?:-color)?)\s*:\s*(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|white|black)\b/g;
 for(const path of sources(join(portal,'app/src'))){
  const rel=path.slice(portal.length+1);
  if(ALLOW_RAW_COLORS.has(rel)||path===appearancePath)continue;
  const css=readFileSync(path,'utf8');
  for(const match of css.matchAll(re))
   assert.fail(`${rel} hardcodes ${match[0]} — use var(--surface)/var(--text)/var(--border) so the theme cascades`);
 }
});

test('theme-color meta values match the palette background',()=>{
 for(const file of ['static/appearance.js','src/lib/shell/AppearanceControls.svelte'])
  assert.ok(readFileSync(join(portal,'app',file),'utf8').includes('#0c1119'),`${file} must carry the dark background token`);
 assert.ok(readFileSync(join(portal,'app/src/app.html'),'utf8').includes('content="#f5f7fa"'),'app.html default theme-color must match the light background');
});
