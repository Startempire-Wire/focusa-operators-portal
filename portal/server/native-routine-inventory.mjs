/** Read-only native schedule projection. Installation paths live only in trusted server config. */
import {DatabaseSync} from 'node:sqlite';
import {isAbsolute} from 'node:path';
export function createNativeRoutineInventoryReader({installationId,databasePath,storeKey,jobIds,now=Date.now}={}){
 if(typeof installationId!=='string'||!installationId||!isAbsolute(databasePath??'')||typeof storeKey!=='string'||!storeKey||!Array.isArray(jobIds)||!jobIds.length||jobIds.length>200||new Set(jobIds).size!==jobIds.length||jobIds.some(v=>typeof v!=='string'||!/^[-A-Za-z0-9_:]{1,120}$/.test(v)))throw Error('Explicit native routine installation binding required');
 return async request=>{
  if(request?.installationId!==installationId)throw Error('Native routine installation mismatch');
  const db=new DatabaseSync(databasePath,{readOnly:true});
  try{
   db.exec('PRAGMA query_only=ON;PRAGMA busy_timeout=1000');
   const columns=new Set(db.prepare('PRAGMA table_info(cron_jobs)').all().map(v=>v.name));
   if(!['store_key','job_id','enabled','state_json'].every(v=>columns.has(v)))throw Error('Native routine schema changed; connector needs checking');
   const jobs=db.prepare(`SELECT job_id AS id,enabled,json_extract(state_json,'$.lastRunAtMs') AS lastRunAtMs,json_extract(state_json,'$.lastRunStatus') AS lastRunStatus,json_extract(state_json,'$.lastDeliveryStatus') AS lastDeliveryStatus FROM cron_jobs WHERE store_key=? AND job_id IN (${jobIds.map(()=>'?').join(',')})`).all(storeKey,...jobIds).map(row=>({...row,enabled:row.enabled===1?true:row.enabled===0?false:null}));
   return {complete:jobs.length===jobIds.length,total:jobs.length,observedAt:new Date(now()).toISOString(),jobs};
  }finally{db.close();}
 };
}
