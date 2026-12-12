#!/usr/bin/env node
/** Local-only setup bundle. No shell, network, provider, credential or deployment API. */
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,readFileSync,opendirSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve,join,parse,sep} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import productVersion from '../../version.json' with {type:'json'};
export const KIT_VERSION=productVersion.version;
export const MODULES=Object.freeze({office:'core-template',cms:'core-template',reports:'connection-required',requests:'connection-required',booking:'connection-required',documents:'connection-required',clients:'integration-required',approvals:'integration-required',billing:'integration-required',automations:'approved-routine-pack-required',alerts:'producer-and-destination-required'});
const PACK_NAMES={'general-services':'General services','professional-services':'Professional services',nonprofit:'Nonprofit','field-services':'Field services'};
export const INDUSTRIES=Object.freeze(Object.keys(PACK_NAMES));
const fail=code=>{throw Object.assign(Error(code),{code});};
const secretLike=/-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+\S+|\bsk-(?:proj-|live_)?[A-Za-z0-9_-]{12,}|\b(?:ghp_|github_pat_)[A-Za-z0-9_]{12,}|\b(?:api[_ -]?key|password|refresh[_ -]?token|CLOUDFLARE_API_TOKEN)\s*[:=]\s*\S+/i;
function shape(v,keys,code){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!==[...keys].sort().join(','))fail(code);}
function text(v,max=100){return typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[\x00-\x1f<>]/.test(v)&&!secretLike.test(v);}
const actor=v=>text(v,120)&&/^[a-zA-Z0-9@._+-]+$/.test(v);
export function validateManifest(v){
 shape(v,['schemaVersion','installationId','hostname','business','branding','access','modules','industryPack','releaseDigest'],'invalid_manifest_fields');
 if(v.schemaVersion!==1||typeof v.installationId!=='string'||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(v.installationId)||v.installationId.length>60)fail('invalid_manifest_version_or_installation');
 if(typeof v.hostname!=='string'||v.hostname.length>253||v.hostname!==v.hostname.toLowerCase()||!v.hostname.includes('.')||v.hostname.split('.').some(x=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||/^\d+(?:\.\d+){3}$/.test(v.hostname))fail('invalid_hostname');
 shape(v.business,['name','assistantName','introduction','locale','timeZone'],'invalid_business_fields');
 if(!Object.values(v.business).every(x=>text(x)))fail('invalid_business_text');
 try{new Intl.DateTimeFormat(v.business.locale,{timeZone:v.business.timeZone});}catch{fail('invalid_business_clock');}
 const named=Object.hasOwn(v.branding??{},'portalName');
 shape(v.branding,named?['accentColor','portalName']:['accentColor'],'invalid_branding_fields');
 if(named&&!text(v.branding.portalName,72))fail('invalid_portal_name');
 if(typeof v.branding.accentColor!=='string'||!/^#[a-f0-9]{6}$/i.test(v.branding.accentColor))fail('invalid_brand_color');
 shape(v.access,['ownerActors','viewerActors'],'invalid_access_fields');
 for(const key of ['ownerActors','viewerActors'])if(!Array.isArray(v.access[key])||v.access[key].length>30||v.access[key].some(x=>!actor(x))||new Set(v.access[key]).size!==v.access[key].length)fail('invalid_actor_bindings');
 if(!v.access.ownerActors.length||v.access.ownerActors.some(x=>v.access.viewerActors.includes(x)))fail('explicit_nonoverlapping_owner_bindings_required');
 if(!Array.isArray(v.modules)||v.modules.length>Object.keys(MODULES).length||new Set(v.modules).size!==v.modules.length||v.modules.some(x=>!Object.hasOwn(MODULES,x))||!['office','cms'].every(x=>v.modules.includes(x)))fail('invalid_modules');
 if(!INDUSTRIES.includes(v.industryPack))fail('invalid_industry_pack');
 if(typeof v.releaseDigest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(v.releaseDigest))fail('pinned_release_digest_required');
 const result=structuredClone(v);result.modules.sort();result.access.ownerActors.sort();result.access.viewerActors.sort();return result;
}
const canonical=v=>JSON.stringify(v&&typeof v==='object'?Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):Object.fromEntries(Object.keys(v).sort().map(k=>[k,JSON.parse(canonical(v[k]))])):v);
const sha=v=>createHash('sha256').update(v).digest('hex');
export const fingerprint=v=>sha(canonical(validateManifest(v)));
const json=v=>JSON.stringify(v,null,2)+'\n';
function noLinks(path){const absolute=resolve(path),parts=absolute.slice(parse(absolute).root.length).split(sep).filter(Boolean);let current=parse(absolute).root;for(const part of parts){current=join(current,part);if(existsSync(current)){if(lstatSync(current).isSymbolicLink())fail('symlink_path_refused');}}return absolute;}
function readJson(path){noLinks(path);const stat=lstatSync(path);if(!stat.isFile()||stat.size>16000)fail('bounded_regular_json_required');try{return JSON.parse(readFileSync(path,'utf8'));}catch{fail('invalid_json');}}
export const readManifest=path=>validateManifest(readJson(path));
export function plan(manifest){const m=validateManifest(manifest);return {kitVersion:KIT_VERSION,manifestFingerprint:fingerprint(m),installationId:m.installationId,publicOrigin:'https://'+m.hostname,industryPack:m.industryPack,modules:m.modules.map(id=>({id,state:MODULES[id],active:false})),sourceBinding:null,actions:[{phase:'init',scope:'local-neutral-bundle',implemented:true},{phase:'provision',scope:'host-storage-tls-access',implemented:false,authorization:'existing approved deployment route; resolve costs and reserved decisions'},{phase:'connect',scope:'explicit business accounts and protected secret references',implemented:false},{phase:'deploy',scope:'verified pinned release and migrations',implemented:false},{phase:'accept',scope:'real browser/business effects, isolation and off-host restore',implemented:false}],release:{requestedDigest:m.releaseDigest,artifactVerified:false},externalActionsExecuted:0,deployed:false,businessAcceptance:'not-tested'};}
const htmlEscape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function bundleFiles(manifest,directory){
 const m=validateManifest(manifest),origin='https://'+m.hostname,stateRoot=join(resolve(directory),'state');
 const publicProfile={portalName:m.branding.portalName??'Focusa Operators Portal',businessName:m.business.name,assistantName:m.business.assistantName,tagline:m.business.introduction,logo:'/icons/office.svg',locale:m.business.locale,timeZone:m.business.timeZone,accentColor:m.branding.accentColor,links:[]};
 const protectedInstallation={schema:1,installationId:m.installationId,publicOrigin:origin,stateRoot,ownerActors:m.access.ownerActors,viewerActors:m.access.viewerActors,sourceBinding:null,selectedModules:m.modules,industryPack:m.industryPack,releaseDigest:m.releaseDigest,credentialsConfigured:false,deployed:false};
 const skill=readFileSync(new URL('./skills/portable-portal-setup/SKILL.md',import.meta.url),'utf8');
 return {
  'manifest.private.json':json(m),
  'public/portal-profile.json':json(publicProfile),
  'public/icons/office.svg':'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#374151"/><text x="32" y="44" text-anchor="middle" font-family="sans-serif" font-size="36" fill="white">O</text></svg>\n',
  'public/user-guide.html':`<!doctype html><html lang="en"><meta charset="utf-8"><title>${htmlEscape(m.business.name)} — setup guide</title><main><h1>${htmlEscape(m.business.name)}</h1><p>This is a local setup bundle, not a launched business office.</p><p>Business records are not connected. The setup agent must verify sign-in, connections, real work and recovery before handoff.</p></main></html>\n`,
  'server/installation.private.json':json(protectedInstallation),
  'state/.portal-installation.json':json({schema:1,installationId:m.installationId,customerRecords:0,sourceBinding:null}),
  'capabilities.json':json({schema:1,installationId:m.installationId,capabilities:m.modules.map(id=>({id,state:MODULES[id],active:false})),note:'Selection is setup intent, not installed or working functionality.'}),
  'industry-pack.json':json({schema:1,id:m.industryPack,version:'1.0.0',name:PACK_NAMES[m.industryPack],state:'neutral-template-only',terminology:{work:m.industryPack==='nonprofit'?'Support request':'Service request',contact:'Contact',appointment:'Appointment'},forms:[],routines:[],sourceBindings:[],authorityGranted:false}),
  'setup-plan.json':json(plan(m)),
  'agent/SKILL.md':skill,
  'docs/operator-handoff.md':`# ${m.business.name}\n\nLocal bundle for ${origin}. Nothing has been deployed or connected.\n\nUse the reviewed release digest from the manifest, independently authorized accounts, isolated storage, existing deployment and credential tools, and the installation acceptance runbook. Do not copy another business's data or authentication.\n\nThe public profile changes appearance only. Server identity labels are unverified configuration intent until the real access service admits those identities. Source binding is intentionally null; no provider or source-custody marker is created.\n\nA valid local doctor receipt is not business acceptance, a restore proof, or a promise of continuous availability.\n`
 };
}
const expectedHashes=files=>Object.fromEntries(Object.entries(files).map(([p,content])=>[p,sha(content)]));
function verifyStructure(root,names){
 const directories=new Map([['',new Set()]]);
 for(const name of names){const parts=name.split('/');for(let i=0;i<parts.length;i++){const parent=parts.slice(0,i).join('/');if(!directories.has(parent))directories.set(parent,new Set());directories.get(parent).add(parts[i]);}}
 for(const [relative,allowed]of directories){const dir=join(root,relative),stat=lstatSync(dir);if(!stat.isDirectory()||stat.isSymbolicLink())fail('bundle_symlink_or_directory_refused');const handle=opendirSync(dir);let count=0;try{let entry;while((entry=handle.readSync())!==null){if(!allowed.has(entry.name)||++count>allowed.size)fail('unexpected_or_missing_bundle_files');if(entry.isSymbolicLink())fail('bundle_symlink_refused');}if(count!==allowed.size)fail('unexpected_or_missing_bundle_files');}finally{handle.closeSync();}}
}
function kitDigest(){return sha(Buffer.concat([readFileSync(fileURLToPath(import.meta.url)),readFileSync(new URL('./skills/portable-portal-setup/SKILL.md',import.meta.url))]));}
export function doctor(directory){
 const target=noLinks(directory);if(!existsSync(target)||!lstatSync(target).isDirectory())fail('bundle_directory_required');
 const manifest=readManifest(join(target,'manifest.private.json')),receipt=readJson(join(target,'init.receipt.json'));shape(receipt,['kitVersion','kitDigest','manifestFingerprint','createdAt','files','deployed','businessAcceptance'],'invalid_receipt');
 if(receipt.kitVersion!==KIT_VERSION||receipt.kitDigest!==kitDigest()||receipt.manifestFingerprint!==fingerprint(manifest)||receipt.deployed!==false||receipt.businessAcceptance!=='not-tested'||!Number.isFinite(Date.parse(receipt.createdAt)))fail('receipt_mismatch');
 const files=bundleFiles(manifest,target),hashes=expectedHashes(files);if(canonical(receipt.files)!==canonical(hashes))fail('receipt_file_manifest_mismatch');
 verifyStructure(target,[...Object.keys(files),'init.receipt.json']);
 for(const [name,expected]of Object.entries(hashes)){const p=join(target,name),stat=lstatSync(p);if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==Buffer.byteLength(files[name])||sha(readFileSync(p))!==expected)fail('generated_file_changed');}
 if(process.platform!=='win32'){
  if((lstatSync(target).mode&0o077)!==0)fail('bundle_directory_not_private');
  for(const name of ['manifest.private.json','server/installation.private.json','init.receipt.json'])if((lstatSync(join(target,name)).mode&0o077)!==0)fail('server_metadata_not_private');
 }
 return {kitVersion:KIT_VERSION,installationId:manifest.installationId,manifestFingerprint:fingerprint(manifest),status:process.platform==='win32'?'local-bundle-valid-permissions-unchecked':'local-bundle-valid',checks:{manifest:true,fileIntegrity:true,privateMetadata:process.platform!=='win32',permissionMethod:process.platform==='win32'?'not-checked':'posix-mode',sourceBinding:'unconfigured',providerCalls:0},deployment:'not-attempted',artifactVerification:'not-attempted',businessAcceptance:'not-tested',backupRestoreAcceptance:'not-tested',readyForCustomerUse:false};
}
export function initialize(manifest,directory){
 const m=validateManifest(manifest),target=noLinks(directory);
 if(target===parse(target).root||target===resolve(homedir())||target===resolve(process.cwd())||['/bin','/boot','/dev','/etc','/lib','/lib64','/proc','/root','/run','/sbin','/sys','/usr','/var'].some(p=>target===p||target.startsWith(p+'/')))fail('unsafe_target_directory');
 const parent=dirname(target);if(!existsSync(parent)||!lstatSync(parent).isDirectory())fail('existing_parent_directory_required');
 if(existsSync(target)){
  if(!lstatSync(target).isDirectory()||!existsSync(join(target,'init.receipt.json')))fail('existing_target_refused');
  const status=doctor(target);if(status.manifestFingerprint!==fingerprint(m))fail('conflicting_manifest');return {...status,created:false,idempotent:true};
 }
 const files=bundleFiles(m,target);mkdirSync(target,{mode:0o700});
 for(const [name,content]of Object.entries(files)){const path=join(target,name);mkdirSync(dirname(path),{recursive:true,mode:0o700});writeFileSync(path,content,{flag:'wx',mode:name.startsWith('public/')?0o644:0o600});}
 const receipt={kitVersion:KIT_VERSION,kitDigest:kitDigest(),manifestFingerprint:fingerprint(m),createdAt:new Date().toISOString(),files:expectedHashes(files),deployed:false,businessAcceptance:'not-tested'};writeFileSync(join(target,'init.receipt.json'),json(receipt),{flag:'wx',mode:0o600});
 return {...doctor(target),created:true,idempotent:false};
}
export function run(argv){
 const [command,...args]=argv;if(!['validate','plan','init','doctor'].includes(command))fail('supported_commands_validate_plan_init_doctor');const allowed=command==='doctor'?['--directory']:command==='init'?['--manifest','--directory']:['--manifest'];const flags={};
 for(let i=0;i<args.length;i+=2){const key=args[i],value=args[i+1];if(!allowed.includes(key)||Object.hasOwn(flags,key)||!value||value.startsWith('--'))fail('invalid_command_arguments');flags[key]=value;}
 if(allowed.some(k=>!Object.hasOwn(flags,k)))fail('missing_command_argument');
 if(command==='doctor')return doctor(flags['--directory']);const m=readManifest(flags['--manifest']);if(command==='validate')return {valid:true,kitVersion:KIT_VERSION,manifestFingerprint:fingerprint(m),sourceBinding:null,deployed:false};if(command==='plan')return plan(m);return initialize(m,flags['--directory']);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(json(run(process.argv.slice(2))).trimEnd());}catch(error){console.error(json({ok:false,code:error.code??'local_setup_failed',deployed:false,externalActionsExecuted:0}).trimEnd());process.exitCode=2;}
}
