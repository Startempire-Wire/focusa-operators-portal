import test,{after} from'node:test';import assert from'node:assert/strict';import{createServer}from'vite';import{mkdtempSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{fileURLToPath}from'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const server=await createServer({configFile:false,root,cacheDir:mkdtempSync(join(tmpdir(),'portal-transition-')),server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});after(()=>server.close());
test('retained detector requires explicit relevance, establishes a baseline and never infers absence as completion',async()=>{
 const{OfficeTransitionAdapter}=await server.ssrLoadModule('/src/lib/notifications/office-transitions.ts'),now=Date.parse('2026-12-13T01:00:00Z');
 const snapshot=(state='running',summary='Assigned work is running')=>({available:true,exportedAt:new Date(now).toISOString(),revision:'one',stale:false,partial:true,projections:[{schema:'office.projection.v1',source_ref:{domain:'assigned-office',environment:'cloud',tenant:'office-a',kind:'run',id:'work'},source_revision:'one',producer:'assigned-source',producer_version:'1',observed_at:new Date(now).toISOString(),expires_at:new Date(now+60000).toISOString(),freshness:'fresh',correlation_id:'original',state,summary,related_refs:[],capabilities:{read:true,request_schedule_pause:false}}]});
 assert.throws(()=>new OfficeTransitionAdapter());const allowed=new OfficeTransitionAdapter(()=>true),denied=new OfficeTransitionAdapter(()=>false);
 const first=snapshot();assert.deepEqual(allowed.read(first,now),[]);first.projections[0].state='failed';first.projections[0].summary='Caller mutated previous data';
 const failure=allowed.read(snapshot('failed','Assigned work needs review'),now);assert.equal(failure.length,1);assert.equal(failure[0].category,'failure');
 assert.deepEqual(allowed.read(snapshot('failed','Assigned work needs review'),now),[]);assert.deepEqual(allowed.read({...snapshot(),projections:[]},now),[]);
 denied.read(snapshot(),now);assert.deepEqual(denied.read(snapshot('failed','Not business-facing'),now),[]);
 const stale=snapshot();stale.projections[0].expires_at=new Date(now-1).toISOString();assert.deepEqual(allowed.read(stale,now),[]);
 assert.deepEqual(allowed.read(snapshot('failed','Fresh baseline after a coverage gap'),now),[]);
});
