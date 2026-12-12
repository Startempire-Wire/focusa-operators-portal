import {realpathSync} from "node:fs";
import { initialize } from '../portal/packages/agent-setup/portal-setup.mjs';
import { FRONTEND_ROUTES,loadFrontendArtifact } from '../portal/packages/agent-setup/frontend-build.mjs';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync, statSync } from 'node:fs';
import { join,dirname,relative,resolve } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
export const sha=b=>createHash('sha256').update(b).digest('hex');
const build=fileURLToPath(new URL('../portal/app/build',import.meta.url));
export function prepare(dir,frontend,manifest,commit) {
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Expected commit ID');
 const bundle=join(dir,'bundle');
 const verified=initialize(manifest,bundle);
 const site=join(frontend,'site');
 mkdirSync(frontend,{mode:0o700});mkdirSync(site,{mode:0o700});
 const files={};
 for(const item of readdirSync(build,{recursive:true,withFileTypes:true})){
  if(item.isDirectory())continue;
  if(!item.isFile()||item.name.endsWith('.map')||item.name.startsWith('.'))throw Error('Unexpected build input');
  if(/\.(br|gz)$/.test(item.name))continue;
  const path=join(item.parentPath,item.name),name=relative(build,path);
  const dest=join(site,name);
  mkdirSync(dirname(dest),{recursive:true,mode:0o700});copyFileSync(path,dest);
  const data=readFileSync(dest);
  files[name]={bytes:data.length,sha256:sha(data)};
 }
 for(const name of ['index.html','today.html','calendar.html','team.html','work.html','settings.html'])if(!files[name])throw Error('Missing office view');
 const profile=readFileSync(join(bundle,'public/portal-profile.json'));
 const m={schema:'portable-frontend-artifact.v1',coreCommit:commit,bundleFingerprint:verified.manifestFingerprint,profileSha256:sha(profile),
  routes:FRONTEND_ROUTES,files,gatewayConnected:false,productionDeployment:false,browserAcceptance:'not-tested'};
 writeFileSync(join(frontend,'frontend-manifest.private.json'),JSON.stringify(m),{mode:0o600,flag:'wx'});
 const artifact=loadFrontendArtifact(frontend);
 return artifact.manifestSha256;
}
if(process.argv[1]&&process.argv[1]!=='-'&&pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
 process.umask(0o077);
 const [, ,dir,commit]=process.argv;
 const frontend=resolve(import.meta.dirname,'../frontend');
 const digest=prepare(dir,frontend,JSON.parse(readFileSync(join(dir,'install.json'),'utf8')).manifest,commit);
 writeFileSync(resolve(frontend,'../verified.sha256'),digest+'\n',{mode:0o600,flag:'wx'});
 console.log('Verified release manifest:',digest);
}
