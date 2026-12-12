// Pure, testable Office projection helpers.
// Route references identify a source object only (tracker digest, original request ID or
// document object ID). They are never credentials and carry no personal data.
export type OfficeRow={id:string;kind:string;status:string;dueAt:string|null;observedAt:string|null};

export const VIEWS:Record<string,string[]>={
 work:['active','incoming','requests','closed'],
 money:['bills','payments','reconcile'],
 knowledge:['documents','history'],
};
// Views the design requires but the connected sources cannot lawfully fill yet.
// They must state the real reason, never show an empty list that implies "nothing needs you".
export const UNBOUND:Record<string,string[]>={
 work:['clients','decisions'],
 knowledge:['reference'],
};

export const VIEW_LABELS:Record<string,string>={
 active:'Active',incoming:'Incoming',requests:'Requests',closed:'Closed here',
 clients:'Clients',decisions:'Needs your decision',
 bills:'Recorded bills',payments:'Payment reports',reconcile:'Needs a check',
 documents:'Documents',history:'History',reference:'Approved reference',
};

export const encodeRef=(value:string):string=>value.replace(/\//g,'~');
export const decodeRef=(value:string):string=>value.replace(/~/g,'/');
// A path segment needs no percent-encoding only when it stays inside this alphabet.
const PATH_SAFE=/^[A-Za-z0-9_~-]{1,220}$/;

export type ViewResult={view:string;unbound:boolean;unknown:boolean};
export function resolveView(page:string,wanted:string|null):ViewResult{
 const allowed=VIEWS[page]??[],unbound=UNBOUND[page]??[],value=wanted??'';
 if(!allowed.length&&!unbound.length)return {view:value,unbound:false,unknown:false};
 if(unbound.includes(value))return {view:value,unbound:true,unknown:false};
 if(allowed.includes(value))return {view:value,unbound:false,unknown:false};
 return {view:allowed[0]??'',unbound:false,unknown:!!value};
}

export function listBase(pathname:string):string{
 const parts=pathname.split('/').filter(Boolean);
 return `/${parts[0]??'work'}`;
}

// Every record has one canonical home view. A contextual link always lands there,
// so the same detail route works from Office, Activity and Search.
export function homeFor(row:OfficeRow):string{
 if(row.kind==='source_document')return '/knowledge';
 if(row.kind==='bill'||row.kind==='payment')return '/money';
 return '/work';
}

// Canonical detail link. If a reference is ever outside the safe alphabet, the
// supported query form is used instead of producing a broken or encoded path.
export function detailHref(base:string,id:string,view?:string):string{
 const encoded=encodeRef(id);
 if(!PATH_SAFE.test(encoded))return `${base}?${new URLSearchParams({item:id,...view?{view}:{}}).toString()}#record-details`;
 return `${base}/${encoded}${view?`?view=${view}`:''}#record-details`;
}

const needsAttention=(row:OfficeRow,replyState?:string):boolean=>
 ['review_needed','failed','blocked','unknown','unconfirmed'].includes(row.status)
 ||['unknown','unconfirmed','failed'].includes(replyState??'');

const isTerminal=(row:OfficeRow,replyState?:string):boolean=>
 ['completed','cancelled','response_ready'].includes(row.status)||['reply','failed'].includes(replyState??'');

// Work views depend on whether an authorized client source is actually connected.
export function workViews(clientBound:boolean):{views:string[];unbound:string[]}{
 return clientBound
  ?{views:['active','incoming','requests','clients','closed'],unbound:['decisions']}
  :{views:['active','incoming','requests','closed'],unbound:['clients','decisions']};
}

const byAge=(rows:OfficeRow[]):OfficeRow[]=>[...rows].sort((a,b)=>(Date.parse(b.observedAt??'')||0)-(Date.parse(a.observedAt??'')||0));

export function viewRows(page:string,view:string,rows:OfficeRow[],stateOf:(row:OfficeRow)=>string|undefined,now:number):OfficeRow[]{
 if(page==='knowledge')return view==='documents'?rows.filter(r=>r.kind==='source_document'):view==='history'?byAge(rows.filter(r=>r.kind!=='source_document')):[];
 if(page==='activity')return byAge(rows);
 if(page==='search')return rows;
 if(page==='money')return view==='payments'?rows.filter(r=>r.kind==='payment'):view==='reconcile'?rows.filter(r=>r.kind==='bill'&&r.dueAt&&Date.parse(r.dueAt)<now):rows.filter(r=>r.kind==='bill');
 if(page!=='work')return [];
 if(view==='incoming')return rows.filter(r=>r.kind==='document');
 if(view==='clients')return rows.filter(r=>r.kind==='client');
 if(view==='requests')return rows.filter(r=>r.kind==='request');
 if(view==='closed')return rows.filter(r=>isTerminal(r,stateOf(r)));
 const rank=(r:OfficeRow)=>needsAttention(r,stateOf(r))?0:r.kind==='bill'&&r.dueAt&&Date.parse(r.dueAt)<now?1:r.kind==='request'?2:3;
 return rows.filter(r=>!isTerminal(r,stateOf(r))&&(r.kind==='bill'||r.kind==='payment'||r.kind==='request'||r.kind==='client'))
  .sort((a,b)=>rank(a)-rank(b)||(Date.parse(a.dueAt??'9999')||0)-(Date.parse(b.dueAt??'9999')||0)||(Date.parse(b.observedAt??'')||0)-(Date.parse(a.observedAt??'')||0));
}

export type Facet={value:string;label:string;count:number};
const KIND_LABELS:Record<string,string>={bill:'Recorded bills',payment:'Payment reports',document:'Incoming documents',request:'Requests',source_document:'Original files',client:'Client details'};

const STATE_LABELS:Record<string,string>={needs_verification:'Needs a check',recorded:'Saved record',review_needed:'Needs review',response_ready:'Reply ready',working:'In progress',failed:'Needs attention',unknown:'Result not confirmed',unconfirmed:'Not confirmed',completed:'Marked done',cancelled:'Cancelled',queued:'Waiting to start',reply:'Reply ready',in_progress:'In progress',blocked:'Blocked',new:'Saved for follow-through',pending:'Waiting'};
// Only filters that can actually narrow the connected set are offered.
export function facets<T extends OfficeRow>(rows:T[],stateOf:(row:T)=>string):{kinds:Facet[];states:Facet[]}{
 const kinds=new Map<string,number>(),states=new Map<string,number>();
 for(const row of rows){kinds.set(row.kind,(kinds.get(row.kind)??0)+1);const s=stateOf(row);states.set(s,(states.get(s)??0)+1);}
 return {
  kinds:(kinds.size>1?[...kinds]:[]).map(([value,n])=>({value,label:KIND_LABELS[value]??value,count:n})),
  states:(states.size>1?[...states]:[]).map(([value,n])=>({value,label:STATE_LABELS[value]??'Needs a check',count:n})),
 };
}

// A document route reference is the source object identity only; content never moves here.
export function documentRef(href:string):string|null{
 const drive=/^https:\/\/drive\.google\.com\/(?:file\/d\/|drive\/folders\/)([A-Za-z0-9_-]{6,160})/.exec(href);
 return drive?`doc/${drive[1]}`:null;
}

export function clientOrder<T extends OfficeRow>(rows:T[]):T[]{
 return [...rows].sort((a,b)=>(Date.parse(a.dueAt??'9999-01-01')||0)-(Date.parse(b.dueAt??'9999-01-01')||0)||String((a as unknown as {title?:string}).title??'').localeCompare(String((b as unknown as {title?:string}).title??'')));
}

// Truthful states for capabilities whose source is not connected. Named, not hidden.
export const truth:Record<string,string>={
 clients:'Client work is not connected to this office yet. Use the client app or ask your assistant to check the original record.',
 clientProfiles:'These are client details, not a client case. Check the task, dates and person responsible in the original record.',
 decisions:'A decision needs a clear choice and the right person to decide. Saved requests are not decisions.',
 reference:'No set of business guides has been approved for this view yet. Ask your assistant for the guide you need.',
};

// Source kind and date precision must survive presentation; a client is not a bill,
// and a free-text timing note is not a verified due date.
export function recordKindLabel(kind:string):string{
 return ({client:'Client record',bill:'Bill record',payment:'Payment record',document:'Incoming document',source_document:'Original file link',request:'Original request'} as Record<string,string>)[kind]??'Saved work record';
}
export function recordedTimingLabel(row:OfficeRow):string{
 return row.dueAt&&Number.isFinite(Date.parse(row.dueAt))?'Recorded due date':'Source timing note';
}

/** Filter values remain canonical states, not already-formatted card prose. */
export function recordFilterState(row:OfficeRow,replyState?:string):string{
 const replies:Record<string,string>={queued:'working',working:'working',reply:'response_ready',failed:'failed',unknown:'unknown',unconfirmed:'unconfirmed'};
 if(replyState!==undefined)return replies[replyState]??'unknown';
 return ['needs_verification','recorded','review_needed','response_ready','working','failed','unknown','unconfirmed','completed','cancelled','queued','in_progress','blocked','new','pending'].includes(row.status)?row.status:'unknown';
}

export type RecordFilters={kind:string;state:string;due:string};
/** One predicate serves both the results and self-excluding facet counts. */
export function filterOfficeRows<T extends OfficeRow>(rows:T[],filters:RecordFilters,stateOf:(row:T)=>string,matchesQuery:(row:T)=>boolean,now:number):T[]{
 return rows.filter(row=>(!filters.kind||row.kind===filters.kind)
  &&(!filters.state||stateOf(row)===filters.state)
  &&(filters.due!=='past'||!!row.dueAt&&Date.parse(row.dueAt)<now)
  &&(filters.due!=='week'||!!row.dueAt&&Date.parse(row.dueAt)>=now&&Date.parse(row.dueAt)<=now+7*86400000)
  &&matchesQuery(row));
}

export function contextualFacets<T extends OfficeRow>(rows:T[],filters:RecordFilters,stateOf:(row:T)=>string,matchesQuery:(row:T)=>boolean,now:number):{kinds:Facet[];states:Facet[]}{
 const choices=facets(rows,stateOf);
 const kindRows=filterOfficeRows(rows,{...filters,kind:''},stateOf,matchesQuery,now);
 const stateRows=filterOfficeRows(rows,{...filters,state:''},stateOf,matchesQuery,now);
 // Keep available choices and active zero-result selections visible, so each
 // selection can be changed independently without clearing the search query.
 const kinds=choices.kinds.length?choices.kinds:filters.kind?[{value:filters.kind,label:KIND_LABELS[filters.kind]??filters.kind,count:0}]:[];
 const states=choices.states.length?choices.states:filters.state?[{value:filters.state,label:STATE_LABELS[filters.state]??'Selected status',count:0}]:[];
 if(filters.kind&&!kinds.some(f=>f.value===filters.kind))kinds.push({value:filters.kind,label:KIND_LABELS[filters.kind]??filters.kind,count:0});
 if(filters.state&&!states.some(f=>f.value===filters.state))states.push({value:filters.state,label:STATE_LABELS[filters.state]??'Selected status',count:0});
 return {kinds:kinds.map(f=>({...f,count:kindRows.filter(row=>row.kind===f.value).length})),states:states.map(f=>({...f,count:stateRows.filter(row=>stateOf(row)===f.value).length}))};
}
