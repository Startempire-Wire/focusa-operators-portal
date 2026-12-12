import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{seedPublicProfile}from'../app/src/lib/portal/profile.ts';import{neutralProfile}from'../app/src/lib/portal/neutralProfile.ts';
test('first paint uses each installation’s supplied names without sharing state or choosing source authority',()=>{
 const north={...structuredClone(neutralProfile),portalName:'North Office',assistantName:'Rowan',businessName:'North Services'},south={...structuredClone(neutralProfile),portalName:'South Desk',assistantName:'Jules',businessName:'South Services'};
 const a=seedPublicProfile(north,neutralProfile),b=seedPublicProfile(south,neutralProfile);assert.equal(a.portalName,'North Office');assert.equal(a.assistantName,'Rowan');assert.equal(b.portalName,'South Desk');a.portalName='Changed';assert.equal(north.portalName,'North Office');assert.equal(b.portalName,'South Desk');
 for(const invalid of[null,{...north,actor:'owner'},{...north,account:'foreign@example.test'},{...north,sourceRoot:'/private/foreign'},{...north,logo:'https://unapproved.example.test/logo.svg'}]){const value=seedPublicProfile(invalid,neutralProfile);assert.deepEqual(value,neutralProfile);assert.notEqual(value,neutralProfile);assert.notEqual(value.portalName,'Changed');}
 const runtime=readFileSync(new URL('../app/src/lib/portal/runtime.svelte.ts',import.meta.url),'utf8');assert(runtime.includes('seedPublicProfile(configured,neutralProfile)'));assert(runtime.includes('Object.assign(portalProfile,profile)'));
});
