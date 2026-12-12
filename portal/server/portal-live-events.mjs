import {validateDeployment} from './pwa-deployment-version.mjs';
import {assertWorkforceResult} from '../shared/workforce-contract.mjs';
/** A single private local-change stream. It never calls a provider or executes work. */
export function createPortalLiveEvents({canRead,readKey,maxStreams=8,pollMs=2000,leaseMs=45000,readResources=null,resourceIntervalMs=5000,now=Date.now,subscribeDeployment=null}){
 const streams=new Set();return{open(req,res,actor){
  if(!canRead(actor))return false;if(streams.size>=maxStreams)return false;
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no','X-Content-Type-Options':'nosniff'});res.flushHeaders();streams.add(res);let previous=null,resourceCheckedAt=null,resourceBusy=false,resourceDenied=false,closed=false,stopDeployment=null;
  if(typeof subscribeDeployment==='function'){try{const stop=subscribeDeployment(actor,value=>{if(closed)return;try{const descriptor=validateDeployment(value,value?.appId);res.write('event: deployment-version\ndata: '+JSON.stringify(descriptor)+'\n\n');}catch{/* Invalid metadata never becomes a new interface version. */}});if(typeof stop==='function')stopDeployment=stop;}catch{res.write('event: pwa-update-unavailable\ndata: {}\n\n');}}
  // Reuse this stream's existing tick. There is no resource timer or provider refresh.
  function capacityTick(){if(typeof readResources!=='function'||closed||resourceBusy||resourceDenied||resourceCheckedAt!==null&&now()-resourceCheckedAt<resourceIntervalMs)return;resourceBusy=true;resourceCheckedAt=now();Promise.resolve().then(()=>readResources(actor)).then(value=>{if(closed||!value)return;const envelope=assertWorkforceResult(value);if(envelope.kind!=='resources')throw Error('Unexpected capacity event');res.write('event: workforce-capacity\ndata: '+JSON.stringify({schema:envelope.schema,installationId:envelope.installationId,saveScope:envelope.saveScope,kind:'resources',resources:envelope.resources})+'\n\n');}).catch(error=>{if(error?.status===403)resourceDenied=true;}).finally(()=>{resourceBusy=false;});}
  let tickBusy=false;
  function publishKey(value){if(closed)return;const key=JSON.stringify(value);if(key!==previous){previous=key;res.write('event: office-changed\ndata: '+JSON.stringify({checkedAt:new Date().toISOString()})+'\n\n');}else res.write(': live\n\n');}
  function delayed(){if(!closed)res.write('event: check-delayed\ndata: {}\n\n');}
  function tick(){if(closed||tickBusy)return;tickBusy=true;try{capacityTick();const value=readKey(actor);if(value&&typeof value.then==='function'){Promise.resolve(value).then(publishKey,delayed).catch(delayed).finally(()=>{tickBusy=false;});}else{publishKey(value);tickBusy=false;}}catch{delayed();tickBusy=false;}}

  tick();const timer=setInterval(tick,pollMs),lease=setTimeout(()=>res.end(),leaseMs);timer.unref();lease.unref();res.once('close',()=>{closed=true;stopDeployment?.();clearInterval(timer);clearTimeout(lease);streams.delete(res);});return true;
 },close(){for(const res of streams)res.end();streams.clear();}};
}
