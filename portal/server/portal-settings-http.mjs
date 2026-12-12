import {PORTAL_SETTINGS_MAX_BYTES} from '../shared/portal-payload-limits.mjs';
export async function portalSettingsHttp(req,res,store,actor,origin){
 const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
 if(!store)return send(404,{error:'Business editing is not connected for this office yet.'});
 try{
  const url=new URL(req.url,origin);if(url.origin!==origin)return send(400,{error:'Open Settings in your private office.'});if(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Open Settings in your private office before checking or publishing.'});
  if(req.method==='GET'){if([...url.searchParams.keys()].some(key=>key!=='requestId')||url.searchParams.getAll('requestId').length>1)return send(400,{error:'Use the original publish reference.'});const requestId=url.searchParams.get('requestId');return send(200,requestId===null?store.read(actor):{receipt:store.checkRequest(actor,requestId)});}
  if(req.method!=='POST')return send(405,{error:'This action is not available.'});
  // Verify writer before reading a large upload. The browser cannot choose its installation.
  if(!store.read(actor).canEdit)return send(403,{error:'Only the business owner can publish these settings.'});
  if(req.headers.origin!==origin)return send(403,{error:'Open Settings in your private office before publishing.'});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return send(415,{error:'The settings could not be read.'});
  let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>PORTAL_SETTINGS_MAX_BYTES)return send(413,{error:'The logo or settings are too large.'});chunks.push(chunk);}
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,{error:'The settings could not be read.'});}
  if(!body||Array.isArray(body)||typeof body!=='object')return send(400,{error:'The settings could not be read.'});
  const restore=Object.hasOwn(body,'restoreRevision');
  if(url.search||Object.keys(body).filter(key=>key!=='requestId').sort().join(',')!==(restore?'expectedRevision,restoreRevision':'expectedRevision,settings'))return send(400,{error:'Only business appearance settings can be changed here.'});
  return send(200,restore?store.restore(actor,body.expectedRevision,body.restoreRevision,body.requestId??null):store.publish(actor,body.expectedRevision,body.settings,body.requestId??null));
 }catch(e){return send([400,403,404,409].includes(e.status)?e.status:500,{error:[400,403,404,409].includes(e.status)?e.message:'The publish result could not be confirmed. Keep the original request for checking; it may already have been applied.'});}
}
