import {projectNativePredictions} from './native-prediction-projection.mjs';
/** Mount behind the existing authenticated bridge; actor never comes from request JSON. */
export function createPredictionHistoryHttp({store,focusaReader=null,focusaActor=null,readBusinessOutlook=null,readArchiveOutlook=null,actors,origin,path='/api/chat/predictions',sourceLimit=20,sourceTimeoutMs=8000,now=Date.now,onEffect=null}) {
 const token=v=>typeof v==='string'&&/^[-A-Za-z0-9@._+]{1,120}$/.test(v);
 if(!store||!['read','issue','recordOutcome','rateHelpfulness','checkRequest'].every(k=>typeof store[k]==='function')||!Array.isArray(actors)||!actors.length||actors.some(a=>!token(a))||typeof origin!=='string'||new URL(origin).origin!==origin||typeof path!=='string'||!/^\/api\/[a-zA-Z0-9/_-]+$/.test(path)||!Number.isInteger(sourceLimit)||sourceLimit<1||sourceLimit>100||!Number.isInteger(sourceTimeoutMs)||sourceTimeoutMs<1||sourceTimeoutMs>30000||focusaReader&&(!token(focusaActor)||typeof focusaReader.recent!=='function')||onEffect!==null&&typeof onEffect!=='function')throw Error('Explicit bounded prediction HTTP bindings required');
 const allowed=new Set(actors),cacheMs=30000;let cached=null,pending=null;
 const stamp=()=>{const value=now();if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid source clock');return new Date(value).toISOString();};
 const status=(state,message,checkedAt=null,count=null)=>({status:state,message,checkedAt,count,limit:sourceLimit,countQualifier:'Records returned by the latest bounded source read, not a complete business forecast count.'});
 const absent=status('not-connected','The prediction service is not connected for this office. Saved forecasts are unchanged.');
 const send=(res,code,value)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
 async function source(installationId){
  if(!focusaReader)return absent;
  if(cached&&cached.installationId===installationId&&now()-cached.at>=0&&now()-cached.at<cacheMs)return cached.value;
  if(pending)return pending.view;
  const attempt={view:null,raw:null};pending=attempt;let timer;
  attempt.raw=Promise.resolve().then(()=>focusaReader.recent(focusaActor,{limit:sourceLimit}));
  attempt.view=Promise.race([attempt.raw,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('timeout'),{status:504})),sourceTimeoutMs);})]).then(value=>{
   if(value?.installationId!==installationId||value.scopeVerified!==true||!['focusa-scoped-read','focusa-explicit-cli-read'].includes(value.origin)||!Array.isArray(value.records)||value.records.length>sourceLimit)throw Error('invalid source');
   return {...status('connected','Native predictions are read directly from the assigned prediction service. Saved local forecasts remain separate.',stamp(),value.records.length),...projectNativePredictions(value.records),sequence:value.sequence??null,learning:value.learning??null,calibration:value.calibration??null,metacognition:value.metacognition??null};
  }).catch(error=>status(error?.status===429?'waiting':error?.status===401||error?.status===403?'access-needed':'unavailable',error?.status===429?'The prediction service is temporarily limiting reads. No forecast result is assumed.':error?.status===401||error?.status===403?'The prediction service needs its approved sign-in checked. Saved forecasts are unchanged.':'The prediction service could not be checked. Saved forecasts are unchanged.',stamp())).then(value=>{cached={at:now(),installationId,value};return value;}).finally(()=>clearTimeout(timer));
  // Never begin a second CLI read while an uncertain first execution is outstanding.
  void attempt.raw.then(()=>attempt.view,()=>attempt.view).finally(()=>{if(pending===attempt)pending=null;});
  return attempt.view;
 }
 async function handle(req,res,actor){
  try{
   const url=new URL(req.url,origin);if(url.origin!==origin||url.pathname!==path)return send(res,404,{error:'This forecast page is not available.'});
   if(!allowed.has(actor))return send(res,403,{error:'Forecast history is not available for this account.'});
   if(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'Open your private office before checking or saving forecasts.'});
   if(req.method==='GET'){
    if([...url.searchParams.keys()].some(k=>k!=='requestId')||url.searchParams.getAll('requestId').length>1)return send(res,400,{error:'Use the original forecast request reference.'});
    const requestId=url.searchParams.get('requestId');if(requestId!==null)return send(res,200,{receipt:await store.checkRequest(actor,requestId)});
    const snapshot=await store.read(actor);return send(res,200,{...snapshot,focusa:await source(snapshot.installationId),archiveOutlook:readArchiveOutlook?await readArchiveOutlook({actor,requestedInstallation:snapshot.installationId}):null,businessOutlook:readBusinessOutlook?await readBusinessOutlook(snapshot.installationId):null});
   }
   if(req.method!=='POST')return send(res,405,{error:'This forecast action is not available.'});
   if(url.search)return send(res,400,{error:'Use one forecast action at a time.'});
   if(req.headers.origin!==origin)return send(res,403,{error:'Open your private office before saving forecasts.'});
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return send(res,415,{error:'The forecast action could not be read.'});
   let size=0,parts=[];for await(const part of req){const chunk=Buffer.isBuffer(part)?part:Buffer.from(part);size+=chunk.length;if(size>24000)return send(res,413,{error:'This forecast action is too large.'});parts.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{return send(res,400,{error:'The forecast action could not be read.'});}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['operation','predictionId','input','requestId','expectedSequence'].includes(k))||!['helpfulness','issue','outcome'].includes(body.operation)||!token(body.requestId)||Object.hasOwn(body,'expectedSequence')&&(!Number.isSafeInteger(body.expectedSequence)||body.expectedSequence<0)||body.operation==='issue'&&Object.hasOwn(body,'predictionId')||body.operation!=='issue'&&!token(body.predictionId))return send(res,400,{error:'Use one approved forecast action. Accounts and permissions cannot be changed here.'});
   const value=body.operation==='helpfulness'?await store.rateHelpfulness(actor,body.predictionId,body.input,body.requestId,body.expectedSequence??null):body.operation==='issue'?await store.issue(actor,body.input,body.requestId,body.expectedSequence??null):await store.recordOutcome(actor,body.predictionId,body.input,body.requestId,body.expectedSequence??null);
   if(!value.duplicate&&onEffect){try{const queued=onEffect({kind:'prediction-history-changed',installationId:value.installationId,sequence:value.appliedSequence,operation:body.operation});if(queued&&typeof queued.catch==='function')void queued.catch(()=>{});}catch{/* A notification failure cannot undo an already committed original request. */}}
   return send(res,200,value);
  }catch(error){if(!res.headersSent)return send(res,[400,403,404,409].includes(error.status)?error.status:500,{error:[400,403,404,409].includes(error.status)?error.message:'Forecast history could not be checked or saved. Keep the original request for checking.'});res.end();}
 }
 return{handle};
}
