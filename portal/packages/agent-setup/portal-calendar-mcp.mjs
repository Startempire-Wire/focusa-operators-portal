#!/usr/bin/env node
/** Client-started stdio MCP facade, not a daemon. Same controls and private config. */
import{StringDecoder}from'node:string_decoder';import{resolve}from'node:path';import{fileURLToPath}from'node:url';
import{createPrivilegedPortalControl}from'./portal-control.mjs';
export function createCalendarMcpSession({control}={}){
 if(typeof control?.execute!=='function'||typeof control?.catalog!=='function')throw Error('Explicit scoped portal controls required');
 const specs=control.catalog().filter(s=>s.name.startsWith('calendar.')||s.name.startsWith('meetings.')),mapping=new Map(specs.map(s=>['portal_'+s.name.replaceAll('.','_'),s]));let initialized=false,ready=false;
 const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
 return{async handle(message){const id=message?.id;if(message?.jsonrpc!=='2.0'||typeof message.method!=='string')return error(id??null,-32600,'Invalid JSON-RPC request');
  if(message.method==='initialize'){if(initialized)return error(id,-32600,'Already initialized');initialized=true;return{jsonrpc:'2.0',id,result:{protocolVersion:'2025-06-18',capabilities:{tools:{listChanged:false}},serverInfo:{name:'portal-calendar-controls',version:'0.1.0-dev.3'},instructions:'Calendar connection choices are not new provider grants or calendar creation. Meeting-link sending requires exact reviewed recipient, message hash and original request; never replay uncertain effects.'}};}
  if(message.method==='notifications/initialized'){ready=initialized;return null;}if(id===undefined)return null;
  if(message.method==='ping')return{jsonrpc:'2.0',id,result:{}};if(!ready)return error(id,-32002,'Initialize this scoped connection first');
  if(message.method==='tools/list')return{jsonrpc:'2.0',id,result:{tools:[...mapping].map(([name,s])=>({name,title:s.title,description:s.description,inputSchema:s.inputSchema,annotations:{readOnlyHint:s.readOnly,destructiveHint:s.name==='meetings.share.send',idempotentHint:true,openWorldHint:true}}))}};
  if(message.method==='tools/call'){const spec=mapping.get(message.params?.name);if(!spec)return error(id,-32602,'Unknown scoped calendar operation');try{const result=await control.execute(spec.name,message.params.arguments??{},{signal:AbortSignal.timeout(30000)});return{jsonrpc:'2.0',id,result:{content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:['uncertain','not-submitted','rejected','original-exists'].includes(result.state)}};}catch(error){return{jsonrpc:'2.0',id,result:{content:[{type:'text',text:JSON.stringify({state:'rejected',code:error?.code??'operation_unavailable',status:error?.status??null,message:'The scoped operation did not complete. Preserve and reconcile its original request; no other source or identity was tried.'})}],isError:true}};}}
  return error(id,-32601,'Method not supported');
 }};
}
export async function calendarMcpMain(argv=process.argv.slice(2)){
 if(argv.length!==2||argv[0]!=='--config')throw Error('Explicit private portal control configuration required');const session=createCalendarMcpSession({control:createPrivilegedPortalControl({configFile:argv[1]})});const decoder=new StringDecoder('utf8');let buffer='';
 for await(const chunk of process.stdin){buffer+=decoder.write(chunk);if(Buffer.byteLength(buffer)>65536)throw Error('Bounded MCP request exceeded');let at;while((at=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,at);buffer=buffer.slice(at+1);if(!line.trim())continue;let message;try{message=JSON.parse(line);}catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}})+'\n');continue;}const result=await session.handle(message);if(result)process.stdout.write(JSON.stringify(result)+'\n');}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))calendarMcpMain().catch(()=>{process.stderr.write('The scoped calendar MCP process stopped. No alternate credential or source was tried.\n');process.exitCode=1;});
