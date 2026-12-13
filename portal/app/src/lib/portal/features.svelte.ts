// Presentation only. Each resource still verifies its own account and permissions.
export type Feature = 'reports'|'predictions'|'evidence'|'chat'|'calendar'|'records'|'workforce'|'connections'|'network';
export const features=$state<{checked:boolean;office:Partial<Record<Feature,boolean>>;assistantLink:string|null}>({checked:false,office:{},assistantLink:null});
export function publishFeatures(health:any){
 const info=health?.status==='core-ready'?health.capabilities:null;
 features.office=info?.office?{...info.office,...info.network?.canRead===true?{network:true}:{}}:{};
 features.assistantLink=null;
 if(info?.office?.chat===false&&typeof info.assistantLink==='string'){
  try{
   const url=new URL(info.assistantLink);
   if(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash)features.assistantLink=url.href;
  }catch{/* An invalid link must never replace an in-office conversation. */}
 }
 features.checked=true;
}
