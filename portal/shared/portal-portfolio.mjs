/** Portable presentation only: never an identity, assignment, source grant or permission. */
export const PORTFOLIO_SECTIONS=Object.freeze(['portfolio','leverage','workforce','decisions','hindsight']);
export const DEFAULT_PORTFOLIO=Object.freeze({title:'Business',intro:'Direct your portfolio. See the work, the workers, and what actually changed.',defaultSection:'portfolio',layout:'cards',showSourceDates:true,sections:PORTFOLIO_SECTIONS.map(id=>({id,label:id[0].toUpperCase()+id.slice(1),visible:true}))});
/** @param {any} v */
export function validatePortfolio(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!==Object.keys(DEFAULT_PORTFOLIO).sort().join(','))throw Error('Use the supported Business display settings.');
 for(const[k,max]of[['title',80],['intro',600]])if(typeof v[k]!=='string'||v[k].length>Number(max)||/[<>\x00-\x1f]/.test(v[k])||k==='title'&&!v[k].trim())throw Error('Use plain Business headings and descriptions.');
 if(!PORTFOLIO_SECTIONS.includes(v.defaultSection)||!['cards','list'].includes(v.layout)||typeof v.showSourceDates!=='boolean'||!Array.isArray(v.sections)||v.sections.length!==5)throw Error('Choose a supported Business layout and default section.');
 const seen=new Set();for(const s of v.sections){if(!s||Object.keys(s).sort().join(',')!=='id,label,visible'||!PORTFOLIO_SECTIONS.includes(s.id)||seen.has(s.id)||typeof s.visible!=='boolean'||typeof s.label!=='string'||!s.label.trim()||s.label.length>40||/[<>\x00-\x1f]/.test(s.label))throw Error('Keep each Business section once with a clear label.');seen.add(s.id);}
 if(!v.sections.some((/** @type {any} */ s)=>s.id===v.defaultSection&&s.visible))throw Error('The default Business section must be visible.');return JSON.parse(JSON.stringify(v));
}
