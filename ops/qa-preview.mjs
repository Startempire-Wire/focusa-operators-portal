/** Boot a disposable synthetic preview of the built portal for authenticated
 * browser QA (UIAI) on a loopback address. No installation data, credentials
 * or customer records are involved; the fixture mirrors the isolated
 * source-browser regression server in tests/interface-browser.mjs.
 * Usage: node ops/qa-preview.mjs [port]  (default 8090, host 127.0.0.1) */
import http from 'node:http';
import {readFileSync,existsSync,statSync,mkdtempSync} from 'node:fs';
import {resolve,extname,sep,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {PortalChatServer} from '../portal/server/chat-server.mjs';

const root=process.env.PORTAL_BUILD_ROOT||fileURLToPath(new URL('../portal/app/build/',import.meta.url)).replace(/\/$/,'');
if(!existsSync(join(root,'today.html'))){console.error('Build the portable source first (npm --prefix portal/app run build).');process.exit(1);}
const port=Number(process.argv[2]||8090);
/* Synthetic fixture token, never a credential for an installation. */
const fixtureSecret='synthetic-qa-preview-only-not-a-real-credential';
const app=new PortalChatServer({dbPath:join(mkdtempSync(join(tmpdir(),'qa-preview-')),'fixture.sqlite'),origin:'https://preview.example.test',agentId:'preview',sharedOwner:'preview-owner',bridgeSecret:fixtureSecret,gatewayToken:fixtureSecret,gatewayUrl:'http://127.0.0.1:1',portalCoreConfig:{installationId:'preview-office',owners:['preview-owner'],readers:[]},portalSettings:{installationId:'preview-office',owners:['preview-owner'],readers:[],defaults:{businessName:'Example Office',portalName:'Example Office',assistantName:'Office Partner',tagline:'Your executive assistant',logo:'/icons/office.svg',locale:'en-US',timeZone:'America/Los_Angeles',accentColor:'#09654f',links:[]}},teamActors:['preview-owner'],fetchImpl:async()=>({ok:false})});
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end('QA preview is read-only');}
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(path.startsWith('/api/')){req.headers['x-portal-bridge-secret']=fixtureSecret;req.headers['x-portal-actor']='preview-owner';req.headers['x-portal-surface']=path.startsWith('/api/chat/technical/')||path.startsWith('/api/chat/team/')?'technical':'office';return app.server.emit('request',req,res);}
 let clean;try{clean=decodeURIComponent(path);}catch{res.writeHead(400);return res.end();}
 const query=new URL(req.url,'http://127.0.0.1').searchParams;
 const file=resolve(root,'.'+clean);
 if(!file.startsWith(root+sep)&&file!==root){res.writeHead(403);return res.end();}
 const target=existsSync(file)&&statSync(file).isFile()?file:existsSync(file+'.html')?file+'.html':join(root,'index.html');
 res.writeHead(200,{'content-type':types[extname(target)]??'application/octet-stream'});
 if(req.method==='HEAD')return res.end();
 let body=readFileSync(target);
 if(query.get('theme')==='dark'||query.get('theme')==='light'||query.get('density')){
  if(!extname(target)||extname(target)==='.html'||target.endsWith('.html')){
   const theme=query.get('theme'),density=query.get('density');
   const boot=`<script>(()=>{try{${theme?`localStorage.setItem('sl-theme','${theme}');`:''}${density?`localStorage.setItem('sl-density','${density}');`:''}}catch{}})();</script>`;
   body=Buffer.from(String(body).replace(/<head([^>]*)>/i,`<head$1>${boot}`));
  }
 }
 res.end(body);
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
console.log('QA preview ready on http://127.0.0.1:'+port+' (synthetic Example Office fixture, read-only)');
process.on('SIGINT',()=>{server.close(()=>process.exit(0));});
