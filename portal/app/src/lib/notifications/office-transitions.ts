import {officeSignal,sourceIdentity,type OfficeSnapshot,type Projection} from '../executive/officeSignal.js';
export type OfficeTransitionCategory = 'decision'|'failure'|'completion';
export type OfficeTransition = {identity:string;state:string;summary:string;category:OfficeTransitionCategory;
 severity:'important';href:'/briefings'|'/work';confirmedCurrentTransition:true;meaningfulBusinessChange:true};
export type BusinessTransitionClassifier = (current:Projection,previous:Projection,category:OfficeTransitionCategory)=>boolean;

/** Retained generic transition detector. Relevance/authority is supplied by the
 * installation's source owner; this class has no customer-specific classifier,
 * event storage, producer grant, publishing effect or default notification feed. */
export class OfficeTransitionAdapter {
 #previous:OfficeSnapshot|null=null;
 #classify:BusinessTransitionClassifier;
 constructor(classify:BusinessTransitionClassifier){if(typeof classify!=='function')throw Error('An explicit source-owned business relevance classifier is required');this.#classify=classify;}
 read(snapshot:OfficeSnapshot,now:number):OfficeTransition[]{
  const signal=officeSignal(snapshot,now);
  if(signal.freshness!=='fresh'||!signal.signals.every(s=>s.freshness==='fresh'&&s.state!=='unknown')){this.#previous=null;return [];}
  const before=new Map((this.#previous?.projections??[]).map(p=>[sourceIdentity(p),p])),events:OfficeTransition[]=[];
  for(const row of signal.signals){
   const p=row.projection,identity=sourceIdentity(p),old=before.get(identity);
   if((!old&&!this.#previous)||(old&&old.state===p.state&&old.summary===p.summary)||(!old&&!row.needsYou))continue;
   let category:OfficeTransitionCategory|null=null;
   if(['attention','assignment','run','outcome'].includes(p.source_ref.kind)&&['failed','blocked'].includes(p.state))category='failure';
   else if(row.needsYou)category='decision';
   else if(row.outcome&&old&&!['verified','accepted'].includes(old.state))category='completion';
   if(!category||this.#classify(p,old??p,category)!==true||typeof p.summary!=='string'||!p.summary.trim()||p.summary.length>400||/[\u0000-\u001f\u007f]/.test(p.summary))continue;
   events.push({identity,state:p.state,summary:p.summary.trim(),category,severity:'important',href:category==='failure'?'/work':'/briefings',confirmedCurrentTransition:true,meaningfulBusinessChange:true});
  }
  this.#previous=structuredClone(snapshot);return events;
 }
}
export function createOfficeTransitionAdapter(classify:BusinessTransitionClassifier){const adapter=new OfficeTransitionAdapter(classify);return adapter.read.bind(adapter);}
