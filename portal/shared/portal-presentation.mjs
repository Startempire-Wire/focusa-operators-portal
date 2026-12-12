/** Public presentation only. These values never select a data account or a role. */
export const MENU_ROUTES=Object.freeze(['/today','/calendar','/briefings','/work','/money','/knowledge','/search','/talk','/help','/settings']);
export const DEFAULT_CONTENT=Object.freeze({homeTitle:'Pick up where you left off.',homeIntro:'',helpTitle:'How can we help?',helpBody:'Ask your assistant for help with your business office.',contactEmail:'',contactPhone:''});
/** @typedef {{href:string,label:string,visible:boolean}} MenuEntry */
/** @typedef {{homeTitle:string,homeIntro:string,helpTitle:string,helpBody:string,contactEmail:string,contactPhone:string}} PortalContent */
/** @param {unknown} value @param {number} max */
function text(value,max){return typeof value==='string'&&value.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(value);}
/** @param {unknown} value @returns {MenuEntry[]} */
export function validateMenu(value){
 if(!Array.isArray(value)||![MENU_ROUTES.length,MENU_ROUTES.length-1].includes(value.length))throw Error('Keep each office menu link listed once.');
 const seen=new Set();
 for(const row of value){
  if(!row||typeof row!=='object'||Object.keys(row).sort().join(',')!=='href,label,visible'||!MENU_ROUTES.includes(row.href)||seen.has(row.href)||!text(row.label,40)||!row.label.trim()||typeof row.visible!=='boolean')throw Error('Use a clear name for each approved office menu link.');
  if(['/today','/settings'].includes(row.href)&&!row.visible)throw Error('Office and Settings must stay in the menu.');
  seen.add(row.href);
 }
 const result=/** @type {MenuEntry[]} */(JSON.parse(JSON.stringify(value)));
 // Add the new destination to a previously valid nine-link saved menu without resetting owner choices.
 if(value.length===MENU_ROUTES.length-1){if(seen.has('/calendar'))throw Error('Keep each office menu link listed once.');result.splice(result.findIndex(row=>row.href==='/today')+1,0,{href:'/calendar',label:'Calendar',visible:true});}
 return result;
}
/** @param {unknown} value @returns {PortalContent} */
export function validateContent(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!==Object.keys(DEFAULT_CONTENT).sort().join(','))throw Error('Only office introduction, help and contact text can be edited here.');
 const v=/** @type {PortalContent} */(value);
 for(const [key,max]of [['homeTitle',100],['homeIntro',600],['helpTitle',100],['helpBody',3000],['contactEmail',200],['contactPhone',32]])if(!text(v[/** @type {keyof PortalContent} */(key)],Number(max)))throw Error('Use plain text within the shown limits.');
 if(v.contactEmail&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v.contactEmail))throw Error('Enter a valid contact email address.');
 if(v.contactPhone&&(!/^\+?[0-9() .-]{5,32}$/.test(v.contactPhone)||v.contactPhone.replace(/\D/g,'').length<5))throw Error('Enter a valid contact phone number.');
 return JSON.parse(JSON.stringify(v));
}
