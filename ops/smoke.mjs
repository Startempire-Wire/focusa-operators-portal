import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {start} from './runtime.mjs';
import {prepare} from './prepare.mjs';
import {AccessIdentity} from './access.mjs';
import {calendarReader} from './calendar.mjs';
import assert from 'node:assert/strict';
process.umask(0o077);
const [,,dir,commit]=process.argv;
const config=JSON.parse(readFileSync(join(dir,'install.json'),'utf8'));
const frontend=join(dir,'smoke-frontend');
const digest=prepare(dir,frontend,config.manifest,commit);
const a=await start(dir,config,frontend,digest);
try{
 const identity=new AccessIdentity(config.auth);
 await identity.refresh();console.log('Access key source reachable');
 for(const p of ['/api/core/health','/today','/calendar','/api/chat/portal-settings','/api/chat/calendar/settings','/api/chat/notifications?operation=preferences','/api/chat/notifications','/api/chat/widget-board','/api/chat/business','/api/chat/workforce?operation=catalog','/api/chat/calendar']){
  try{
   const v=await a.read(p);
   if(typeof v==='string'){console.log(p,'bytes',v.length);continue;}
   console.log(p,Object.keys(v).slice(0,12).join(','),v.activity?.state??v.source?.state??'',v.activity?.workers?.length??v.workspaces?.length??v.events?.length??'');
   if(p==='/api/chat/calendar/settings')assert.equal(v.catalog.state,'current');
   if(p==='/api/chat/calendar')assert.deepEqual(v.events,(await calendarReader(config).read(config.calendar.actor)).events);
  }catch(error){console.log(p,error.name,error.message.startsWith('Core ')?error.message:'check failed');process.exitCode=1;}
 }
} finally{await a.close();}
