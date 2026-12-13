import test from'node:test';import assert from'node:assert/strict';import{execFileSync}from'node:child_process';import{mkdtempSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{fileURLToPath}from'node:url';
import{readPublishedReports}from'../server/published-report-card-reader.mjs';
const module=fileURLToPath(new URL('../server/sent_report_publisher.py',import.meta.url));
test('portable report publisher passes isolated standard-library custody, scope, audience and original-conflict regressions',()=>{
 execFileSync('python3',[fileURLToPath(new URL('./sent-report-publisher.test.py',import.meta.url))],{stdio:['ignore','pipe','pipe'],timeout:30000});
});
test('actual Python publication is readable by the existing JS library and body/hash contracts without mailbox access',()=>{
 const parent=mkdtempSync(join(tmpdir(),'portable-report-consumer-')),root=join(parent,'archive');
 const script=`import runpy,sys,datetime as dt\nP=runpy.run_path(sys.argv[1])['SentReportPublisher']\ndef verify(r): return {**{k:r[k] for k in ['installationId','provider','account','messageId']},'verified':True,'sourceRef':'fixture-source'}\np=P(installation_id='fixture',provider='mail',account='owner@example.test',root=sys.argv[2],allowed_senders=['owner@example.test'],allowed_cc=[],classify_title=lambda t:'weekly',verify_source=verify,timezone='UTC')\np.publish({'id':'fixture-original','labelIds':['SENT'],'headers':{'from':'owner@example.test','to':'owner@example.test','subject':'Weekly fixture','date':'Sat, 12 Dec 2026 10:00:00 +0000'},'body':'Exact original fixture body'})\n`;
 execFileSync('python3',['-c',script,module,root],{stdio:['ignore','pipe','pipe']});
 const options={root,account:'owner@example.test',actor:'owner',allowedActors:['owner']},list=readPublishedReports(options);assert.equal(list.status,200);assert.equal(list.body.reports.length,1);const result=readPublishedReports({...options,id:list.body.reports[0].id});assert.equal(result.status,200);assert.equal(result.body.text,'Exact original fixture body');assert.equal(result.body.provenance.bodyIntegrity,'matches-recorded-sha256');assert.equal(result.body.provenance.deliveryRechecked,false);assert.equal(readPublishedReports({...options,actor:'foreign'}).status,403);
});
