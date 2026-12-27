/** Source-only committed-tree gate. No provider reads, source execution or deployment. */
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, lstatSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const git = args => execFileSync('git',['-C',root,...args],{encoding:'utf8'});
if (git(['status','--porcelain','--untracked-files=all']).trim()) throw Error('Repository has uncommitted or untracked files; review and commit the intended source first');
const prefix = git(['rev-parse','--show-prefix']).trim();
const tracked = new Set(git(['ls-files','-z']).split('\0').filter(Boolean));
const audit = JSON.parse(readFileSync(resolve(root,'docs/live-source-audit-20261213.json'),'utf8'));
const hashes = new Map();
async function committedHash(path) {
  if (hashes.has(path)) return hashes.get(path);
  // Stream fonts/assets as well as code; execFileSync's small output buffer is
  // not a file-size bound and must not truncate a committed binary blob.
  const digest = await new Promise((accept,reject) => {
    const hash = createHash('sha256'), child = spawn('git',['-C',root,'show','HEAD:'+prefix+path],{stdio:['ignore','pipe','ignore']});
    child.stdout.on('data',bytes => hash.update(bytes));
    child.once('error',() => reject(Error('Unable to read committed implementation: ' + path)));
    child.once('close',code => code === 0 ? accept(hash.digest('hex')) : reject(Error('Unable to read committed implementation: ' + path)));
  });
  hashes.set(path,digest); return digest;
}
let checked = 0;
for (const row of [...audit.backend, ...audit.frontend, ...audit.additionalRuntime]) {
  if (row.disposition === 'intentionally-excluded') {
    if (!row.reason || row.implementation.length) throw Error('Exclusions require an explicit reason, not a hidden implementation');
    continue;
  }
  if (!row.implementation.length) throw Error('Unmapped source: ' + row.source);
  for (const entry of row.implementation) {
    if (!tracked.has(entry.path) || !lstatSync(resolve(root,entry.path)).isFile()) throw Error('Implementation is not a committed regular file: ' + entry.path);
    if (await committedHash(entry.path) !== entry.sha256) throw Error('Audit ledger needs review for changed source: ' + entry.path);
    checked++;
  }
}
const closure = JSON.parse(readFileSync(resolve(root,'docs/deployed-source-coverage.json'),'utf8'));
for (const row of closure.modules) if (!audit.backend.some(entry => entry.source === row.deployedModule && entry.observedSha256 === row.observedSha256)) throw Error('Live-module ledger mismatch: ' + row.deployedModule);
console.log(JSON.stringify({schema:'portal-committed-source-check.v1',commit:git(['rev-parse','HEAD']).trim(),clean:true,
  sourceRows:audit.backend.length + audit.frontend.length + audit.additionalRuntime.length,implementationHashesChecked:checked,
  scope:'Recorded source inventory only; not a fresh production audit, byte-reproducibility proof or deployment acceptance.'}));
