// Run from app/ after npm run build. Uses installed Chrome, a fresh profile and loopback only.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join, extname, sep } from 'node:path';
import { tmpdir } from 'node:os';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const build = resolve('build');
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
assert.ok(existsSync(chrome), 'Set CHROME_PATH to installed Chrome');
const profile = mkdtempSync(join(tmpdir(), 'sl-talk-handoff-'));
const server = createServer((req, res) => {
  try {
    let file = resolve(build, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(build + sep)) return void res.writeHead(403).end();
    if (!extname(file)) file += '.html';
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.setHeader('Content-Type', ({ '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json' })[extname(file)] ?? 'application/octet-stream');
    res.end(readFileSync(file));
  } catch { res.writeHead(500).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const child = spawn(chrome, ['--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'], { stdio:'ignore' });
let socket;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i=0; i<100 && !existsSync(portFile); i++) await sleep(100);
  assert.ok(existsSync(portFile), 'Owned Chrome started');
  const port = readFileSync(portFile,'utf8').split('\n')[0];
  const pages = await fetch(`http://127.0.0.1:${port}/json`).then(r=>r.json());
  socket = new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});
  let seq=0; const pending=new Map(), exceptions=[], mutations=[];
  socket.onmessage=e=>{
    const m=JSON.parse(e.data);
    if (pending.has(m.id)) { const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result); }
    if (m.method==='Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.text);
    if (m.method==='Network.requestWillBeSent' && !['GET','HEAD'].includes(m.params.request.method)) mutations.push(m.params.request.method);
  };
  const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error(`Timeout ${method}`));},15000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
  const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
  const wait=async expression=>{for(let i=0;i<100;i++){if(await ev(expression))return;await sleep(100);}throw Error(`Not satisfied: ${expression}`);};
  const input=async(selector,value)=>{await ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await sleep(100);};
  const click=async text=>{await ev(`[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)}).click()`);await sleep(100);};
  const nav=async href=>{await ev(`document.querySelector('a[href="${href}"]').click()`);await wait(`location.pathname===${JSON.stringify(href)}`);await sleep(300);};
  await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:base+'/talk'});
  await wait("document.readyState==='complete' && !!document.querySelector('#text-command')");
  // Await observable hydration by retrying a harmless input, not a submission.
  for(let i=0;i<50;i++){await input('#text-command','Synthetic test');if(await ev("!document.querySelector('.command button').disabled"))break;await sleep(100);}
  await wait("!document.querySelector('.command button').disabled");
  await input('#text-command',' \n ');assert(await ev("document.querySelector('.command button').disabled"));
  const text='<img src=x onerror="window.bad=true"> Synthetic text request';
  await input('#text-command',text);await click('Create local text proposal');
  await wait("document.querySelector('.command [role=status]').textContent.includes('Added')");
  await click('Create local text proposal');assert(await ev("document.querySelector('.command [role=status]').textContent.includes('already')"));
  await input('#transcript-draft','Synthetic corrected transcript');await click('Create local transcript proposal');
  await wait("document.querySelector('.review footer [role=status]').textContent.includes('Added')");
  await nav('/actions');await wait("document.querySelectorAll('.local-proposal').length===2");
  assert.equal(await ev("document.querySelectorAll('.source-text')[1].textContent"),text);
  assert.equal(await ev("document.querySelectorAll('.local-proposal img').length"),0);
  assert.equal(await ev('window.bad===true'),false);
  assert.equal(await ev("document.querySelector('.source-text').textContent"),'Synthetic corrected transcript');
  assert(await ev("document.querySelector('.local-proposals').textContent.includes('no approval recorded')"));
  await ev("document.querySelector('.local-proposal summary').focus()");
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,text:' '});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  await wait("document.querySelector('.local-proposal details').open");
  await nav('/talk');assert.equal(await ev("document.querySelector('#text-command').value"),'');
  await nav('/actions');assert.equal(await ev("document.querySelectorAll('.local-proposal').length"),2);
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await ev('document.documentElement.scrollWidth<=innerWidth'));
  await click('Clear local proposals');assert.equal(await ev("document.querySelectorAll('.local-proposal').length"),0);
  await nav('/talk');assert(await ev('document.documentElement.scrollWidth<=innerWidth'));
  for(let i=0;i<21;i++){await input('#text-command',`Synthetic request ${i}`);await click('Create local text proposal');}
  assert(await ev("document.querySelector('.command [role=status]').textContent.includes('20 local proposals')"));
  await nav('/actions');assert.equal(await ev("document.querySelectorAll('.local-proposal').length"),20);
  await cdp('Page.reload');await wait("document.readyState==='complete' && !!document.querySelector('#local-proposals-title')");
  await wait("document.querySelector('#local-proposals-title').textContent.includes('(0)')");
  // SvelteKit may store navigation scroll/snapshot metadata; proposals/text must not be stored.
  assert.equal(await ev("[localStorage,sessionStorage].some(s=>Object.keys(s).some(k=>/Synthetic|local-demo-|corrected transcript/.test(s.getItem(k))))"),false);
  assert.deepEqual(exceptions,[]);assert.deepEqual(mutations,[]);
  console.log('PASS: text/transcript handoff, blank/duplicate/cap guards, escaped markup, source disclosure keyboard control, navigation retention, draft discard, clear, reload discard, mobile widths, no proposal content in browser storage or mutation requests.');
  await cdp('Browser.close');
} finally {
  socket?.close();child.kill();server.closeAllConnections();await new Promise(r=>server.close(r));
  await sleep(500);try{rmSync(profile,{recursive:true,force:true});}catch{}
}
