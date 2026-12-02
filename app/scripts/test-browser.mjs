// Local-only integration smoke. Requires installed Chrome; no downloaded browser or dependencies.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join, extname } from 'node:path';
import { tmpdir } from 'node:os';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const build = resolve('build');
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
assert.ok(existsSync(chrome), 'Set CHROME_PATH to installed stable Chrome');
const profile = mkdtempSync(join(tmpdir(), 'simplylucy-integration-'));
const server = createServer((req, res) => {
 try {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = resolve(build, '.' + path);
  if (!file.startsWith(build + '/') && !file.startsWith(build + '\\')) { res.writeHead(403).end(); return; }
  if (!extname(file)) file += '.html';
  if (!existsSync(file)) { res.writeHead(404).end(); return; }
  const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json' };
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
 } catch { res.writeHead(500).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const child = spawn(chrome, ['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'], { stdio:'ignore' });
let socket;
const results=[];
try {
 const portFile=join(profile,'DevToolsActivePort');
 for(let i=0;i<100&&!existsSync(portFile);i++) await sleep(100);
 assert.ok(existsSync(portFile),'DevTools started');
 const port=readFileSync(portFile,'utf8').split('\n')[0];
 const pages=await fetch(`http://127.0.0.1:${port}/json`).then(r=>r.json());
 socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});
 let seq=0;const pending=new Map();const exceptions=[];
 socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.text);};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(new Error(`Timeout ${method}`));},15000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.text);return r.result.value;};
 const wait=async expression=>{for(let i=0;i<100;i++){if(await ev(expression))return;await sleep(100);}throw new Error(`Not satisfied: ${expression}`);};
 const go=async(path,selector)=>{await cdp('Page.navigate',{url:base+path});await wait(`document.readyState==='complete' && !!document.querySelector(${JSON.stringify(selector)})`);await sleep(500);};
 const input=async(selector,value,event='input')=>{await ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event(${JSON.stringify(event)},{bubbles:true}));return true;})()`);await sleep(150);};
 const check=async(name,expression)=>{assert.ok(await ev(expression),name);results.push(name);};
 await cdp('Runtime.enable');await cdp('Page.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await go('/today','#briefing-title');
 await check('Today synthetic safety label',`document.querySelector('.synthetic-banner').textContent.includes('suggestions are not approvals')`);
 await check('Today three proposed outcomes',`document.querySelectorAll('.outcome-card').length===3`);
 await check('Today ready and blocked sections',`!!document.querySelector('#ready-title') && !!document.querySelector('#blocked-title')`);
 await cdp('Page.bringToFront');
 await ev(`document.querySelector('.assignment summary').focus()`);
 await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,text:' '});
 await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});await sleep(300);
 await check('Today keyboard opens assignment packet',`document.querySelector('.assignment').open && document.querySelector('.packet').textContent.includes('Authority')`);
 await go('/strategy','input[type="search"]');
 await check('strategy default title and single H1',`document.querySelectorAll('h1').length===1 && document.querySelector('.markdown-body').textContent.includes('Chief of Staff')`);
 await input('input[type="search"]','ecommerce');
 await check('strategy local search filters',`document.querySelectorAll('.catalog>a').length>0 && document.querySelectorAll('.catalog>a').length<21`);
 await input('input[type="search"]','');await input('.filters select','security','change');
 await check('strategy category filters',`document.querySelectorAll('.catalog>a').length===1 && document.querySelector('.catalog').textContent.includes('Auth')`);
 await go('/strategy?doc=not-allowlisted','.not-found');
 await check('unknown slug rejected',`document.body.textContent.includes('not in the reviewed allowlist')`);
 await go('/talk','#transcript-draft');
 const original=await ev(`document.querySelector('#transcript-draft').value`);
 await input('#transcript-draft','Synthetic revised command');
 await check('talk edit state',`document.body.textContent.includes('Edited locally')`);
 await input('#transcript-draft','');await check('talk empty draft',`document.querySelector('#draft-state').textContent.includes('empty')`);
 await ev(`document.querySelector('.editor-footer button').click()`);await sleep(100);
 assert.equal(await ev(`document.querySelector('#transcript-draft').value`),original);results.push('talk reset restores baseline');
 await input('#transcript-draft','Synthetic retained draft');
 const sample=await ev(`document.querySelector('#transcript-sample').value`);
 await input('#transcript-sample','','change');await check('talk empty selection',`document.body.textContent.includes('No transcript to review')`);
 await input('#transcript-sample',sample,'change');await check('talk same-sample draft retention',`document.querySelector('#transcript-draft').value==='Synthetic retained draft'`);
 await go('/work','#work-search');
 await input('#work-search','zz-no-synthetic-match');await check('work search empty state',`document.body.textContent.includes('No sessions match')`);
 await ev(`document.querySelector('.empty button').click()`);await sleep(100);
 await check('work reset restores sessions',`!!document.querySelector('.sessions') && document.querySelector('#work-search').value===''`);
 await ev(`document.querySelectorAll('.filters button')[2].click()`);await sleep(100);
 await check('work attention filter state',`document.querySelectorAll('.filters button')[2].getAttribute('aria-pressed')==='true'`);
 await go('/talk','#transcript-draft');assert.equal(await ev(`document.querySelector('#transcript-draft').value`),original);results.push('talk route-leave discards draft');
 for(const route of ['/today','/strategy','/work','/talk']){
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await go(route,route==='/today'?'#briefing-title':route==='/strategy'?'.catalog-disclosure':route==='/talk'?'#transcript-draft':'#work-search');
  await check(`${route} mobile no horizontal overflow`,`document.documentElement.scrollWidth<=innerWidth`);
 }
 await check('strategy catalog exists without remote evidence',`!document.querySelector('iframe')`);
 assert.deepEqual(exceptions,[],'No browser runtime exceptions');
 console.log(JSON.stringify({status:'passed',checks:results,exceptions},null,2));
} finally {
 socket?.close();child.kill();server.closeAllConnections();await new Promise(r=>server.close(r));
 await sleep(500);try{rmSync(profile,{recursive:true,force:true});}catch{}
}
