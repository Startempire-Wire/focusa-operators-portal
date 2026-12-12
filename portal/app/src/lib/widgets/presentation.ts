import type {BoardSnapshot,WidgetLayout,WidgetView} from './types';
const sourceLabels:Record<string,string>={current:'Current source checked',verified:'Source checked',recorded:'Saved source',stale:'Older source',partial:'Incomplete information','not-connected':'Connection needed',not_connected:'Connection needed',unavailable:'Source unavailable',unknown:'Not yet checked',paused:'Checks paused',pending:'Check waiting',failed:'Source needs attention',error:'Source needs attention','needs-verification':'Needs checking'};
const agentLabels:Record<string,string>={idle:'Ready for work','not-started':'Not started',queued:'Work waiting',working:'Working',running:'Working',waiting:'Waiting for someone',blocked:'Needs help','needs-you':'Needs your decision',complete:'Agent reports finished',completed:'Agent reports finished',unknown:'Not yet reported',unassigned:'No partner assigned','not-assigned':'No partner assigned',note:'Reported update','needs-owner':'Needs your decision','reported-complete':'Agent reports finished'};
export const sourceLabel=(status:string)=>sourceLabels[status]??'Not yet checked';
export const agentLabel=(status:string)=>agentLabels[status]??'Not yet reported';
export function metricText(metric:WidgetView['metric'],locale='en-US'){
 if(metric.value===null||metric.value===undefined||metric.value===''||typeof metric.value==='number'&&!Number.isFinite(metric.value))return 'Not yet reported';
 if(typeof metric.value==='number'&&metric.format==='money'){
  if(!metric.currency||!/^[A-Z]{3}$/.test(metric.currency))return 'Currency not recorded';
  try{return new Intl.NumberFormat(locale,{style:'currency',currency:metric.currency}).format(metric.value);}catch{return 'Money format needs checking';}
 }
 if(typeof metric.value==='number')return new Intl.NumberFormat(locale).format(metric.value);
 return metric.value;
}
export const qualifierText=(value:string)=>value?.trim()||'This number has not been independently checked.';
export function formattedDate(value:string|null|undefined,locale:string,timeZone:string){if(!value||!Number.isFinite(Date.parse(value)))return'Not recorded';try{return new Intl.DateTimeFormat(locale,{timeZone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));}catch{return'Office time is not configured';}}
export function layoutOnly(widgets:readonly WidgetLayout[]):WidgetLayout[]{return widgets.map(w=>({id:w.id,typeId:w.typeId,x:w.x,y:w.y,w:w.w,h:w.h,config:Object.fromEntries(Object.entries(w.config??{}).filter(([key,value])=>['title','showMetric','collapsed','period','limit','mobileLimit'].includes(key)&&value!==undefined).sort(([a],[b])=>a.localeCompare(b)))}));}
export const layoutSignature=(widgets:readonly WidgetLayout[])=>JSON.stringify(layoutOnly(widgets).sort((a,b)=>a.id.localeCompare(b.id)));
export function orderedLayout(widgets:readonly WidgetLayout[]):WidgetLayout[]{return layoutOnly(widgets).sort((a,b)=>a.y-b.y||a.x-b.x||a.id.localeCompare(b.id));}
/** Parent owns any action authority. These evidence links are read-only office routes. */
export function safeEvidenceHref(value:string|undefined):string|null{if(!value||!value.startsWith('/')||value.startsWith('//')||/[\u0000-\u0020\\]/.test(value))return null;try{const u=new URL(value,'https://office.invalid');if([...u.searchParams.keys()].some(key=>/token|secret|password|authorization|signature|jwt/i.test(key))||/token=|secret=|password=/i.test(u.hash))return null;return /^\/(today|work|money|briefings|knowledge|search|talk|help)(\/|$)/.test(u.pathname)?u.pathname+u.search+u.hash:null;}catch{return null;}}

export function confirmedSaveMessage(submitted:readonly WidgetLayout[],expectedRevision:number,result:BoardSnapshot){
 const applied=result.appliedRevision??(result.duplicate?null:result.revision);
 if(!Number.isSafeInteger(result.revision)||!Array.isArray(result.widgets)||applied===null||!Number.isSafeInteger(applied)||applied<=expectedRevision||result.revision<applied)throw Error('Original save not confirmed');
 if(result.revision!==applied||layoutSignature(result.widgets)!==layoutSignature(submitted))return 'Your earlier save was recorded. The board has changed since then. Showing the latest saved layout.';
 return 'Your layout is saved.';
}
