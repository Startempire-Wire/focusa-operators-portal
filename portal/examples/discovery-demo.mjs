import {assessment,agreementPack,outcomeRows} from '../server/engagement-review.mjs';
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const out=process.argv[2];
const starterDigest=process.argv[3];
const catalog=JSON.parse(readFileSync(new URL('../../website-review/data/deployment-bom.json',import.meta.url))).modules;
const sample={synthetic:true,tenant:'demo-only',id:'northwind-demo',revision:'assessment-02',starterDigest,
 firstOutcome:{workflow:'followup',owner:'Customer service manager',baseline:null,
   supervisedCheck:'Compare a read-only list of open inquiries without an owner against the same CRM view and cutoff. Record the count, discrepancies and manager review in the approved system.',
   exceptions:'Stop on stale data, partial results or ambiguous ownership. Do not assign records or contact customers.',
   routine:'After separate approval, use the existing scheduler. Verify a second run against the CRM, surface failures to the manager and demonstrate pause before expanding.',
   expansion:'Assigning inquiries or sending replies requires a separate scope and permission.'},
 sources:['mail','crm','calendar'].map(id=>({id,status:'observed',evidence:'fixture-'+id})),
 workflows:[{id:'intake',sources:['mail'],goal:'Draft a response; never send without review.'},{id:'followup',sources:['crm'],goal:'Show me which open inquiries have no owner.'},{id:'brief',sources:['calendar'],goal:'Prepare the next-day meeting brief.'}],tasks:[]};
for(const [n,h,after,workflow='intake',role='Engineer'] of [[1,2,[],'intake','Analyst'],[2,4,[1]],[3,3,[2]],[5,2,[3]],[6,3,[5]],[7,3,[6]],[8,3,[7]],[9,2,[7]],[11,4,[8,9]],[13,6,[11]],[14,3,[13]],[18,3,[14]],[27,5,[14],'followup'],[19,3,[14],'brief'],[28,4,[18,27,19]],[35,4,[28]],[36,3,[35],'brief','Trainer'],[37,2,[36],'brief','Trainer']]){
 const m=catalog[n-1];sample.tasks.push({id:`work-${n}`,module:m.id,qty:n===28?3:1,owner:m.name,workflow,role,after:after.map(k=>'work-'+k),hours:[h/2,h,h*2],basis:'Illustrative engineering range per unit; no historical calibration.'});
}
const {bytes,report,sha256}=assessment(sample);
const pack=agreementPack(sample.id,sample.revision);
mkdirSync(out,{mode:0o700});
const files={};
function put(name,text){const path=join(out,name);writeFileSync(path,text,{mode:0o600,flag:'wx'});files[name]=createHash('sha256').update(readFileSync(path)).digest('hex');}
put('snapshot.json',JSON.stringify(sample,null,2));put('report.json',bytes);
for(const doc of pack) put(doc.code+'.md',doc.bytes);
put('report.md',`# Northwind • Synthetic assessment — not a quote\n\n${report.scope}\n\nToday: customer inquiries arrive in mail, CRM and calendar. A draft response alone cannot tell the team who owns the next step.\n\nProposed: approved sources → Focusa keeps context, owner and next action → staff review exceptions → verify outcome. UIAI can interact with approved browser tools where tested. No automatic sends.\n\n${report.workflows.map(w=>`- ${w.id}: ${w.goal}`).join('\n')}\n\n## First useful outcome · proposed, not commissioned\n\n${outcomeRows(report.firstOutcome).map(([label,value])=>`- **${label}:** ${value}`).join('\n')}\n\nThe read-only assessment can stand on its own. A separately authorized first check need not wait for the entire deployment.\n\n## Proposed rollout • subject to separate SOW and entitlements\n\n| Task | Item | Qty | Role | Expected hours | Proof required |\n|---|---|---:|---|---:|---|\n${report.ordered.map(t=>`| ${t.id} | ${t.module} ${t.name} | ${t.qty} | ${t.role} | ${t.expected===null?'Pending':t.expected.toFixed(2)} | ${t.acceptance} |`).join('\n')}\n\n${report.total===null?'Unknown total — review missing evidence before estimating':report.total.toFixed(2)+' illustrative hours'} using (low + 4 × likely + high) / 6. ${report.calendar} ${report.terms}\n\nThe customer names a process owner, provides permitted examples, checks drafts, corrects mistakes and joins scheduled reviews. First workflows may help early. Broader maturity can take months, a year or longer. Proposed new deployments require at least six months of hands-on sponsor involvement with a six-to-twelve-month plan. This does not bind discovery customers. Agent technology evolves; provider engineering and correction duties remain. Additional work requires a change order.\n\nNo actual source access, savings claim, acceptance, license or implementation. Internal review required: permissions, qualified white-label portal, actual estimates, support allowance, provider costs and data terms.\n`);
if(files['report.json']!==sha256)throw Error('readback');
put('manifest.json',JSON.stringify({files,review:'pending',delivered:false,signed:false,settled:false,installed:false},null,2));
