/** Portable notification vocabulary and display policy. No provider, storage or tenant defaults. */
/**
 * @typedef {{version:1,enabled:boolean,categories:{progress:boolean,completion:boolean,failure:boolean,decision:boolean,technical:boolean},quietEnabled:boolean,quietStart:string,quietEnd:string,durationSeconds:number,placement:'top'|'bottom',technicalMode:boolean}} NotificationPreferences
 * @typedef {{eventId:string,kind:string,sourceRef:string,transitionRef:string,observedAt:string,severity:'important'|'urgent',href:string}} NotificationPublication
 * @typedef {{schema:string,id:string,sequence:number,kind:string,category:string,audience:string,title:string,summary:string,severity:string,href:string,observedAt:string,recordedAt:string,verified:true,acknowledgedAt:string|null}} NotificationEvent
 * @typedef {{key:string,event:NotificationEvent,expiresAt:number}} NotificationToast
 */
/** @type {Readonly<Record<string,{category:'progress'|'completion'|'failure'|'decision'|'technical',audience:'business'|'technical',title:string,summary:string}>>} */
export const NOTIFICATION_KINDS=Object.freeze({
 'work.started':{category:'progress',audience:'business',title:'Work started',summary:'The assigned work has started.'},
 'work.progress':{category:'progress',audience:'business',title:'Work update',summary:'There is a meaningful update on the assigned work.'},
 'work.completed':{category:'completion',audience:'business',title:'Work ready to review',summary:'The assigned work is finished and ready to review.'},
 'work.blocked':{category:'failure',audience:'business',title:'Work needs attention',summary:'This work needs attention before it can continue.'},
 'decision.required':{category:'decision',audience:'business',title:'Decision needed',summary:'A decision is needed to continue this work.'},
 'system.memory-pressure':{category:'technical',audience:'technical',title:'Worker capacity',summary:'Worker capacity is limited by memory pressure.'},
 'system.optimization':{category:'technical',audience:'technical',title:'Optimization suggestion',summary:'The execution environment has an optimization suggestion.'}
});
export const NOTIFICATION_CATEGORIES=Object.freeze(['progress','completion','failure','decision','technical']);
export const NOTIFICATION_REVIEW_PATHS=Object.freeze(['/work','/actions','/briefings','/reports','/today','/settings','/connections']);
export const NOTIFICATION_SCHEMA='portal-notifications.v1';
/** @param {unknown} v */
export const token=v=>typeof v==='string'&&/^[-A-Za-z0-9._:@+]{1,160}$/.test(v);
/** @param {unknown} v */
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
/** @param {unknown} v */
const time=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
/** @param {string} message */
const fail=message=>{throw Object.assign(Error(message),{status:400,code:'notification_input_invalid'});};
/** @returns {NotificationPreferences} */
export function notificationPreferences(){return{version:1,enabled:true,categories:{progress:true,completion:true,failure:true,decision:true,technical:false},quietEnabled:false,quietStart:'22:00',quietEnd:'07:00',durationSeconds:12,placement:'bottom',technicalMode:false};}
/** Strict allowlist. Sound is deliberately not promised without an actual audio binding.
 * @param {any} value @returns {NotificationPreferences} */
export function assertNotificationPreferences(value){
 const defaults=notificationPreferences();
 if(!object(value)||Object.keys(value).some(k=>!Object.hasOwn(defaults,k))||Object.keys(defaults).some(k=>!Object.hasOwn(value,k))||value.version!==1||typeof value.enabled!=='boolean'||!object(value.categories)||Object.keys(value.categories).length!==NOTIFICATION_CATEGORIES.length||NOTIFICATION_CATEGORIES.some(k=>typeof value.categories[k]!=='boolean')||Object.keys(value.categories).some(k=>!NOTIFICATION_CATEGORIES.includes(k))||typeof value.quietEnabled!=='boolean'||!time(value.quietStart)||!time(value.quietEnd)||!Number.isInteger(value.durationSeconds)||value.durationSeconds<5||value.durationSeconds>30||!['top','bottom'].includes(value.placement)||typeof value.technicalMode!=='boolean')fail('Use the supported notification display settings.');
 return structuredClone(/** @type {NotificationPreferences} */(value));
}
/** @param {any} value @returns {NotificationPublication} */
export function assertNotificationPublication(value){
 const keys=['eventId','kind','sourceRef','transitionRef','observedAt','severity','href'];
 if(!object(value)||Object.keys(value).some(k=>!keys.includes(k))||!token(value.eventId)||!Object.hasOwn(NOTIFICATION_KINDS,value.kind)||typeof value.sourceRef!=='string'||!value.sourceRef||value.sourceRef.length>500||/[\x00-\x1f]/.test(value.sourceRef)||typeof value.transitionRef!=='string'||!value.transitionRef||value.transitionRef.length>500||/[\x00-\x1f]/.test(value.transitionRef)||typeof value.observedAt!=='string'||!Number.isFinite(Date.parse(value.observedAt))||!['important','urgent'].includes(value.severity)||!NOTIFICATION_REVIEW_PATHS.includes(value.href))fail('Use a supported, source-backed notification transition.');
 return structuredClone(/** @type {NotificationPublication} */(value));
}
/** @param {NotificationPreferences} preferences @param {number} now @param {string} timeZone */
export function notificationQuietNow(preferences,now,timeZone){
 const p=assertNotificationPreferences(preferences);if(!p.quietEnabled)return false;
 // Installation supplies its actual timezone; never silently use a browser/host timezone.
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));
 /** @param {string} value */
 const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3));
 const hour=Number(parts.find(part=>part.type==='hour')?.value??0),minute=Number(parts.find(part=>part.type==='minute')?.value??0),current=hour*60+minute,start=minutes(p.quietStart),end=minutes(p.quietEnd);
 return start<end?current>=start&&current<end:start>end&&(current>=start||current<end);
}
/** @param {NotificationEvent} event @param {NotificationPreferences} preferences @param {{technicalAuthorized?:boolean,now?:number,timeZone?:string}} [options] */
export function notificationVisible(event,preferences,{technicalAuthorized=false,now=Date.now(),timeZone}={}){
 const p=assertNotificationPreferences(preferences),kind=NOTIFICATION_KINDS[event?.kind];
 if(!kind||!p.enabled||!p.categories[kind.category]||kind.audience==='technical'&&(!technicalAuthorized||!p.technicalMode)||!timeZone||notificationQuietNow(p,now,timeZone))return false;
 return true;
}
/** Consumer baseline suppresses history and suppressed events never replay after setting changes.
 * It only displays server-verified DTOs; calling this is not a producer/verification route.
 * @param {{timeZone?:string,technicalAuthorized?:boolean,maxVisible?:number}} [options] */
export function createPortalNotificationQueue({timeZone,technicalAuthorized=false,maxVisible=3}={}){
 if(typeof timeZone!=='string'||!timeZone||!Number.isInteger(maxVisible)||maxVisible<1||maxVisible>5)throw Error('Explicit notification display context required');
 new Intl.DateTimeFormat('en',{timeZone});
 let initialized=false;
 /** @type {Set<string>} */const seen=new Set();
 /** @type {NotificationToast[]} */let queue=[];
 /** @param {number} now */
 function current(now){queue=queue.filter(toast=>toast.expiresAt>now);return structuredClone(queue);}
 /** @param {NotificationEvent[]} events @param {NotificationPreferences} preferences @param {number} [now] */
 function ingest(events,preferences,now=Date.now()){
  const p=assertNotificationPreferences(preferences),baseline=!initialized;
  initialized=true;
  /** @type {NotificationToast[]} */const emitted=[];
  for(const event of events){
   if(!event||event.schema!==NOTIFICATION_SCHEMA||!Number.isSafeInteger(event.sequence)||!token(event.id)||!Object.hasOwn(NOTIFICATION_KINDS,event.kind)||event.verified!==true||!NOTIFICATION_REVIEW_PATHS.includes(event.href)||typeof event.summary!=='string'||event.summary.length>400||!Number.isFinite(Date.parse(event.observedAt)))continue;
   const key=event.id;
   if(seen.has(key))continue;
   seen.add(key);
   if(seen.size>1024){const oldest=seen.values().next().value;if(oldest)seen.delete(oldest);}
   if(baseline||event.acknowledgedAt||!notificationVisible(event,p,{technicalAuthorized,now,timeZone}))continue;
   emitted.push({key,event:structuredClone(event),expiresAt:now+p.durationSeconds*1000});
  }
  queue=[...queue.filter(toast=>notificationVisible(toast.event,p,{technicalAuthorized,now,timeZone})),...emitted].slice(-maxVisible);
  current(now);
  return structuredClone(emitted.filter(toast=>queue.some(item=>item.key===toast.key)));
 }
 /** @param {string} id */
 function dismiss(id){queue=queue.filter(toast=>toast.key!==id);}
 /** @param {number} ms */
 function delay(ms){if(Number.isFinite(ms)&&ms>0)queue=queue.map(toast=>({...toast,expiresAt:toast.expiresAt+Math.min(ms,60000)}));}
 function clear(){queue=[];}
 return{ingest,current,dismiss,delay,clear};
}
/** Adapters may register these descriptors over the same execute owner. Technical read is
 * deliberately marked technicalScope; renderer preferences never grant that permission. */
/** @param {number} max */
const str=max=>({type:'string',minLength:1,maxLength:max});
/** @param {number} min @param {number} [max] */
const integer=(min,max)=>({type:'integer',minimum:min,...max===undefined?{}:{maximum:max}});
/** @param {Record<string,any>} properties @param {string[]} [required] */
const obj=(properties,required=Object.keys(properties))=>({type:'object',additionalProperties:false,properties,required});
export const NOTIFICATION_OPERATION_DESCRIPTORS=Object.freeze([
 {name:'notifications.read',operation:'list',title:'Read retained important business updates',readOnly:true,inputSchema:obj({afterSequence:integer(0),limit:integer(1,100)},[])},
 {name:'notifications.event.read',operation:'read',title:'Read one original business update',readOnly:true,inputSchema:obj({id:str(160)})},
 {name:'notifications.technical.read',operation:'list',title:'Read assigned agent and developer updates',readOnly:true,technicalScope:true,inputSchema:obj({afterSequence:integer(0),limit:integer(1,100)},[])},
 {name:'notifications.preferences.read',operation:'preferences',title:'Read notification display preferences',readOnly:true,inputSchema:obj({})},
 {name:'notifications.preferences.save',operation:'preferences-save',title:'Save this account’s notification display preferences',readOnly:false,inputSchema:obj({requestId:str(160),expectedRevision:integer(0),preferences:{type:'object'}})},
 {name:'notifications.request.read',operation:'request',title:'Reconcile an original notification settings change',readOnly:true,inputSchema:obj({requestId:str(160)})},
 {name:'notifications.acknowledge',operation:'acknowledge',title:'Acknowledge one update without approving or completing work',readOnly:false,inputSchema:obj({id:str(160),requestId:str(160)})},
 {name:'notifications.publication.read',operation:'publication',title:'Reconcile one original source-backed publication',readOnly:true,technicalScope:true,inputSchema:obj({eventId:str(160)})},
 {name:'notifications.publish',operation:'publish',title:'Record an independently source-verified meaningful work transition',readOnly:false,technicalScope:true,inputSchema:obj({event:{type:'object'}})}
].map(value=>Object.freeze({...value,resource:'notifications'})));
