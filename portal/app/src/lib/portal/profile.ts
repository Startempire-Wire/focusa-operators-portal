import {validatePortalGuide,type PortalGuide} from '../../../../shared/portal-guide.mjs';
import {validateUpdates,type PortalUpdates} from '../../../../shared/portal-updates.mjs';
import {validateAppearance,type PortalAppearance} from '../../../../shared/portal-appearance.mjs';
import {validateMenu,validateContent,type MenuEntry,type PortalContent} from '../../../../shared/portal-presentation.mjs';
// Public presentation only. Never choose data, users, permissions or credentials here.
export type PortalLink = {label:string;href:string;description:string;icon:'work'|'knowledge'|'today'|'briefings'};
export type PortalProfile = {
 schema:1;businessName:string;portalName?:string;assistantName:string;tagline:string;logo:string;
 locale:string;timeZone:string;guideHref:string;links:PortalLink[];menu?:MenuEntry[];content?:PortalContent;appearance?:PortalAppearance;updates?:PortalUpdates;guide?:PortalGuide;
};
export function validateProfile(p:PortalProfile):PortalProfile {
 const allowed=new Set(['schema','businessName','assistantName','tagline','logo','locale','timeZone','guideHref','links','menu','content','appearance','updates','portalName','guide']);
 if(Object.keys(p).some(k=>!allowed.has(k)))throw Error('Unexpected field in public profile');
 const text=(v:string)=>typeof v==='string'&&v.trim().length>0&&v.length<=100&&!/[\x00-\x1f<>]/.test(v);
 if(p.portalName!==undefined&&!text(p.portalName))throw Error('Invalid portal name');
 if(p.guide!==undefined)validatePortalGuide(p.guide);
 if(p.schema!==1||![p.businessName,p.assistantName,p.tagline,p.locale,p.timeZone].every(text))throw Error('Invalid public business profile');
 if(!(/^\/icons\/[a-zA-Z0-9._-]+\.(svg|png)$/.test(p.logo)||typeof p.logo==='string'&&p.logo.length<=350000&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.logo))||!/^\/[a-zA-Z0-9/_-]+\.html$/.test(p.guideHref))throw Error('Invalid local brand asset');
 new Intl.DateTimeFormat(p.locale,{timeZone:p.timeZone});
 if(!Array.isArray(p.links)||p.links.length>8)throw Error('Invalid workspace links');
 const allowedIcons=new Set(['work','knowledge','today','briefings']);
 for(const link of p.links){
  if(Object.keys(link).some(k=>!['label','href','description','icon'].includes(k)))throw Error('Unexpected field in public workspace link');
  if(!text(link.label)||!text(link.description)||!allowedIcons.has(link.icon))throw Error('Invalid workspace link');
  const u=new URL(link.href);
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Workspace links must be public-safe HTTPS addresses');
 }
 if(p.updates!==undefined)validateUpdates(p.updates);
 if(p.appearance!==undefined)validateAppearance(p.appearance);
 if(p.menu!==undefined)validateMenu(p.menu);if(p.content!==undefined)validateContent(p.content);
 return p;
}

/** First paint uses only this installation's validated public presentation seed. No data or role selection. */
export function seedPublicProfile(value:unknown,fallback:PortalProfile):PortalProfile{try{return validateProfile(structuredClone(value) as PortalProfile);}catch{return validateProfile(structuredClone(fallback));}}
