import{GUIDE_LIMITS,validateGuideText,validateGuideBlock,guideBlockText,visibleGuideBlockText,renderGuideBlock}from'./portal-guide-blocks.mjs';
/** Portable presentation content only. No records, identities, accounts, HTML or actions. */
export const GUIDE_PLACEHOLDERS=Object.freeze(['portalName','assistantName','businessName']);
export const GUIDE_SECTION_KINDS=Object.freeze(['paragraphs','steps','checklist']);
const sections=[
 {id:'start',title:'Start with your day',kind:'paragraphs',body:['Open your office to see the information connected for your business. Each card explains what is known and when it was checked.','An empty or unconnected area is not a promise that work is complete. Ask {{assistantName}} to check what you need.']},
 {id:'talk',title:'Talk with {{assistantName}}',kind:'steps',body:['Choose Talk and describe the result you need in ordinary words.','Include the business matter and date when they help. Keep passwords and private account codes out of messages.','Read the reply and check whether the work is finished, waiting, or needs your decision.']},
 {id:'work',title:'Follow the work',kind:'paragraphs',body:['Use the areas available in your office to review appointments, requests and records. Availability depends on the business connections that have been set up.','Ask {{assistantName}} to investigate a problem. A prepared note is not the same as a completed business result.']},
 {id:'reports',title:'Read your reports',kind:'paragraphs',body:['A saved report describes what was known on its date. It does not change when the business changes.','Ask {{assistantName}} for a fresh check before relying on an older report.']},
 {id:'settings',title:'Make the office yours',kind:'checklist',body:['Use Settings to change the business logo, portal and assistant names, menu and this guide when your account is allowed to edit them.','Your personal light, dark and spacing choices are separate from settings shared by the business.','Changing a name or a guide does not change who may read records or which accounts are connected.']}
];
sections[0].blocks=[{id:'overview',type:'subheading',text:'Your next step'},{id:'day',type:'paragraph',text:sections[0].body[0]},{id:'meaning',type:'callout',title:'Keep in mind',text:sections[0].body[1]}];
sections[1].blocks=[{id:'conversation',type:'ordered-list',items:[...sections[1].body]}];
sections[2].blocks=[{id:'work',type:'paragraph',text:sections[2].body[0]},{id:'states',type:'table',caption:'Read the exact result',headers:['What is shown','What it means'],rows:[['Prepared','Information is ready; the business result may still need checking.'],['Confirmed','Read what was confirmed and when. This is not a promise that every related task is finished.']]},{id:'follow-through',type:'callout',text:sections[2].body[1]}];
sections[3].blocks=[{id:'report',type:'paragraph',text:sections[3].body[0]},{id:'fresh-check',type:'callout',text:sections[3].body[1]}];
sections[4].blocks=[{id:'choices',type:'unordered-list',items:[...sections[4].body]},{id:'pages',type:'link-list',links:[{label:'Open your office',href:'/today'},{label:'Open settings',href:'/settings'},{label:'Read this guide',href:'/guide'}]}];
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const DEFAULT_GUIDE=freeze({mode:'configured',title:'Your {{portalName}} guide',intro:'Use this guide to find your way around the office for {{businessName}}. Ask {{assistantName}} whenever you need help.',sections});
const failure=message=>{throw Object.assign(Error(message),{status:400});};
const template=validateGuideText;
export function validatePortalGuide(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='intro,mode,sections,title'||!['configured','legacy'].includes(value.mode)||!Array.isArray(value.sections)||value.sections.length>24||value.mode==='configured'&&!value.sections.length)failure('Keep a guide title, introduction and up to twenty-four clear sections.');
 template(value.title,160,{required:true});template(value.intro,1200);
 const ids=new Set();let total=value.title.length+value.intro.length,blockCount=0;
 for(const section of value.sections){if(!section||typeof section!=='object'||Array.isArray(section)||Object.keys(section).some(key=>!['body','blocks','id','kind','title'].includes(key))||!['body','id','kind','title'].every(key=>Object.hasOwn(section,key))||typeof section.id!=='string'||!/^[-a-zA-Z0-9_]{1,60}$/.test(section.id)||ids.has(section.id)||!GUIDE_SECTION_KINDS.includes(section.kind)||!Array.isArray(section.body)||!section.body.length||section.body.length>40)failure('Give each guide section its own name and plain paragraphs or steps.');ids.add(section.id);template(section.title,160,{required:true});total+=section.title.length;for(const line of section.body){template(line,2000,{required:true});total+=line.length;}if(Object.hasOwn(section,'blocks')){if(!Array.isArray(section.blocks)||!section.blocks.length||section.blocks.length>GUIDE_LIMITS.blocksPerSection)failure('Use one to 120 styled blocks in each guide section.');const blocks=new Set();for(const block of section.blocks){validateGuideBlock(block);if(blocks.has(block.id))failure('Give each styled block its own name within the section.');blocks.add(block.id);blockCount++;total+=guideBlockText(block).reduce((sum,line)=>sum+line.length,0);}}}
 if(total>GUIDE_LIMITS.storedText||blockCount>GUIDE_LIMITS.blocksTotal||JSON.stringify(value).length>GUIDE_LIMITS.serialized)failure('This guide is too large. Keep the full guide within its text and structure limits.');return JSON.parse(JSON.stringify(value));
}
const name=(value,fallback)=>typeof value==='string'&&value.trim()&&value.length<=100&&!/[\x00-\x1f<>]/.test(value)?value:fallback;
export function portalDisplayName(profile={}){return name(profile.portalName,name(profile.assistantName,'Your business office'));}
export function guideBrandNames(profile={}){return{portalName:portalDisplayName(profile),assistantName:name(profile.assistantName,'Your assistant'),businessName:name(profile.businessName,'Your business')};}
/** Literal single-pass substitution; names can never inject markup or new template expressions. */
export function interpolateGuideText(value,profile={}){template(value,GUIDE_LIMITS.renderedText);const names=guideBrandNames(profile);return value.replace(/\{\{(portalName|assistantName|businessName)\}\}/g,(_whole,key)=>names[key]);}
export function renderPortalGuide(value=DEFAULT_GUIDE,profile={}){
 const guide=validatePortalGuide(value),render=text=>interpolateGuideText(text,profile);
 const result={...guide,title:render(guide.title),intro:render(guide.intro),sections:guide.sections.map(section=>({...section,title:render(section.title),body:section.body.map(render),...section.blocks?{blocks:section.blocks.map(block=>renderGuideBlock(block,render))}:{}}))};
 const visible=[result.title,result.intro,...result.sections.flatMap(section=>[section.title,...section.blocks?section.blocks.flatMap(visibleGuideBlockText):section.body])];
 if(visible.reduce((sum,text)=>sum+text.length,0)>GUIDE_LIMITS.renderedText||JSON.stringify(result).length>GUIDE_LIMITS.serialized*2)failure('The expanded guide is too large for these names. Shorten the text or names without dropping original content.');return result;
}
