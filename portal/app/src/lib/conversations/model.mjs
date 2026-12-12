/** @typedef {{key:string,kind:'web'|'record',id:string,label:string,channel:string,at:string,preview:string,count:number|null,source:any,hasUncertainSend?:boolean}} ConversationItem */
/** @param {any[]} legacy @param {any[]} records @returns {ConversationItem[]} */
export function mergeConversationSources(legacy = [], records = []) {
  const seen = new Set();
  /** @type {ConversationItem[]} */
  const items = [];
  for (const conversation of legacy) {
    const key = `web:${conversation.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ key, kind: 'web', id: conversation.id, label: conversation.title || 'Web conversation', channel: 'Website', at: conversation.created_at, preview: '', count: null, source: null });
  }
  for (const conversation of records) {
    const sourceKey = [conversation.source?.channel, conversation.source?.accountId, conversation.source?.threadId].join(':');
    const key = `record:${sourceKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ key, kind: 'record', id: conversation.id, label: conversation.label || `${conversation.source?.channelLabel || 'Saved'} conversation`, channel: conversation.source?.channelLabel || conversation.source?.channel || 'Saved', at: conversation.latestOccurredAt, preview: conversation.latestMessage?.preview || '', count: conversation.messageCount, source: conversation.source, hasUncertainSend: conversation.hasUncertainSend === true });
  }
  return items.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

/** @param {any[]} existing @param {any[]} incoming @returns {any[]} */
export function appendUnique(existing = [], incoming = []) {
  const ids = new Set(existing.map(item => item.id));
  return [...existing, ...incoming.filter(item => !ids.has(item.id))];
}

/** @param {string} path @param {string|null} cursor @param {number} limit */
export function recordsUrl(path, cursor = null, limit = 50) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  return `/api/chat/records/${path}?${params}`;
}
