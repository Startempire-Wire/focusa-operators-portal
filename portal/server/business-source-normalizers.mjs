/** Pure source normalization. All account/assistant bindings are explicit. No IO or installation imports. */
import {createHash} from 'node:crypto';
export const REQUEST_MARKER='\nPORTAL_OFFICE_REQUEST_V1:';
const MAX_AGE=180000;
const tech=/\b(?:OpenClaw|Codex|Beads|MCP|Wrangler|Playwright|debug|engineering|developer|OAuth|gateway|schema|receipt|worktree|P[0-4])\b/i;
const text=(v,n=300)=>typeof v==='string'&&!tech.test(v)?v.replace(/[\x00-\x1f]/g,' ').slice(0,n):'';
const digest=v=>createHash('sha256').update(String(v)).digest('hex').slice(0,32);
const iso=v=>{const n=typeof v==='number'?v:Date.parse(v??'');return Number.isFinite(n)?new Date(n).toISOString():null;};
const validTime=(v,now)=>{const n=Date.parse(v??'');return Number.isFinite(n)&&n<=now+60000;};
const fresh=(v,now,age=MAX_AGE)=>validTime(v,now)&&now-Date.parse(v)<age;
function messageId(v,account){if(typeof account!=='string')throw Error('account_binding_required');if(typeof v!=='string')return null;const s=v.trim();if(/^[a-f0-9]{12,32}$/.test(s))return s;const prefix='gmail:'+account+':';return s.startsWith(prefix)&&/^[a-f0-9]{12,32}$/.test(s.slice(prefix.length))?s.slice(prefix.length):null;}
function href(ref,account){const id=messageId(ref,account);return id?'https://mail.google.com/mail/u/0/#all/'+id:null;}

export function normalizeTracker(kind,rows,checkedAt,binding){
 if(!binding||typeof binding.account!=='string')throw Error('source_binding_required');
 const items=[],seen=new Set();
 for(const row of (Array.isArray(rows)?rows:[]).slice(1,401)){
  if(!Array.isArray(row))continue;
  const source=messageId(row[kind==='bill'?1:7],binding.account);if(!source)continue;
  const id=kind+'/'+digest(binding.account+'|'+source);if(seen.has(id))continue;seen.add(id);
  const title=text(kind==='bill'?(row[3]||row[2]):(row[2]||row[1]));if(!title)continue;
  const at=text(kind==='bill'?row[4]:row[0],100),due=kind==='bill'?text(row[5],100):'';
  const dueAt=/20\d{2}/.test(due)?iso(due):null;
  items.push({id,kind,business:kind==='bill'?'Bills and payments':text(row[2],100)||'Payment records',title,summary:kind==='bill'?'Bill recorded in your tracker. Check the invoice and any scheduled debit before treating it as paid.':'Payment recorded in your tracker. This does not independently confirm bank settlement.',status:kind==='bill'?'needs_verification':'recorded',recordedStatus:text(kind==='bill'?row[7]:row[5],100),amount:text(kind==='bill'?row[6]:row[4],80),due,dueAt,observedAt:iso(at),recordedDate:at,checkedAt,assignedTo:binding.assistantName,next:kind==='bill'?'Confirm the invoice, due date and current payment status.':'Reconcile this record with the original payment confirmation.',href:href(source,binding.account),recordHref:'https://docs.google.com/spreadsheets/d/'+binding.trackers.find(t=>t.kind===kind).id+'/edit',businessOutcomeVerified:false});
 }
 return items;
}

export function normalizeMail(d,now=Date.now(),binding){
 if(!binding||typeof binding.account!=='string')throw Error('source_binding_required');
 if(d?.account!==binding.account||!messageId(d.sourceMessageId,binding.account)||!validTime(d.completedAt,now)||/bulk|promotion|newsletter/.test(d.classification??''))return null;
 const id='mail/'+digest(binding.account+'|'+d.sourceMessageId),a=d.actions??{},review=d.status==='review_required'||a.documentTwin?.state==='review-required-scope-not-verified';
 const kind=d.classification==='tax_document_attachment'?'document':d.classification?.includes('payment')?'payment':d.classification?.includes('bill')?'bill':null;if(!kind)return null;
 return{id,kind,business:kind==='document'?binding.documentBusinessName:'Office records',title:kind==='document'?'Tax documents received for review':kind==='bill'?'Bill handling recorded':'Payment handling recorded',summary:review?'Client and engagement matching was not confirmed. The document record needs review before processing can continue.':'Email handling was recorded; check the linked source for the current business result.',status:review?'review_needed':'recorded',recordedStatus:'Last recorded '+(review?'review needed':'handled'),amount:'',due:'',dueAt:null,observedAt:iso(d.completedAt),checkedAt:null,assignedTo:binding.assistantName,next:review?'Check the existing client and engagement records before processing the documents.':'Verify the current result against the original source.',href:href(d.sourceMessageId,binding.account),recordHref:null,businessOutcomeVerified:false};
}

export function normalizeRequests(rows,now=Date.now(),binding){
 if(!binding||typeof binding.account!=='string')throw Error('source_binding_required');
 return normalizeRequestRows(rows,now,binding);
}

/** Pure local-request normalization; caller must establish actor/context from the server store. */
export function normalizeRequestRows(rows,now=Date.now(),binding){
 if(!binding||typeof binding!=='object')throw Error('assistant_binding_required');
 if(typeof binding.assistantName!=='string'||!binding.assistantName.trim()||binding.assistantName.length>100)throw Error('assistant_binding_required');
 const out=[];
 for(const r of rows){if(!validTime(r.created_at,now)||typeof r.input!=='string')continue;const at=r.input.lastIndexOf(REQUEST_MARKER);if(at<0)continue;
  let d;try{const raw=r.input.slice(at+REQUEST_MARKER.length);if(raw.length>2048)continue;d=JSON.parse(raw);}catch{continue;}
  if(d?.version!==1||!['check','handle'].includes(d.mode)||typeof d.key!=='string'||d.key.length>180||!text(d.title))continue;
  out.push({id:'request/'+r.request_id,kind:'request',business:text(d.business,100)||'Your business',title:text(d.title),summary:d.mode==='handle'?`A request was saved for ${binding.assistantName} within existing delegation. Its audience and business purpose have not been established.`:`A source-check request was saved for ${binding.assistantName}. Its audience and business purpose have not been established.`,status:r.status==='complete'?'response_ready':r.status==='failed'?'failed':'working',recordedStatus:r.status==='complete'?'Response saved—not verified service completion':r.status==='failed'?'Response could not be completed':`Request saved with ${binding.assistantName}`,amount:'',due:'',dueAt:null,observedAt:iso(r.created_at),checkedAt:null,assignedTo:binding.assistantName,next:r.status==='complete'?'The operating partner must review the saved response and check the original business result.':r.status==='failed'?'The operating partner must review this original request and any possible effect before another attempt.':'The operating partner must check the original request’s current state before another attempt.',href:typeof d.href==='string'&&/^https:\/\/mail\.google\.com\/mail\/u\/0\/#all\/[a-f0-9]{12,32}$/.test(d.href)?d.href:null,recordHref:'/talk',businessOutcomeVerified:false,responsibility:{role:'operator',basis:'server-bound-assistant-request',label:binding.assistantName},audienceReview:{state:'unclassified',basis:'request-purpose-not-established'},requestReference:{requestId:r.request_id,conversationId:r.conversation_id,turnId:r.id,createdAt:iso(r.created_at),originalStatus:typeof r.status==='string'?r.status:null},sourceKey:d.key});
 }
 return out;
}

export function normalizeArrivalState(d,now=Date.now(),binding){
 if(!binding||typeof binding.account!=='string')throw Error('source_binding_required');
 if(d?.account!==binding.account||!d.pendingMessageIds||typeof d.pendingMessageIds!=='object'||Array.isArray(d.pendingMessageIds))throw Error('invalid_arrival_scope');
 const ids=Object.keys(d.pendingMessageIds);
 if(ids.length>20000||ids.some(id=>!/^[a-f0-9]{12,32}$/.test(id)))throw Error('invalid_arrival_references');
 const at=iso(Number(d.updatedAt)*1000);
 if(!validTime(at,now))throw Error('invalid_arrival_time');
 // updatedAt is saved-list activity, not a successful provider read. The
 // existing watcher can save it after local handling even if history failed.
 const historyAt=typeof d.lastHistorySucceededAt==='number'&&d.lastHistorySucceededAt>0&&d.lastHistorySucceededAt<=8640000000000?iso(d.lastHistorySucceededAt*1000):null;
 const providerCheckedAt=validTime(historyAt,now)?historyAt:null;
 const queueNote=ids.length?ids.length+' entries remain on the saved email-checking list, including earlier items and held mail. This is not a count of unanswered clients.':'The saved email-checking list has no pending references. This is not an all-clear for business work.';
 return {id:'arrivals',label:'Saved email-checking list',checkedAt:at,observedAt:at,observationKind:'saved-email-list',expiresAt:iso(Date.parse(at)+660000),state:fresh(at,now,660000)?ids.length?'pending':'recorded':'stale',providerCheckedAt,providerCheckState:providerCheckedAt?fresh(providerCheckedAt,now,660000)?'recorded':'stale':'unknown',businessOutcomeVerified:false,message:queueNote+' A saved-list update alone does not confirm a successful new email check or a completed reply.'};
}
