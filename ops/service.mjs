import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import cluster from 'node:cluster';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { gateway,AccessIdentity } from './access.mjs';
import { start,recover } from './runtime.mjs';

process.umask(0o077);
const dir=process.argv[2];
const notify=async message=>{
 if(process.env.NOTIFY_SOCKET)await promisify(execFile)('/usr/bin/systemd-notify',[message],{timeout:4000});
};
if(cluster.isPrimary){
 const cfg=JSON.parse(readFileSync(join(dir,'install.json'),'utf8'));
 const root=resolve(import.meta.dirname,'..');
 recover(dir,cfg.manifest);
 const core=await start(dir,cfg,join(root,'frontend'),readFileSync(join(root,'verified.sha256'),'utf8').trim());
 let ready=false,closing=false,failures=[],checking=false;
 const beats=new Map();
 const {manifest,auth,port}=cfg;
 async function check(){
  if(checking||closing)return;
  checking=true;
  try{
   const now=Date.now();
   const good=[...beats].filter(([k,t])=>now-t<15000&&cluster.workers[k]?.isConnected());
   const slow=[...beats].find(([k,t])=>now-t>=15000&&cluster.workers[k]?.isConnected());
   if(slow&&good.length)cluster.workers[slow[0]].process.kill('SIGKILL');
   if(good.length<(ready?1:2))return;
   const h=await core.read('/api/core/health');
   if(h.installationId!==manifest.installationId||h.pid!==process.pid)return;
   const response=await fetch('http://127.0.0.1:'+port+'/_health',{signal:AbortSignal.timeout(3000)});
   if(response.status!==204)return;
   if(!ready){
    const data=await core.read('/api/chat/business');
    const identity=await core.read('/api/chat/office-status');
    if(identity.installationId!==manifest.installationId||identity.actorScope!==h.actorScope||typeof data.revision!=='string')throw Error('Office view identity');
    console.log('Office view identity and business revision verified');
    if(cfg.network){
     const admin=await core.read('/api/chat/office-status',cfg.network.actor);
     if(!admin.capabilities.network.canRead)throw Error('Computer access not assigned');
     const overview=await core.read('/api/chat/technical/network',cfg.network.actor);
     const assigned=new Set(cfg.network.devices.map(row=>row.deviceId));
     if(overview.installationId!==manifest.installationId||overview.devices.length!==assigned.size||
        overview.devices.some(row=>!assigned.delete(row.deviceId)))throw Error('Computer assignment mismatch');
     const count=state=>overview.devices.filter(d=>d.state===state).length;
     console.log('Office computers',overview.devices.length,'assigned',count('online'),'online',count('offline'),'offline',count('unknown'),'unknown');
    }
    if(identity.capabilities.office.connections){
     const conn=await core.read('/api/chat/portal-settings?section=connections');
     const board=await core.read('/api/chat/widget-board');
     const card=board.widgets.find(w=>w.typeId==='routines');
     console.log('Office connections',conn.catalog.length,'workflow card',card?.sourceStatus??'not selected',card?.metric?.value??'not counted');
    }
    const bots=await core.read('/api/chat/workforce?operation=catalog');
    const page=await core.read('/today');
    if(!['Office views','Overview','Business','Foresight','/today?view=desk','/today?view=outlook'].every(label=>page.includes(label)))throw Error('Missing office navigation');
    if(cfg.calendar){
     const setup=await core.read('/api/chat/calendar/settings');
     console.log('Calendar catalog',setup.catalog.state,'read only',!setup.canEdit&&!setup.canSend);
     const cal=await core.read('/api/chat/calendar');
     console.log('Calendar',cal.source.state,cal.events.length);
    }
    const preferences=await core.read('/api/chat/notifications?operation=preferences');
    const updates=await core.read('/api/chat/notifications');
    if(preferences.installationId!==manifest.installationId||updates.installationId!==manifest.installationId)throw Error('Notification scope');
    console.log('Notification preferences and inbox verified');
    console.log('Activity',data.activity.state,data.activity.workers.length,'workspaces',bots.workspaces?.length);
    await notify('--ready');ready=true;console.log('Office ready with two frontends');
   }
   await notify('WATCHDOG=1');
  }catch(e){console.error('Readiness check failed:',e.code||e.name);}
  finally{checking=false;}
 }
 function launch(){
  const w=cluster.fork();
  w.on('message',m=>{if(m==='ready'||m==='alive'){beats.set(w.id,Date.now());if(m==='ready')void check();}});
  w.send({publicConfig:{manifest,auth,port},core:{port:core.port,key:core.key}});
  const limit=setTimeout(()=>{if(cluster.workers[w.id]&&!beats.has(w.id))w.process.kill('SIGKILL');},30000);limit.unref();
 }
 cluster.on('exit',w=>{
  beats.delete(w.id);if(closing)return;
  failures=[...failures.filter(t=>t>Date.now()-60000),Date.now()];
  if(failures.length>6){void shutdown(1);return;}
  console.log('Restoring frontend slot',w.id);
  setTimeout(()=>{if(!closing)launch();},250);
 });
 async function shutdown(code){
  if(closing)return;closing=true;clearInterval(timer);
  const limit=setTimeout(()=>process.exit(1),9000);limit.unref();
  for(const w of Object.values(cluster.workers))w?.process.kill('SIGTERM');
  await core.close();process.exit(code);
 }
 const timer=setInterval(check,8000);
 process.on('SIGTERM',()=>void shutdown(0));process.on('SIGINT',()=>void shutdown(0));
 launch();launch();
}else{
 process.once('message',async ({publicConfig,core})=>{
  const access=new AccessIdentity(publicConfig.auth);
  const server=gateway(publicConfig,core,access,cluster.worker.id);
  server.on('error',()=>process.exit(1));
  server.listen(publicConfig.port,'127.0.0.1',()=>{
   process.send('ready');setInterval(()=>{if(process.connected)process.send('alive');},4000);
  });
  process.on('SIGTERM',()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),3500).unref();});
  process.on('disconnect',()=>process.exit(1));
 });
}
