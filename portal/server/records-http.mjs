// Called only after the existing bridge has authenticated the server-supplied actor.
const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const messagesPath = new RegExp(`^/api/chat/records/conversations/(${uuid})/messages$`);
const attachmentsPath = new RegExp(`^/api/chat/records/messages/(${uuid})/attachments$`);
const schema = 'portal.conversation-reads.v1';

function paging(params, allowed) {
  for (const key of params.keys()) {
    if (!allowed.includes(key) || params.getAll(key).length !== 1) throw new TypeError('Invalid query');
  }
  const rawLimit = params.get('limit');
  if (rawLimit !== null && (!/^[1-9][0-9]{0,2}$/.test(rawLimit) || Number(rawLimit) > 100)) throw new TypeError('Invalid limit');
  const cursor = params.get('cursor');
  if (cursor !== null && (!/^[A-Za-z0-9_-]+$/.test(cursor) || cursor.length > 1000)) throw new TypeError('Invalid cursor');
  return { ...(rawLimit === null ? {} : { limit: Number(rawLimit) }), cursor };
}

export function readRecords({ records, owner, method, url }) {
  const messages = url.pathname.match(messagesPath);
  const attachments = url.pathname.match(attachmentsPath);
  const list = url.pathname === '/api/chat/records/conversations';
  if (!list && !messages && !attachments) return { status: 404, body: { error: 'Not found' } };
  if (method !== 'GET') return { status: 405, body: { error: 'Read-only endpoint' }, headers: { Allow: 'GET' } };
  if (!records) return { status: 503, body: { error: 'Shared conversations are not connected', code: 'records_unavailable' } };
  try {
    const options = paging(url.searchParams, attachments ? [] : ['limit', 'cursor']);
    let result;
    if (list) result = records.listConversations({ ownerId: owner, ...options });
    else if (messages) {
      // Identical response for an unknown ID and another owner's ID.
      if (!records.db.prepare('SELECT id FROM record_conversations WHERE owner_id=? AND id=?').get(owner, messages[1])) {
        return { status: 404, body: { error: 'Conversation not found' } };
      }
      result = records.listConversationMessages({ ownerId: owner, conversationId: messages[1], ...options });
    } else {
      if (!records.db.prepare('SELECT id FROM record_messages WHERE owner_id=? AND id=?').get(owner, attachments[1])) {
        return { status: 404, body: { error: 'Message not found' } };
      }
      // Metadata only: no filesystem paths, arbitrary fetches or attachment downloads.
      result = { attachments: records.listAttachments(owner, attachments[1]) };
    }
    return { status: 200, body: { schema, readAt: new Date().toISOString(), ...result } };
  } catch (error) {
    if (error instanceof TypeError) return { status: 400, body: { error: 'Invalid pagination or query' } };
    return { status: 503, body: { error: 'Shared conversations are temporarily unavailable', code: 'records_unavailable' } };
  }
}
