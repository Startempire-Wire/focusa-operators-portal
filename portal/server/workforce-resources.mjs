/** On-demand native resource samples. No scheduler, worker registry or reservation. */
import {readFileSync,statfsSync}from'node:fs';
import{availableParallelism}from'node:os';
const MiB=1024*1024,number=v=>Number.isFinite(v)&&v>=0;
const safeRead=path=>{try{return readFileSync(path,'utf8');}catch{return null;}};
function nativeSample(diskPath){
 const at=performance.now(),raw=safeRead('/proc/stat'),fields=raw?.split('\n')[0]?.trim().split(/\s+/).slice(1).map(Number);let cpu=null;
 if(fields?.length>=8&&fields.slice(0,8).every(number))cpu={total:fields.slice(0,8).reduce((a,b)=>a+b,0),idle:fields[3]+fields[4],at,cores:availableParallelism(),cgroupUsage:null};
 const mem=safeRead('/proc/meminfo'),total=Number(mem?.match(/^MemTotal:\s+(\d+) kB/m)?.[1])*1024,available=Number(mem?.match(/^MemAvailable:\s+(\d+) kB/m)?.[1])*1024;
 let memory=number(total)&&total>0&&number(available)&&available<=total?{totalBytes:total,availableBytes:available,usedBytes:total-available}:null;
 // Respect actual cgroup-v2 limits, including ancestors, without returning paths.
 const group=safeRead('/proc/self/cgroup')?.match(/^0::(\/[^\n]*)$/m)?.[1];
 if(group&&!group.includes('..')){let path='/sys/fs/cgroup'+group;for(let depth=0;depth<16&&path.startsWith('/sys/fs/cgroup');depth++){
  const limit=Number(safeRead(path+'/memory.max')?.trim()),used=Number(safeRead(path+'/memory.current')?.trim());
  if(memory&&limit>0&&number(limit)&&number(used)&&limit<memory.totalBytes)memory={totalBytes:limit,usedBytes:Math.min(used,limit),availableBytes:Math.min(memory.availableBytes,Math.max(0,limit-used))};
  const quota=safeRead(path+'/cpu.max')?.trim().split(/\s+/).map(Number),usage=Number(safeRead(path+'/cpu.stat')?.match(/^usage_usec (\d+)/m)?.[1]);
  if(cpu&&quota?.[0]>0&&quota[1]>0&&quota[0]/quota[1]<cpu.cores){cpu.cores=quota[0]/quota[1];cpu.cgroupUsage=number(usage)?usage:null;}
  if(path==='/sys/fs/cgroup')break;path=path.slice(0,path.lastIndexOf('/'));
 }}
 let disk=null;try{const s=statfsSync(diskPath),totalBytes=s.blocks*s.bsize,usedBytes=(s.blocks-s.bfree)*s.bsize,availableBytes=s.bavail*s.bsize;if(totalBytes>0&&[totalBytes,usedBytes,availableBytes].every(number))disk={totalBytes,usedBytes,availableBytes};}catch{}
 return{cpu,memory,disk};
}
export class WorkforceResourceReader {
 #options;
 #previous=null;
 #cached=null;
 #cachedAt=0;
 #inflight=null;
 constructor({diskPath,readCapacity,readNative=()=>nativeSample(diskPath),now=Date.now,sampleMs=150,cacheMs=1000,cpuMaxPercent=95,memoryReserveBytes=512*MiB,diskReserveBytes=256*MiB,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof diskPath!=='string'||!diskPath.startsWith('/')||typeof readCapacity!=='function'||typeof readNative!=='function')throw Error('Explicit native resource binding required');
 this.#options=Object.freeze({diskPath,readCapacity,readNative,now,sampleMs,cacheMs,cpuMaxPercent,memoryReserveBytes,diskReserveBytes,wait});
 }
 async #collect(){
  const {readCapacity,readNative,now,sampleMs,cpuMaxPercent,memoryReserveBytes,diskReserveBytes,wait}=this.#options;
  let current=readNative(),cpuUsage=null;
  if(!this.#previous?.cpu||!current.cpu||current.cpu.at-this.#previous.cpu.at<sampleMs){this.#previous=current;await wait(sampleMs);current=readNative();}
  if(this.#previous?.cpu&&current.cpu){const a=this.#previous.cpu,b=current.cpu;
   if(a.cgroupUsage!==null&&b.cgroupUsage!==null&&b.at>a.at)cpuUsage=(b.cgroupUsage-a.cgroupUsage)/((b.at-a.at)*1000*b.cores)*100;
   else if(b.total>a.total)cpuUsage=(1-(b.idle-a.idle)/(b.total-a.total))*100;
   if(!Number.isFinite(cpuUsage)||cpuUsage<0||cpuUsage>100.01)cpuUsage=null;else cpuUsage=Math.min(100,cpuUsage);
  }this.#previous=current;
  let capacity=null;try{const c=await readCapacity();if(Number.isSafeInteger(c?.active)&&c.active>=0&&Number.isSafeInteger(c.limit)&&c.limit>0&&c.limit<=100&&Number.isSafeInteger(c.available)&&c.available===Math.max(0,c.limit-c.active))capacity=c;}catch{}
  const known=cpuUsage!==null&&!!current.memory&&!!current.disk&&!!capacity;
  let reason=!known?'Current capacity could not be fully verified.':capacity.available<1?'All existing worker slots are occupied.':cpuUsage>=cpuMaxPercent?'Processor use is high; wait before starting another worker.':current.memory.availableBytes<memoryReserveBytes?'Available memory is low; wait before starting another worker.':current.disk.availableBytes<diskReserveBytes?'Available storage is low; wait before starting another worker.':'Capacity is available for one bounded worker.';
  const allowed=known&&capacity.available>0&&cpuUsage<cpuMaxPercent&&current.memory.availableBytes>=memoryReserveBytes&&current.disk.availableBytes>=diskReserveBytes;
  const result={state:known?'current':'partial',checkedAt:new Date(now()).toISOString(),cpu:{usagePercent:cpuUsage,cores:current.cpu?.cores??null},memory:current.memory??{usedBytes:null,totalBytes:null,availableBytes:null},disk:current.disk?{usedBytes:current.disk.usedBytes,totalBytes:current.disk.totalBytes}:{usedBytes:null,totalBytes:null},workers:capacity??{active:null,limit:null,available:null},admission:{allowed,reason}};
  this.#cached=result;this.#cachedAt=now();return result;
 }
 async read(){
  const {now,cacheMs}=this.#options;
  if(this.#cached&&now()-this.#cachedAt<cacheMs)return this.#cached;
  if(this.#inflight)return this.#inflight;
  this.#inflight=this.#collect();
  try{return await this.#inflight;}finally{this.#inflight=null;}
 }
}
/** Callable compatibility adapter; all cache/concurrency state belongs to the instance. */
export function createWorkforceResourceReader(options={}){
 const reader=new WorkforceResourceReader(options);return reader.read.bind(reader);
}
