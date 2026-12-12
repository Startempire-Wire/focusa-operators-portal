import{execFile}from'node:child_process';
/** Optional cloud adapter. All provider identity/custody comes from deployment. */
export function createGogCalendarSource({installationId,sourceId,binary,account,calendarId,environment=()=>process.env,execute=null,now=Date.now}={}){
 if(![installationId,sourceId,account,calendarId].every(x=>typeof x==='string'&&x.length>0&&x.length<=500&&!/[\x00-\x20]/.test(x))||typeof binary!=='string'||!binary.startsWith('/')||typeof environment!=='function')throw Error('Explicit installed calendar provider binding required');
 const run=execute??(({file,args,env,signal})=>new Promise((resolve,reject)=>execFile(file,args,{env,signal,timeout:18000,maxBuffer:2000000,windowsHide:true},(error,stdout,stderr)=>{if(error){const m=String(stderr??'').match(/(?:retry[-_ ]?after|retryDelay)[\s:="]+(\d+)/i);const e=Error('The calendar source read did not finish.');e.retryAfterMs=m?Math.max(60000,Number(m[1])*1000):60000;reject(e);}else resolve(stdout);}))); 
 return async function readSource(request){
  if(request.installationId!==installationId||request.sourceId!==sourceId)throw Error('Calendar source binding mismatch');
  const args=['calendar','events',calendarId,'--from',request.windowStart,'--to',request.windowEnd,'--max',String(request.maxEvents),'--timezone',request.timeZone,'--sort','start','--order','asc','--account',account,'--json','--no-input','--readonly','--gmail-no-send'];
  const raw=await run({file:binary,args,env:await environment(),signal:request.signal});
  const d=typeof raw==='string'?JSON.parse(raw):raw;
  if(!d||!Array.isArray(d.events)||typeof d.nextPageToken!=='string'&&d.nextPageToken!==undefined&&d.nextPageToken!==null)throw Error('Calendar provider response was not recognized');
  return{installationId,sourceId,windowStart:request.windowStart,windowEnd:request.windowEnd,timeZone:request.timeZone,checkedAt:new Date(now()).toISOString(),events:d.events,hasMore:Boolean(d.nextPageToken)||d.events.length>=request.maxEvents};
 };
}
