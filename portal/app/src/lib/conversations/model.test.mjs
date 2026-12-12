import test from 'node:test';
import assert from 'node:assert/strict';
import { appendUnique, mergeConversationSources, recordsUrl } from './model.mjs';

test('combines real legacy and provider records without duplicate stable routes', () => {
  const merged=mergeConversationSources(
    [{id:'web-1',title:'Existing web chat',created_at:'2026-09-20T00:00:00Z'}],
    [{id:'a',label:'Lucy',latestOccurredAt:'2026-09-21T00:00:00Z',messageCount:2,source:{channel:'discord',channelLabel:'Discord',accountId:'bot',threadId:'approved'}},{id:'b',label:'duplicate',latestOccurredAt:'2026-09-19T00:00:00Z',source:{channel:'discord',channelLabel:'Discord',accountId:'bot',threadId:'approved'}}]
  );
  assert.deepEqual(merged.map(item=>item.key),['record:discord:bot:approved','web:web-1']);
  assert.equal(merged[0].count,2);
});

test('pagination appends by stable record id and encodes opaque cursors',()=>{
  assert.deepEqual(appendUnique([{id:'1'}],[{id:'1'},{id:'2'}]).map(x=>x.id),['1','2']);
  assert.equal(recordsUrl('conversations','opaque_value',50),'/api/chat/records/conversations?limit=50&cursor=opaque_value');
});
