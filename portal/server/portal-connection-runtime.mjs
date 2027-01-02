import{insightCardView}from'./business-insight-card-source.mjs';
/** Trusted, installation-bound adapter routing. No credentials, timers or provider discovery. */
import {createHash} from 'node:crypto';
import {setImmediate as yieldTurn} from 'node:timers/promises';
import {BUSINESS_WIDGETS,widgetDefinition,normalizeWidgetSource} from '../shared/business-widgets.mjs';
import {createPortalConnections} from './portal-connections.mjs';
import {portalConnectionsHttp} from './portal-connections-http.mjs';

const canonical=value=>JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
const hash=value=>createHash('sha256').update(canonical(value)).digest('hex');
const pair=(sourceId,optionId)=>JSON.stringify([sourceId,optionId]);
const failure=(status,message)=>{throw Object.assign(Error(message),{status});};
const validDate=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const unknown=()=>({state:'unknown'}),disconnected=()=>({state:'not-connected'});
const copy=value=>structuredClone(value);

export function createPortalConnectionRuntime({db,installationId,owners,readers=[],config,providers,manualFinance=null,onNeedsOperator=null,canResolveOperator=null,origin,now=Date.now}){
 if(!config||typeof config!=='object'||Array.isArray(config)||!Array.isArray(providers)||typeof origin!=='string'||new URL(origin).origin!==origin)throw Error('Explicit protected connection runtime bindings required');
 if(Object.keys(config).some(key=>!['approvedSources','defaults','agentBindings','probeTimeoutMs','onChanged'].includes(key)))throw Error('Unknown protected connection runtime setting');
 const catalog=config.approvedSources??[],agents=copy(config.agentBindings??{}),adapters=new Map();
 for(const provider of providers){
  const source=catalog.find(item=>item.id===provider.sourceId);
  if(!source||!source.options.some(option=>option.id===provider.optionId)||typeof provider.readSnapshot!=='function'||!Array.isArray(provider.cardTypes)||!provider.cardTypes.length||new Set(provider.cardTypes).size!==provider.cardTypes.length||provider.cardTypes.some(typeId=>!source.cardTypes.includes(typeId))||adapters.has(pair(provider.sourceId,provider.optionId)))throw Error('Every adapter needs one unique approved source, option and card-type binding');
  adapters.set(pair(provider.sourceId,provider.optionId),{sourceId:provider.sourceId,optionId:provider.optionId,cardTypes:[...provider.cardTypes],readSnapshot:provider.readSnapshot,cacheable:provider.cacheable!==false});
 }
 for(const source of catalog)for(const option of source.options){const adapter=adapters.get(pair(source.id,option.id));if(!adapter||source.cardTypes.some(typeId=>!adapter.cardTypes.includes(typeId)))throw Error('Every offered source option must actually support its approved card types');}
 const sources=copy(catalog),allTypes=BUSINESS_WIDGETS.map(def=>def.id),cache=new Map(),pending=new Map();let cacheGeneration=0,checking=null,store;
 // Retain only safe display configuration for already admitted board instances.
 const instanceMemory=new Map();
 function validateRequest(request){
  if(!request||request.installationId!==installationId||!Array.isArray(request.typeIds)||request.typeIds.length>24||new Set(request.typeIds).size!==request.typeIds.length||request.typeIds.some(id=>!widgetDefinition(id)))failure(403,'These card records are not available for this business.');
  const instances=request.instances??[];
  if(!Array.isArray(instances)||instances.length>24||new Set(instances.map(item=>item?.id)).size!==instances.length)failure(400,'Use the saved business cards.');
  for(const item of instances){const def=widgetDefinition(item?.typeId);if(!def||!request.typeIds.includes(item.typeId)||typeof item.id!=='string'||!/^[-A-Za-z0-9_]{1,80}$/.test(item.id)||!item.config||typeof item.config!=='object'||Array.isArray(item.config)||Object.keys(item.config).some(key=>!def.configFields.includes(key))||item.config.period!==undefined&&!['7d','30d','quarter','year'].includes(item.config.period)||item.config.limit!==undefined&&(!Number.isInteger(item.config.limit)||item.config.limit<1||item.config.limit>20)||item.config.title!==undefined&&(typeof item.config.title!=='string'||item.config.title.length>80||/[\x00-\x1f<>]/.test(item.config.title))||['showMetric','collapsed'].some(key=>item.config[key]!==undefined&&typeof item.config[key]!=='boolean'))failure(400,'Only approved card display settings can be read.');}
  return{installationId,typeIds:[...request.typeIds].sort(),instances:copy(instances).sort((a,b)=>a.id.localeCompare(b.id))};
 }
 function revision(){return store.read(owners[0]).revision;}
 function prune(){for(const[key,entry]of cache)if(entry.expiresAt<=now())cache.delete(key);while(cache.size>128)cache.delete(cache.keys().next().value);}
 function sanitizeResponse(result,request,sourceId,optionId){
  if(!result||result.installationId!==installationId||result.sourceId!==undefined&&result.sourceId!==sourceId||result.optionId!==undefined&&result.optionId!==optionId||!result.sources||typeof result.sources!=='object'||Array.isArray(result.sources))return{installationId,sources:Object.fromEntries(request.typeIds.map(typeId=>[typeId,unknown()])),instances:{}};
  const output={installationId,sources:{},instances:{}};
  for(const typeId of request.typeIds){const raw=result.sources[typeId];output.sources[typeId]=raw&&typeof raw==='object'&&!Array.isArray(raw)?copy(raw):unknown();}
  for(const instance of request.instances){const raw=result.instances?.[instance.id];if(raw&&typeof raw==='object'&&!Array.isArray(raw))output.instances[instance.id]=copy(raw);}
  return output;
 }
 function cacheLifetime(request,selections,result){
  let lifetime=Math.min(...selections.map(selection=>selection.refreshSeconds*1000),...request.typeIds.map(typeId=>widgetDefinition(typeId).sourceRequirement.maxAgeMs));
  // A cache can shorten freshness, never refresh or extend the source's own dates.
  for(const typeId of request.typeIds){const maxAge=widgetDefinition(typeId).sourceRequirement.maxAgeMs,raws=[result.sources[typeId],...request.instances.filter(item=>item.typeId===typeId).map(item=>result.instances[item.id]).filter(Boolean)];for(const raw of raws){for(const key of ['observedAt','verifiedAt'])if(validDate(raw?.[key]))lifetime=Math.min(lifetime,Math.max(30000,Date.parse(raw[key])+maxAge-now()));if(validDate(raw?.retryAt)&&Date.parse(raw.retryAt)>now())lifetime=Math.min(lifetime,Date.parse(raw.retryAt)-now());}}
  return Math.max(0,lifetime);
 }
 async function readGroup(sourceId,optionId,request,selections,{signal}={}){
  const adapter=adapters.get(pair(sourceId,optionId));if(!adapter)return{installationId,sources:Object.fromEntries(request.typeIds.map(id=>[id,unknown()])),instances:{}};
  // Revocable readers must recheck their protected grant on every read, even for concurrent probes.
  const read=()=>Promise.resolve().then(()=>adapter.readSnapshot({...copy(request),sourceId,optionId,...(signal?{signal}:{})})).then(value=>sanitizeResponse(value,request,sourceId,optionId)).catch(()=>({installationId,sources:Object.fromEntries(request.typeIds.map(id=>[id,{state:'error'}])),instances:{}}));
  if(!adapter.cacheable)return read();
  const key=hash({installationId,revision:revision(),generation:cacheGeneration,sourceId,optionId,request,selections});prune();
  const saved=cache.get(key);if(saved&&saved.expiresAt>now())return copy(saved.value);if(pending.has(key))return copy(await pending.get(key));
  const generation=cacheGeneration;
  const task=read().then(value=>{if(generation===cacheGeneration){cache.set(key,{value:copy(value),expiresAt:now()+cacheLifetime(request,selections,value)});prune();}return value;}).finally(()=>pending.delete(key));pending.set(key,task);return copy(await task);
 }
 function relevantInstances(typeIds){return [...instanceMemory.values()].filter(item=>typeIds.includes(item.typeId));}
 async function checkSource(input){
  const chosen=store.effectiveSelections(input.cardTypes).filter(item=>item.enabled&&item.sourceId===input.sourceId&&item.optionId===input.optionId);
  const typeIds=chosen.length?chosen.map(item=>item.typeId):input.cardTypes;
  const selections=chosen.length?chosen:typeIds.map(typeId=>({typeId,sourceId:input.sourceId,optionId:input.optionId,enabled:true,refreshSeconds:30}));
  const request=validateRequest({installationId,typeIds,instances:relevantInstances(typeIds)}),result=await readGroup(input.sourceId,input.optionId,request,selections,{signal:input.signal});
  const normalized=[],raws=[];
  for(const typeId of typeIds){const instances=request.instances.filter(item=>item.typeId===typeId);if(instances.length)for(const item of instances){const raw=result.instances[item.id]??result.sources[typeId];raws.push(raw);normalized.push(raw?.schema==='business-insight-card-source.v1'?{...insightCardView(typeId,raw,{installationId,now:now()}),sourceVerified:raw.sourceConnected===true&&now()-Date.parse(raw.checkedAt)<=300000}:normalizeWidgetSource(typeId,raw,{now:now(),config:item.config}));}else{const raw=result.sources[typeId];raws.push(raw);normalized.push(raw?.schema==='business-insight-card-source.v1'?{...insightCardView(typeId,raw,{installationId,now:now()}),sourceVerified:raw.sourceConnected===true&&now()-Date.parse(raw.checkedAt)<=300000}:normalizeWidgetSource(typeId,raw,{now:now()}));}}
  const retryTimes=raws.map(raw=>raw?.retryAt).filter(time=>validDate(time)&&Date.parse(time)>now());
  const status=retryTimes.length||raws.some(raw=>raw?.state==='waiting')?'waiting':normalized.length&&normalized.every(item=>item.sourceVerified)?'connected':normalized.some(item=>item.sourceStatus==='error')?'failed':normalized.some(item=>item.sourceStatus==='stale')?'stale':normalized.every(item=>item.sourceStatus==='not-connected')?'not-setup':'failed';
  const verified=normalized.map(item=>item.verifiedAt).filter(validDate);
  const checkedAt=status==='connected'?new Date(Math.min(...verified.map(Date.parse))).toISOString():new Date(now()).toISOString();
  return{installationId,sourceId:input.sourceId,optionId:input.optionId,status,checkedAt,...(retryTimes.length?{retryAt:new Date(Math.max(...retryTimes.map(Date.parse))).toISOString()}:{})};
 }
 store=createPortalConnections({db,installationId,owners,readers,...config,checkSource,onNeedsOperator,canResolveOperator,now,onChanged:event=>{
  cacheGeneration++;cache.clear();
  if(config.onChanged)config.onChanged(event);
 }});
 function ensureChecks(){
  if(checking)return checking;
  checking=(async()=>{
   const selected=store.effectiveSelections(allTypes).filter(item=>item.enabled&&item.sourceId),groups=new Map();for(const item of selected){const key=pair(item.sourceId,item.optionId);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
   const results=[];
   for(const selections of groups.values()){
    const first=selections[0];if(!adapters.has(pair(first.sourceId,first.optionId)))continue;const binding=agents[first.sourceId],actor=binding?.optionIds.includes(first.optionId)&&selections.every(item=>binding.cardTypes.includes(item.typeId))?binding.actor:owners[0];
    try{results.push(await store.check(actor,first.sourceId,first.optionId));await yieldTurn();}catch(error){if(![429,503].includes(error.status))throw error;results.push({check:{sourceId:first.sourceId,optionId:first.optionId,status:'waiting'}});}
   }
   return results;
  })().finally(()=>{checking=null;});return checking;
 }
 function backgroundCheck(){void ensureChecks().then(()=>store.supervise()).catch(()=>{});}
 async function readSnapshot(request){
  const admitted=validateRequest(request),selected=store.effectiveSelections(admitted.typeIds),groups=new Map(),output={installationId,sources:{},instances:{}};
  for(const[id,item]of instanceMemory)if(admitted.typeIds.includes(item.typeId))instanceMemory.delete(id);for(const item of admitted.instances)instanceMemory.set(item.id,item);while(instanceMemory.size>96)instanceMemory.delete(instanceMemory.keys().next().value);
  for(const selection of selected){if(!selection.enabled||!selection.sourceId){output.sources[selection.typeId]=disconnected();for(const instance of admitted.instances.filter(item=>item.typeId===selection.typeId))output.instances[instance.id]=disconnected();continue;}const key=pair(selection.sourceId,selection.optionId);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(selection);}
  await Promise.all([...groups.values()].map(async selections=>{const first=selections[0],typeIds=selections.map(item=>item.typeId),groupRequest=validateRequest({installationId,typeIds,instances:admitted.instances.filter(item=>typeIds.includes(item.typeId))});const result=await readGroup(first.sourceId,first.optionId,groupRequest,selections);Object.assign(output.sources,result.sources);Object.assign(output.instances,result.instances);}));
  // The original admission is rechecked after awaits: a disabled or switched source
  // must not render a late result from its previous selected provider.
  const after=store.effectiveSelections(admitted.typeIds);
  for(const before of selected){const current=after.find(item=>item.typeId===before.typeId);if(canonical(current)!==canonical(before)){output.sources[before.typeId]=current?.enabled&&current.sourceId?unknown():disconnected();for(const item of admitted.instances.filter(item=>item.typeId===before.typeId))output.instances[item.id]=copy(output.sources[before.typeId]);}}
  backgroundCheck();return output;
 }
 const finance = manualFinance && typeof manualFinance.refresh === 'function' ? {
  sourceId:manualFinance.sourceId, optionId:manualFinance.optionId, refresh:manualFinance.refresh, receipt:manualFinance.refreshReceipt
 } : null;
 function cashSelected(actor){
  if(!finance || !owners.includes(actor))return false;
  const [row]=store.effectiveSelections(['cash-position']);
  return !!row?.enabled && row.sourceId===finance.sourceId && row.optionId===finance.optionId;
 }
 async function readPosition(actor,input,signal){
  if(!cashSelected(actor)||actor!==manualFinance.actor||typeof manualFinance.position!=='function'||
     input.installationId!==installationId||input.businessId!==manualFinance.businessId||input.revision!==manualFinance.revision)
   failure(403,'This bank position is not assigned to this office.');
  if(input.sourceId!==finance.sourceId||input.optionId!==finance.optionId||
     (input.obligationsCents!==null&&(!Number.isSafeInteger(input.obligationsCents)||input.obligationsCents<0)))
   failure(400,'Check the assigned bank source and obligations.');
  const revision=store.read(actor).revision;
  const position=await manualFinance.position({obligationsCents:input.obligationsCents,signal});
  if(!cashSelected(actor)||revision!==store.read(actor).revision)failure(409,'Bank selection changed.');
  return {installationId,businessId:manualFinance.businessId,revision:manualFinance.revision,position};
 }
 async function refreshCash(actor,input,signal){
  if(!cashSelected(actor))failure(403,'Only the owner can refresh an enabled bank connection.');
  if(input.sourceId!==finance.sourceId||input.optionId!==finance.optionId||typeof input.requestId!=='string'||!/^[A-Za-z0-9_.:-]{1,120}$/.test(input.requestId))failure(400,'Use the assigned bank connection and one request reference.');
  const revision=store.read(actor).revision;
  const stillSelected=()=>cashSelected(actor)&&store.read(actor).revision===revision;
  const checking=input.operation==='refresh-cash-receipt';
  if(checking&&typeof finance.receipt!=='function')failure(409,'The original bank check cannot be confirmed here.');
  const results=checking?finance.receipt(input.requestId):await finance.refresh(input.requestId,signal,stillSelected);
  if(!stillSelected())failure(409,'Connection changed during refresh. Check the current selection.');
  return {requestId:input.requestId,results};
 }
 async function handle(req,res,actor){
  let url;try{url=new URL(req.url,origin);}catch{return portalConnectionsHttp(req,res,store,actor,origin);}
  const allowed=url.origin===origin&&url.pathname==='/api/chat/portal-settings'&&url.searchParams.getAll('section').length===1&&url.searchParams.get('section')==='connections'&&[...url.searchParams.keys()].every(key=>key==='section')&&store.canRead(actor)&&(!req.headers.origin||req.headers.origin===origin)&&req.headers['sec-fetch-site']!=='cross-site';
  if(req.method==='GET'&&allowed)await ensureChecks();
  return portalConnectionsHttp(req,res,store,actor,origin,{cashSelected,refreshCash,readPosition});
 }
 function revisionKey(actor){const snapshot=store.read(actor);return hash({installationId,saveScope:snapshot.saveScope,revision:snapshot.revision,bindings:snapshot.bindings.map(item=>({typeId:item.typeId,sourceId:item.sourceId,optionId:item.optionId,enabled:item.enabled,status:item.status,checkedAt:item.checkedAt,retryAt:item.retryAt??null,operator:item.operator}))});}
 return{store,readSnapshot,handle,ensureChecks,revisionKey};
}
