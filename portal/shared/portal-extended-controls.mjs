/** Object-oriented consumer for the retained conversation/team/reference APIs.
 * Same-origin authenticated transport is injected; data never chooses an actor or tenant. */
const token='^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$';
const string=(maxLength,pattern)=>({type:'string',minLength:1,maxLength,...pattern?{pattern}:{}});
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const uuid=string(36,'^[a-f0-9-]{36}$'),id=string(128,token);
const spec=(name,title,inputSchema,readOnly=true,technical=false)=>({name,title,description:title,resource:'extended',operation:name,inputSchema,readOnly,technical});
export const EXTENDED_CONTROL_CATALOG=Object.freeze([
 spec('conversations.list','Read this actor’s original conversations',object({before:{type:'integer',minimum:1}},[])),
 spec('conversations.create','Create one conversation with an original request reference',object({requestId:uuid,title:string(100)}),false),
 spec('conversations.original.read','Reconcile original conversation creation without recreating it',object({requestId:uuid})),
 spec('conversations.messages.read','Read original conversation turns with bounded coverage',object({conversationId:uuid,before:{type:'integer',minimum:1}},['conversationId'])),
 spec('conversations.send','Submit one original message; uncertain effects are never replayed',object({conversationId:uuid,requestId:uuid,text:string(10000)}),false),
 spec('conversations.request.read','Read one exact original message without dispatch',object({conversationId:uuid,requestId:uuid})),
 spec('context.read','Read scoped office/source context with original freshness',object({})),
 spec('team.sessions.read','Read explicitly connected technical worker sessions',object({}),true,true),
 spec('team.send','Send once to an explicitly assigned retained session',object({sessionId:id,requestId:id,text:string(4096)}),false,true),
 spec('team.receipt.read','Read the same retained session’s original receipt',object({sessionId:id,requestId:id}),true,true),
 spec('references.read','Read only explicitly authorized technical references',object({}),true,true),
 spec('conversation.records.read','Read bounded cross-channel conversation records',object({cursor:string(1000),limit:{type:'integer',minimum:1,maximum:100}},[]),true,true),
 spec('conversation.records.messages.read','Read scoped cross-channel messages',object({conversationId:uuid,cursor:string(1000),limit:{type:'integer',minimum:1,maximum:100}},['conversationId']),true,true),
 spec('conversation.records.attachments.read','Read attachment metadata only',object({messageId:uuid}),true,true),
]);
export function extendedPathAllowed(path){return path==='/api/core/health'||/^\/api\/chat\/(?:context|conversations(?:\/[a-f0-9-]{36}\/messages)?|technical\/reference|team\/sessions(?:\/[A-Za-z0-9_.:-]{1,128}\/(?:messages|receipts\/[A-Za-z0-9_.:-]{1,128}))?|technical\/records\/(?:conversations(?:\/[a-f0-9-]{36}\/messages)?|messages\/[a-f0-9-]{36}\/attachments))$/.test(path);}
const fail=(message,status=502)=>{throw Object.assign(Error(message),{code:'extended_control_unverified',status});};
export class PortalExtendedControls {
 constructor({request,journal=null,installationId=null,hash}={}){if(typeof request!=='function'||typeof hash!=='function')throw Error('Explicit protected transport and hash required');this.request=request;this.journal=journal;this.installationId=installationId;this.hash=hash;}
 async identity(signal){const value=await this.request({method:'GET',path:'/api/core/health',signal});if(value?.status!=='core-ready'||typeof value.installationId!=='string'||this.installationId&&value.installationId!==this.installationId||!/^[a-f0-9]{64}$/.test(value.actorScope??''))fail('The current installation and actor could not be verified.');return value;}
 route(command,input){const c='/api/chat/conversations',session='/api/chat/team/sessions/'+encodeURIComponent(input.sessionId??'');switch(command){case'conversations.list':return c+(input.before?'?before='+input.before:'');case'conversations.original.read':case'conversations.create':return c+'?requestId='+encodeURIComponent(input.requestId);case'conversations.messages.read':return c+'/'+input.conversationId+'/messages'+(input.before?'?before='+input.before:'');case'conversations.request.read':case'conversations.send':return c+'/'+input.conversationId+'/messages?reconcile=1&requestId='+encodeURIComponent(input.requestId);case'context.read':return'/api/chat/context';case'team.sessions.read':return'/api/chat/team/sessions';case'team.send':case'team.receipt.read':return session+'/receipts/'+encodeURIComponent(input.requestId);case'references.read':return'/api/chat/technical/reference';case'conversation.records.attachments.read':return'/api/chat/technical/records/messages/'+input.messageId+'/attachments';case'conversation.records.read':case'conversation.records.messages.read':return'/api/chat/technical/records/conversations'+(input.conversationId?'/'+input.conversationId+'/messages':'')+'?'+new URLSearchParams(Object.entries(input).filter(([k])=>['cursor','limit'].includes(k)).map(([k,v])=>[k,String(v)]));default:fail('Unsupported typed operation.',400);}}
 async execute(command,input,signal){const before=await this.identity(signal),descriptor=EXTENDED_CONTROL_CATALOG.find(s=>s.name===command);if(!descriptor)fail('Unsupported operation.',400);const path=this.route(command,input);if(!extendedPathAllowed(new URL(path,'https://office.invalid').pathname))fail('The typed route was refused.',400);
  const read=async()=>{let result;try{result=await this.request({method:'GET',path,signal});}catch(e){if(e?.status!==404)throw e;result={state:'not_found'};}const after=await this.identity(signal);if(after.installationId!==before.installationId||after.actorScope!==before.actorScope)fail('The signed-in scope changed.',409);return result;};
  if(descriptor.readOnly)return{state:'read',resource:'extended',result:await read()};
  if(!this.journal||!['get','create','set'].every(k=>typeof this.journal[k]==='function'))fail('A durable original-intent journal is required before sending.',503);
  const key=await this.hash({command,scope:before.actorScope,requestId:input.requestId}),intentHash=await this.hash(input),existing=await this.journal.get(key);
  if(existing&&existing.intentHash!==intentHash)fail('The original reference has different intent.',409);
  const receipt=await read();const found=command==='conversations.create'?receipt.id:command==='conversations.send'?receipt.turns?.find(t=>t.request_id===input.requestId):receipt.state&&receipt.state!=='not_found'&&receipt.state!=='not_sent';
  if(found){if(command==='conversations.create'&&(receipt.requestId!==input.requestId||receipt.title!==input.title.trim()))fail('The existing original conversation has different intent.',409);if(command==='conversations.send'&&found.input!==input.text.trim())fail('The original message has different text.',409);if(command==='team.send'&&(receipt.requestId!==input.requestId||receipt.sessionId!==input.sessionId||receipt.digest!==await this.hash([1,receipt.owner,receipt.sessionId,receipt.issue,input.requestId,input.text])))fail('The original retained-session request has different intent.',409);return{state:'original-check',resource:'extended',result:receipt};}
  if(existing)return{state:'uncertain',resource:'extended',requestId:input.requestId,result:receipt};
  if(!await this.journal.create(key,{schema:'portal-control-intent.v1',resource:'extended',saveScope:before.actorScope,input,intentHash,state:'prepared'}))return{state:'uncertain',resource:'extended',requestId:input.requestId};
  const postPath=command==='conversations.create'?'/api/chat/conversations':command==='conversations.send'?'/api/chat/conversations/'+input.conversationId+'/messages':'/api/chat/team/sessions/'+encodeURIComponent(input.sessionId)+'/messages';
  const body=command==='conversations.create'?{requestId:input.requestId,title:input.title}:{requestId:input.requestId,text:input.text};
  await this.journal.set(key,{schema:'portal-control-intent.v1',resource:'extended',saveScope:before.actorScope,input,intentHash,state:'dispatched'});
  try{await this.request({method:'POST',path:postPath,body,signal});}catch{/* Read the original; never retry an uncertain effect. */}
  return{state:'original-check',resource:'extended',requestId:input.requestId,result:await read()};
 }
}
