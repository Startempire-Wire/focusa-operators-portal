import {portalDisplayName} from '../../../../shared/portal-guide.mjs';
import {DEFAULT_APPEARANCE,validateAppearance} from '../../../../shared/portal-appearance.mjs';
import {readableBrand} from './brandTheme';
import configured from '../../../config/portal.public.json';
import {neutralProfile} from './neutralProfile';
import {validateProfile,seedPublicProfile,type PortalProfile} from './profile';
export const portalProfile=$state(seedPublicProfile(configured,neutralProfile));
export const portalBrandStatus=$state({ready:false});
export async function refreshBusinessSettings(){
 const response=await fetch('/api/chat/portal-settings',{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)return;
 const data=await response.json(),value=data.settings;
 if(!value||!/^#[a-fA-F0-9]{6}$/.test(value.accentColor))return;
 const profile=validateProfile({...configured,businessName:value.businessName,portalName:portalDisplayName(value),guide:value.guide,assistantName:value.assistantName,tagline:value.tagline,logo:value.logo,locale:value.locale,timeZone:value.timeZone,links:value.links,menu:value.menu,content:value.content,appearance:value.appearance,updates:value.updates} as PortalProfile);
 Object.assign(portalProfile,profile);
 portalBrandStatus.ready=true;
 const appearance=validateAppearance(value.appearance??DEFAULT_APPEARANCE);
 document.documentElement.dataset.background=appearance.background;document.documentElement.dataset.typography=appearance.typography;document.documentElement.dataset.corners=appearance.corners;
 const light=readableBrand(value.accentColor,'#f5f7fa'),dark=readableBrand(value.accentColor,'#151e2b');
 const rules=(theme:typeof light)=>`--accent:${theme.accent};--on-accent:${theme.onAccent};--focus:${theme.focus};--accent-bg:${theme.background};`;
 let style=document.getElementById('business-brand-colors');if(!style){style=document.createElement('style');style.id='business-brand-colors';document.head.appendChild(style)}
 style.textContent=`:root{${rules(light)}}:root[data-theme="dark"]{${rules(dark)}}@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){${rules(dark)}}}`;
}
