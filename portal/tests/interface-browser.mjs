/** Disposable, synthetic source-browser regression. Not UIAI or installation acceptance.
 * Explicit cloud browser inputs only; no enrollment, provider calls or business writes. */
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFileSync,existsSync,statSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve,extname,sep,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {PortalChatServer} from '../server/chat-server.mjs';
const modulePath=process.env.PORTAL_PLAYWRIGHT_MODULE;
if(!modulePath)throw Error('Set PORTAL_PLAYWRIGHT_MODULE to the explicitly selected, approved cloud Playwright module. This check never silently skips or installs a browser.');
const {chromium}=await import(pathToFileURL(resolve(modulePath)).href);
const dir=process.env.PORTAL_BROWSER_OUTPUT_DIR?resolve(process.env.PORTAL_BROWSER_OUTPUT_DIR):mkdtempSync(join(tmpdir(),'portal-interface-proof-'));
const root=fileURLToPath(new URL('../app/build/',import.meta.url)).replace(/\/$/,'');
if(!existsSync(join(root,'today.html')))throw Error('Build the portable source before browser verification.');
// This is a synthetic fixture token, never a credential for an installation.
const fixtureSecret='synthetic-source-preview-only-not-a-real-credential';
const app=new PortalChatServer({dbPath:join(dir,'fixture.sqlite'),origin:'https://preview.example.test',agentId:'preview',sharedOwner:'preview-owner',bridgeSecret:fixtureSecret,gatewayToken:fixtureSecret,gatewayUrl:'http://127.0.0.1:1',portalCoreConfig:{installationId:'preview-office',owners:['preview-owner'],readers:[]},portalSettings:{installationId:'preview-office',owners:['preview-owner'],readers:[],defaults:{businessName:'Example Office',portalName:'Example Office',assistantName:'Office Partner',tagline:'Your executive assistant',logo:'/icons/office.svg',locale:'en-US',timeZone:'America/Los_Angeles',accentColor:'#09654f',links:[]}},teamActors:['preview-owner'],fetchImpl:async()=>({ok:false})});
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end('Synthetic fixture refuses business writes');}
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(path.startsWith('/api/')){req.headers['x-portal-bridge-secret']=fixtureSecret;req.headers['x-portal-actor']='preview-owner';req.headers['x-portal-surface']=path.startsWith('/api/chat/technical/')||path.startsWith('/api/chat/team/')?'technical':'office';return app.server.emit('request',req,res);}
 let clean;try{clean=decodeURIComponent(path);}catch{res.writeHead(400);return res.end();}
 const file=resolve(root,'.'+clean);if(!file.startsWith(root+sep)&&file!==root){res.writeHead(403);return res.end();}
 const target=existsSync(file)&&statSync(file).isFile()?file:existsSync(file+'.html')?file+'.html':join(root,'index.html');
 res.writeHead(200,{'content-type':types[extname(target)]??'application/octet-stream','cache-control':'no-store'});res.end(readFileSync(target));
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const base='http://127.0.0.1:'+server.address().port;let browser,fatal;const observations=[],shots=[];
try{
 browser=await chromium.launch({headless:true,...process.env.PORTAL_CHROMIUM_EXECUTABLE?{executablePath:process.env.PORTAL_CHROMIUM_EXECUTABLE}:{}});
 for(const [width,height]of [[365,812],[390,844],[768,1024],[1440,1000]])for(const theme of ['light','dark'])for(const density of ['spaced','compact']){
  const context=await browser.newContext({viewport:{width,height},colorScheme:'light',serviceWorkers:'block'});await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/settings?section=personal',{waitUntil:'domcontentloaded'});await page.locator('.preferences .appearance-controls').waitFor();const appearance=page.locator('.preferences .appearance-controls');await appearance.getByRole('button',{name:theme==='dark'?'Dark':'Light',exact:true}).click();await appearance.getByRole('button',{name:density==='compact'?'Compact':'Spacious',exact:true}).click();
  for(const [path,name]of [['/today','overview'],['/today?view=desk&section=workforce','workforce'],['/settings','settings'],['/settings?section=personal','personal'],['/settings?section=connections','connections'],['/team/history','technical']]){
   const observed={path,width,height,theme,density,engine:'isolated-cloud-chromium',passed:false};
   try{
    await page.goto(base+path,{waitUntil:'domcontentloaded'});await page.waitForTimeout(250);if(name==='settings')await page.locator('.identity-editor summary').waitFor({timeout:10000});
    const v=await page.evaluate(()=>({path:location.pathname+location.search,title:document.title,theme:document.documentElement.dataset.theme,density:document.documentElement.dataset.density,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,headerHeight:document.querySelector('.portal-chrome')?.getBoundingClientRect().height,bodyFont:getComputedStyle(document.body).fontFamily,main:!!document.querySelector('main'),hasWelcome:!!document.querySelector('.workspace-welcome'),healthyLiveNoteHeight:document.querySelector('.live-note[data-connection-warning="false"]')?.getBoundingClientRect().height,dock:getComputedStyle(document.querySelector('.mobile-dock')??document.body).display,navCount:document.querySelectorAll('.mobile-dock a,.mobile-dock button').length}));observed.metrics=v;assert.equal(v.path,path);assert.equal(v.theme,theme);assert.equal(v.density,density);assert(v.main);assert(v.scrollWidth<=width+1,'Global horizontal overflow');assert.equal(errors.length,0,'Browser runtime error');assert(v.bodyFont.includes('Office Color Emoji'));
    if(name!=='technical'&&width<1024){assert(v.headerHeight<=70,'Phone/tablet header should be one compact row');assert.equal(v.navCount,5);assert.equal(await page.getByRole('button',{name:'More sections',exact:true}).isVisible(),true);}
    if(name==='technical'){assert.equal(await page.getByRole('navigation',{name:'Engineering workspace',exact:true}).isVisible(),true);assert.equal(await page.locator('.mobile-dock').count(),0);}
    if(name==='settings'){assert.equal(await page.getByRole('tab',{name:'Business',exact:true}).getAttribute('aria-selected'),'true');await page.locator('.identity-editor summary').click();assert.equal(await page.getByLabel('Business name',{exact:true}).isVisible(),true);await page.locator('.identity-editor summary').click();observed.form='Identity fields open and close without submitting or changing settings';}
    if(name==='personal')assert.equal(await page.getByRole('tab',{name:'Your screen',exact:true}).getAttribute('aria-selected'),'true');
    if(name==='connections')assert.equal(await page.getByRole('tab',{name:'Connections',exact:true}).getAttribute('aria-selected'),'true');
    if((width===390||width===1440)&&theme==='light'&&density==='spaced'&&['overview','settings','workforce'].includes(name)){const file=`corrected-${width}-${name}.jpg`;await page.screenshot({path:dir+'/'+file,type:'jpeg',quality:85,animations:'disabled'});shots.push({file,path,width,theme,density});}
    if(name==='overview'&&width<1024){const more=page.getByRole('button',{name:'More sections',exact:true});await more.click();const dialog=page.getByRole('dialog');await dialog.waitFor();await page.waitForTimeout(220);assert.equal(await dialog.getByRole('link',{name:/Settings/}).isVisible(),true);assert.equal(await dialog.getByRole('link',{name:/Bills & payments/}).isVisible(),true);if(width===390&&theme==='light'&&density==='spaced'){await page.screenshot({path:dir+'/corrected-390-more.jpg',type:'jpeg',quality:85,animations:'disabled'});shots.push({file:'corrected-390-more.jpg',path,width,theme,density});}await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await more.evaluate(e=>document.activeElement===e),true,'Escape must restore focus to More');observed.interaction='More opens all configured sections, Escape closes it and restores trigger focus';}
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await page.waitForTimeout(50);observed.bottom=await page.evaluate(()=>({atBottom:Math.ceil(scrollY+innerHeight)>=document.documentElement.scrollHeight-1,dockBottom:document.querySelector('.mobile-dock')?.getBoundingClientRect().bottom,viewport:innerHeight}));assert(observed.bottom.atBottom);if(width<1024&&name!=='technical')assert(Math.abs(observed.bottom.dockBottom-height)<=1,'Dock must stay at viewport bottom after full natural scroll');await page.evaluate(()=>window.scrollTo(0,0));observed.passed=true;
   }catch(e){observed.error=e.message;observed.runtimeErrors=[...errors];}observations.push(observed);
  }await context.close();
 }
}catch(error){fatal=error.stack;}finally{
 await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await app.close();
 const report={schema:'portable-interface-browser.v1',primaryUiaiAcceptance:false,scope:'Synthetic source preview only; not installation, provider, primary UIAI or Engineer acceptance.',checks:observations.length,passed:observations.filter(row=>row.passed).length,failed:observations.filter(row=>!row.passed),shots,observations,fatal};
 writeFileSync(join(dir,'interface-browser.json'),JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify({checks:report.checks,passed:report.passed,failed:report.failed,fatal,output:dir}));if(fatal||report.failed.length)process.exitCode=2;
}
