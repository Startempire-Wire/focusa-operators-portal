/** An original connection incident wakes its assigned operating partner once. */
import{readFileSync}from'node:fs';
export function createPortalOperatorDispatch({installationId,agentId,rpcModule,configPath,contextPath,call=null,loadConfig=()=>JSON.parse(readFileSync(configPath,'utf8'))}={}){
 const token=v=>typeof v==='string'&&/^[-A-Za-z0-9._:@]{1,120}$/.test(v);
 if(!token(installationId)||!token(agentId)||typeof rpcModule!=='string'||!rpcModule.startsWith('/')||typeof configPath!=='string'||!configPath.startsWith('/')||typeof contextPath!=='string'||!contextPath.startsWith('/'))throw Error('Explicit operating-partner route required');
 return async request=>{
  if(request.installationId!==installationId||request.assignedActor!==agentId||!token(request.requestId)||!token(request.sourceId)||!token(request.optionId))throw Error('Operating-partner incident scope mismatch');
  const config=loadConfig(),gateway=config.gateway,auth=gateway?.auth,port=gateway?.port??18789,trusted=auth?.mode==='trusted-proxy';
  if(gateway?.mode==='remote'||!Number.isInteger(port)||port<1||port>65535||trusted&&(gateway.bind!=='loopback'||!auth.password)||!trusted&&!auth?.token)throw Error('Approved local operating-partner route unavailable');
  const invoke=call??(await import(rpcModule)).callGatewayFromCli,url=`ws://127.0.0.1:${port}`;
  const message=['A business-data connection requires its assigned operating partner. This is an authorized technical setup/repair task, not homework for the business owner.',
   'Incident: '+JSON.stringify({installationId,sourceId:request.sourceId,optionId:request.optionId,cardTypes:request.cardTypes,state:request.state,originalRequestId:request.requestId}),
   'Read the protected installation context at '+contextPath+'. Inspect only the assigned connection and its approved records. Preserve current work, business data, credentials, pauses and original effect identities.',
   'Use the existing cloud tools and source routes. Investigate the cause; perform the safe already-authorized correction and independently repeat the original failed function. Do not create a monitor, guess figures, fabricate missing historical evidence, resend mail, schedule a customer meeting, publish or make a financial action.',
   'Do not edit portal source/runtime files being changed by the primary portal worker. If historical evidence cannot be recovered, retain that exact uncertainty and report the authoritative reason; do not simply relabel the source healthy.',
   'Save a concise protected repair receipt with this original request ID, actions, source evidence, outcome and any remaining blocker. Routing or this task finishing is not proof the connection works. Report material recovery through the existing status route in plain language.'].join('\n');
  const result=await invoke('agent',{config,...trusted?{url,expectUrl:url,password:auth.password}:{},json:true,timeout:'6000'},{agentId,sessionKey:`agent:${agentId}:portal-connections:${installationId}`,message,idempotencyKey:request.requestId,deliver:false,channel:'webchat'},{progress:false,deviceIdentity:null,expectFinal:false,clientName:'gateway-client',mode:'backend',requireLocalBackendSharedAuth:!trusted,useStoredDeviceAuth:false,sharedStateMode:'read-only',scopes:['operator.admin','operator.read','operator.write']});
  if(!['accepted','ok'].includes(result?.status)||result.runId!==request.requestId)throw Error('Original operating-partner admission was not confirmed');
  return{accepted:true,reference:result.runId,phase:'queued'};
 };
}
