import{buildBusinessInsights}from'./business-insights.mjs';
const groups=new Set(['decisions','follow-through','agenda','money','changes','review']);
const token=value=>typeof value==='string'&&/^[-A-Za-z0-9_:@.]{1,120}$/.test(value);
/** Explicit source bindings, not a type-name heuristic or a manually filled KPI. */
export function createBusinessInsightCardSource({installationId,sourceActor,mappings,readBusiness,approvedLinkOrigins=[],now=Date.now}){
 if(!token(installationId)||!token(sourceActor)||typeof readBusiness!=='function'||!mappings||typeof mappings!=='object'||Object.values(mappings).some(id=>!groups.has(id))||new Set(Object.values(mappings)).size!==Object.values(mappings).length)throw Error('Explicit business insight card bindings required');
 return async request=>{
  if(request?.installationId!==installationId||!Array.isArray(request.typeIds))throw Error('Insight installation mismatch');
  const business=await readBusiness(sourceActor),checkedAt=new Date(now()).toISOString();
  const insight=buildBusinessInsights({installationId,sourceInstallationId:installationId,business,approvedLinkOrigins,now:now(),maxRows:120});
  const sources={};for(const typeId of request.typeIds){const group=insight.groups.find(group=>group.id===mappings[typeId]);if(!group)continue;
   sources[typeId]={schema:'business-insight-card-source.v1',installationId,typeId,checkedAt,sourceRevision:insight.revision,approvedLinkOrigins:[...approvedLinkOrigins],insightGroup:group,sourceConnected:business.available===true,connected:business.available===true&&group.rows.length>0,businessInsights:group.priority?{priority:group.priority,sourceStatus:'current',checkedAt,sourceDate:group.sourceDate,maxAgeMs:300000}:null};
  }return{installationId,sources};
 };
}
/** A checked connection is not a claim that every original matter is current or complete. */
export function insightCardView(typeId,raw,{installationId,now=Date.now()}={}){
 if(raw?.schema!=='business-insight-card-source.v1')return null;
 const group=raw.insightGroup,checked=Date.parse(raw.checkedAt);
 if(raw.installationId!==installationId||raw.typeId!==typeId||!groups.has(group?.id)||!Array.isArray(group.rows)||group.rows.length>120||!Number.isFinite(checked)||checked>now+60000)throw Error('Invalid scoped insight card source');
 const fresh=now-checked<=300000,connected=raw.connected===true&&group.rows.length>0;
 return{sourceStatus:connected?(fresh?'current':'stale'):'not-connected',sourceMessage:connected?'Original dates and exact business states are kept on each matter.':'The operating partner is preparing this business view.',sourceVerified:connected&&fresh,sourceDate:group.sourceDate??null,observedAt:raw.checkedAt,verifiedAt:raw.checkedAt,metric:{label:group.title,value:null,qualifier:'Source-backed business matters; no completed outcome is implied'},evidence:[],actions:connected?[{id:'open-records',label:'Open related records',available:true,effect:'read-only',href:group.id==='money'?'/money':group.id==='agenda'?'/today?view=desk':group.id==='changes'?'/activity':'/work'}]:[],insightGroup:structuredClone(group),insightOrigins:[...(raw.approvedLinkOrigins??[])]};
}
