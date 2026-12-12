function required(value, name, max = 500) {
    if (typeof value !== 'string' || !value.trim() || value.length > max)
        throw new TypeError(`${name} is required`);
    return value.trim();
}
function discordTime(value, name) {
    const result = required(value, name, 40);
    if (!Number.isFinite(Date.parse(result)))
        throw new TypeError(`${name} must be an ISO timestamp`);
    return new Date(result).toISOString();
}
export class DiscordRecordAdapter {
    constructor({ records, ownerId, sourceAccountId, allowedThreadIds, sendingAuthorIds = [], allowedAuthorIds = null }) {
        this.records = records;
        this.ownerId = ownerId;
        this.sourceAccountId = sourceAccountId;
        this.allowedThreadIds = allowedThreadIds;
        this.sendingAuthorIds = sendingAuthorIds;
        this.allowedAuthorIds = allowedAuthorIds;
        this.importPage = this.importPage.bind(this);
        this.importDeletion = this.importDeletion.bind(this);
        this.importGap = this.importGap.bind(this);
        this.resolveGap = this.resolveGap.bind(this);
        if (!this.records || typeof this.records.ingestPage !== 'function')
            throw new TypeError('records.ingestPage is required');
        this.owner = required(this.ownerId, 'ownerId', 200);
        this.account = required(this.sourceAccountId, 'sourceAccountId');
        this.allowed = new Set([...this.allowedThreadIds ?? []].map(value => required(value, 'allowedThreadId')));
        if (this.allowed.size === 0)
            throw new TypeError('allowedThreadIds is required');
        this.senders = new Set([...this.sendingAuthorIds].map(value => required(value, 'sendingAuthorId')));
        this.authors = this.allowedAuthorIds === null ? null : new Set([...this.allowedAuthorIds].map(value => required(value, 'allowedAuthorId')));
        if (this.authors && this.authors.size === 0)
            throw new TypeError('allowedAuthorIds cannot be empty');
        this.eventId = (kind, ...parts) => `discord:${kind}:${JSON.stringify([this.account, ...parts])}`;
    }
    importPage({ messages, cursor, incompleteHistory = true, observedAt }) {
        if (!Array.isArray(messages) || messages.length === 0 || messages.length > 100)
            throw new TypeError('messages must contain 1 to 100 entries');
        const observed = discordTime(observedAt, 'observedAt');
        const inputs = messages.map((entry, index) => {
            if (!entry || typeof entry !== 'object' || Array.isArray(entry))
                throw new TypeError(`messages[${index}] is invalid`);
            const message = entry.message;
            if (!message || typeof message !== 'object' || Array.isArray(message))
                throw new TypeError(`messages[${index}].message is invalid`);
            const threadId = required(message.channel_id, `messages[${index}].message.channel_id`);
            if (!this.allowed.has(threadId))
                throw new Error('Discord thread is outside the configured owner scope');
            const messageId = required(message.id, `messages[${index}].message.id`);
            const authorId = required(message.author?.id, `messages[${index}].message.author.id`);
            if (this.authors && !this.authors.has(authorId))
                throw new Error('Discord author is outside the configured owner scope');
            const occurredAt = discordTime(message.timestamp, `messages[${index}].message.timestamp`);
            const revisionId = message.edited_timestamp
                ? `edit:${discordTime(message.edited_timestamp, `messages[${index}].message.edited_timestamp`)}`
                : 'original';
            return {
                ownerId: this.owner,
                provider: 'discord',
                sourceAccountId: this.account,
                sourceThreadId: threadId,
                sourceMessageId: messageId,
                eventKey: required(entry.eventKey ?? this.eventId('backfill', threadId, messageId, revisionId), `messages[${index}].eventKey`, 1000),
                sourceRevisionId: revisionId,
                direction: this.senders.has(authorId) ? 'outbound' : 'inbound',
                occurredAt,
                observedAt: observed,
                sourceEventAt: message.edited_timestamp ?? occurredAt,
                authorIdentityId: `discord:${authorId}`,
                content: typeof message.content === 'string' ? message.content : '',
                contentType: 'text/plain',
                deliveryState: 'observed',
                replyToSourceMessageId: message.message_reference?.message_id ?? null,
                attachments: (message.attachments ?? []).map((attachment, attachmentIndex) => ({
                    sourceAttachmentId: required(attachment?.id, `messages[${index}].message.attachments[${attachmentIndex}].id`),
                    filename: typeof attachment.filename === 'string' ? attachment.filename : null,
                    contentType: typeof attachment.content_type === 'string' ? attachment.content_type : null,
                    byteSize: attachment.size ?? null,
                    sha256: typeof attachment.sha256 === 'string' ? attachment.sha256 : null
                })),
                title: typeof entry.threadTitle === 'string' ? entry.threadTitle : null
            };
        });
        const threadIds = new Set(inputs.map(input => input.sourceThreadId));
        if (threadIds.size !== 1)
            throw new TypeError('a Discord page must contain one thread');
        return this.records.ingestPage(inputs, {
            scope: `thread:${inputs[0].sourceThreadId}`,
            cursor: required(cursor, 'cursor', 10000),
            incompleteHistory: incompleteHistory !== false
        });
    }
    importDeletion({ threadId, messageId, eventKey, deletedAt, observedAt, cursor, incompleteHistory = true }) {
        const thread = required(threadId, 'threadId');
        if (!this.allowed.has(thread))
            throw new Error('Discord thread is outside the configured owner scope');
        const sourceMessageId = required(messageId, 'messageId');
        const deletionTime = discordTime(deletedAt, 'deletedAt');
        return this.records.ingestDeletion({
            ownerId: this.owner, provider: 'discord', sourceAccountId: this.account, sourceThreadId: thread, sourceMessageId,
            eventKey: required(eventKey ?? this.eventId('delete', thread, sourceMessageId, deletionTime), 'eventKey', 1000),
            deletedAt: deletionTime, observedAt: discordTime(observedAt, 'observedAt'),
            checkpoint: { scope: `thread:${thread}`, cursor: required(cursor, 'cursor', 10000), incompleteHistory: incompleteHistory !== false }
        });
    }
    importGap({ threadId, gapId, eventKey, reason, lowerCursor = null, upperCursor = null, detectedAt, observedAt }) {
        const thread = required(threadId, 'threadId');
        if (!this.allowed.has(thread))
            throw new Error('Discord thread is outside the configured owner scope');
        const sourceGapId = required(gapId, 'gapId');
        const detected = discordTime(detectedAt, 'detectedAt');
        return this.records.recordGap({
            ownerId: this.owner, provider: 'discord', sourceAccountId: this.account, checkpointScope: `thread:${thread}`, sourceGapId,
            eventKey: required(eventKey ?? this.eventId('gap', thread, sourceGapId, detected), 'eventKey', 1000),
            reason: required(reason, 'reason', 500), lowerCursor, upperCursor, detectedAt: detected,
            observedAt: discordTime(observedAt, 'observedAt')
        });
    }
    resolveGap({ threadId, gapId, eventKey, resolvedAt, observedAt }) {
        const thread = required(threadId, 'threadId');
        if (!this.allowed.has(thread))
            throw new Error('Discord thread is outside the configured owner scope');
        const sourceGapId = required(gapId, 'gapId');
        const resolved = discordTime(resolvedAt, 'resolvedAt');
        return this.records.resolveGap({
            ownerId: this.owner, provider: 'discord', sourceAccountId: this.account, checkpointScope: `thread:${thread}`, sourceGapId,
            eventKey: required(eventKey ?? this.eventId('gap-resolved', thread, sourceGapId, resolved), 'eventKey', 1000),
            resolvedAt: resolved, observedAt: discordTime(observedAt, 'observedAt')
        });
    }
}
export function createDiscordRecordAdapter({ records, ownerId, sourceAccountId, allowedThreadIds, sendingAuthorIds = [], allowedAuthorIds = null }) {
    return new DiscordRecordAdapter(arguments[0]);
}
