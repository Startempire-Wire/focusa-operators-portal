import test from 'node:test';
import assert from 'node:assert/strict';
import {lazyConnection,guidePath} from './lazy-connection.mjs';
test('creating a host never opens an assistant or search connection',async()=>{
 let calls=0;const connection=lazyConnection(async()=>{calls++;return{component:()=>{},props:{scope:'new-business'}};});
 assert.equal(calls,0);const first=await connection.open();assert.equal(calls,1);
 assert.equal(await connection.open(),first);assert.equal(calls,1);
});
test('simultaneous explicit opens coalesce; retained instance keeps draft identity',async()=>{
 let finish,calls=0;const draft={text:'unfinished'};
 const connection=lazyConnection(()=>{calls++;return new Promise(resolve=>{finish=resolve;});});
 const a=connection.open(),b=connection.open();await Promise.resolve();assert.equal(calls,1);
 finish({component:()=>{},props:{draft}});const [one,two]=await Promise.all([a,b]);assert.equal(one,two);assert.equal(one.props.draft,draft);
 assert.equal(await connection.open(),one);assert.equal(calls,1);
});
test('disconnected offices make no connection and never use a fallback',async()=>{
 assert.equal(await lazyConnection().open(),null);
});
test('explicit retry after load failure does not retain an invalid connector',async()=>{
 let calls=0;const connection=lazyConnection(async()=>{if(++calls===1)throw new Error('offline');return{component:()=>{}};});
 await assert.rejects(connection.open(),/offline/);assert.ok((await connection.open()).component);assert.equal(calls,2);
});
test('connector must be a real supplied component',async()=>{
 await assert.rejects(lazyConnection(async()=>({component:'https://another-business.invalid'})).open(),/connection_unavailable/);
});
test('guide is a canonical local HTML file, not external content or injected path',()=>{
 for(const value of ['https://another-business.invalid/guide.html','//other.invalid/guide.html','/../guide.html','javascript:alert(1)','/guide.html?token=secret','/guide.html#section',null])assert.equal(guidePath(value),'/user-guide.html');
 assert.equal(guidePath('/help/office-guide.html'),'/help/office-guide.html');
});
