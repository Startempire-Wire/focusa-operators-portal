import test from 'node:test';
import assert from 'node:assert/strict';
import {createPortalControls} from '../shared/portal-agent-controls.mjs';
const at='2026-11-28T12:00:00Z',artifactRef='capture-fixture';
const scope=()=> 'a'.repeat(64);
const reads=[['evidence.scopes',{}],['evidence.list',{streamId:'assigned'}],['evidence.read',{streamId:'assigned',artifactRef,revision:1}]];
const evidenceRow=()=>({artifactRef,revision:1,title:'Fixture capture',summary:'Synthetic only',manifestSha256:'a'.repeat(64),capturedAt:at,observedAt:at,verification:'passed',access:'private_team',redaction:'none',closure:'ineligible',delivery:'not-checked',truthNotice:'Capture is not completed business work.'});
const evidence=(operation='read')=>({schema:'portal-evidence.v1',installationId:'clinic',saveScope:scope('clinic','operator'),checkedAt:at,operation,...operation==='scopes'?{streams:[{id:'assigned',label:'Fixture'}]}:operation==='list'?{streamId:'assigned',sourceObservedAt:at,indexState:'ready',indexRevision:1,nextCursor:null,coverage:{complete:false,message:'One page only'},rows:[evidenceRow()]}:{streamId:'assigned',evidence:evidenceRow(),assets:[{sha256:'b'.repeat(64),mediaType:'image/png',bytes:123,altText:'Fixture',verificationClass:'capture'}],packageState:'not-checked',packageMessage:'Not delivered'}});

test('native evidence envelope, relation, hashes, bounded metadata and closure qualifications fail closed',async()=>{
 for(const operation of ['scopes','list','read']){
  const input=reads.find(([name])=>name==='evidence.'+operation)[1],good=evidence(operation),read=value=>createPortalControls({installationId:'clinic',request:async()=>value}).execute('evidence.'+operation,input);
  assert.equal((await read(good)).state,'read');
  const mutations=[v=>v.installationId='foreign',v=>v.saveScope='not-a-hash',v=>v.checkedAt='yesterday',v=>v.operation='other'];
  if(operation==='scopes')mutations.push(v=>v.streams=[{id:'assigned',label:'Fixture'},{id:'assigned',label:'Duplicate'}],v=>v.streams[0].id='../arbitrary');
  else if(operation==='list')mutations.push(v=>v.streamId='foreign',v=>v.rows[0].manifestSha256='bad',v=>v.rows[0].delivery='delivered',v=>v.rows[0].verification='completed-business',v=>v.rows=Array(26).fill(evidenceRow()),v=>v.coverage.complete=true,v=>v.indexRevision=-1,v=>v.nextCursor={});
  else mutations.push(v=>v.evidence.revision=2,v=>v.evidence.artifactRef='foreign',v=>v.evidence.manifestSha256='bad',v=>v.assets[0].sha256='bad',v=>v.assets[0].mediaType='text/html',v=>v.assets[0].bytes=16777217,v=>v.evidence.redaction='blocked',v=>v.packageState='delivered');
  for(const mutate of mutations){const value=structuredClone(good);mutate(value);await assert.rejects(read(value),e=>e.code==='invalid_control_response');}
 }
});
test('connected record metadata and nested note relations cannot smuggle a foreign installation into search or read',async()=>{
 const base={schema:'portal-business-records.v1',installationId:'clinic',saveScope:scope('clinic','operator'),available:false,current:false,coverage:'Fixture only',recordCoverage:{complete:false,scope:'connected-business-records',message:'Not all business sources'},work:[],documents:[],upcoming:[],office:{items:[],sources:[]}};
 for(const command of ['records.read','records.search'])for(const patch of [v=>v.documents=[{installationId:'foreign',title:'Fixture'}],v=>v.work=[{id:'one',title:'Fixture',notes:[{installationId:'foreign',title:'Foreign note'}]}],v=>v.office.sources=[null],v=>v.office.items=Array(1001).fill({title:'Fixture'})]){const value=structuredClone(base);patch(value);await assert.rejects(createPortalControls({installationId:'clinic',request:async()=>value}).execute(command,command==='records.search'?{query:'Fixture'}:{}),e=>e.code==='invalid_control_response');}
});
