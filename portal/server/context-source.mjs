import { readFileSync } from 'node:fs';
import { readOfficeProjectionContext } from './context-source-projection.mjs';

// Reusable gateway assembly for Talk and future chat consumers. Retrieval is a
// separate user-role data fragment, not a system instruction or authority path.
export function assembleSourceLinkedMessages(input, officePath, options) {
  const { fragment } = readOfficeProjectionContext(officePath, options);
  const portal=options?.portalFragment;
  return [...(portal?.role==='user'&&typeof portal.content==='string'?[portal]:[]), ...(fragment ? [fragment] : []), { role: 'user', content: input }];
}

export function readContextSnapshot(path) {
  try {
    const raw=JSON.parse(readFileSync(path,'utf8'));
    if (!Array.isArray(raw.issues) || !Number.isFinite(Date.parse(raw.exportedAt))) throw Error('Invalid source');
    const issues=raw.issues.filter(i=>typeof i.id==='string' && i.id.length <= 128 && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(i.id)).map(i=>({id:i.id,title:String(i.title??'').slice(0,300),status:String(i.status??'unknown'),priority:Number.isInteger(i.priority)?i.priority:null,assignee:typeof i.assignee==='string'?i.assignee:null,updatedAt:typeof i.updatedAt==='string'?i.updatedAt:null}));
    return {available:true,exportedAt:raw.exportedAt,revision:String(raw.revision??''),stale:Date.now()-Date.parse(raw.exportedAt)>600000,issues,services:(raw.services??[]).filter(s=>['Focusa','UIAI Engine'].includes(s.name)).map(s=>({name:s.name,responding:s.responding===true,checkedAt:raw.exportedAt}))};
  } catch { return {available:false,exportedAt:null,revision:null,stale:true,issues:[],services:[]}; }
}
