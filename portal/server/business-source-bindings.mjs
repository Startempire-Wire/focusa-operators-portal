/** Server-only installation binding. Never accept this structure from a browser. */
import {isAbsolute,resolve,relative,sep} from 'node:path';
const ADAPTERS=new Set(['requests','mail','arrivals','trackers']);
const token=v=>typeof v==='string'&&/^[A-Za-z0-9@._+-]{1,160}$/.test(v);
export function validateBusinessSourceBinding(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('source_binding_required');
 const fields=['schema','installationId','account','requestActor','readActors','root','paths','enabled','assistantName','documentBusinessName','trackers'];
 if(Object.keys(value).some(k=>!fields.includes(k))||value.schema!==1||!token(value.installationId)||!token(value.account)||!value.account.includes('@')||!token(value.requestActor)||!Array.isArray(value.readActors)||!value.readActors.length||value.readActors.some(x=>!token(x)))throw Error('invalid_source_binding');
 if(typeof value.root!=='string'||!isAbsolute(value.root)||resolve(value.root)!==value.root||value.root===sep||!Array.isArray(value.enabled)||new Set(value.enabled).size!==value.enabled.length||value.enabled.some(x=>!ADAPTERS.has(x)))throw Error('invalid_source_scope');
 if(!value.paths||typeof value.paths!=='object'||Array.isArray(value.paths)||Object.keys(value.paths).some(k=>!['requests','mail','arrivals'].includes(k)))throw Error('invalid_source_paths');
 for(const [key,path]of Object.entries(value.paths)){if(typeof path!=='string'||!path||isAbsolute(path)||path.includes('\\')||path.split('/').some(p=>p==='..'||p==='.'||!p)||relative(value.root,resolve(value.root,path)).startsWith('..'+sep))throw Error('invalid_source_paths');}
 for(const key of value.enabled)if(key!=='trackers'&&!value.paths[key])throw Error('source_path_required');
 for(const key of ['assistantName','documentBusinessName'])if(typeof value[key]!=='string'||!value[key].trim()||value[key].length>100||/[\x00-\x1f<>]/.test(value[key]))throw Error('invalid_source_labels');
 if(!Array.isArray(value.trackers)||value.trackers.length>2||value.trackers.some(t=>!t||Object.keys(t).sort().join(',')!=='id,kind'||!['bill','payment'].includes(t.kind)||typeof t.id!=='string'||!/^[A-Za-z0-9_-]{10,160}$/.test(t.id))||new Set(value.trackers.map(t=>t.kind)).size!==value.trackers.length||value.enabled.includes('trackers')&&!value.trackers.length)throw Error('invalid_tracker_binding');
 const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};return freeze({...structuredClone(value),root:resolve(value.root)});
}
export function resolveBoundSourcePath(binding,adapter){
 if(!binding.enabled.includes(adapter)||!binding.paths[adapter])throw Error('source_not_enabled');
 return resolve(binding.root,binding.paths[adapter]);
}
export function disconnectedBusinessSources(){return {available:false,current:false,items:[],sources:[{id:'business-connections',state:'unavailable',checkedAt:null,expiresAt:null,message:'Business records are not connected for this office yet.'}],coverage:'No business account or saved records were read.'};}
