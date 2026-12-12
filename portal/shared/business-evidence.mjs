/** Source-backed recorded work, never proof of business ownership or completed business effects. */
const text=(v,n=1600)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[\x00-\x1f<>]/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9_.:@/]{1,180}$/.test(v)&&!v.includes('..');
const fail=()=>{throw Object.assign(Error('The recorded work evidence could not be verified for this office.'),{status:502,code:'invalid_control_response'});};
export function emptyBusinessEvidence(installationId,saveScope){return{schema:'portal-business-evidence.v1',installationId,saveScope,state:'unavailable',checkedAt:null,contexts:[],decisions:[],results:[]};}
export function assertBusinessEvidence(v,installationId,saveScope){
 if(!v||Object.keys(v).some(k=>!['schema','installationId','saveScope','state','checkedAt','contexts','decisions','results'].includes(k))||v.schema!=='portal-business-evidence.v1'||v.installationId!==installationId||v.saveScope!==saveScope||!['current','partial','unavailable'].includes(v.state)||v.state!=='unavailable'&&!date(v.checkedAt)||!['contexts','decisions','results'].every(k=>Array.isArray(v[k])&&v[k].length<=30))fail();
 for(const key of ['contexts','decisions','results']){const ids=new Set();for(const r of v[key]){if(!r||!token(r.id)||ids.has(r.id)||!text(r.sourceLabel,180)||!date(r.observedAt)||!text(r.qualification,600))fail();ids.add(r.id);const fields=key==='contexts'?['name','summary']:key==='decisions'?['title','choice','nextStep']:['title','summary','status'];if(!fields.every(k=>text(r[k])))fail();if(Object.keys(r).some(k=>!['id','sourceLabel','observedAt','qualification',...fields].includes(k)))fail();}}
 if(v.state==='unavailable'&&['contexts','decisions','results'].some(k=>v[k].length))fail();return v;
}
