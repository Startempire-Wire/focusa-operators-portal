import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire,stripTypeScriptTypes} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createReportClient} from '../app/src/lib/reports/report-client.ts';

const require=createRequire(new URL('../app/package.json',import.meta.url));
const {parse,compileModule}=require('svelte/compiler');
const runtime=pathToFileURL(require.resolve('svelte/internal/client')).href;
const component=readFileSync(new URL('../app/src/lib/reports/ReportLibrary.svelte',import.meta.url),'utf8');
let moduleId=0;

// Compile the actual component's declarations/functions, not a separately maintained
// state machine. Only framework/DOM boundary adapters are synthetic. No rendering or
// browser-acceptance claim is made by these installed-client compiler regressions.
async function harness(client){
 const ast=parse(component,{modern:true});
 const declarations=ast.instance.content.body.filter(node=>
  node.type==='VariableDeclaration'&&node.declarations.some(d=>d.id.name==='generation'||d.id.name==='library')||
  node.type==='FunctionDeclaration'&&['refresh','open','close','restoreFocus','invalidateReader'].includes(node.id.name)
 ).map(node=>component.slice(node.start,node.end)).join('\n');
 const source=stripTypeScriptTypes(`let client,document;const tick=()=>Promise.resolve();const goto=()=>Promise.resolve();${declarations}
 export function configure(value,dom){client=value;document=dom;}
 export {refresh,open,close,restoreFocus};
 export function snapshot(){return {library,selected,busy,reading,error,readerError,readerOpen,activeId,generation,aborted:request?.signal.aborted};}
 export function dispose(){disposed=true;generation++;request?.abort();}`);
 const compiled=compileModule(source,{generate:'client',dev:false}).js.code.replace(/(['"])svelte\/internal\/client\1/g,JSON.stringify(runtime));
 const result=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64')+'#'+moduleId++);
 const dom={activeElement:'BODY',getElementById:id=>id==='report-library-heading'?dom.heading:null};
 dom.heading={isConnected:true,focus(options){dom.activeElement='heading';dom.options=options;}};
 result.configure(client,dom);
 return {...result,dom};
}
const hash=value=>createHash('sha256').update(value).digest('hex');
function fixture(installationId,actor='first'){
 const summary={id:hash(installationId+' report').slice(0,32),kind:'morning',title:installationId+' original title',reportDate:'2026-01-02',sentAt:'2026-01-02T09:30:00Z'};
 const scope={installationId,saveScope:hash(actor+' actor')},text=installationId+' exact original body\n<plain text> unchanged';
 return {library:{schema:'portal-report-library.v1',...scope,reports:[summary],total:1,omitted:0,coverage:{complete:false,scope:'saved-sent-report-register',message:'Saved register only.'}},body:{schema:'portal-report-body.v1',...scope,...summary,text,bodySha256:hash(text),historical:true,provenance:{deliveryRechecked:false,bodyIntegrity:'matches-recorded-sha256'}}};
}
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const response=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
async function race(next,failed=false){
 const first=fixture('clinic'),refresh=deferred(),body=deferred(),started=deferred();let lists=0;
 // Fetch intentionally ignores abort: late responses must be fenced by generation,
 // even if a transport completes after cancellation. Real DTO/hash validation runs.
 const client=createReportClient(async path=>path==='/api/chat/reports'?(++lists===1?response(first.library):refresh.promise):(started.resolve(),body.promise));
 const view=await harness(client);await view.refresh();
 const refreshing=view.refresh(),opening=view.open(first.body.id);await started.promise;
 if(failed)refresh.reject(new Error('synthetic unavailable'));else refresh.resolve(response(next.library));
 await refreshing;const afterRefresh=view.snapshot();body.resolve(response(first.body));await opening;
 return{view,afterRefresh,final:view.snapshot(),first};
}

for(const [name,next]of[['foreign installation',fixture('repair')],['same installation changed actor',fixture('clinic','second')]]){
 test('successful '+name+' refresh invalidates pending reader before late original body resolves',async()=>{
  const {view,afterRefresh,final}=await race(next);
  assert.equal(afterRefresh.readerOpen,false);assert.equal(afterRefresh.selected,null);
  assert.equal(final.readerOpen,false,'closed sheet must not reopen');
  assert.equal(final.selected,null,'old body must not repopulate even latent selected state');
  assert.equal(final.reading,false);assert.equal(final.activeId,'');assert.equal(final.aborted,true);
  assert.equal(final.library.installationId,next.library.installationId);assert.equal(final.library.saveScope,next.library.saveScope);
  view.dispose();
 });
}
test('failed library refresh cannot retain a late body or pending reader state',async()=>{
 const {view,final}=await race(null,true);assert.equal(final.library,null);assert.equal(final.selected,null);assert.equal(final.readerOpen,false);assert.equal(final.reading,false);assert.equal(final.activeId,'');assert.equal(final.aborted,true);assert(final.error);view.dispose();
});
test('same-scope successful refresh preserves a valid in-flight exact report body and date',async()=>{
 const first=fixture('clinic');const {view,final}=await race(first);assert.equal(final.readerOpen,true);assert.equal(final.aborted,false);assert.equal(final.selected.text,first.body.text);assert.equal(final.selected.sentAt,first.body.sentAt);assert.equal(final.selected.bodySha256,first.body.bodySha256);assert.equal(final.reading,false);view.dispose();
});
test('close before a body resolves keeps the sheet closed and body absent',async()=>{
 const f=fixture('repair'),body=deferred(),started=deferred();const client=createReportClient(async path=>path==='/api/chat/reports'?response(f.library):(started.resolve(),body.promise));const view=await harness(client);await view.refresh();const opening=view.open(f.body.id);await started.promise;view.close();body.resolve(response(f.body));await opening;assert.equal(view.snapshot().selected,null);assert.equal(view.snapshot().readerOpen,false);view.dispose();
});
for(const connected of[true,false])test('close focus uses '+(connected?'the still-connected opener':'stable library heading after opener removal'),async()=>{
 const f=fixture('clinic'),client=createReportClient(async path=>response(path==='/api/chat/reports'?f.library:f.body));const view=await harness(client);await view.refresh();const opener={isConnected:connected,focus(options){if(this.isConnected){view.dom.activeElement='opener';view.dom.options=options;}}};await view.open(f.body.id,opener);view.close();let prevented=false;view.restoreFocus({preventDefault(){prevented=true;}});await Promise.resolve();assert.equal(prevented,true);assert.equal(view.dom.activeElement,connected?'opener':'heading');assert.deepEqual(view.dom.options,{preventScroll:true});view.dispose();
});
test('direct report link with no opener returns focus to this library heading',async()=>{
 const f=fixture('repair'),view=await harness(createReportClient(async path=>response(path==='/api/chat/reports'?f.library:f.body)));await view.open(f.body.id);view.close();view.restoreFocus({preventDefault(){}});await Promise.resolve();assert.equal(view.dom.activeElement,'heading');view.dispose();
});
