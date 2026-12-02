import assert from 'node:assert/strict';
import { withHostedBrowser } from './hosted-browser.mjs';
await withHostedBrowser(async ({send,ev,wait,go,reload,settle,errors})=>{
 const choose=async label=>{await ev(`Array.from(document.querySelectorAll('.appearance-controls button')).find(b=>b.textContent.trim()===${JSON.stringify(label)}).click()`);await settle();};
 const size=async width=>{await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<768});await settle();};
 let cases=0;
 for(const route of ['today','talk','actions','work','activity','settings','strategy']){
  await go(route);
  await wait(route==='strategy'?"!!document.querySelector('.markdown-body')":route==='talk'?"!!document.querySelector('#live-message')":"document.querySelector('.system-view .refresh')?.textContent.includes('Checked ')");
  for(const width of [375,768,1024,1440,540,900,1200]){
   await size(width);
   for(const theme of ['Light','Dark'])for(const density of ['Compact','Spaced']){
    await choose(theme);await choose(density);
    const result=await ev(`(()=>{const root=document.documentElement;const visible=e=>!!e.getClientRects().length;const controls=[...document.querySelectorAll('button,select,input:not([type=checkbox]),summary,nav a')].filter(visible);return {theme:root.dataset.theme,density:root.dataset.density,overflow:root.scrollWidth>innerWidth,smallTargets:controls.filter(e=>e.getBoundingClientRect().height<43.9).map(e=>e.tagName),smallFields:[...document.querySelectorAll('input:not([type=checkbox]),select,textarea')].filter(visible).some(e=>parseFloat(getComputedStyle(e).fontSize)<16),background:getComputedStyle(document.body).backgroundColor};})()`);
    assert.equal(result.theme,theme.toLowerCase());assert.equal(result.density,density.toLowerCase());
    assert(!result.overflow,`${route} ${width} ${theme} ${density}: overflow`);
    assert.deepEqual(result.smallTargets,[],`${route} ${width}: touch targets`);assert(!result.smallFields,'Phone fields must avoid automatic text zoom');
    assert.equal(result.background,theme==='Dark'?'rgb(9, 15, 24)':'rgb(244, 247, 250)');cases++;
   }
  }
  console.log('PASS appearance matrix:',route);
 }
 await size(375);
 for(const route of ['today','strategy']){await go(route);await wait(route==='today'?"!!document.querySelector('.panel')":"!!document.querySelector('.markdown-body')");await ev("document.documentElement.style.fontSize='32px'");await settle();assert(await ev('document.documentElement.scrollWidth<=innerWidth'),route+' enlarged text overflow');await ev("document.documentElement.style.removeProperty('font-size')");}
 await go('today');await wait("!!document.querySelector('.panel')");
 await choose('Spaced');const spaced=await ev("parseFloat(getComputedStyle(document.querySelector('.panel')).paddingTop)");
 await choose('Compact');const compact=await ev("parseFloat(getComputedStyle(document.querySelector('.panel')).paddingTop)");assert(compact<spaced);
 await choose('Dark');await reload();await wait("document.readyState==='complete' && document.querySelector('.appearance-controls button[aria-pressed=true]')?.textContent==='Dark'");
 assert.equal(await ev('document.documentElement.dataset.density'),'compact');
 await ev("document.querySelector('.menu-toggle').click()");await settle();assert(await ev("document.querySelector('.menu-toggle').getAttribute('aria-expanded')==='true' && getComputedStyle(document.querySelector('#main-navigation')).display==='grid'"));
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape'});await settle();assert(await ev("document.querySelector('.menu-toggle').getAttribute('aria-expanded')==='false' && document.activeElement===document.querySelector('.menu-toggle')"));
 await ev("Array.from(document.querySelectorAll('.appearance-controls button')).find(b=>b.textContent==='Light').focus()");await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await settle();assert.equal(await ev('document.documentElement.dataset.theme'),'light');
 await ev("localStorage.removeItem('sl-theme');localStorage.removeItem('sl-density')");await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});await reload();await wait("document.readyState==='complete' && document.documentElement.dataset.theme==='dark'");
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});await wait("document.documentElement.dataset.theme==='light'");
 const blocked=await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage unavailable','SecurityError')}})"});
 await reload();await choose('Dark');await choose('Compact');assert.equal(await ev('document.documentElement.dataset.theme'),'dark');assert.equal(await ev('document.documentElement.dataset.density'),'compact');await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:blocked.identifier});
 assert.deepEqual(errors,[]);console.log(`PASS ${cases} route/width/theme/density combinations; persistence, OS defaults, keyboard, 44px targets, 16px fields, mobile menu, fluid intermediate widths and zero runtime errors. Read-only; no records/model calls created.`);
});
