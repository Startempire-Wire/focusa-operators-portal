// Run only on a newly extracted recovery point, never on production state.
// Validate path-bound receipts by re-initializing the same manifest at the new path.
import { join } from 'node:path';
import { readFileSync, mkdirSync, renameSync, realpathSync, existsSync } from 'node:fs';
import { initialize } from '../portal/packages/agent-setup/portal-setup.mjs';
import { start } from './runtime.mjs';
import assert from 'node:assert/strict';
process.umask(0o077);
const root=realpathSync(process.argv[2]);
const dir=join(root,'installation'),release=join(root,'release');
assert.equal(realpathSync(join(release,'ops')),import.meta.dirname);
assert.equal(JSON.parse(readFileSync(join(root,'contents.json'))).commit,readFileSync(join(release,'commit'),'utf8').trim());
assert(!existsSync(join(dir,'runtime/core.lock.private.json'))&&!existsSync(join(dir,'feed')));
const cfg=JSON.parse(readFileSync(join(dir,'install.json')));
const original=join(root,'saved-bundle');
assert(!existsSync(original));
renameSync(join(dir,'bundle'),original);
const receipt=initialize(cfg.manifest,join(dir,'bundle'));
assert.equal(receipt.manifestFingerprint,JSON.parse(readFileSync(join(original,'init.receipt.json'))).manifestFingerprint);
mkdirSync(join(dir,'feed'),{mode:0o700});delete cfg.calendar;
const api=await start(dir,cfg,join(release,'frontend'),readFileSync(join(release,'verified.sha256'),'utf8').trim());
try{
 assert.equal((await api.read('/api/core/health')).installationId,cfg.manifest.installationId);
 assert.ok((await api.read('/today')).includes('workflows'));
 assert.ok((await api.read('/api/chat/portal-settings')).saveScope);
 assert.ok(Array.isArray((await api.read('/api/chat/widget-board')).widgets));
 console.log('Restored application, installation, board and preferences passed; no live integrations.');
} finally {await api.close();}
