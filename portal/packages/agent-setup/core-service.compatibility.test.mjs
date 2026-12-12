import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {initialize} from './portal-setup.mjs';
import {startCoreService} from './core-service.mjs';
import {defaultWidgetLayout} from '../../shared/business-widgets.mjs';
test('kit transparently supports scoped original-request receipts and saved presentation updates without widening authority',async()=>{
 const root=mkdtempSync(join(tmpdir(),'core-compatible-')),manifest=JSON.parse(readFileSync(new URL('./examples/general-services.json',import.meta.url),'utf8'));manifest.installationId='compatible-core';manifest.hostname='core.example.test';manifest.access={ownerActors:['owner'],viewerActors:['reader']};const bundleDirectory=join(root,'bundle');initialize(manifest,bundleDirectory);const secret=randomBytes(48).toString('hex'),origin='https://core.example.test';let reads=0,core;
 try{
  core=await startCoreService({bundleDirectory,stateRoot:join(root,'runtime'),origin,bridgeSecret:secret,readWidgetSnapshot:async()=>{reads++;return null;}});
  const call=(path,body,actor='owner')=>fetch('http://127.0.0.1:'+core.port+path,{method:body?'POST':'GET',headers:{'x-portal-bridge-secret':secret,'x-portal-actor':actor,origin,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(4000)});
  const first=defaultWidgetLayout(['bookings']);first[0].config.title='Original title';assert.equal((await call('/api/chat/widget-board',{expectedRevision:0,widgets:first,requestId:'original-layout'})).status,200);const later=structuredClone(first);later[0].config.title='Newer title';assert.equal((await call('/api/chat/widget-board',{expectedRevision:1,widgets:later,requestId:'later-layout'})).status,200);
  const before=reads;assert.equal((await call('/api/chat/widget-board?requestId=original-layout',null,'foreign')).status,403);assert.equal(reads,before);const missing=await call('/api/chat/widget-board?requestId=missing-layout');assert.deepEqual(await missing.json(),{receipt:null});assert.equal(reads,before);
  const otherActor=await call('/api/chat/widget-board?requestId=original-layout',null,'reader');assert.deepEqual(await otherActor.json(),{receipt:null});const known=await call('/api/chat/widget-board?requestId=original-layout');assert.equal(known.status,200);const {receipt}=await known.json();assert.equal(receipt.appliedRevision,1);assert.equal(receipt.revision,2);assert.equal(receipt.duplicate,true);assert.equal(receipt.widgets[0].title,'Newer title');
  const current=await (await call('/api/chat/portal-settings')).json(),settings={...current.settings,appearance:{background:'grid',typography:'humanist',corners:'rounded'},updates:{refreshSeconds:60}};const saved=await call('/api/chat/portal-settings',{expectedRevision:0,settings});assert.equal(saved.status,200);const readback=await (await call('/api/chat/portal-settings')).json();assert.deepEqual(readback.settings.appearance,settings.appearance);assert.deepEqual(readback.settings.updates,{refreshSeconds:60});assert.equal((await call('/api/chat/portal-settings',{expectedRevision:1,settings:{...settings,updates:{refreshSeconds:1}}})).status,400);assert.equal((await (await call('/api/chat/portal-settings')).json()).revision,1);
 }finally{await core?.close();rmSync(root,{recursive:true,force:true});}
});
