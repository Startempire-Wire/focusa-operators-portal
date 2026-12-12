import test from'node:test';import assert from'node:assert/strict';import{buildBusinessOutlookEvidence,assertBusinessOutlookEvidenceScope}from'./business-outlook-evidence.mjs';import{createPortalControls,createBrowserPortalControls}from'./portal-agent-controls.mjs';import{registerPortalWebMCP}from'./portal-webmcp.mjs';
const now=Date.parse('2026-11-27T06:00:00Z');
const fixture=(id='clinic')=>({schema:'portal-business-records.v1',installationId:id,saveScope:'a'.repeat(64),available:true,current:false,coverage:'Partial source checks',work:[{id:'review',business:'Example clinic',title:'Source review',sourceCurrent:true,businessOutcomeVerified:false,status:'Prepared, not complete',summary:'Provider receipt still needs checking',notes:[{title:'Source receipt',meaning:'A notice is not settlement',observedAt:'2026-11-26T04:00:00Z',href:'https://mail.google.com/mail/u/0/#all/abc'}]}],upcoming:[{title:'Recorded meeting',business:'Example clinic',at:'2026-11-30T17:00:00Z',sourceCurrent:false,qualification:'Participation not yet verified',href:'https://calendar.google.com/calendar/u/0/r/week'}],documents:[],office:{items:[],sources:[{id:'source',label:'Business source',state:'current',checkedAt:'2026-11-27T05:00:00Z',expiresAt:'2026-11-27T05:30:00Z',message:'Original source qualification'}]},recordCoverage:{complete:false,scope:'connected-business-records',message:'Only assigned sources'}});
test('default is dated actual source evidence, never an invented prediction or completion',()=>{
 const value=buildBusinessOutlookEvidence(fixture(),{now});assert.equal(value.sources[0].state,'stale');assert.equal(value.sources[0].checkedAt,'2026-11-27T05:00:00Z');assert.equal(value.reviews[0].businessOutcomeClaimed,false);assert.equal(value.reviews[0].classification,'source-review');assert.equal(value.reviews[0].notes[0].href,'https://mail.google.com/mail/u/0/#all/abc');assert.equal(value.commitments[0].sourceCurrent,false);assert.equal(value.predictionAuthority,false);assert.equal(value.coverage.complete,false);assert.equal(value.current,false);assert(!JSON.stringify(value).includes('probability'));
});
test('two installations stay separate and source rows never become a zero-business-activity claim',()=>{
 const a=fixture('clinic'),b=fixture('repair');b.work=[];b.upcoming=[];b.office.sources=[];const north=buildBusinessOutlookEvidence(a,{now}),south=buildBusinessOutlookEvidence(b,{now});assert.equal(north.installationId,'clinic');assert.equal(south.installationId,'repair');assert.deepEqual(south.reviews,[]);assert.deepEqual(south.commitments,[]);assert.deepEqual(south.sources,[]);assert.equal(south.coverage.complete,false);assert(!JSON.stringify(south).includes('Example clinic'));
});
test('horizons retain actual dates, deduplicate repeated source appointments and bound lists without silently claiming full coverage',()=>{
 const f=fixture();const row=f.upcoming[0];f.upcoming.push({...row});f.upcoming.push({...row,title:'Past',at:'2026-11-20T17:00:00Z'});f.upcoming.push({...row,title:'Later',at:'2027-01-10T17:00:00Z'});assert.equal(buildBusinessOutlookEvidence(f,{now,horizonDays:7}).commitments.length,1);assert.equal(buildBusinessOutlookEvidence(f,{now,horizonDays:90}).commitments.length,2);assert.throws(()=>buildBusinessOutlookEvidence(f,{now,horizonDays:365}));assert.throws(()=>buildBusinessOutlookEvidence({...f,schema:'unverified'},{now}));
});
test('unknown, malformed and future source times cannot become fresh evidence; unsafe links are not emitted',()=>{
 const f=fixture();f.office.sources[0].expiresAt=null;assert.equal(buildBusinessOutlookEvidence(f,{now}).sources[0].state,'unknown');f.office.sources[0].checkedAt='2099-01-01';assert.equal(buildBusinessOutlookEvidence(f,{now}).sources[0].state,'unknown');for(const href of ['javascript:alert(1)','https://user:pass@example.test/','https://example.test/?token=private','//example.test/']){f.work[0].notes[0].href=href;assert.equal(buildBusinessOutlookEvidence(f,{now}).reviews[0].notes[0].href,null);}
});
test('UI, CLI SDK and WebMCP evidence controls use the one authorized records read and never write',async()=>{
 let calls=0;const controls=createPortalControls({installationId:'clinic',request:async r=>{calls++;assert.equal(r.method,'GET');assert.equal(r.path,'/api/chat/business');assert.equal(r.body,undefined);return fixture();}});assert.equal((await controls.execute('outlook.evidence.read',{horizonDays:90})).result.installationId,'clinic');const registered=[];const handle=await registerPortalWebMCP({document:{modelContext:{registerTool:async tool=>registered.push(tool)}},controls,secureContext:true});const tool=registered.find(t=>t.name==='portal.outlook.evidence.read');assert(tool);assert.equal(tool.annotations.readOnlyHint,true);await tool.execute({horizonDays:7});assert.equal(calls,2);await assert.rejects(controls.execute('outlook.evidence.read',{actor:'other'}));assert.equal(calls,2);handle.dispose();
 const browser=createBrowserPortalControls({origin:'https://clinic.example.test',installationId:'clinic',storage:null,fetchImpl:async(url,options)=>{assert.equal(url,'https://clinic.example.test/api/chat/business');assert.equal(options.credentials,'same-origin');return Response.json(fixture('foreign'));}});await assert.rejects(browser.execute('outlook.evidence.read'));
});

test('all bounded lists expose omitted counts while retaining exact original evidence dates',()=>{
 const f=fixture();f.office.sources=Array.from({length:42},(_,i)=>({...f.office.sources[0],id:'source-'+i}));
 f.work=Array.from({length:10},(_,i)=>({...f.work[0],id:'review-'+i,notes:Array.from({length:6},(_,n)=>({...f.work[0].notes[0],title:'Note '+n}))}));
 f.upcoming=Array.from({length:15},(_,i)=>({...f.upcoming[0],title:'Appointment '+i}));
 const r=buildBusinessOutlookEvidence(f,{now});assert.equal(r.sourceCount,42);assert.equal(r.sourcesOmitted,2);assert.equal(r.reviewsInSnapshot,10);assert.equal(r.reviewsOmitted,2);assert.equal(r.reviews[0].notesInReview,6);assert.equal(r.reviews[0].notesOmitted,2);assert.equal(r.commitmentsInWindow,15);assert.equal(r.commitmentsOmitted,3);assert.equal(r.reviews[0].notes[0].observedAt,f.work[0].notes[0].observedAt);assert.equal(r.commitments[0].at,f.upcoming[0].at);assert.equal(r.coverage.complete,false);
});
test('malformed, duplicate and nested foreign evidence fails closed instead of dropping bad rows',()=>{
 for(const mutate of [f=>f.office.sources.push(null),f=>f.work.push(null),f=>f.upcoming.push(null),f=>f.work[0].notes.push(null),f=>f.office.sources.push({...f.office.sources[0]}),f=>f.work.push({...f.work[0]}),f=>f.upcoming[0].at='not-a-date',f=>f.work[0].notes={},f=>f.office.sources[0].installationId='foreign',f=>f.work[0].installationId='foreign',f=>f.work[0].notes[0].installationId='foreign',f=>f.upcoming[0].installationId='foreign',f=>f.upcoming[0].sourceCurrent='yes']){
  const f=fixture();mutate(f);assert.throws(()=>buildBusinessOutlookEvidence(f,{now}),e=>e.code==='invalid_control_response'&&e.status===502);
 }
 const beyond=fixture();beyond.work=Array.from({length:9},(_,i)=>({...beyond.work[0],id:'review-'+i}));beyond.work[8].notes=[null];assert.throws(()=>buildBusinessOutlookEvidence(beyond,{now}));
});
test('conflicting appointment duplicates are ambiguous; equivalent timestamps retain first original date',()=>{
 const f=fixture();f.upcoming.push({...f.upcoming[0],at:'2026-11-30T09:00:00-08:00'});assert.equal(buildBusinessOutlookEvidence(f,{now}).commitments.length,1);assert.equal(buildBusinessOutlookEvidence(f,{now}).commitments[0].at,'2026-11-30T17:00:00Z');
 f.upcoming[1].qualification='A different unverified interpretation';assert.throws(()=>buildBusinessOutlookEvidence(f,{now}),e=>e.code==='invalid_control_response');
});
test('decoded credentials, signed parameters and API routes are not emitted as source links',()=>{
 for(const href of ['https://example.test/?%74oken=private','https://example.test/?X-Amz-Signature=private','https://example.test/?X-Goog-Credential=private','https://example.test/#token%3Dprivate','/api/chat/portal-settings']){const f=fixture();f.work[0].notes[0].href=href;assert.equal(buildBusinessOutlookEvidence(f,{now}).reviews[0].notes[0].href,null);}
 const f=fixture();f.work[0].notes[0].href='/work';assert.equal(buildBusinessOutlookEvidence(f,{now}).reviews[0].notes[0].href,'/work');
});
test('optional horizon defaults to 30, invalid inputs stop before transport, and cancellation uses the canonical read',async()=>{
 let calls=0;const abort=new AbortController();const controls=createPortalControls({installationId:'clinic',request:async r=>{calls++;assert.equal(r.signal,abort.signal);assert.equal(r.method,'GET');return fixture();}});
 const r=await controls.execute('outlook.evidence.read',{}, {signal:abort.signal});assert.equal(r.result.horizonDays,30);assert.equal(r.resource,'outlook-evidence');
 for(const input of [{horizonDays:0},{horizonDays:365},{horizonDays:'7'},{horizonDays:null},{scope:'foreign'},{refreshProvider:true}])await assert.rejects(controls.execute('outlook.evidence.read',input),e=>e.code==='invalid_control_input');assert.equal(calls,1);
 const denied=createPortalControls({request:async()=>{throw Object.assign(Error('Denied'),{status:403});}});await assert.rejects(denied.execute('outlook.evidence.read'),e=>e.status===403);
});


test('canonical 500-character note and appointment titles are preserved without false malformed rejection',()=>{
 const f=fixture();const title='Original source title — '+('readable words '.repeat(40));f.work[0].notes[0].title=title.slice(0,500);f.upcoming[0].title=title.slice(0,500);
 const result=buildBusinessOutlookEvidence(f,{now});assert.equal(result.reviews[0].notes[0].title.length,500);assert.equal(result.reviews[0].notes[0].title,f.work[0].notes[0].title);assert.equal(result.commitments[0].title,f.upcoming[0].title);assert.equal(result.reviews[0].notes[0].observedAt,f.work[0].notes[0].observedAt);assert.equal(result.commitments[0].at,f.upcoming[0].at);
 for(const field of ['note','appointment']){const invalid=fixture();if(field==='note')invalid.work[0].notes[0].title='x'.repeat(501);else invalid.upcoming[0].title='x'.repeat(501);assert.throws(()=>buildBusinessOutlookEvidence(invalid,{now}),e=>e.code==='invalid_control_response');}
});
test('required actor-bound saveScope survives projection and malformed values fail before evidence is returned',async()=>{
 const f=fixture();const evidence=buildBusinessOutlookEvidence(f,{now});assert.equal(evidence.saveScope,f.saveScope);
 for(const value of [undefined,null,'','a'.repeat(63),'g'.repeat(64),'A'.repeat(64),42]){const records={...fixture(),saveScope:value};assert.throws(()=>buildBusinessOutlookEvidence(records,{now}),e=>e.code==='invalid_control_response');const controls=createPortalControls({installationId:'clinic',request:async()=>records});await assert.rejects(controls.execute('outlook.evidence.read'),e=>e.code==='invalid_control_response');}
});
test('refresh continuity rejects same-installation account/role scope drift without treating an opaque hash as authority',()=>{
 const first=buildBusinessOutlookEvidence(fixture(),{now}),same=buildBusinessOutlookEvidence(fixture(),{now:now+1000});assert.equal(assertBusinessOutlookEvidenceScope(null,first),first);assert.equal(assertBusinessOutlookEvidenceScope(first,same),same);
 const changed=buildBusinessOutlookEvidence({...fixture(),saveScope:'b'.repeat(64)},{now:now+1000});assert.equal(changed.installationId,first.installationId);assert.throws(()=>assertBusinessOutlookEvidenceScope(first,changed),e=>e.code==='invalid_control_response');
 const foreign=buildBusinessOutlookEvidence(fixture('repair'),{now});assert.throws(()=>assertBusinessOutlookEvidenceScope(first,foreign),e=>e.code==='invalid_control_response');for(const invalid of [{...first,saveScope:null},{...first,saveScope:'malformed'},{...first,schema:'unverified'}]){assert.throws(()=>assertBusinessOutlookEvidenceScope(first,invalid),e=>e.code==='invalid_control_response');assert.throws(()=>assertBusinessOutlookEvidenceScope(invalid,first),e=>e.code==='invalid_control_response');}
});
