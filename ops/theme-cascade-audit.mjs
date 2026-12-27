/** Theme cascade audit: load every route in light and dark, then report
 * which visible styled elements did not respond to the theme switch.
 * Uses the same approved cloud Chromium module as tests/interface-browser.mjs
 * (PORTAL_PLAYWRIGHT_MODULE, optional PORTAL_CHROMIUM_EXECUTABLE).
 * Usage: node ops/theme-cascade-audit.mjs <preview-origin> <out-dir> */
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';

const origin=process.argv[2]||'http://127.0.0.1:8377';
const outDir=process.argv[3]||'/tmp/theme-audit';
const modulePath=process.env.PORTAL_PLAYWRIGHT_MODULE;
if(!modulePath)throw Error('Set PORTAL_PLAYWRIGHT_MODULE to the approved cloud Playwright module.');
let playwrightEntry=resolve(modulePath);
try{await stat(playwrightEntry).catch(()=>{});}catch{}
const {statSync:statEntry}=await import('node:fs');
if(statEntry(playwrightEntry).isDirectory())playwrightEntry=resolve(playwrightEntry,existsSync(resolve(playwrightEntry,'index.mjs'))?'index.mjs':'index.js');
const {chromium}=await import(pathToFileURL(playwrightEntry).href);
const routes=[['/today','today'],['/today?view=desk&section=workforce','workforce'],['/settings','settings'],['/team/history','team'],['/calendar','calendar']];
const widths=[320,390,768,1024,1440];
mkdirSync(outDir,{recursive:true});
const browser=await chromium.launch({headless:true,...process.env.PORTAL_CHROMIUM_EXECUTABLE?{executablePath:process.env.PORTAL_CHROMIUM_EXECUTABLE}:{}});

/** Elements whose identical light/dark colors are intentional design, not cascade gaps. */
const invariantAllow=/file-mark|swatch|overlay|backdrop|screen|hero/;

async function auditPage(page){
 return page.evaluate(()=>{
  const visible=[];const seen=new Set();
  for(const el of document.querySelectorAll('body *')){
   const r=el.getBoundingClientRect();
   if(r.width<8||r.height<8)continue;
   const cs=getComputedStyle(el);
   if(cs.visibility==='hidden'||cs.display==='none'||Number(cs.opacity)<.05)continue;
   const key=el.tagName+'.'+(el.className&&typeof el.className==='string'?el.className:'')+'|'+Math.round(r.top/40);
   if(seen.has(key))continue;seen.add(key);
   const bg=cs.backgroundColor,fg=cs.color,bd=cs.borderTopColor;
   if(bg==='rgba(0, 0, 0, 0)'&&bd===fg&&fg==='rgb(0, 0, 0)')continue;
   visible.push({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,80):'',
    bg,fg,bd,area:Math.round(r.width*r.height),text:(el.textContent||'').trim().slice(0,60)});
   if(visible.length>=400)break;
  }
  return visible;
 });
}

const report=[];
for(const [route,name] of routes){
 for(const width of widths){
  const perTheme={};
  for(const theme of ['light','dark']){
   const context=await browser.newContext({viewport:{width,height:900},colorScheme:'light',serviceWorkers:'block'});
   const page=await context.newPage();
   await page.goto(origin+route+'?theme='+theme,{waitUntil:'domcontentloaded'});
   await page.waitForTimeout(400);
   if(theme==='dark')await page.evaluate(()=>document.documentElement.dataset.theme='dark');
   await page.waitForTimeout(250);
   perTheme[theme]=await auditPage(page);
   await page.screenshot({path:resolve(outDir,`${name}-${theme}-${width}.jpg`),type:'jpeg',quality:70});
   await context.close();
  }
  const light=new Map(perTheme.light.map(e=>[e.tag+'|'+e.cls,e])),dark=new Map(perTheme.dark.map(e=>[e.tag+'|'+e.cls,e]));
  const unresponsive=[];
  for(const [key,le] of light){
   const de=dark.get(key);if(!de)continue;
   if(invariantAllow.test(le.cls))continue;
   const bgSame=le.bg===de.bg,fgSame=le.fg===de.fg;
   if(bgSame&&fgSame&&le.bg!=='rgba(0, 0, 0, 0)'&&le.area>3600)
    unresponsive.push({key,area:le.area,bg:le.bg,fg:le.fg,text:le.text});
  }
  const rootBg=await (async()=>({}))();
  report.push({route:name,width,elementsLight:perTheme.light.length,elementsDark:perTheme.dark.length,unresponsiveCount:unresponsive.length,unresponsive:unresponsive.slice(0,25)});
  console.log(`${name} @${width}: light=${perTheme.light.length} dark=${perTheme.dark.length} unresponsive=${unresponsive.length}`);
 }
}
writeFileSync(resolve(outDir,'report.json'),JSON.stringify(report,null,2));
console.log('report →',resolve(outDir,'report.json'));
await browser.close();
