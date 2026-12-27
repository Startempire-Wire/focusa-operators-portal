import {createPublicKey,verify} from 'node:crypto';
import http from 'node:http';

export class AccessIdentity {
 #keys=new Map(); #validUntil=0; #pending=null; #last=0;
 constructor({issuer,aud,users},loadKeys=null) {
  if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!/^[0-9a-f]{64}$/.test(aud)||!Object.keys(users).length)throw Error('Invalid access binding');
  this.issuer=issuer;this.aud=aud;this.users=new Map(Object.entries(users));
  this.load=loadKeys??(async()=>{
   const result=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(5000)});
   if(!result.ok)throw Error('Identity service unavailable');
   return (await result.json()).keys;
  });
 }
 async refresh(){
  if(this.#pending)return this.#pending;
  if(Date.now()-this.#last<30000)return;
  this.#last=Date.now();
  this.#pending=(async()=>{
   const keys=await this.load();
   const verified=new Map(keys.filter(k=>k.kty==='RSA'&&k.kid&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig')).map(k=>[k.kid,createPublicKey({key:k,format:'jwk'})]));
   if(!verified.size)throw Error('No verification key');
   this.#keys=verified;this.#validUntil=Date.now()+300000;
  })();
  try{await this.#pending;}finally{this.#pending=null;}
 }
 async resolve(assertion) {
  if(typeof assertion!=='string'||assertion.length>12000||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(assertion))return null;
  const [head,body,sig]=assertion.split('.');
  const decode=x=>JSON.parse(Buffer.from(x,'base64url'));
  try{
   const h=decode(head);
   if(h.alg!=='RS256'||typeof h.kid!=='string'||h.crit)return null;
   if(!this.#keys.has(h.kid)||Date.now()>=this.#validUntil)await this.refresh();
   const key=this.#keys.get(h.kid);
   if(!key||Date.now()>=this.#validUntil||!verify('RSA-SHA256',Buffer.from(head+'.'+body),key,Buffer.from(sig,'base64url')))return null;
   const data=decode(body),now=Math.floor(Date.now()/1000);
   if(data.iss!==this.issuer||!Array.isArray(data.aud)||!data.aud.includes(this.aud)||data.type!=='app'||!data.sub||
      !Number.isInteger(data.exp)||data.exp<=now||!Number.isInteger(data.iat)||data.iat>now+30||
      (data.nbf!==undefined&&(!Number.isInteger(data.nbf)||data.nbf>now))||typeof data.email!=='string')return null;
   return this.users.get(data.email.toLowerCase())??null;
  }catch{return null;}
 }
}

export function gateway({manifest,port,auth},core,identity=new AccessIdentity(auth),replica=0) {
 const host=manifest.hostname,origin='https://'+host;
 const actors=new Set([...manifest.access.ownerActors,...manifest.access.viewerActors]);
 const server=http.createServer({maxHeaderSize:32768},async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");
  const stop=code=>{if(!res.headersSent)res.writeHead(code);res.end();};
  if(req.url==='/_health'&&req.method==='GET'&&req.headers.host==='127.0.0.1:'+port){
   res.setHeader('X-Replica',String(replica));return stop(204);
  }
  if(req.headers.host!==host||!req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))return stop(403);
  const actor=await identity.resolve(req.headers['cf-access-jwt-assertion']);
  if(!actor||!actors.has(actor))return stop(403);
  let url;try{url=new URL(req.url,origin);}catch{return stop(400);}
  // Never expose the internal health document, process identity or control routes.
  if(req.method==='GET'&&req.url==='/api/core/health')url.pathname='/api/chat/office-status';
  if(url.origin!==origin||url.pathname.startsWith('/api/core')||url.pathname==='/_health')return stop(404);
  if(req.method==='POST'){
   if(req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return stop(403);
   if(!['/api/chat/widget-board','/api/chat/portal-settings','/api/chat/notifications'].includes(url.pathname))return stop(405);
   if(!/^[0-9]+$/.test(req.headers['content-length']||'')||Number(req.headers['content-length'])>1024*1024)return stop(413);
  }else if(!['GET','HEAD'].includes(req.method)||req.headers['transfer-encoding']||Number(req.headers['content-length']||0)>0)return stop(405);
  const headers={'x-portal-actor':actor,'x-portal-bridge-secret':core.key};
  // Fixed server-owned surface labels grant no network role; the core still
  // checks the installation's existing assigned administrator.
  if(['/api/chat/technical/network','/api/chat/technical/network-capabilities'].includes(url.pathname))headers['x-portal-surface']='technical';
  for(const k of ['content-type','content-length','origin','x-portal-expected-actor-scope','accept','last-event-id']){
   if(req.headers[k]!==undefined)headers[k]=req.headers[k];
  }
  let path=url.pathname;
  // Keep old Team bookmarks working without serving a second copy of the app.
  // Only authenticated reads reach this point. Use the canonical path for hydration.
  if(path==='/settings/team'||path==='/settings/team.html'){
   res.setHeader('Location','/team'+url.search);
   return stop(307);
  }
  if(/^\/(work|money|knowledge)\/[a-zA-Z0-9._:-]+$/.test(path))path='/index.html';
  const proxy=http.request({hostname:'127.0.0.1',port:core.port,method:req.method,path:path+url.search,headers},out=>{
   for(const k of ['content-type','content-length','vary','x-accel-buffering','retry-after'])if(out.headers[k])res.setHeader(k,out.headers[k]);
   res.writeHead(out.statusCode);out.on('error',()=>res.destroy());out.pipe(res);
  });
  proxy.setTimeout(70000,()=>proxy.destroy());
  proxy.on('error',()=>stop(502));res.on('close',()=>proxy.destroy());req.on('error',()=>proxy.destroy());req.pipe(proxy);
 });
 server.headersTimeout=10000;server.requestTimeout=30000;
 return server;
}
