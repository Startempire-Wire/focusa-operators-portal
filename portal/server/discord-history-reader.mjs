import { createDiscordRecordAdapter } from './discord-record-adapter.mjs';

const endpoint = 'https://discord.com/api/v10';
const maxBytes = 2 * 1024 * 1024;
const snowflake = value => typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value);
const failure = (code, status = null, retryAfterSeconds = null) => Object.assign(new Error(code), { code, status, retryAfterSeconds });

// Scope is supplied by the trusted host integration, never by a browser/request body.
function validate(scope, token, { limit, before, after }) {
  if (!scope || ![scope.accountId, scope.guildId, scope.threadId].every(snowflake) ||
      !Array.isArray(scope.authorIds) || scope.authorIds.length === 0 || !scope.authorIds.every(snowflake)) {
    throw new TypeError('Explicit Discord account, guild, channel and author scope required');
  }
  if (typeof token !== 'string' || !token.trim() || token.length > 4096 || /[\r\n]/.test(token)) throw new TypeError('Native bot credential required');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (before !== null && !snowflake(before)) || (after !== null && !snowflake(after)) || (before !== null && after !== null)) {
    throw new TypeError('A bounded page and at most one valid cursor are required');
  }
}

async function getJSON(path, token, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(endpoint + path, { method: 'GET', redirect: 'error',
      headers: { Authorization: `Bot ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  } catch { throw failure('discord_transport_unavailable'); }
  if (!response.ok) {
    const retry = Number(response.headers.get('retry-after'));
    await response.body?.cancel().catch(() => {});
    throw failure('discord_read_rejected', response.status, Number.isFinite(retry) && retry > 0 ? Math.min(retry, 86400) : null);
  }
  const reader = response.body?.getReader();
  if (!reader) throw failure('discord_invalid_response');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw failure('discord_response_too_large');
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    await reader.cancel().catch(() => {});
    throw failure(size > maxBytes ? 'discord_response_too_large' : 'discord_invalid_response');
  } finally { reader.releaseLock(); }
}

export async function readApprovedDiscordPage({ scope, token, limit = 50, before = null, after = null, fetchImpl = fetch, now = () => new Date().toISOString() }) {
  validate(scope, token, { limit, before, after });
  const identity = await getJSON('/users/@me', token, fetchImpl);
  if (!identity || identity.id !== scope.accountId || identity.bot !== true) throw failure('discord_account_mismatch');
  const channel = await getJSON(`/channels/${scope.threadId}`, token, fetchImpl);
  if (!channel || channel.id !== scope.threadId || channel.guild_id !== scope.guildId) throw failure('discord_channel_mismatch');
  const params = new URLSearchParams({ limit: String(limit) });
  if (before !== null) params.set('before', before);
  if (after !== null) params.set('after', after);
  const page = await getJSON(`/channels/${scope.threadId}/messages?${params}`, token, fetchImpl);
  if (!Array.isArray(page) || page.length > limit) throw failure('discord_invalid_page');
  const seen = new Set();
  for (const message of page) {
    if (!message || message.channel_id !== scope.threadId || !snowflake(message.id) || !snowflake(message.author?.id) || seen.has(message.id)) {
      throw failure('discord_invalid_page');
    }
    if ((before !== null && BigInt(message.id) >= BigInt(before)) || (after !== null && BigInt(message.id) <= BigInt(after))) {
      throw failure('discord_cursor_mismatch');
    }
    seen.add(message.id);
  }
  const ids = [...seen].sort((a, b) => BigInt(a) < BigInt(b) ? -1 : 1);
  const allowed = new Set(scope.authorIds);
  // Discard unapproved authors and unused fields, especially CDN URLs and embeds.
  const messages = page.filter(message => allowed.has(message.author.id)).map(message => ({
    threadTitle: typeof channel.name === 'string' ? channel.name : undefined,
    message: {
      id: message.id, channel_id: message.channel_id, author: { id: message.author.id },
      timestamp: message.timestamp, edited_timestamp: message.edited_timestamp, content: message.content,
      message_reference: message.message_reference ? { message_id: message.message_reference.message_id } : undefined,
      attachments: Array.isArray(message.attachments) ? message.attachments.map(a => ({
        id: a?.id, filename: a?.filename, content_type: a?.content_type, size: a?.size, sha256: a?.sha256
      })) : message.attachments
    }
  }));
  const oldest = ids[0] ?? null, newest = ids.at(-1) ?? null;
  return { messages, observedAt: now(), scannedCount: page.length, excludedCount: page.length - messages.length,
    nextBefore: oldest, nextAfter: newest, pageFull: page.length === limit, incompleteHistory: true,
    // This is a page receipt, NOT a claim of complete history or a durable forward high-water mark.
    cursor: JSON.stringify({ v: 1, kind: 'discord-page', before, after, oldest, newest, limit }) };
}

export async function importApprovedDiscordPage({ records, ownerId, ...options }) {
  const adapter = createDiscordRecordAdapter({ records, ownerId, sourceAccountId: options.scope?.accountId,
    allowedThreadIds: [options.scope?.threadId], allowedAuthorIds: options.scope?.authorIds,
    sendingAuthorIds: [options.scope?.accountId] });
  const page = await readApprovedDiscordPage(options);
  // No approved records means no checkpoint advancement and no false completeness claim.
  const applied = page.messages.length ? adapter.importPage(page) : { results: [], appliedCount: 0 };
  return { scannedCount: page.scannedCount, excludedCount: page.excludedCount, approvedCount: page.messages.length,
    appliedCount: applied.appliedCount, nextBefore: page.nextBefore, nextAfter: page.nextAfter,
    pageFull: page.pageFull, incompleteHistory: true, observedAt: page.observedAt };
}
