import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {AccessIdentityVerifier,PortalEdgeProxy} from '../deployment/access-edge.mjs';
const issuer='https://sample-office.cloudflareaccess.com',audience='sample-portal-audience',now=1800000000000;
const principals=[{kind:'email',subject:'operator@example.test',actor:'operator',technical:true,team:true},
  {kind:'email',subject:'owner@example.test',actor:'owner',technical:false,team:false},
  {kind:'service',subject:'sample-service.access',actor:'owner-service',technical:false,team:true}];
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'fixture-key'};
const encode=value=>Buffer.from(typeof value==='string'?value:JSON.stringify(value)).toString('base64url');
async function token(patch={},header={}){const parts=[encode({alg:'RS256',kid:jwk.kid,...header}),encode({iss:issuer,aud:audience,type:'app',sub:'fixture-subject',email:'owner@example.test',exp:now/1000+60,...patch})];return parts.join('.')+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(parts.join('.')))).toString('base64url');}
const request=async(path,claims={},extra={})=>new Request('https://office.example.test'+path,{...extra,headers:{'cf-access-jwt-assertion':await token(claims),...extra.headers}});
function verifier(options={}){return new AccessIdentityVerifier({issuer,audience,principals,now:()=>now,fetchImpl:async()=>Response.json({keys:[jwk]}),...options});}
function proxy(options={}){return new PortalEdgeProxy({publicOrigin:'https://office.example.test',origin:'https://origin.example.test',originPrefix:'/private_portal',originSecret:'fixture-only-secret-'.repeat(3),technicalAssetPaths:['/assets/technical.js'],verifier:verifier(),...options});}

test('Access signature, issuer, audience, time and explicit identity are checked; service never inherits a human role',async()=>{
  let calls=0;const v=verifier({fetchImpl:async()=>{calls++;return Response.json({keys:[jwk]});}});
  assert.deepEqual(await v.verify(await request('/today')),{actor:'owner',technical:false,team:false});
  assert.deepEqual(await v.verify(await request('/today',{email:'operator@example.test'})),{actor:'operator',technical:true,team:true});
  assert.equal(calls,1,'public keys are cached, not authenticated identities');
  assert.deepEqual(await v.verify(await request('/today',{common_name:'sample-service.access',email:'operator@example.test'})),{actor:'owner-service',technical:false,team:true});
  for(const claims of [{iss:'https://foreign.cloudflareaccess.com'},{aud:'foreign'},{exp:now/1000},{nbf:now/1000+1},{iat:now/1000+61},{type:'other'},{email:'unassigned@example.test'},{common_name:'foreign',email:'operator@example.test'}]) assert.equal(await v.verify(await request('/today',claims)),null);
  const invalid=await token({}, {alg:'none'});assert.equal(await v.verify(new Request('https://office.example.test',{headers:{'cf-access-jwt-assertion':invalid}})),null);
  const valid=await token(),bad=valid.split('.');bad[1]=encode({iss:issuer,aud:audience,type:'app',sub:'x',email:'operator@example.test',exp:now/1000+60});
  assert.equal(await v.verify(new Request('https://office.example.test',{headers:{'cf-access-jwt-assertion':bad.join('.')}})),null);
});

test('key-fetch bound, failed transport and separate installation trust fail closed',async()=>{
  assert.equal(await verifier({fetchImpl:async()=>new Response('x'.repeat(131073))}).verify(await request('/')),null);
  assert.equal(await verifier({fetchImpl:async()=>{throw Error('unavailable');}}).verify(await request('/')),null);
  assert.equal(await verifier({audience:'different-office'}).verify(await request('/')),null);
  assert.throws(()=>verifier({principals:[principals[0],principals[0]]}));
  assert.throws(()=>verifier({issuer:'https://unknown.example.test'}));
  assert.equal((await worker.fetch(new Request('https://office.example.test'),{})).status,503);
});

test('edge rebuilds actor/secret/surface headers; browser credentials and spoofed authority are never forwarded',async()=>{
  let seen;const p=proxy({fetchImpl:async(url,options)=>{seen={url:String(url),options};return new Response('event: office-changed\n\n',{headers:{'content-type':'text/event-stream'}});}});
  const response=await p.fetch(await request('/api/chat/portal-events',{},{headers:{'x-portal-actor':'operator','x-portal-surface':'technical','x-portal-origin-auth':'spoofed','x-portal-bridge-secret':'spoofed',authorization:'Bearer fixture',cookie:'fixture=private','last-event-id':'cursor'}}));
  assert.equal(response.status,200);assert.equal(await response.text(),'event: office-changed\n\n');assert.equal(seen.url,'https://origin.example.test/private_portal/api/chat/portal-events');
  assert.equal(seen.options.headers.get('x-portal-actor'),'owner');assert.equal(seen.options.headers.get('x-portal-surface'),'office');
  assert.equal(seen.options.headers.get('x-portal-origin-auth'),'fixture-only-secret-'.repeat(3));
  for(const name of ['authorization','cookie','cf-access-jwt-assertion','x-portal-bridge-secret'])assert.equal(seen.options.headers.get(name),null);
  assert.equal(seen.options.headers.get('last-event-id'),'cursor');assert.equal(seen.options.redirect,'manual');
  assert.equal(response.headers.get('cache-control'),'private, no-store, no-transform');
});

test('technical routes and retained technical chunks stay private; exact write routes and same-origin intent are retained',async()=>{
  let calls=0;const p=proxy({fetchImpl:async()=>{calls++;return Response.json({ok:true});}});
  for(const path of ['/team','/team.html','/team/history','/api/chat/technical/network','/api/chat/team/sessions','/assets/technical.js'])assert.equal((await p.fetch(await request(path))).status,404,path);
  assert.equal(calls,0);assert.equal((await p.fetch(await request('/team',{email:'operator@example.test'}))).status,200);
  assert.equal((await p.fetch(await request('/api/chat/team/sessions',{common_name:'sample-service.access'}))).status,200);
  assert.equal((await p.fetch(await request('/team',{common_name:'sample-service.access'}))).status,404);
  for(const path of ['/api/chat/calendar/settings','/api/chat/calendar/share','/api/chat/notifications','/api/chat/portal-settings','/api/chat/workforce']){
    assert.equal((await p.fetch(await request(path,{}, {method:'POST',body:'{}',headers:{origin:'https://office.example.test'}}))).status,200);
    assert.equal((await p.fetch(await request(path,{}, {method:'POST',body:'{}',headers:{origin:'https://foreign.example.test'}}))).status,403);
  }
  for(const path of ['/api/core/shutdown','/api/unregistered'])assert.equal((await p.fetch(await request(path,{}, {method:'POST',body:'{}'}))).status,405);
  for(const path of ['/team%2fhistory','//team','/a%5cb'])assert.equal((await p.fetch(await request(path))).status,404);
});

test('manifest routing, HEAD, upstream failures and missing custody never imply a deployment',async()=>{
  const paths=[];const p=proxy({fetchImpl:async(url,options)=>{paths.push({url:String(url),method:options.method});return Response.json({name:'Configured office'});}});
  const manifest=await p.fetch(await request('/manifest.webmanifest'));assert.equal(manifest.headers.get('content-type'),'application/manifest+json; charset=utf-8');assert(paths[0].url.endsWith('/api/chat/portal-manifest'));
  assert.equal((await p.fetch(await request('/today',{}, {method:'HEAD'}))).status,200);assert.equal(paths[1].method,'HEAD');
  assert.equal((await proxy({fetchImpl:async()=>{throw Error('private-error');}}).fetch(await request('/today'))).status,502);
  assert.throws(()=>proxy({originSecret:''}));assert.throws(()=>proxy({technicalAssetPaths:['/../private']}));
});
