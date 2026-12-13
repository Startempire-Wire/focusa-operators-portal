/** Pure reviewed-source selection and import-closure checks. No filesystem, commands or exports. */
import {posix} from 'node:path';
const fail=(code,path)=>{throw Object.assign(Error(code+(path?': '+path:'')),{code,path});};
const exactSources=new Set(['shared/portal-system-controls.mjs','shared/portal-system-controls.d.mts','shared/office-current.mjs','shared/portal-extended-controls.mjs','shared/business-record-audience.mjs','shared/business-record-audience.d.mts','shared/portal-notifications.mjs','app/src/lib/business/BotWorkspace.svelte','shared/workforce-diagnostics.mjs','shared/workforce-workspace.mjs','shared/work-targets.mjs','app/src/lib/business/BotWorkspaceNav.svelte','app/src/lib/business/bot-workspace-nav.ts','shared/workforce-assignment.mjs','app/src/lib/business/WorkforceConsole.svelte','shared/worker-activity.mjs','shared/business-evidence.mjs','shared/workforce-contract.mjs','app/src/lib/business/BusinessPortfolio.svelte','shared/portal-portfolio.mjs','shared/agent-business-projection.mjs','app/package.json','app/package-lock.json','app/svelte.config.js','app/tsconfig.json','app/vite.config.ts','app/src/app.html','app/src/app.d.ts','app/src/routes/help/+page.svelte','app/src/lib/utils.ts','app/src/lib/admin/NetworkOverview.svelte','app/src/lib/admin/NetworkMap.svelte','app/src/lib/admin/NetworkWorkspace.svelte','app/src/lib/shell/PortalTitleBar.svelte','app/src/lib/shell/PageHeader.svelte','app/src/lib/shell/ExecutiveIcon.svelte','app/src/lib/shell/AppearanceControls.svelte','app/src/lib/shell/InstallControls.svelte','app/src/lib/shell/navigation.ts','app/src/lib/shell/library.css','app/src/lib/shell/appearance.css','app/src/lib/shell/mobile-experience.css','app/src/lib/shell/emoji.css','app/src/lib/portal/BusinessSettings.svelte','app/src/lib/portal/SoftwareAbout.svelte','app/src/lib/portal/installation.ts','app/src/lib/portal/neutralProfile.ts','app/src/lib/portal/profile.ts','app/src/lib/portal/runtime.svelte.ts','app/src/lib/portal/brandTheme.ts','app/scripts/build-software-credits.mjs','shared/portal-calendar.mjs','shared/portal-calendar.d.mts','shared/portal-presentation.mjs','shared/portal-appearance.mjs','shared/portal-updates.mjs','shared/business-widgets.mjs','shared/business-widgets.d.mts','docs/licenses/vendor-ui/shadcn-svelte-MIT.txt','docs/licenses/bootstrap-icons-MIT.txt','docs/licenses/file-type-icons.json','docs/licenses/provider-icons.json','docs/licenses/google-provider-icons.txt','shared/portal-agent-controls.mjs','shared/portal-webmcp.mjs','shared/portal-board-order.mjs','shared/business-outlook-evidence.mjs','shared/business-outlook-evidence.d.mts','shared/business-forecast-math.mjs','shared/business-forecast-math.d.mts','shared/portal-board-order.d.mts','shared/portal-agent-controls.d.mts','shared/portal-webmcp.d.mts','shared/portal-guide.mjs','shared/portal-guide.d.mts','shared/portal-browser-bridge.mjs','shared/portal-guide-blocks.mjs','shared/portal-guide-blocks.d.mts','shared/portal-payload-limits.mjs','shared/portal-payload-limits.d.mts']);
const prefixes=['app/src/lib/executive/','app/src/lib/voice/','app/src/lib/strategy/','app/src/lib/notifications/','app/src/lib/conversations/','app/src/lib/calendar/','app/src/lib/records/','app/src/lib/reports/','app/src/lib/utilities/','app/src/lib/components/ui/','app/src/lib/widgets/','app/src/lib/predictions/','app/src/lib/links/','app/src/lib/forecasts/','app/src/lib/portal/'];
const pwaSources=['activity.mjs','bootstrap.d.mts','bootstrap.mjs','browser.d.mts','browser.mjs','contract.mjs','control.mjs','server.d.mts','server.mjs','ui.mjs','worker.d.mts','worker.mjs'].map(name=>'shared/pwa-updates/'+name);
for(const path of pwaSources)exactSources.add(path);
const staticSources=new Set(['app/static/appearance.js','app/static/install.js','app/static/launch.js','app/static/launch.css','app/static/service-worker.js','app/static/offline.html','app/static/manifest.webmanifest','app/static/icons/office.svg','app/static/icons/providers/google-calendar.webp','app/static/icons/providers/gmail.webp','app/static/icons/providers/google-drive.webp','app/static/icons/files/excel.svg','app/static/icons/files/pdf.svg','app/static/icons/files/google-docs.png','app/static/icons/files/google-sheets.png','app/static/fonts/NotoEmoji-OFL.txt','app/static/fonts/Inter-OFL.txt','app/static/fonts/NotoEmoji.ttf','app/static/fonts/InterVariable.woff2','app/static/fonts/InterVariable-Italic.woff2']);
for(let part=0;part<=10;part++)staticSources.add(`app/static/fonts/OfficeColorEmoji-${part}.woff2`);
const optionalSources=new Set(['shared/portal-browser-bridge.d.mts','shared/portal-calendar-settings.mjs','shared/portal-calendar-settings.d.mts']);
const foreignSegment=/(?:^|\/)(?:state|installations|memory|lucy-background|credentials|secrets|node_modules|\.git|\.svelte-kit|build)(?:\/|$)/;
const forbiddenBrowser=/(?:^|\/)(?:server|actions|customer|work|audit)(?:\/|$)/;
export function assertFrontendPath(path){
 if(typeof path!=='string'||!path||/[\\\u0000-\u001f\u007f]/.test(path)||path.startsWith('/')||path.split('/').some(p=>!p||p==='.'||p==='..'))fail('unsafe_frontend_source_path',path);
 if(foreignSegment.test(path)||/(?:^|\/)\.env(?:\.|$)/.test(path)||/\.(?:private\.json|jsonl|sqlite|sqlite3|db|pem|key|p12)(?:$|-)/i.test(path))fail('foreign_frontend_state_refused',path);
 return path;
}
export function parseFrontendSourceTree(text){
 if(typeof text!=='string')fail('invalid_git_source_tree');
 return text.split('\0').filter(Boolean).map(line=>{const match=line.match(/^(\d{6}) (\S+) ([a-f0-9]{40,64})\t(.+)$/);if(!match)fail('invalid_git_source_tree');return {mode:match[1],type:match[2],objectId:match[3],path:match[4]};});
}
const allowed=path=>exactSources.has(path)||optionalSources.has(path)||staticSources.has(path)||prefixes.some(p=>path.startsWith(p))&&/\.(?:svelte|ts|mjs|css)$/.test(path)&&!/\.(?:test|spec)\./.test(path);
export function selectFrontendSources(rows){
 if(!Array.isArray(rows))fail('invalid_git_source_tree');
 const seen=new Set();const selected=[];
 for(const row of rows){assertFrontendPath(row?.path);if(seen.has(row.path))fail('duplicate_frontend_source_path',row.path);seen.add(row.path);
  // A tracked link/submodule is never followed, even when its name is outside the allowlist.
  if(row.type!=='blob'||!['100644','100755'].includes(row.mode))fail('nonregular_frontend_source_refused',row.path);
  if(allowed(row.path))selected.push({...row});
 }
 if(selected.length<35||selected.length>500)fail('reviewed_source_allowlist_failed');
 for(const path of [...exactSources,...staticSources])if(!selected.some(row=>row.path===path))fail('required_reviewed_source_missing',path);
 return selected.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
const routes=new Set(['','today','calendar','guide','settings','help','talk','team/computers','system','briefings','work','money','knowledge','search','conversations','actions','activity','strategy','team','team/history','team/reference','settings/preview','work/[ref]','money/[ref]','knowledge/[ref]']);
const generated=path=>['app/src/routes/pwa-version.json/+server.ts','app/src/routes/pwa-version.js/+server.ts'].includes(path)||path==='app/config/portal.public.json'||path==='app/static/user-guide.html'||path==='app/src/routes/+layout.svelte'||path==='app/src/routes/+layout.ts'||[...routes].some(route=>path==='app/src/routes/'+(route?route+'/':'')+'+page.svelte')||[...routes].some(route=>path==='app/src/routes/'+(route?route+'/':'')+'+page.ts');
const virtualAliases=new Set(['$app/environment','$app/state','$app/stores','$app/navigation','$app/paths']);
const moduleExtensions=['','.ts','.mjs','.js','.svelte','.svelte.ts','.d.mts','/index.ts','/index.mjs','/index.js'];
function resolveModule(from,spec,files,packages){
 if(virtualAliases.has(spec))return null;
 if(spec.startsWith('$')&&!spec.startsWith('$lib/'))fail('unreviewed_frontend_alias',from+' -> '+spec);
 if(/^(?:https?:|file:|data:|\/)/.test(spec))fail('external_frontend_import_refused',from+' -> '+spec);
 if(spec.startsWith('node:')){if(!from.startsWith('app/scripts/')&&!/^app\/(?:svelte|vite)\.config\./.test(from))fail('browser_node_import_refused',from);return null;}
 if(!spec.startsWith('.')&&!spec.startsWith('$lib/')){const name=spec.startsWith('@')?spec.split('/').slice(0,2).join('/'):spec.split('/')[0];if(!packages.has(name))fail('unreviewed_frontend_package',from+' -> '+spec);return null;}
 const base=spec.startsWith('$lib/')?'app/src/lib/'+spec.slice(5):posix.normalize(posix.join(posix.dirname(from),spec));
 assertFrontendPath(base);
 if(forbiddenBrowser.test(base)||!(/^(?:app\/(?:src|config)\/|shared\/)/.test(base)))fail('foreign_frontend_import_refused',from+' -> '+spec);
 const candidates=[base,...(base.endsWith('.js')?[base.slice(0,-3)+'.ts',base.slice(0,-3)+'.mjs']:[]),...moduleExtensions.slice(1).map(ext=>base+ext)];
 const target=candidates.find(path=>files.has(path));if(!target)fail('frontend_import_missing',from+' -> '+spec);return target;
}
/** Validate selected and explicitly generated source in memory. Not execution, bundling or browser acceptance. */
export function validateFrontendSourceClosure({files,selected}={}){
 if(!(files instanceof Map)||!Array.isArray(selected))fail('frontend_closure_inputs_required');
 const selectedPaths=new Set(selectFrontendSources(selected).map(row=>row.path));
 for(const path of files.keys()){assertFrontendPath(path);if(!selectedPaths.has(path)&&!generated(path))fail('unreviewed_frontend_overlay',path);}
 for(const path of selectedPaths)if(!files.has(path))fail('frontend_selected_source_missing',path);
 let pkg;try{pkg=JSON.parse(files.get('app/package.json'));}catch{fail('frontend_package_manifest_required');}
 const packages=new Set(Object.keys({...pkg.dependencies,...pkg.devDependencies}));let imports=0,assets=0;
 for(const [path,source]of files){if(!/\.(?:svelte|ts|mjs|js|css|html)$/.test(path))continue;if(typeof source!=='string')fail('frontend_source_text_required',path);
  // Covers static imports/exports, side-effect imports and literal runtime/type imports.
  for(const match of source.matchAll(/\bimport\s*\(([^)]*)\)/g))if(!/^\s*(['"])[^'"\n]+\1\s*$/.test(match[1]))fail('nonliteral_frontend_import_refused',path);
  const specs=new Set();for(const pattern of [/(?:\bfrom\s*|\bimport\s*)(['"])([^'"\n]+)\1/g,/\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,/@import\s*(['"])([^'"\n]+)\1/g])for(const match of source.matchAll(pattern))specs.add(match[2]);
  for(const spec of specs){resolveModule(path,spec,files,packages);imports++;}
  // Literal file assets only. API/routes and dynamic installation logos are not inventively resolved here.
  for(const match of source.matchAll(/(?:url\(\s*['"]?|(?:src|href)=['"])(\/(?:fonts|icons)\/[^'"\s)<>]+)['"]?/g)){const asset='app/static'+match[1].split(/[?#]/)[0];if(!files.has(asset))fail('frontend_asset_missing',path+' -> '+asset);assets++;}
 }
 return {schema:'portable-frontend-source-closure.v1',selectedFiles:selectedPaths.size,checkedFiles:files.size,checkedImports:imports,checkedAssetReferences:assets,scope:'Static literal source/import and reviewed asset closure only; no build, deployment or browser acceptance.'};
}
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('{','&#123;').replaceAll('}','&#125;').replaceAll('"','&quot;');
export function renderFrontendPlaceholder(title,body){
 const heading=escapeText(title),copy=escapeText(body);
 return `<script lang="ts">import{portalProfile}from'$lib/portal/installation';import*as Card from'$lib/components/ui/card/index.js';</script><svelte:head><title>${heading} · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head><Card.Root><Card.Header><Card.Title>${heading}</Card.Title></Card.Header><Card.Content><p>${copy}</p><a href="/today">Open your office →</a></Card.Content></Card.Root><style>p{line-height:1.7;max-width:65ch}a{display:inline-flex;align-items:center;min-height:48px;color:var(--link)}</style>`;
}
