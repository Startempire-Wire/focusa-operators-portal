import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
// In-process SSR only: no listening port, browser, network connector or live service.
test('shared tool host renders two brands without mounting or opening either connector',async()=>{
 const previous=process.cwd(),app=fileURLToPath(new URL('../../../',import.meta.url));process.chdir(app);
 const server=await createServer({configLoader:'runner',cacheDir:mkdtempSync(join(tmpdir(),'portal-utility-test-')),server:{middlewareMode:true},appType:'custom'});
 try{
  const {default:Host}=await server.ssrLoadModule('/src/lib/utilities/GlobalUtilities.svelte');
  const {render}=await server.ssrLoadModule('svelte/server');let calls=0;
  for(const [assistantName,businessName] of [['North Desk','North Works'],['South Desk','South Practice']]){
   const rendered=render(Host,{props:{assistantName,businessName,loadChat:async()=>{calls++;throw Error('must not load')},loadSearch:async()=>{calls++;throw Error('must not load')}}});
   for(const label of ['Guide','Search','Talk','Appearance: theme and spacing',businessName])assert.ok(rendered.body.includes(label));
   assert.ok(rendered.body.includes(`Talk with ${assistantName}`));
   assert.equal(rendered.body.includes('id="global-assistant-window"'),false);
   assert.equal(rendered.body.includes('<iframe'),false);
   assert.equal(rendered.body.includes(businessName==='North Works'?'South Practice':'North Works'),false);
  }
  assert.equal(calls,0);
 }finally{await server.close();process.chdir(previous);}
});
