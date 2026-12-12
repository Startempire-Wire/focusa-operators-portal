/** Agent-independent numeric reports. Reads the installation's typed business-data feed only. */
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {resolve,relative,isAbsolute} from 'node:path';
import {buildForecastReports} from '../shared/business-forecast-math.mjs';
export function createBusinessOutlookSource({installationId,binding=null,readInputs=null,now=Date.now,maxAgeMs=21600000}={}){
 if(typeof installationId!=='string'||!installationId||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<60000||maxAgeMs>604800000||readInputs!==null&&typeof readInputs!=='function')throw Error('Explicit bounded business outlook binding required');
 if(binding&&(binding.installationId!==installationId||!binding.scope||binding.scope.installationId!==installationId||!isAbsolute(binding.root??'')||typeof binding.file!=='string'||!/^[a-zA-Z0-9_-]+\.json$/.test(binding.file)))throw Error('Business outlook source belongs to a different installation');
 const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
 if(binding)buildForecastReports({scope:binding.scope,asOf:new Date(now()).toISOString(),inputs:{}});
 const base=(status,message)=>({status,message,checkedAt:new Date(now()).toISOString(),pack:null});
 return async requestedInstallation=>{
  if(requestedInstallation!==installationId)throw Error('Business outlook installation mismatch');
  if(!binding)return base('not-connected','Business outlook reports will appear automatically when the required business records are connected. No sample figures are used.');
  try{
   let input;
   if(readInputs)input=await readInputs({installationId});
   else{
    const root=realpathSync(binding.root),marker=JSON.parse(readFileSync(resolve(root,'.portal-business-source.json'),'utf8'));if(marker.installationId!==installationId)throw Error('Source assignment mismatch');
    const file=realpathSync(resolve(root,binding.file)),child=relative(root,file);if(child.startsWith('..')||isAbsolute(child)||statSync(file).size>2097152)throw Error('Unassigned source');
    input=JSON.parse(readFileSync(file,'utf8'));
   }
   if(input?.schema!=='portable-business-forecast-inputs.v1'||canonical(input.scope)!==canonical(binding.scope)||input.installationId!==installationId||!Number.isFinite(Date.parse(input.asOf))||Date.parse(input.asOf)>now()+60000||!input.inputs||typeof input.inputs!=='object')throw Error('Unverified business outlook packet');
   if(now()-Date.parse(input.asOf)>maxAgeMs)return {...base('stale','The business outlook records need a fresh check. Older numbers are not presented as current.'),sourceDate:input.asOf};
   const pack=buildForecastReports({scope:binding.scope,asOf:input.asOf,inputs:input.inputs,limit:10});
   return {...base('connected','Reports are calculated automatically from connected records. Each report keeps its original source dates.'),sourceDate:input.asOf,pack};
  }catch{return base('unavailable','The business outlook records could not be checked. No balance or forecast has been assumed.');}
 };
}
