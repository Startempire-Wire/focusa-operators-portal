// Private host boundary: no bank credentials, arbitrary URLs or workspace mounts in the web service.
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {request} from 'node:http';
import {isDeepStrictEqual} from 'node:util';
import {createFinanceRunner} from '../portal/server/finance-runner.mjs';

function privatePath(path,kind){
 const stat=lstatSync(path);
 if(!stat[kind]()||stat.uid!==process.getuid()||(stat.mode&0o077)||realpathSync(path)!==path||
    (kind==='isFile'&&(stat.nlink!==1||stat.size>8192)))throw Error('Unsafe finance boundary');
 return path;
}

function collect(socketPath,scope,signal,context){
 const body=JSON.stringify({schema:'portal.finance.collect.v1',...context,scope});
 return new Promise((resolve,reject)=>{
  const req=request({socketPath:privatePath(socketPath,'isSocket'),path:'/collect',method:'POST',signal,agent:false,
   headers:{'content-type':'application/json','content-length':Buffer.byteLength(body)}},res=>{
   const chunks=[];let length=0;
   res.on('error',reject);
   if(res.statusCode!==200||res.headers['content-type']!=='application/json'){
    res.destroy();return reject(Error('Collector unavailable'));
   }
   res.on('data',chunk=>{length+=chunk.length;if(length>16384)res.destroy(Error('Oversized observation'));else chunks.push(chunk);});
   res.on('end',()=>{
    try{
     const reply=JSON.parse(Buffer.concat(chunks));
     if(reply.schema!=='portal.finance.result.v1'||reply.requestId!==context.requestId||reply.trigger!==context.trigger)
      throw Error('Unmatched receipt');
     resolve(reply.observation);
    }catch{reject(Error('Unverified observation'));}
   });
  });
  req.on('error',reject);req.end(body);
 });
}

export function financeOptions(dir,manifest,assignment,connections){
 if(assignment===undefined)return {};
 const {installationId,access:{ownerActors,viewerActors}}=manifest;
 const {businessId,actor,revision,accounts}=assignment??{};
 const scope={installationId,businessId,actor,revision,accounts};
 if(!isDeepStrictEqual(scope,assignment)||ownerActors.length!==1||ownerActors[0]!==actor||viewerActors.length||
    !Array.isArray(accounts)||!accounts.length||accounts.length>2||new Set(accounts.map(a=>a.provider)).size!==accounts.length||
    accounts.some(a=>!isDeepStrictEqual(a,{provider:a.provider,accountRef:a.accountRef,currency:'USD',maxAgeSeconds:a.maxAgeSeconds,deadlineMs:a.deadlineMs})||
      !Number.isInteger(a.deadlineMs)||a.maxAgeSeconds>900))throw Error('Invalid private bank assignment');
 const feed=privatePath(join(dir,'feed'),'isDirectory');
 const expected=structuredClone(scope);
 function permitted(b,operation){
  try{
   const grant=JSON.parse(readFileSync(privatePath(join(feed,'finance-grant.json'),'isFile'),'utf8'));
   return grant.schema==='portal.finance.grant.v1'&&isDeepStrictEqual(grant.scope,expected)&&
    Number.isSafeInteger(grant.expiresAtMs)&&grant.expiresAtMs>Date.now()&&
    b.installationId===installationId&&b.businessId===businessId&&b.revision===revision&&b.actor===actor&&
    accounts.some(a=>a.provider===b.provider&&a.accountRef===b.accountRef&&a.currency===b.currency)&&
    Array.isArray(grant[operation])&&grant[operation].includes(b.provider);
  }catch{return false;}
 }
 const sourceId='bank-observations',optionId='assigned',typeId='cash-position';
 return {
  connections:{...connections,
   approvedSources:[...(connections?.approvedSources??[]),{id:sourceId,label:'Bank balances',cardTypes:[typeId],options:[{id:optionId,label:'Assigned accounts'}]}],
   defaults:[...(connections?.defaults??[]),{sourceId,optionId,typeId,enabled:true,refreshSeconds:60}]},
  financeFactory({db,installationId:id}){
   if(id!==installationId)throw Error('Finance installation mismatch');
   const authorized=b=>permitted(b,'observe');
   return createFinanceRunner({db,binding:{...expected,sourceId,optionId,readActors:[actor],authorized},
    canCollect:b=>authorized(b)&&permitted(b,'collect'),
    acquire:(b,signal,context)=>collect(join(feed,'finance.sock'),b,signal,context)}).boardBinding;
  }
 };
}
