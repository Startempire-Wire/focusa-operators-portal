/** Reviewed navigation metadata, not a deployment claim or arbitrary URL capability.
 * @typedef {{id:string,label:string,url:string,visibility:'public'|'protected',kind:'website'|'preview'|'document',description:string,observedAt:string,sourceRef:string}} WorkTarget
 */
/** @param {unknown} v @param {number} n @returns {v is string} */
const plain=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[<>\x00-\x1f\x7f]/.test(v);
/** @param {unknown} v @returns {v is string} */
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9_.:@/#]{1,240}$/.test(v)&&!v.includes('..');
/** @returns {never} */
const fail=()=>{throw Object.assign(Error('The worker’s approved work links could not be verified.'),{status:502,code:'invalid_control_response'});};
/** @param {unknown} value @returns {string} */
export function assertWorkTargetURL(value){
 if(typeof value!=='string'||value.length>2048)fail();let u;try{u=new URL(value);}catch{fail();}
 const host=u.hostname.toLowerCase();
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.port&&u.port!=='443'||host==='localhost'||host.includes(':')||/^\d+(?:\.\d+){3}$/.test(host)||!host.includes('.')||host.split('.').some(s=>!s||s.length>63||!/^[-a-z0-9]+$/.test(s)||s.startsWith('-')||s.endsWith('-'))||/(?:^|\.)(?:localhost|local|internal|lan|home|onion|invalid)$/.test(host)||host.endsWith('.ts.net')||host.endsWith('.nip.io')||host.endsWith('.sslip.io'))fail();
 let path;try{path=decodeURIComponent(u.pathname);}catch{fail();}
 if(/(?:^|\/)(?:token|api[-_]?key|secret|bearer|access[-_]?token)(?:\/|$)/i.test(path))fail();
 return value;
}
/** @param {unknown} value @returns {WorkTarget[]} */
export function assertWorkTargets(value){
 if(!Array.isArray(value)||value.length>12)fail();const ids=new Set(),urls=new Set();
 for(const row of value){if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).sort().join(',')!=='description,id,kind,label,observedAt,sourceRef,url,visibility'||!token(row.id)||ids.has(row.id)||!plain(row.label,100)||!plain(row.description,600)||!['public','protected'].includes(row.visibility)||!['website','preview','document'].includes(row.kind)||!Number.isFinite(Date.parse(row.observedAt))||!token(row.sourceRef))fail();assertWorkTargetURL(row.url);if(urls.has(row.url))fail();ids.add(row.id);urls.add(row.url);}
 return value;
}
/** @param {unknown} value @returns {string} */
export function assertWorkDescription(value){if(!plain(value,600))fail();return value;}
