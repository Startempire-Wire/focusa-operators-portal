import {realpathSync} from "node:fs";
import { parseEnv } from "node:util";
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createPortalCalendarReader } from '../portal/server/portal-calendar-reader.mjs';
import { createGogCalendarSource } from '../portal/server/gog-calendar-source.mjs';

function binding({manifest,calendar:c,auth}){
 if(!manifest.access.ownerActors.includes(c.actor)||auth.users[c.account]!==c.actor)throw Error('Calendar actor not bound');
 const sourceId='cal-'+createHash('sha256').update(JSON.stringify([manifest.installationId,c.actor,c.account,c.calendarId])).digest('hex').slice(0,24);
 return {installationId:manifest.installationId,sourceId,actors:[c.actor],timeZone:manifest.business.timeZone,
   windowDays:30,ttlMs:240000,maxEvents:100,approvedLinkOrigins:['https://calendar.google.com','https://www.google.com'],
   provider:{id:'google-calendar',label:'Google Calendar',provenance:'verified-adapter'},
   load:()=>{try{return JSON.parse(readFileSync(c.cache,'utf8'));}catch{return null;}}};
}
// The web service cannot invoke the provider. It reads only an owner-bound, normalized tmpfs projection.
export function calendarReader(config){
 if(!config.calendar)return null;
 const options=binding(config);
 const current=()=>createPortalCalendarReader(options);
 return Object.freeze({installationId:options.installationId,canRead:a=>options.actors.includes(a),
  read:a=>current().read(a),revisionKey:a=>current().revisionKey(a)});
}
export async function refresh(config){
 const c=config.calendar, options=binding(config);
 const environment=()=>{
  const line=readFileSync(c.keyringEnvironment,'utf8').split('\n').find(x=>x.startsWith('GOG_KEYRING_PASSWORD='));
  if(!line)throw Error('Keyring environment unavailable');
  return {HOME:process.env.HOME,PATH:process.env.PATH,GOG_KEYRING_PASSWORD:parseEnv(line).GOG_KEYRING_PASSWORD};
 };
 const source=createGogCalendarSource({...options,binary:c.binary,account:c.account,calendarId:c.calendarId,environment});
 const reader=createPortalCalendarReader({...options,ttlMs:60000,readSource:async request=>{
  const raw=await source(request);
  const rows=raw.events.filter(e=>!config.observer.omit?.some(term=>JSON.stringify(e).toLowerCase().includes(term)));
  return {...raw,events:rows};
 },persist:v=>{
   const path=c.cache+'.'+process.pid;
   writeFileSync(path,JSON.stringify(v),{flag:'wx',mode:0o600});renameSync(path,c.cache);
 }});
 return reader.read(c.actor);
}
if(process.argv[1]&&process.argv[1]!=='-'&&pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
 process.umask(0o077);
 const config=JSON.parse(readFileSync(join(process.argv[2],'install.json'),'utf8'));
 const report=await refresh(config);
 const projected=await calendarReader(config).read(config.calendar.actor);
 if(!['current','partial'].includes(report.source.state)||report.events.length!==projected.events.length||report.source.checkedAt!==projected.source.checkedAt)throw Error('Calendar verification failed');
 console.log('Calendar source:',projected.source.state,'records:',projected.events.length);
}
