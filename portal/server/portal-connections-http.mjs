/** Mount before the branding handler on the existing protected Settings endpoint. */
export async function portalConnectionsHttp(req,res,store,actor,origin,manual=null){
 const send=(status,value)=>{if(status===200&&value?.bindings&&manual?.cashSelected(actor))value={...value,canRefreshCash:true};res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
 try{const url=new URL(req.url,origin);if(url.origin!==origin||url.pathname!=='/api/chat/portal-settings'||url.searchParams.getAll('section').length!==1||url.searchParams.get('section')!=='connections'||[...url.searchParams.keys()].some(k=>!['section','requestId'].includes(k))||url.searchParams.getAll('requestId').length>1)return send(400,{error:'Open the Connections section of your private office.'});if(!store||!store.canRead(actor))return send(403,{error:'These business connections are not available for this account.'});if(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Use your private office to check or change business connections.'});
 if(req.method==='GET'){const id=url.searchParams.get('requestId');if(id!==null)return send(200,{receipt:store.checkRequest(actor,id)});await store.supervise();return send(200,store.read(actor));}
 if(req.method!=='POST')return send(405,{error:'This connection action is not available.'});if(req.headers.origin!==origin)return send(403,{error:'Use your private office to change business connections.'});if(url.searchParams.has('requestId'))return send(400,{error:'Keep the original save reference in the change request.'});if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return send(415,{error:'The connection change could not be read.'});let bytes=0,parts=[];for await(const part of req){const chunk=Buffer.isBuffer(part)?part:Buffer.from(part);bytes+=chunk.length;if(bytes>24000)return send(413,{error:'This connection change is too large.'});parts.push(chunk);}let body;try{body=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{return send(400,{error:'The connection change could not be read.'});}
 if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'Use one approved connection action.'});const keys=Object.keys(body).sort().join(',');let result;
 if(body.operation==='save'&&keys==='expectedRevision,operation,requestId,selection'){result=store.save(actor,body.expectedRevision,body.selection,body.requestId);await store.supervise();result={...store.read(actor),appliedRevision:result.appliedRevision,duplicate:result.duplicate,requestReceipt:result.requestReceipt};}
 else if(body.operation==='check'&&keys==='operation,optionId,sourceId'){result=await store.check(actor,body.sourceId,body.optionId);await store.supervise();result={...store.read(actor),check:result.check};}
 else if(manual&&((['refresh-cash','refresh-cash-receipt'].includes(body.operation)&&keys==='operation,optionId,requestId,sourceId')||
  (body.operation==='read-cash-position'&&keys==='businessId,installationId,obligationsCents,operation,optionId,revision,sourceId'))){
  if(res.destroyed)return;
  const controller=new AbortController(),cancel=()=>controller.abort();
  res.once('close',cancel);
  try{
   if(body.operation==='read-cash-position')result=await manual.readPosition(actor,body,controller.signal);
   else{
    const refresh=await manual.refreshCash(actor,body,controller.signal);
    result={...store.read(actor),refresh};
   }
   if(controller.signal.aborted)return;
  }finally{res.off('close',cancel);}
 }
 else if(body.operation==='operator-receipt'&&keys==='operation,receipt,requestId')result=store.reconcileOperator(actor,body.requestId,body.receipt);
 else return send(400,{error:'Only approved source choices, checks and assigned recovery receipts are accepted. Accounts, addresses and credentials cannot be posted here.'});
 return send(200,result);
 }catch(error){if(!res.headersSent)return send([400,403,404,409,429,503].includes(error.status)?error.status:500,{error:[400,403,404,409,429,503].includes(error.status)?error.message:'The connection result could not be confirmed. Keep the original request for checking; it has not been sent again.'});res.end();}
}
