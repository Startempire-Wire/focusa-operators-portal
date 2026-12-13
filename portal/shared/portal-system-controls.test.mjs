import test from'node:test';import assert from'node:assert/strict';
import{createSystemNetworkControls}from'./portal-system-controls.mjs';import{registerPortalWebMCP}from'./portal-webmcp.mjs';import{installPortalBrowserBridge}from'./portal-browser-bridge.mjs';
const snapshot={schemaVersion:1,installationId:'north',collection:'read',devices:[],connections:[],softwareAcknowledgments:[]};
test('system UI retains canonical protected route and SDK validation and same-origin authenticated read only',async()=>{
 let calls=0;const controls=createSystemNetworkControls({origin:'https://north.example.test',installationId:'north',fetchImpl:async(url,options)=>{calls++;assert.equal(url,'https://north.example.test/api/chat/technical/network');assert.equal(options.method,'GET');assert.equal(options.credentials,'same-origin');assert.equal(options.redirect,'error');assert.equal(options.body,undefined);assert.deepEqual(options.headers,{});return Response.json(snapshot);}});
 assert.deepEqual(controls.catalog().map(s=>s.name),['network.read']);assert.deepEqual((await controls.execute('network.read')).result,snapshot);assert.equal(calls,1);
 assert.throws(()=>controls.execute('settings.read'),{code:'control_not_allowed'});await assert.rejects(controls.execute('network.read',{actor:'other'}),{code:'invalid_control_input'});assert.equal(calls,1);
});
test('system bridge and supported WebMCP expose only the same admitted network operation',async()=>{
 let calls=0;const controls=createSystemNetworkControls({origin:'https://north.example.test',installationId:'north',fetchImpl:async()=>{calls++;return Response.json(snapshot);}}),window={},registered=[];
 const bridge=installPortalBrowserBridge({window,controls,installationId:'north',technicalScope:true,scopeId:'system-network'});
 const webmcp=await registerPortalWebMCP({document:{modelContext:{registerTool:async tool=>registered.push(tool)}},controls,technicalScope:true,secureContext:true});
 assert.deepEqual(registered.map(t=>t.name),['portal.network.read']);assert.deepEqual(window.portalOperator.catalog().map(t=>t.name),['network.read']);
 await registered[0].execute({},{signal:new AbortController().signal});await window.portalOperator.execute('network.read');assert.equal(calls,2);webmcp.dispose();bridge.dispose();assert.equal(window.portalOperator,undefined);
});
test('denied and foreign network payloads cannot become a successful system view',async()=>{
 for(const response of [Response.json({error:'denied'},{status:403}),Response.json({...snapshot,installationId:'south'})]){
  const controls=createSystemNetworkControls({origin:'https://north.example.test',installationId:'north',fetchImpl:async()=>response});await assert.rejects(controls.execute('network.read'));
 }
});
