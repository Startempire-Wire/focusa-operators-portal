/** On-demand approved metadata only. No scans, secrets, wake calls or remote execution. */
import {execFile as run}from'node:child_process';import{promisify}from'node:util';
const execFile=promisify(run),id=v=>typeof v==='string'&&/^[A-Za-z0-9._:@+-]{1,128}$/.test(v);
export function createAdminNetworkCollector({installationId,cloudDeviceId,assignedDeviceIds,services=[],execute=execFile,now=Date.now}={}){
 const valid=id(installationId)&&id(cloudDeviceId)&&Array.isArray(assignedDeviceIds)&&assignedDeviceIds.includes(cloudDeviceId)&&assignedDeviceIds.every(id)&&Array.isArray(services)&&services.length<=30&&services.every(s=>s&&typeof s.label==='string'&&s.label.length<100&&/^[A-Za-z0-9@._-]+\.service$/.test(s.unit)&&typeof s.user==='boolean');
 return async({installationId:requested,allowedDeviceIds})=>{
  if(!valid||requested!==installationId||!Array.isArray(allowedDeviceIds)||allowedDeviceIds.some(d=>!assignedDeviceIds.includes(d)))throw Error('network_scope_unavailable');
  const at=new Date(now()).toISOString(),observations=new Map(),allowed=new Set(allowedDeviceIds);
  const results=await Promise.allSettled([execute('/usr/bin/tailscale',['status','--json'],{timeout:8000,maxBuffer:1000000}),...services.map(s=>execute('/usr/bin/systemctl',[...(s.user?['--user']:[]),'show',s.unit,'--property=ActiveState','--value'],{timeout:5000,maxBuffer:4096}))]);
  if(results[0].status==='fulfilled')try{
   const data=JSON.parse(results[0].value.stdout);
   // An installation restored on another machine must not inherit its network.
   if(data.BackendState==='Running'&&data.Self?.ID===cloudDeviceId){
    for(const row of [data.Self,...Object.values(data.Peer??{})]){
     if(!row||!allowed.has(row.ID)||typeof row.Online!=='boolean')continue;
     observations.set(row.ID,{deviceId:row.ID,connectivity:row.Online?'online':'offline',observedAt:at,source:'Private-network status',softwareCoverage:'not-checked',software:[],agents:[]});
    }
   }
  }catch{/* A failed network observation does not erase separately observed local services. */}
  if(allowed.has(cloudDeviceId)){const local=observations.get(cloudDeviceId)??{deviceId:cloudDeviceId,connectivity:'unknown',observedAt:null,source:null,software:[],agents:[]};local.softwareCoverage='partial';local.software=services.map((s,i)=>{const result=results[i+1],state=result.status==='fulfilled'?result.value.stdout.trim():null;return{name:s.label,version:null,state:state==='active'?'running':state==='inactive'||state==='failed'?'stopped':'not-checked',observedAt:result.status==='fulfilled'?at:null,source:result.status==='fulfilled'?'Local service manager':null};});observations.set(cloudDeviceId,local);}
  return{schemaVersion:1,installationId,devices:[...observations.values()],connections:[...allowed].filter(d=>d!==cloudDeviceId).map(d=>({fromDeviceId:cloudDeviceId,toDeviceId:d,label:'Private Tailscale connection',state:'configured',observedAt:at,source:'Explicit installation connection; reachability not tested'})),softwareAcknowledgments:[]};
 };
}
