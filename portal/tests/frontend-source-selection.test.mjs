import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {parseFrontendSourceTree,selectFrontendSources,validateFrontendSourceClosure,renderFrontendPlaceholder} from '../packages/agent-setup/frontend-source-selection.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const git=(...args)=>execFileSync('/usr/bin/git',['-C',root,...args],{encoding:'utf8',maxBuffer:8*1024*1024});
// Verify the immutable reviewed index, including new staged components, not an older HEAD.
assert.equal(git('diff','--name-only','--','app/src/lib','app/src/routes','shared','packages/agent-setup/frontend','source-origin.json').trim(),'','Stage reviewed frontend/provenance changes before closure proof.');
const prefix=git('rev-parse','--show-prefix').trim();
const reviewTree=git('write-tree').trim();assert.match(reviewTree,/^[a-f0-9]{40}$/);
const rows=parseFrontendSourceTree(git('ls-tree','-rz','-r',reviewTree));
const selected=selectFrontendSources(rows);
function fixture(){
 const files=new Map(selected.map(row=>[row.path,/\.(?:svelte|ts|mjs|js|css|html|json)$/.test(row.path)?git('show',reviewTree+':'+prefix+row.path):'']));
 const base=join(root,'packages/agent-setup/frontend/routes');
 function visit(dir,prefix=''){for(const e of readdirSync(dir,{withFileTypes:true})){const path=prefix+e.name;if(e.isDirectory())visit(join(dir,e.name),path+'/');else files.set('app/src/routes/'+path,readFileSync(join(dir,e.name),'utf8'));}}
 visit(base);
 files.set('app/config/portal.public.json',JSON.stringify({businessName:'Example Practice',assistantName:'Office Assistant',portalName:'Example Office'}));
 files.set('app/static/user-guide.html','<!doctype html><title>Example office guide</title>');
 for(const route of [''])files.set('app/src/routes/'+(route?route+'/':'')+'+page.svelte',renderFrontendPlaceholder('Business records','No record from another business is shown.'));
 return files;
}
test('actual reviewed tracked source and current neutral templates close all literal imports/assets without exporting',()=>{
 const result=validateFrontendSourceClosure({files:fixture(),selected});
 assert(result.checkedImports>100);assert(result.checkedAssetReferences>=3);
 for(const path of ['app/src/lib/shell/PortalTitleBar.svelte','app/src/lib/shell/PageHeader.svelte','app/src/lib/calendar/ConnectedCalendar.svelte','app/src/lib/calendar/presentation.ts','shared/portal-browser-bridge.mjs','shared/portal-guide-blocks.mjs','shared/portal-guide-blocks.d.mts','shared/portal-payload-limits.mjs','shared/portal-payload-limits.d.mts','app/static/fonts/NotoEmoji.ttf','app/static/fonts/InterVariable.woff2','app/src/lib/shell/mobile-experience.css','app/static/fonts/OfficeColorEmoji-10.woff2'])assert(selected.some(row=>row.path===path),path);
 assert.deepEqual(selectFrontendSources([...rows].reverse()),selected);
 assert(!selected.some(row=>/\/(?:customer|state)\//.test(row.path)));
});
test('neutral generated layout equals real generic product shell with reactive authorized tools',()=>{
 const actual=readFileSync(join(root,'app/src/routes/+layout.svelte'),'utf8'),template=readFileSync(join(root,'packages/agent-setup/frontend/routes/+layout.svelte'),'utf8');
 assert.equal(template,actual);assert(template.indexOf('<PortalTitleBar')<template.indexOf('<GlobalUtilities'));
 assert.match(template,/portalTechnicalScope\(\$page\.url\.pathname,technicalAllowed\)/);assert.match(template,/\$effect\(/);
 assert.doesNotMatch(template,/knowledgeCatalog\.generated|SimplyLucy/);
});
test('portable generated routes retain calendar configuration and real meeting actions in the reviewed placement',()=>{
 for(const route of ['today','calendar','settings','talk'])assert.equal(readFileSync(join(root,'packages/agent-setup/frontend/routes',route,'+page.svelte'),'utf8'),readFileSync(join(root,'app/src/routes',route,'+page.svelte'),'utf8'),route+' source/template parity');
 const today=readFileSync(join(root,'app/src/routes/today/+page.svelte'),'utf8');
 assert(today.includes('<ConnectedCalendar compact/><ConnectedBoard/>'),'Homepage stays a compact calendar and card preview');assert(!today.includes('<WorkspaceWelcome/>'));assert(!today.includes('<MeetingLinkActions compact/>'),'Meeting tools remain on the dedicated Calendar instead of adding duplicate homepage chrome');
 const settings=readFileSync(join(root,'app/src/routes/settings/+page.svelte'),'utf8');assert(settings.includes('<CalendarSettings/>'));assert(settings.includes('<ConnectionsSettings/>'));
 const files=fixture();assert(files.get('app/src/routes/calendar/+page.svelte').includes('<MeetingLinkActions compact/>'));assert(files.get('app/src/routes/settings/+page.svelte').includes('<CalendarSettings/>'));
});
test('missing required imports/fonts cannot qualify as complete source closure',()=>{
 const files=fixture();files.delete('shared/portal-browser-bridge.mjs');assert.throws(()=>validateFrontendSourceClosure({files,selected}),{code:'frontend_selected_source_missing'});
 const missing=rows.filter(row=>row.path!=='app/static/fonts/InterVariable.woff2');assert.throws(()=>selectFrontendSources(missing),{code:'required_reviewed_source_missing'});
 const imported=fixture();imported.set('app/src/lib/portal/agent-tools.ts',"im"+"port './not-reviewed.ts';");assert.throws(()=>validateFrontendSourceClosure({files:imported,selected}),{code:'frontend_import_missing'});
});
test('traversal, foreign customer state, symlinks/submodules, duplicates and foreign overlays fail closed',()=>{
 const entry={mode:'100644',type:'blob',objectId:'0'.repeat(40)};
 for(const path of ['app/../server/private.mjs','/tmp/foreign','app\\src\\file.ts','state/customer.json','app/src/lib/portal/credentials/key.json','records/mail.private.json','records/mail.jsonl','app/.env.local','customer-signing.key'])assert.throws(()=>selectFrontendSources([...rows,{...entry,path}]));
 for(const entry of [{mode:'120000',type:'blob',path:'readme-link'},{mode:'160000',type:'commit',path:'foreign-submodule'}])assert.throws(()=>selectFrontendSources([...rows,entry]),{code:'nonregular_frontend_source_refused'});
 assert.throws(()=>selectFrontendSources([...rows,rows[0]]),{code:'duplicate_frontend_source_path'});
 const files=fixture();files.set('server/business-records.mjs','private');assert.throws(()=>validateFrontendSourceClosure({files,selected}),{code:'unreviewed_frontend_overlay'});
});
test('browser imports cannot escape into server/customer/local-file or unknown aliases',()=>{
 for(const spec of ['../../../../server/business-records.mjs','file:///etc/passwd','https://foreign.invalid/client.mjs','$env/static/private','$unreviewed/module','not-a-pinned-package']){
  const files=fixture();files.set('app/src/lib/portal/agent-tools.ts',`import '${spec}';`);assert.throws(()=>validateFrontendSourceClosure({files,selected}),spec);
 }
});
test('unreviewed computed imports cannot bypass source closure',()=>{const files=fixture();files.set('app/src/lib/portal/agent-tools.ts',"const location='./unknown'; import(location);");assert.throws(()=>validateFrontendSourceClosure({files,selected}),{code:'nonliteral_frontend_import_refused'});});
test('placeholder respects portal title fallback and safely renders plain text without owner setup homework',()=>{
 const page=renderFrontendPlaceholder('Example <office> {unsafe}','A & B');assert.match(page,/portalProfile\.portalName\|\|portalProfile\.assistantName/);assert.match(page,/&lt;office&gt; &#123;unsafe&#125;/);assert.match(page,/A &amp; B/);
 const builder=readFileSync(join(root,'packages/agent-setup/frontend-build.mjs'),'utf8');assert.match(builder,/selectFrontendSources\(parseFrontendSourceTree/);assert.match(builder,/validateFrontendSourceClosure\(\{files:closureFiles,selected\}\)/);assert.match(builder,/readFileSync\(new URL\('\.\/frontend-source-selection\.mjs'/);assert.doesNotMatch(builder,/Ask your setup operator|being checked|repair is running/);
});

test('portable report reader is retained by route templates and selected source closure',()=>{const actual=readFileSync(join(root,'app/src/routes/briefings/+page.svelte'),'utf8'),template=readFileSync(join(root,'packages/agent-setup/frontend/routes/briefings/+page.svelte'),'utf8');assert.equal(actual,template);assert(actual.includes('$lib/executive/ExecutiveBriefings.svelte'));for(const path of ['app/src/lib/reports/ReportLibrary.svelte','app/src/lib/reports/report-client.ts'])assert(selected.some(row=>row.path===path),path);const builder=readFileSync(join(root,'packages/agent-setup/frontend-build.mjs'),'utf8');assert(!builder.includes("for(const route of ['/briefings'"));});
