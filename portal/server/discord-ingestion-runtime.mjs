import { importApprovedDiscordPage } from './discord-history-reader.mjs';
const snowflake = value => typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value);
export function discordIngestionFromConfig(config, env, ownerId) {
    const discord = config?.channels?.discord;
    if (discord?.dmPolicy !== 'allowlist' || discord?.groupPolicy !== 'allowlist')
        throw Error('discord_scope_policy_required');
    const guilds = Object.entries(discord.guilds ?? {});
    if (guilds.length !== 1)
        throw Error('discord_guild_scope_required');
    const [guildId, guild] = guilds[0];
    const pinned = env.CHAT_DISCORD_RECORDS_CHANNEL_ID;
    if (pinned !== undefined && !snowflake(pinned))
        throw Error('discord_channel_scope_required');
    const channels = Object.entries(guild?.channels ?? {}).filter(([id]) => pinned === undefined || id === pinned);
    if (!snowflake(guildId) || channels.length !== 1)
        throw Error('discord_channel_scope_required');
    const [threadId, rule] = channels[0];
    if (!snowflake(threadId) || !rule || rule.enabled === false || rule.allow === false)
        throw Error('discord_channel_scope_required');
    const pinnedAuthor = env.CHAT_DISCORD_RECORDS_AUTHOR_ID;
    let authors = guild.users;
    if (pinnedAuthor !== undefined) {
        if (!snowflake(pinnedAuthor) || !pinned)
            throw Error('discord_author_scope_required');
        // The established records source is explicitly scoped independently of the
        // broader live connector's participant list. Do not change its permissions.
        authors = [pinnedAuthor];
    }
    else if (!Array.isArray(authors) || authors.length !== 1 || !authors.every(snowflake) || !Array.isArray(discord.allowFrom) || discord.allowFrom.length !== 1 || discord.allowFrom[0] !== authors[0])
        throw Error('discord_author_scope_required');
    if (discord.token?.source !== 'env' || typeof discord.token.id !== 'string')
        throw Error('discord_native_credential_required');
    const token = env[discord.token.id];
    if (typeof token !== 'string' || !token)
        throw Error('discord_native_credential_unavailable');
    return { ownerId, token, scope: { guildId, threadId, authorIds: [...authors] } };
}
export class DiscordIngestionRuntime {
    constructor({ records, ownerId, token, scope, intervalMs = 30000, fetchImpl = fetch }) {
        this.records = records;
        this.ownerId = ownerId;
        this.token = token;
        this.scope = scope;
        this.intervalMs = intervalMs;
        this.fetchImpl = fetchImpl;
        this.durableAfter = this.durableAfter.bind(this);
        this.identify = this.identify.bind(this);
        this.run = this.run.bind(this);
        this.start = this.start.bind(this);
        this.stop = this.stop.bind(this);
        this.status = this.status.bind(this);
        if (!this.records || !this.ownerId || !this.token || !this.scope)
            throw Error('discord_ingestion_configuration_required');
        this.timer = null;
        this.inflight = null;
        this.stopped = true;
        this.after = null;
        this.accountId = null;
        this.state = { enabled: true, running: false, lastSuccessAt: null, lastErrorCode: null, lastScanned: 0, lastApplied: 0 };
        this.publish = patch => { this.state = { ...this.state, ...patch }; };
        this.runNow = this.run;
    }
    durableAfter() {
        if (!this.accountId)
            return null;
        const row = this.records.db.prepare("SELECT cursor FROM record_ingestion_checkpoints WHERE owner_id=? AND provider='discord' AND source_account_id=? AND checkpoint_scope=?").get(this.ownerId, this.accountId, `thread:${this.scope.threadId}`);
        if (!row)
            return null;
        try {
            const parsed = JSON.parse(row.cursor);
            return snowflake(parsed.newest) ? parsed.newest : null;
        }
        catch {
            return null;
        }
    }
    async identify() {
        const response = await this.fetchImpl('https://discord.com/api/v10/users/@me', { method: 'GET', redirect: 'error', headers: { Authorization: `Bot ${this.token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
        if (!response.ok)
            throw Object.assign(Error('discord_identity_rejected'), { code: 'discord_identity_rejected' });
        const identity = await response.json();
        if (identity?.bot !== true || !snowflake(identity.id))
            throw Object.assign(Error('discord_identity_invalid'), { code: 'discord_identity_invalid' });
        this.accountId = identity.id;
        if (!this.scope.authorIds.includes(this.accountId))
            this.scope = { ...this.scope, authorIds: [...this.scope.authorIds, this.accountId] };
        this.after = this.durableAfter();
    }
    async run() {
        if (this.stopped || this.inflight)
            return;
        this.inflight = (async () => {
            try {
                this.publish({ running: true, lastErrorCode: null });
                if (!this.accountId)
                    await this.identify();
                const result = await importApprovedDiscordPage({ records: this.records, ownerId: this.ownerId, scope: { ...this.scope, accountId: this.accountId }, token: this.token, limit: 100, after: this.after, fetchImpl: this.fetchImpl });
                if (result.nextAfter)
                    this.after = result.nextAfter;
                this.publish({ running: false, lastSuccessAt: new Date().toISOString(), lastScanned: result.scannedCount, lastApplied: result.appliedCount });
            }
            catch (error) {
                this.publish({ running: false, lastErrorCode: error?.code || 'discord_ingestion_failed' });
            }
            finally {
                this.inflight = null;
            }
        })();
        await this.inflight;
    }
    start() { if (!this.stopped)
        return; this.stopped = false; void this.run(); this.timer = setInterval(() => void this.run(), this.intervalMs); this.timer.unref?.(); }
    async stop() { this.stopped = true; if (this.timer)
        clearInterval(this.timer); this.timer = null; if (this.inflight)
        await this.inflight; }
    status() { return { ...this.state }; }
}
export function createDiscordIngestionRuntime({ records, ownerId, token, scope, intervalMs = 30000, fetchImpl = fetch }) {
    return new DiscordIngestionRuntime(arguments[0]);
}
