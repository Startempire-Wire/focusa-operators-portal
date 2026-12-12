import{portalProfile,refreshBusinessSettings}from'./installation';
export const officeLive=$state({state:'connecting',checkedAt:null as string|null,lastError:false});
let users=0,close:(()=>void)|null=null;
/** One shared stream + one bounded fallback per open page, not per card/provider. */
export function startOfficeLive(){
 if(typeof window==='undefined')return()=>{};users++;if(close)return()=>{if(--users===0){close?.();close=null;}};
 let stream:EventSource|null=null,timer:ReturnType<typeof setTimeout>|null=null,disposed=false,queued=false,reconnectTimer:ReturnType<typeof setTimeout>|null=null;
 const pulse=()=>{if(disposed||document.hidden||queued)return;queued=true;queueMicrotask(()=>{queued=false;if(disposed||document.hidden)return;officeLive.checkedAt=new Date().toISOString();window.dispatchEvent(new Event('portal:live-update'));});};
 const schedule=()=>{if(timer)clearTimeout(timer);const seconds=portalProfile.updates?.refreshSeconds??30;timer=setTimeout(()=>{if(!document.hidden)pulse();schedule();},seconds*1000);};
 const connect=()=>{if(disposed||document.hidden||stream)return;stream=new EventSource('/api/chat/portal-events');stream.addEventListener('deployment-version',event=>{try{window.dispatchEvent(new CustomEvent('pwa:deployment-version',{detail:JSON.parse((event as MessageEvent).data)}));}catch{}});stream.addEventListener('open',()=>{if(reconnectTimer)clearTimeout(reconnectTimer);reconnectTimer=null;officeLive.state='live';officeLive.lastError=false;});stream.addEventListener('workforce-capacity',event=>{try{const detail=JSON.parse((event as MessageEvent).data);window.dispatchEvent(new CustomEvent('portal:workforce-capacity',{detail}));}catch{}});stream.addEventListener('office-changed',()=>{pulse();void refreshBusinessSettings().catch(()=>{});});stream.addEventListener('check-delayed',()=>{officeLive.lastError=true;officeLive.state='delayed';});stream.onerror=()=>{if(!reconnectTimer)reconnectTimer=setTimeout(()=>{reconnectTimer=null;if(stream?.readyState!==EventSource.OPEN){officeLive.state='reconnecting';officeLive.lastError=true;}},10000);};};
 const visibility=()=>{if(document.hidden){stream?.close();stream=null;officeLive.state='paused';}else{connect();pulse();schedule();}};
 const changed=()=>schedule();document.addEventListener('visibilitychange',visibility);window.addEventListener('online',visibility);window.addEventListener('portal:settings-published',changed);connect();schedule();
 close=()=>{disposed=true;stream?.close();if(reconnectTimer)clearTimeout(reconnectTimer);if(timer)clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',visibility);window.removeEventListener('portal:settings-published',changed);};
 return()=>{if(--users===0){close?.();close=null;}};
}
