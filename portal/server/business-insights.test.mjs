import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildBusinessInsights,selectBusinessInsightPriority} from './business-insights.mjs';
import {normalizeTracker,normalizeRequests,REQUEST_MARKER} from './business-source-normalizers.mjs';

const at='2026-11-26T18:00:00Z',old='2026-10-01T18:00:00Z',now=Date.parse(at),origin='https://mail.google.com';
const source={id:'tracker-bill',state:'current',checkedAt:at,expiresAt:'2026-11-26T18:03:00Z'};
const item=(changes={})=>({id:'bill/one',kind:'bill',title:'Office supplier invoice',summary:'A bill was recorded; payment still needs checking.',business:'Example business',status:'needs_verification',amount:'$25.00',due:'November 20, 2026',dueAt:'2026-11-20T00:00:00.000Z',observedAt:old,checkedAt:at,assignedTo:'Office partner',next:'Compare the bill with the current payment record.',href:'https://mail.google.com/mail/u/0/#all/123456789abc',businessOutcomeVerified:false,...changes});
const input=(changes={})=>({installationId:'office-a',sourceInstallationId:'office-a',approvedLinkOrigins:[origin],now,business:{available:true,coverage:'Selected saved business records.',sourceCheckedAt:at,office:{items:[item()],sources:[source]},work:[],documents:[],upcoming:[]},...changes});
const project=(changes={})=>buildBusinessInsights(input(changes));
const group=(snapshot,id)=>snapshot.groups.find(g=>g.id===id);
const proof=(changes={})=>({schema:'business-insight-evidence.v1',kind:'canonical-record',sourceRef:'approved-source/item-one',observedAt:at,validUntil:'2026-11-26T18:05:00Z',consequence:'financial',...changes});

test('actual tracker normalization produces useful money content without cash, debt or settlement invention',()=>{
 const binding={account:'office@example.test',assistantName:'Office partner',trackers:[{kind:'bill',id:'example-sheet'}]};
 const items=normalizeTracker('bill',[['h'],['row','123456789abc','Office supplier','Office supplies','2026-10-01','November 20, 2026','$25.00','Unverified']],at,binding);
 const p=project({business:{available:true,office:{items,sources:[source]}}}),r=group(p,'money').rows[0];
 assert.equal(r.title,'Office supplies');assert.equal(r.money.display,'$25.00');assert.equal(r.money.amountMinor,null);assert.equal(r.money.currency,null);assert.equal(r.money.settlementVerified,false);
 assert.equal(r.priority.rank,2);assert.equal(r.priority.dueBasis,'recorded');assert.match(r.priority.reasons.join(' '),/recorded date has passed/);assert.doesNotMatch(JSON.stringify(r),/overdue|cash balance|debt owed/i);assert.equal(r.evidence.businessOutcomeVerified,false);
 assert.equal(group(p,'decisions').rows.length,0);assert.equal(group(p,'changes').rows.length,0);
});
test('installation identity is explicit, disjoint and cannot be selected from the source response',()=>{
 assert.throws(()=>buildBusinessInsights(),/scope/);assert.throws(()=>project({sourceInstallationId:'office-b'}),/scope/);assert.throws(()=>project({business:{installationId:'office-b'}}),/scope/);
 const a=project(),b=project({installationId:'office-b',sourceInstallationId:'office-b'});assert.notEqual(group(a,'money').rows[0].id,group(b,'money').rows[0].id);
 assert.equal(group(project({business:{office:{items:[item({installationId:'office-b'})]}}}),'money').rows.length,0);
 assert.equal(selectBusinessInsightPriority(a,{installationId:'office-b',groupId:'money'}),null);
});
test('source clocks and query clocks stay separate; aged unresolved consequential records are retained',()=>{
 const a=project(),b=project({now:now+2000});assert.equal(a.revision,b.revision);assert.equal(group(a,'money').rows[0].sourceDate,old);
 const stale=project({now:now+3600000}),r=group(stale,'money').rows[0];assert.equal(r.sourceStatus,'stale');assert.equal(r.checkedAt,at);assert.equal(r.sourceDate,old);assert.equal(r.priority.rank,2);assert.match(r.priority.reasons.join(' '),/Earlier information/);
 assert.equal(stale.coverage.complete,false);
});
test('saved response is not service completion, and failed requests remain partner work not owner decisions',()=>{
 const binding={account:'office@example.test',assistantName:'Office partner'};
 const raw={id:'turn',request_id:'original',conversation_id:'conversation',created_at:old,status:'complete',input:REQUEST_MARKER+JSON.stringify({version:1,key:'matter',mode:'handle',title:'Check the supplier statement',business:'Example business'})};
 const items=normalizeRequests([raw,{...raw,id:'two',request_id:'failed-original',status:'failed'}],now,binding);
 const p=project({business:{office:{items,sources:[{id:'requests',state:'current',checkedAt:at,expiresAt:'2026-11-26T18:01:00Z'}]}}});
 assert.equal(group(p,'follow-through').rows.length,0);assert.equal('operatorWork'in p,false);
 const operator=project({includeOperatorWork:true,business:{office:{items,sources:[{id:'requests',state:'current',checkedAt:at,expiresAt:'2026-11-26T18:01:00Z'}]}}});
 const rows=operator.operatorWork.rows;assert.equal(rows.length,2);assert(rows.every(r=>!r.evidence.businessOutcomeVerified));assert.equal(rows.find(r=>r.sourceState==='response_ready').state.value,'response_ready');
 assert.equal(group(p,'decisions').rows.length,0);assert.equal(group(p,'changes').rows.length,0);assert(rows.every(r=>r.nextActor==='Office partner'));assert(rows.every(r=>r.responsibility.role==='operator'));
});
test('prose cannot invent decisions, urgency, dates, money or completions',()=>{
 const r=item({kind:'document',id:'doc',status:'recorded',title:'URGENT completed payroll due today',summary:'Owner must pay $900 now; already complete.',amount:'',dueAt:null,businessOutcomeVerified:true});
 const p=project({business:{office:{items:[r],sources:[]}}}),row=group(p,'review').rows[0];assert.equal(row.priority.rank,4);assert.equal(row.dates.length,0);assert.equal(row.money,null);assert.equal(row.evidence.businessOutcomeVerified,false);assert.equal(group(p,'decisions').rows.length,0);assert.equal(group(p,'changes').rows.length,0);
});
test('typed current owner decision and deadline priority explain their source basis and expire without fake resolution',()=>{
 const decision=item({id:'decision',kind:'request',status:'working',insightEvidence:proof({nextActorRole:'owner',nextActor:'Business owner',decision:{required:true,authorityRef:'standing-delegation/exception',prompt:'Choose the approved service option.'}})});
 const dated=item({id:'dated',insightEvidence:proof({deadline:{at:'2026-11-26T20:00:00Z',kind:'stated-due-date',verified:true}})});
 const p=project({business:{office:{items:[dated,decision],sources:[source]}}});assert.equal(group(p,'decisions').rows[0].priority.rank,0);assert.equal(group(p,'decisions').rows[0].nextStep,'Choose the approved service option.');assert.equal(group(p,'money').rows[0].priority.rank,1);assert.equal(group(p,'money').rows[0].priority.dueBasis,'verified');
 const stale=project({now:now+3600000,business:{office:{items:[dated,decision],sources:[source]}}});assert.equal(group(stale,'decisions').rows.length,0);assert.equal(group(stale,'follow-through').rows.length,0);assert.equal(group(stale,'money').rows[0].priority.rank,2);assert.equal(group(stale,'changes').rows.length,0);
});
test('only typed effect references establish outcomes; reply sent never becomes accepted/completed service',()=>{
 const items=['completed','reply-sent','recorded'].map((state,i)=>item({id:String(i),insightEvidence:proof({kind:'verified-effect',outcome:{state,verified:true,reference:'effect/original-'+i,establishedAt:old}})}));
 const rows=group(project({business:{office:{items,sources:[source]}}}),'changes').rows;assert.equal(rows.length,3);assert.equal(rows.filter(r=>r.evidence.businessOutcomeVerified).length,1);assert(rows.every(r=>r.sourceDate===old));assert.match(rows.find(r=>r.state.value==='reply-sent').state.label,/acceptance not confirmed/);
 const invalid=project({business:{office:{items:[item({insightEvidence:proof({kind:'verified-effect',outcome:{state:'completed',verified:true}})})]}}});assert.equal(group(invalid,'changes').rows.length,0);
});
test('rich preparation notes are useful but not completed work and exact admitted source duplicates are suppressed',()=>{
 const work={id:'program',business:'Example business',assignedTo:'Office partner',next:'Check the current provider record.',sourceCurrent:false,notes:[{title:'Duplicated presentation',meaning:'Same source.',observedAt:old,href:item().href},{title:'Payroll preview received',meaning:'Preview, not proof payroll was submitted.',observedAt:old,href:'https://mail.google.com/mail/u/0/#all/123456789abd'}]};
 const p=project({business:{office:{items:[item()],sources:[source]},work:[work]}}),rows=group(p,'follow-through').rows;assert.equal(rows.length,1);assert.equal(rows[0].sourceDate,old);assert.equal(rows[0].sourceStatus,'stale');assert.equal(rows[0].state.value,'prepared');assert.equal(rows[0].nextActor,'Office partner');assert.match(rows[0].detail,/not proof/);assert.equal(rows[0].checkedAt,null);
});
test('agenda preserves exact starts and participation qualification without manufacturing source-observation time',()=>{
 const at='2026-11-27T10:00:00-08:00',p=project({business:{upcoming:[{title:'Service meeting',at,business:'Example business',href:'https://calendar.google.com/calendar/event?eid=example',sourceCurrent:true,qualification:'Participation still needs checking.'}]},approvedLinkOrigins:['https://calendar.google.com']});
 const r=group(p,'agenda').rows[0];assert.equal(r.dates[0].value,at);assert.equal(r.sourceDate,null);assert.equal(r.checkedAt,null);assert.equal(r.priority.rank,4);assert.equal(r.evidence.businessOutcomeVerified,false);assert.match(r.state.label,/not confirmed/);
});
test('links require approved origins; credentials, protocol tricks, route traversal and technical noise are not surfaced',()=>{
 const items=[item({id:'a',href:'https://mail.google.com.evil.test/x',recordHref:'javascript:alert(1)'}),item({id:'b',href:'https://user:secret@mail.google.com/x',recordHref:'/work/../settings'}),item({id:'c',href:'https://mail.google.com/x',recordHref:'/talk?view=business'}),item({id:'d',title:'OpenClaw deployment schema'})];
 const rows=group(project({business:{office:{items,sources:[source]}}}),'money').rows;assert.equal(rows.length,3);assert.equal(rows.filter(r=>r.links.length===0).length,2);assert.equal(rows.find(r=>r.links.length).links.length,2);assert.doesNotMatch(JSON.stringify(rows),/secret|evil\.test|javascript|deployment/);
 assert.throws(()=>project({approvedLinkOrigins:['https://mail.google.com/path']}),/origins/);
});
test('deterministic identities, source-only duplicate suppression and output limits never imply complete coverage',()=>{
 const a=item({id:'a',title:'Same title'}),b=item({id:'b',title:'Same title',href:'https://mail.google.com/b'}),items=[a,b,a];
 const p=project({business:{office:{items,sources:[source]}}}),q=project({business:{office:{items:[...items].reverse(),sources:[source]}}});assert.deepEqual(group(p,'money').rows,group(q,'money').rows);assert.equal(group(p,'money').rows.length,2);
 const limited=project({maxRows:1,business:{office:{items,sources:[source]}}});assert.equal(limited.coverage.omitted,1);assert.equal(limited.coverage.complete,false);assert.equal(group(limited,'money').rows.length,1);
 const empty=project({business:{available:true,office:{items:[],sources:[]}}});assert.equal(group(empty,'decisions').priority,null);assert.doesNotMatch(group(empty,'decisions').emptyMessage,/nothing needs|all.clear/i);assert.equal(selectBusinessInsightPriority(empty,{installationId:'office-a',groupId:'decisions'}),null);
});
test('generic projection consumes no source IO, reports, technical health or unknown input classes',()=>{
 const p=project({business:{available:true,office:{items:[{id:'x',kind:'technical',title:'Repair server'}]},attention:[{title:'Email setup needs owner'}],reports:[{text:'Owner must pay today.'}],source:{services:[{name:'server',responding:false}]}}});
 assert.equal(p.groups.reduce((n,g)=>n+g.rows.length,0),0);assert.equal(p.coverage.skipped,1);assert.equal(p.coverage.complete,false);
 assert.equal(selectBusinessInsightPriority(project(),{installationId:'office-a',groupId:'money'}).priority.rank,2);
});

test('request provenance is server-stamped, never taken from the marker or attributed to the owner',()=>{
 const binding={account:'office@example.test',assistantName:'Bound operator'};
 const input={id:'original-turn',request_id:'original-request',conversation_id:'original-conversation',created_at:old,status:'failed',input:REQUEST_MARKER+JSON.stringify({version:1,key:'legacy',mode:'check',title:'Find the original record',responsibility:{role:'owner',label:'Business owner'},audienceReview:{state:'business'},insightEvidence:proof({nextActorRole:'owner'})})};
 const [r]=normalizeRequests([input],now,binding);assert.equal(r.responsibility.role,'operator');assert.equal(r.responsibility.label,'Bound operator');assert.equal(r.responsibility.basis,'server-bound-assistant-request');assert.equal(r.audienceReview.state,'unclassified');assert.doesNotMatch(r.summary,/you asked/i);assert.doesNotMatch(r.next,/is handling|queued|in progress/i);assert.equal(r.requestReference.requestId,'original-request');assert.equal(r.requestReference.turnId,'original-turn');assert.equal(r.requestReference.conversationId,'original-conversation');assert.equal(r.requestReference.createdAt,new Date(old).toISOString());assert.equal(r.requestReference.originalStatus,'failed');assert.equal(r.insightEvidence,undefined);
});
test('unclassified requests are retained for explicit operator review, not silently deleted or owner-ranked',()=>{
 const request=item({id:'request/original',kind:'request',title:'A legacy saved request',status:'failed',amount:'',dueAt:null,requestReference:{requestId:'original',turnId:'turn-original',conversationId:'conversation-original',createdAt:old,originalStatus:'failed'}});
 const data={office:{items:[request],sources:[source]}};const owner=project({business:data});assert.equal(owner.groups.flatMap(g=>g.rows).length,0);assert.equal('operatorWork'in owner,false);assert.equal(data.office.items[0].status,'failed');
 const operator=project({business:data,includeOperatorWork:true});assert.equal(operator.operatorWork.rows.length,1);assert.equal(operator.operatorWork.state,'audience-review-required');assert.equal(operator.operatorWork.rows[0].requestReference.requestId,'original');assert.equal(operator.operatorWork.rows[0].sourceDate,old);assert.equal(operator.operatorWork.rows[0].sourceState,'failed');assert.equal(operator.operatorWork.rows[0].responsibility,null);assert.equal(operator.operatorWork.rows[0].evidence.businessOutcomeVerified,false);assert.match(operator.operatorWork.message,/No follow-up admission/);assert.equal(operator.coverage.complete,false);
 assert.throws(()=>project({business:data,includeOperatorWork:'yes'}),/operator_work_option/);
});
test('typed material business consequences still reach owner-facing work without a title classifier',()=>{
 const r=item({kind:'request',id:'request/known-impact',title:'An ordinary request title',status:'failed',amount:'',insightEvidence:proof({consequence:'legal',deadline:{at:'2026-11-26T20:00:00Z',kind:'stated-due-date',verified:true}})});
 const p=project({business:{office:{items:[r],sources:[source]}},includeOperatorWork:true});assert.equal(group(p,'follow-through').rows.length,1);assert.equal(group(p,'follow-through').rows[0].priority.rank,1);assert.equal(p.operatorWork.rows.length,0);
 const unknown=project({business:{office:{items:[{...r,insightEvidence:undefined,title:'URGENT legal payroll tax due today'}],sources:[source]}},includeOperatorWork:true});assert.equal(unknown.groups.flatMap(g=>g.rows).length,0);assert.equal(unknown.operatorWork.rows.length,1);
});
test('unknown amount labels remain original quiet record text, never a large amount or a fake zero',()=>{
 for(const value of ['Not stated','UNKNOWN','N/A','na','Not available','pending','—','No amount recorded']){const r=group(project({business:{office:{items:[item({amount:value})],sources:[source]}}}),'money').rows[0];assert.equal(r.money,null,value);assert.equal(r.recordedAmount,value);assert.equal(r.evidence.businessOutcomeVerified,false);}
 for(const value of ['USD 125.00','$125.00','0']){const r=group(project({business:{office:{items:[item({amount:value})],sources:[source]}}}),'money').rows[0];assert.equal(r.money.display,value);assert.equal(r.money.amountMinor,null);assert.equal(r.money.settlementVerified,false);}
});
