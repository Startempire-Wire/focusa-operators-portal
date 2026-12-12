#!/usr/bin/env node
import{extendedPathAllowed}from'../../shared/portal-extended-controls.mjs';
import {PORTAL_SETTINGS_MAX_BYTES} from '../../shared/portal-payload-limits.mjs';
/** Privileged typed API client. Configuration, secret and original intent stay private. */
import {lstatSync,realpathSync,readFileSync,readdirSync,mkdirSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync} from 'node:fs';
import {resolve,dirname,isAbsolute,join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createPortalControls,portalControlCatalog,canonicalPortalIntent} from '../../shared/portal-agent-controls.mjs';
const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
function privateFile(path,max){
 if(typeof path!=='string'||!isAbsolute(path)||resolve(path)!==path||realpathSync(path)!==path)fail('private_path_required','Use a canonical private file path.');
 const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o777)!==0o600||st.uid!==process.getuid()||st.size>max)fail('private_file_required','The private file must be owner-only, regular and within its size limit.');return readFileSync(path,'utf8');
}
export function readPortalControlConfig(configFile){
 let c;try{c=JSON.parse(privateFile(configFile,16000));}catch(error){if(error.code?.startsWith('private_'))throw error;fail('invalid_control_config','The private portal control configuration could not be read.');}
 const keys=['schema','installationId','origin','baseUrl','mode','actor','secretFile','journalDirectory','technicalScope'];
 if(!c||Array.isArray(c)||Object.keys(c).sort().join(',')!==keys.sort().join(',')||c.schema!==1||!/^[-A-Za-z0-9_]{1,80}$/.test(c.installationId)||!/^[-A-Za-z0-9@._+]{1,120}$/.test(c.actor)||!['native-bridge','portable-bridge'].includes(c.mode)||typeof c.technicalScope!=='boolean')fail('invalid_control_config','Use the documented explicit portal control configuration.');
 let origin,base;try{origin=new URL(c.origin);base=new URL(c.baseUrl);}catch{fail('invalid_control_origin','Use the approved origin and bridge address.');}
 const originValid=origin.origin===c.origin&&origin.protocol==='https:'&&!origin.username&&!origin.password;
 const baseValid=base.origin===c.baseUrl&&!base.username&&!base.password&&(base.origin===origin.origin||base.protocol==='http:'&&['127.0.0.1','[::1]','localhost'].includes(base.hostname));
 if(!originValid||!baseValid)fail('invalid_control_origin','The bridge must be loopback or the exact approved HTTPS origin.');
 if(!isAbsolute(c.journalDirectory)||resolve(c.journalDirectory)!==c.journalDirectory)fail('private_journal_required','Use an explicit private original-intent directory.');
 return Object.freeze({...c});
}
function privateJournal(directory,namespace){
 const syncDirectory=path=>{const fd=openSync(path,'r');try{fsyncSync(fd);}finally{closeSync(fd);}};
 try{mkdirSync(directory,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
 if(realpathSync(directory)!==directory){fail('private_journal_required','The original-intent directory cannot be a symlink.');}
 const st=lstatSync(directory);if(!st.isDirectory()||(st.mode&0o777)!==0o700||st.uid!==process.getuid())fail('private_journal_required','Use an owner-only original-intent directory.');
 const archive=join(directory,'confirmed');try{mkdirSync(archive,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}const ast=lstatSync(archive);if(realpathSync(archive)!==archive||!ast.isDirectory()||(ast.mode&0o777)!==0o700||ast.uid!==process.getuid())fail('private_journal_required','The confirmed-intent archive must remain private.');
 const prefix=createHash('sha256').update(namespace).digest('hex').slice(0,24)+'-';
 const path=key=>{if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid original-intent key');return join(directory,prefix+key+'.private.json');};
 const encode=value=>JSON.stringify(value)+'\n';
 return {
  async get(key){for(const dest of [path(key),join(archive,path(key).slice(directory.length+1))]){try{return JSON.parse(privateFile(dest,2000000));}catch(e){if(e.code!=='ENOENT')throw e;}}return null;},
  async create(key,value){try{privateFile(join(archive,path(key).slice(directory.length+1)),2000000);return false;}catch(e){if(e.code!=='ENOENT')throw e;}let fd;try{fd=openSync(path(key),'wx',0o600);}catch(e){if(e.code==='EEXIST')return false;throw e;}try{writeFileSync(fd,encode(value));fsyncSync(fd);}finally{closeSync(fd);}syncDirectory(directory);return true;},
  async set(key,value){const active=path(key),archived=join(archive,active.slice(directory.length+1));let old=active;try{privateFile(old,2000000);}catch(e){if(e.code!=='ENOENT')throw e;old=archived;privateFile(old,2000000);}const temp=old+'.'+randomUUID()+'.tmp';const fd=openSync(temp,'wx',0o600);try{writeFileSync(fd,encode(value));fsyncSync(fd);}finally{closeSync(fd);}renameSync(temp,old);if(value.state==='confirmed'&&old===active)renameSync(active,archived);syncDirectory(directory);syncDirectory(archive);},
  async list({resource,saveScope}){const names=readdirSync(directory).filter(n=>n.startsWith(prefix)&&/^[a-f0-9-]+\.private\.json$/.test(n));if(names.length>200)fail('intent_journal_bound','The private intent journal needs maintenance before another publication.');const values=[];for(const name of names){const record=JSON.parse(privateFile(join(directory,name),2000000));if(record.resource===resource&&record.saveScope===saveScope)values.push({key:name.slice(prefix.length,-13),record});}return values;}
 };
}
export function createPrivilegedPortalControl({configFile,fetchImpl=fetch}={}){
 const c=readPortalControlConfig(configFile),secret=privateFile(c.secretFile,4096).trim();
 if(secret.length<32||secret.length>512||/[\x00-\x20]/.test(secret))fail('invalid_bridge_custody','The protected bridge credential could not be used.');
 const namespace=JSON.stringify({installationId:c.installationId,origin:c.origin,mode:c.mode,actor:c.actor});
 const journal=privateJournal(c.journalDirectory,namespace);
 return createPortalControls({installationId:c.installationId,technicalScope:c.technicalScope,journal,request:async({method,path,body,signal})=>{
  const target=new URL(path,c.baseUrl);if(target.origin!==c.baseUrl||!extendedPathAllowed(target.pathname)&&!/^\/api\/chat\/(?:portal-settings|widget-board|predictions|workforce|evidence|calendar(?:\/(?:settings|share))?|business|reports(?:\/[a-f0-9]{32})?|notifications|technical\/network)$/.test(target.pathname))fail('control_route_refused','This endpoint is not a typed portal control.');
  const headers=c.mode==='native-bridge'?{'x-simplylucy-bridge':secret,'x-simplylucy-actor':c.actor,'x-simplylucy-surface':c.technicalScope?'technical':'office'}:{'x-portal-bridge-secret':secret,'x-portal-actor':c.actor};
  Object.assign(headers,{origin:c.origin,...body?{'content-type':'application/json'}:{}});
  const response=await fetchImpl(target.href,{method,headers,redirect:'error',credentials:'omit',cache:'no-store',signal,...body?{body:JSON.stringify(body)}:{}});
  let result;try{result=await response.json();}catch{fail('unverifiable_control_response','The portal did not return a verifiable data result.');}
  if(!response.ok)throw Object.assign(Error('The portal refused this typed operation.'),{code:'portal_request_rejected',status:response.status});
  if(target.pathname==='/api/chat/portal-settings'||target.pathname.startsWith('/api/chat/calendar')||target.pathname==='/api/chat/business'||target.pathname==='/api/chat/workforce'||target.pathname==='/api/chat/evidence'||target.pathname==='/api/chat/notifications'||/^\/api\/chat\/reports(?:\/[a-f0-9]{32})?$/.test(target.pathname)){
   const expected=createHash('sha256').update(canonicalPortalIntent({installationId:c.installationId,actor:c.actor})).digest('hex'),view=target.pathname.startsWith('/api/chat/calendar')?(Object.hasOwn(result,'receipt')?result.receipt:result):target.pathname==='/api/chat/business'||target.pathname==='/api/chat/workforce'||target.pathname==='/api/chat/evidence'||target.pathname.startsWith('/api/chat/reports')?result:Object.hasOwn(result,'receipt')?result.receipt:result;
   if(view&&view.saveScope!==expected)fail('control_scope_mismatch','The portal response does not match the approved installation and actor.');
  }
  if(target.pathname==='/api/chat/widget-board'){const expected=createHash('sha256').update(canonicalPortalIntent({installationId:c.installationId,actor:c.actor})).digest('hex');const view=Object.hasOwn(result,'receipt')?result.receipt:result;if(view&&(view.actorScope!==expected||view.saveScope!==expected.slice(0,24)))fail('control_scope_mismatch','The board response does not match the approved installation and actor.');}
  return result;
 }});
}
export async function portalControlMain(argv=process.argv.slice(2)){
 if(argv.length===1&&argv[0]==='catalog'){process.stdout.write(JSON.stringify({schema:'portal-control-catalog.v1',commands:portalControlCatalog()},null,2)+'\n');return;}
 if(argv.length===3&&argv[0]==='catalog'&&argv[1]==='--config'){const c=readPortalControlConfig(argv[2]);process.stdout.write(JSON.stringify({schema:'portal-control-catalog.v1',commands:portalControlCatalog({technicalScope:c.technicalScope})},null,2)+'\n');return;}
 const command=argv[0],options={};for(let n=1;n<argv.length;n+=2){if(!['--config','--input'].includes(argv[n])||!argv[n+1]||options[argv[n]])fail('invalid_control_arguments','Use a typed command, --config private-file and optional --input private-file.');options[argv[n]]=argv[n+1];}
 if(!command||!options['--config'])fail('invalid_control_arguments','A typed command and private configuration file are required.');
 const control=createPrivilegedPortalControl({configFile:options['--config']});
 const input=options['--input']?JSON.parse(privateFile(options['--input'],command.startsWith('settings.')?PORTAL_SETTINGS_MAX_BYTES:400000)):{};
 const result=await control.execute(command,input);process.stdout.write(JSON.stringify(result)+'\n');if(['uncertain','not-submitted','original-exists','rejected'].includes(result.state))process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))portalControlMain().catch(e=>{process.stderr.write(JSON.stringify({error:e.code??'portal_control_failed',message:'The typed portal operation did not complete. Its original saved intent, if any, remains available for checking.'})+'\n');process.exitCode=1;});
