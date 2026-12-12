/** Presentation order only. Priority is an explainable source policy, never a measured score. */
const levels=['decision','time-sensitive','needs-check','in-progress','reference'];
const plain=value=>typeof value==='string'&&!!value.trim()&&value.length<=180&&!/[\x00-\x1f<>]/.test(value);
const validId=value=>typeof value==='string'&&/^[-A-Za-z0-9_]{1,80}$/.test(value);
const fail=message=>{throw Object.assign(Error(message),{status:400});};
const date=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
export function validateBoardOrder(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='manualOrder,mode'||!['automatic','manual'].includes(value.mode)||!Array.isArray(value.manualOrder)||value.manualOrder.length>24||new Set(value.manualOrder).size!==value.manualOrder.length||value.manualOrder.some(id=>!validId(id))||value.mode==='automatic'&&value.manualOrder.length)fail('Choose automatic order or one saved order of your business cards.');
 return{mode:value.mode,manualOrder:[...value.manualOrder]};
}
/** Receives an explicitly mapped, authorized source priority; never guesses from card title/count. */
export function normalizeBoardPriority(raw,{sourceStatus,checkedAt,sourceDate=null,now=Date.now(),maxAgeMs=900000}={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='dueAt,dueBasis,level,rank,reasons'||!Number.isInteger(raw.rank)||raw.rank<0||raw.rank>4||raw.level!==levels[raw.rank]||!Array.isArray(raw.reasons)||raw.reasons.length<1||raw.reasons.length>6||raw.reasons.some(value=>!plain(value))||raw.dueAt!==null&&!date(raw.dueAt)||!['verified','recorded',null].includes(raw.dueBasis)||raw.dueAt!==null&&raw.dueBasis===null||sourceStatus!=='current'||!date(checkedAt)||Date.parse(checkedAt)>now+60000||now-Date.parse(checkedAt)>maxAgeMs||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<1||maxAgeMs>86400000)return null;
 // A recorded date is not evidence for an urgent/overdue claim.
 if(raw.rank===1&&raw.dueBasis!=='verified')return null;
 return{rank:raw.rank,level:raw.level,reasons:[...raw.reasons],dueAt:raw.dueAt,dueBasis:raw.dueBasis,checkedAt,sourceDate:date(sourceDate)?sourceDate:null,qualifier:'Source-based priority category, not a measured score'};
}
/** Existing manual IDs survive removal/re-add; new cards append until explicitly moved. */
export function reconcileManualOrder(savedIds,widgets){
 const current=widgets.map(item=>item.id);return[...savedIds.filter(id=>current.includes(id)),...current.filter(id=>!savedIds.includes(id))];
}
export function resolveBoardOrder(widgets,preference={mode:'automatic',manualOrder:[]},{now=Date.now()}={}){
 const order=validateBoardOrder(preference);if(!Array.isArray(widgets)||widgets.length>24||new Set(widgets.map(item=>item?.id)).size!==widgets.length||widgets.some(item=>!validId(item?.id)))fail('Use the saved business cards.');
 if(order.mode==='manual'){const ids=reconcileManualOrder(order.manualOrder,widgets),map=new Map(widgets.map(item=>[item.id,item]));return ids.map(id=>map.get(id));}
 return widgets.map((widget,index)=>{const supplied=widget.businessInsights,priority=normalizeBoardPriority(supplied?.priority,{sourceStatus:supplied?.sourceStatus,checkedAt:supplied?.checkedAt,sourceDate:supplied?.sourceDate,now,maxAgeMs:supplied?.maxAgeMs??900000});return{widget,index,rank:priority?.rank??Infinity};}).sort((a,b)=>a.rank-b.rank||a.index-b.index).map(item=>item.widget);
}
/** Keep keyboard focus, an active drag and an open decision stable during live updates. */
export function createBoardOrderController(initialIds=[]){
 let displayed=[...initialIds],deferred=null;
 return{update(nextIds,{focused=false,dragging=false,decisionOpen=false,editing=false,pendingSave=false}={}){
  if(!Array.isArray(nextIds)||new Set(nextIds).size!==nextIds.length||nextIds.some(id=>!validId(id)))fail('Use unique saved card references.');
  const blocked=focused||dragging||decisionOpen||editing||pendingSave;
  if(blocked){deferred=[...nextIds];displayed=[...displayed.filter(id=>nextIds.includes(id)),...nextIds.filter(id=>!displayed.includes(id))];}
  else{displayed=[...nextIds];deferred=null;}
  return{ids:[...displayed],deferred:deferred!==null&&deferred.some((id,index)=>id!==displayed[index])};
 },current:()=>[...displayed]};
}
