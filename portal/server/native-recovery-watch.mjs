#!/usr/bin/env node
/** One existing-clock invocation. No timer, discovery, alternate actor or blind resend. */
import{createHash,randomUUID}from'node:crypto';
import{readFileSync,lstatSync,realpathSync,openSync,closeSync,writeFileSync,fsyncSync,renameSync}from'node:fs';
import{isAbsolute,resolve,dirname}from'node:path';
import{fileURLToPath}from'node:url';
import{createPrivilegedPortalControl,readPortalControlConfig}from'../packages/agent-setup/portal-control.mjs';
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9._:@+]{1,120}$/.test(v),fail=message=>{throw Error(message);};
const scopeHash=(installationId,actor)=>createHash('sha256').update(JSON.stringify({actor,installationId})).digest('hex');
export function createNativeRecoveryWatch({controls,state,installationId,actor,now=Date.now,newRequestId=randomUUID,intervalMs=60000}={}){
 if(!controls||typeof controls.execute!=='function'||typeof controls.catalog!=='function'||!state||typeof state.load!=='function'||typeof state.save!=='function'||!token(installationId)||!token(actor)||!Number.isInteger(intervalMs)||intervalMs<30000||intervalMs>300000)fail('Explicit existing-clock recovery control binding required');
 const commands=new Set(controls.catalog().map(item=>item.name));if(!['recovery.read','recovery.request.read','recovery.tick'].every(name=>commands.has(name)))fail('Reviewed recovery controls are not installed; no substitute operation was run');
 let pending=null;
 async function run(){
  let original=await state.load();if(original&&(original.schema!=='native-recovery-watch.v1'||original.installationId!==installationId||original.actor!==actor||!token(original.requestId)||!Number.isSafeInteger(original.expectedRevision)||original.expectedRevision<0||!['pending','confirmed','rejected'].includes(original.state)||!Number.isFinite(Date.parse(original.startedAt))))fail('Original watch custody does not match this installation and actor');
  if(original?.state!=='pending'&&original&&now()-Date.parse(original.startedAt)<intervalMs)return{state:'waiting',message:'The existing watch is within its allowed interval. Nothing was repeated.'};
  if(!original||original.state!=='pending'){
   const read=await controls.execute('recovery.read'),view=read.result;if(read.state!=='read'||view?.schema!=='portal-operator-recovery.v1'||view.installationId!==installationId||view.saveScope!==scopeHash(installationId,actor)||!Number.isSafeInteger(view.revision)||view.revision<0)fail('Assigned recovery status could not be verified');
   original={schema:'native-recovery-watch.v1',installationId,actor,requestId:newRequestId(),expectedRevision:view.revision,state:'pending',startedAt:new Date(now()).toISOString()};if(!token(original.requestId))fail('Invalid original watch reference');await state.save(original);
  }
  // Existing SDK independently checks the original actor-scoped hash receipt before
  // returning confirmed. For retained intents it NEVER blindly resends a POST.
  const result=await controls.execute('recovery.tick',{expectedRevision:original.expectedRevision,requestId:original.requestId});
  if(!['confirmed','rejected'].includes(result.state))return{state:'uncertain',requestId:original.requestId,message:'The original watch admission still needs checking. No replacement request was sent.'};
  await state.save({...original,state:result.state});
  return{state:result.state,requestId:original.requestId,message:result.state==='confirmed'?'The original technical watch admission was verified. Individual function results remain separate.':'The original technical watch was rejected. No repair is claimed.'};
 }
 return()=>pending??(pending=run().finally(()=>pending=null));
}
/** Caller holds its existing native flock across load/save/run; files contain no credentials. */
export function nativeRecoveryWatchState(path){
 if(!isAbsolute(path??'')||resolve(path)!==path)fail('Canonical private watch cursor required');const directory=dirname(path),dir=lstatSync(directory);if(realpathSync(directory)!==directory||!dir.isDirectory()||(dir.mode&0o777)!==0o700||dir.uid!==process.getuid())fail('Existing private watch directory required');
 function check(){const stat=lstatSync(path);if(!stat.isFile()||stat.isSymbolicLink()||realpathSync(path)!==path||(stat.mode&0o777)!==0o600||stat.uid!==process.getuid()||stat.size>4096)fail('Original watch cursor must remain private and bounded');}
 return{async load(){try{check();return JSON.parse(readFileSync(path,'utf8'));}catch(error){if(error.code==='ENOENT')return null;throw error;}},async save(value){try{check();}catch(error){if(error.code!=='ENOENT')throw error;}const temp=path+'.'+randomUUID()+'.tmp',fd=openSync(temp,'wx',0o600);try{writeFileSync(fd,JSON.stringify(value)+'\n');fsyncSync(fd);}finally{closeSync(fd);}renameSync(temp,path);const d=openSync(directory,'r');try{fsyncSync(d);}finally{closeSync(d);}}};
}
export async function nativeRecoveryWatchMain(argv=process.argv.slice(2)){
 if(argv.length!==4||argv[0]!=='--config'||argv[2]!=='--cursor')fail('Use the existing private control config and private original-watch cursor');
 const config=readPortalControlConfig(argv[1]);if(!config.technicalScope)fail('The watch requires its existing assigned technical control account');
 const controls=createPrivilegedPortalControl({configFile:argv[1]}),run=createNativeRecoveryWatch({controls,state:nativeRecoveryWatchState(argv[3]),installationId:config.installationId,actor:config.actor});
 const result=await run();process.stdout.write(JSON.stringify(result)+'\n');if(['uncertain','rejected'].includes(result.state))process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))nativeRecoveryWatchMain().catch(()=>{process.stderr.write(JSON.stringify({state:'unconfirmed',message:'The existing technical watch could not be confirmed. Its original private request, if saved, was retained; no substitute route was used.'})+'\n');process.exitCode=1;});
