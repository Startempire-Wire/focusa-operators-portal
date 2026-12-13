import {agreementPack,reviewRoom,outcomeRows} from './engagement-review.mjs';
const escape = value => String(value).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const routes=['overview','proposal','agreements','access','invoices','discovery','implementation','training','acceptance'];
// Mounted by the server behind its verified identity provider. Synthetic data only.
export function engagementView({snapshot,members,session,now,origin,csrf}){
  const room=reviewRoom({snapshot,members,session,now});
  const pack=agreementPack(snapshot.id,snapshot.revision);
  const base=`/engagements/${snapshot.id}/`;
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",'Content-Type':'text/html; charset=utf-8'};
  return async request=>{
    const deny=()=>({status:403,headers,body:'Private engagement. Sign in with your invited account.'});
    const page=routes.find(r=>base+r===request.path);
    if(!page || !['GET','POST'].includes(request.method))return deny();
    try{
      const report=await room.report(request);
      if(report.status!==200)return deny();
      const data=JSON.parse(report.body.draft);
      const first=`<section><h2>First useful outcome</h2><dl>${outcomeRows(data.firstOutcome).map(([label,value])=>`<dt><strong>${escape(label)}</strong></dt><dd>${escape(value)}</dd>`).join('')}</dl></section>`;
      let notice='';
      if(request.method==='POST'){
        if(request.origin!==origin || !origin.startsWith('https://') || await csrf.verify(request)!==true || page!=='agreements')return deny();
        const fields=request.fields;
        const receipt=await room.simulate({ ...request,csrfVerified:true },{
          code:fields.get('code'), revision:fields.get('revision'), digest:fields.get('digest'),
          type:fields.get('type'), intent:fields.get('intent')==='on',responses:fields.getAll('responses'), limitsConfirmed:fields.get('limits')==='on'
        });
        notice=`<p role="status">Simulation recorded: ${escape(receipt.type)} · ${receipt.hash.slice(0,12)}. No legal effect.</p>`;
      }
      const content={
        overview:'<h2>One inquiry, followed through</h2><a href="discovery">Review the first outcome and its limits</a><p>A prompt drafts a response. Focusa keeps the next step, the owner and the evidence. UIAI can check approved browser tools. Our engineers configure the rules, test exceptions and train your team.</p>',
        proposal:'<h2>Standalone discovery</h2><p>Review the agreed workflows and their sources. Receive a report and an implementation map. No installation, software rights or subsequent purchase included.</p><a href="agreements#T10">Review proposal and options</a>',
        access:'<h2>Source permissions</h2>'+data.sources.map(s=>`<p>${escape(s.id)} · No live access. Requires a named owner, account, purpose, permitted data, processor, retention and expiry under T02 and applicable T05.</p>`).join(''),
        invoices:'<h2>No payable invoice</h2><p>Payment stays with the approved merchant. A signed scope, provider approval and matching billing identity are required. Signing never charges you.</p>',
        discovery:`${first}<h2>Assessment findings</h2>${data.workflows.map(w=>`<p>${escape(w.goal)}</p>`).join('')}<p>${escape(data.scope)}</p><p>${escape(data.calendar)}</p>`,
        implementation:first+'<h2>Proposed work, not yet commissioned</h2><ol>'+data.ordered.map(t=>`<li>${escape(t.name)} · ${escape(t.role)} · ${t.expected===null?'Requires review':t.expected.toFixed(2)+' estimated hours'}<br>${escape(t.acceptance)}</li>`).join('')+'</ol>',
        training:'<h2>Practice with your process owner</h2><ol><li>Supply lawful examples and exclusions.</li><li>Check retrieved facts and correct mistakes.</li><li>Rehearse an exception and approve the workflow separately.</li><li>Review outcomes and refresh procedures.</li></ol><p>First verified workflows can help immediately. Broader maturity may take months, a year or longer. For new deployments the proposed plan calls for at least six months of hands-on sponsor involvement, with six to twelve months of guided practice. Discovery alone carries no deployment commitment. Agent tools evolve; our agreed engineering and correction duties remain. Support is bounded by the signed agreement.</p>',
        acceptance:'<h2>Review the deliverable against its tests</h2><p>Delivery is not acceptance. Record corrections or partial acceptance under T09. Additional scope requires T08.</p><a href="agreements#T09">Review acceptance schedule</a>'
      };
      if(page==='agreements'){
        const nonce=escape(await csrf.issue(request));
        content.agreements='<p>Before accepting an implementation agreement (T07), accept T06, answer its five questions and confirm the limits when signing T06. You can still request changes or decline.</p>'+pack.map(doc=>`<details id="${doc.code}"><summary>${escape(doc.bytes.split('## ')[1].split('\n')[0])}</summary><pre>${escape(doc.bytes)}</pre><form method="post"><input type="hidden" name="csrf" value="${nonce}"><input type="hidden" name="code" value="${doc.code}"><input type="hidden" name="revision" value="${escape(data.revision)}"><input type="hidden" name="digest" value="${doc.sha256}">${doc.code==='T06'?'<label><input type="checkbox" name="limits"> I understand live voice is separate, knowledge is limited to available approved sources, and results require human review. No competitive advantage is guaranteed.</label>'+['What outcomes are included?','Who supplies and verifies knowledge?','Who approves consequential actions?','What participation, support and additional work are agreed?','How do you change scope or refuse access?'].map(q=>`<label>${q}<textarea name="responses" maxlength="500"></textarea></label>`).join(''):''}<label><input type="checkbox" name="intent" required> I intend this simulated action for ${doc.code} only.</label>${['accept','sign','revise','decline'].map(a=>`<button name="type" value="${a}">Simulate ${a}</button>`).join(' ')}</form></details>`).join('');
      }
      return {status:200,headers,body:`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Focusa | ${page}</title><link rel="stylesheet" href="/engagement.css"><main><b>FOCUSA / PRIVATE REVIEW</b><p>Synthetic fixture · Not for signature or payment</p><nav>${routes.map(r=>`<a href="${r}" ${page===r?'aria-current="page"':''}>${r}</a>`).join(' ')}</nav><h1>${page}</h1>${notice}${content[page]}</main></html>`};
    }catch(error){
      if(error.message==='understanding_first')return {status:409,headers,body:'<p>Complete your own <a href="agreements#T06">T06 understanding record</a> before continuing with T07.</p>'};
      return deny();
    }
  };
}
