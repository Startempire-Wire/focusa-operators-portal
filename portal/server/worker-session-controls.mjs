/** Per-existing-job control receipts; not a task registry or replacement session. */
import{createHash}from'node:crypto';
import{existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync,renameSync}from'node:fs';
import{join}from'node:path';
const key=v=>typeof v==='string'&&/^[-A-Za-z0-9@._+]{8,120}$/.test(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
export class WorkerSessionControls {
 #directory;
 #now;
 constructor({directory,now=()=>new Date().toISOString()}={}){
  if(typeof directory!=='string'||!directory.startsWith('/')||typeof now!=='function')throw Error('An existing job control directory is required.');
  this.#directory=directory;this.#now=now;
  for(const method of ['list','submit','drain'])this[method]=this[method].bind(this);
 }
 #file(id){return join(this.#directory,hash(id)+'.json');}
 #read(id){try{return JSON.parse(readFileSync(this.#file(id),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 #save(value){const p=this.#file(value.controlRequestId),tmp=p+'.tmp';writeFileSync(tmp,JSON.stringify(value),{mode:0o600});renameSync(tmp,p);}
 list(){
  if(!existsSync(this.#directory))return[];
  return readdirSync(this.#directory).filter(n=>/^[a-f0-9]{64}\.json$/.test(n)).slice(0,32).map(n=>JSON.parse(readFileSync(join(this.#directory,n),'utf8'))).sort((a,b)=>a.acceptedAt.localeCompare(b.acceptedAt));
 }
 submit({controlRequestId,text,running}){
  if(!key(controlRequestId)||typeof text!=='string'||!text.trim()||text.length>3000)throw Error('Use a bounded steering instruction and stable control reference.');
  const old=this.#read(controlRequestId);if(old){if(old.text!==text)throw Error('Control reference conflict.');return old;}
  mkdirSync(this.#directory,{recursive:true,mode:0o700});if(this.list().length>=16)throw Error('The original worker control budget is full.');
  const value={controlRequestId,operation:'steer',text,state:running?'accepted':'rejected',acceptedAt:this.#now(),updatedAt:this.#now(),reason:running?null:'The original worker is not running.'};
  try{writeFileSync(this.#file(controlRequestId),JSON.stringify(value),{flag:'wx',mode:0o600});return value;}catch(e){if(e.code!=='EEXIST')throw e;const raced=this.#read(controlRequestId);if(raced.text!==text)throw Error('Control reference conflict.');return raced;}
 }
 async drain(session,{running=true}={}){
  for(const value of this.list()){
   if(value.state==='transmitting'){this.#save({...value,state:'uncertain',updatedAt:this.#now(),reason:'Delivery was interrupted; this control has not been sent again.'});continue;}
   if(value.state!=='accepted')continue;
   if(!running){this.#save({...value,state:'rejected',updatedAt:this.#now(),reason:'The original worker finished before this instruction was queued.'});continue;}
   this.#save({...value,state:'transmitting',updatedAt:this.#now()});
   try{const disposition=await session.steer(value.text);this.#save({...value,state:disposition==='queued'?'queued':'handled',updatedAt:this.#now(),reason:disposition==='queued'?'Queued in the same running session; consumption is not yet confirmed.':'The same session handled the input.'});}
   catch{this.#save({...value,state:'uncertain',updatedAt:this.#now(),reason:'The existing session did not confirm steering. Do not resend this control.'});}
  }
 }
}
export function createWorkerSessionControls(binding={}){return new WorkerSessionControls(binding);}
