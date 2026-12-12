import {portalDisplayName} from '../shared/portal-guide.mjs';
import {validatePortalSettings} from './portal-settings.mjs';
const actor=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:@+-]{0,127}$/.test(v);
const denied=()=>{throw Object.assign(Error('Sign in to open this office app.'),{status:403});};
/** Existing protected settings determine presentation only, never accounts, permissions or PWA identity. */
export function createPortalManifestReader({installationId,allowedActors,readSettings}={}){
 const valid=actor(installationId)&&Array.isArray(allowedActors)&&allowedActors.length>0&&allowedActors.length<=100&&allowedActors.every(actor)&&new Set(allowedActors).size===allowedActors.length&&typeof readSettings==='function';
 const actors=new Set(valid?allowedActors:[]);
 async function read(requestActor){
  if(!valid||!actors.has(requestActor))denied();
  let result;try{result=await readSettings(requestActor);}catch(error){if(error?.status===401||error?.status===403)throw Object.assign(Error('Sign in to open this office app.'),{status:error.status});throw Object.assign(Error('The office app settings could not be read.'),{status:503});}
  let s;try{s=validatePortalSettings(result?.settings);}catch{throw Object.assign(Error('The office app settings need checking.'),{status:503});}
  const logo=s.logo,inline=logo.startsWith('data:image/png;base64,'),png=inline?Buffer.from(logo.slice(22),'base64'):null;
  const icon={src:logo,type:inline||logo.endsWith('.png')?'image/png':'image/svg+xml',purpose:'any'};
  // Report actual uploaded dimensions; do not invent resized/maskable icons.
  if(png)icon.sizes=`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
  else if(logo.endsWith('.svg'))icon.sizes='any';
  return {profileRevision:Number.isSafeInteger(result?.revision)&&result.revision>=0?result.revision:null,manifest:{id:'/',name:portalDisplayName(s),short_name:portalDisplayName(s),description:`${s.businessName} — ${s.tagline}`,lang:s.locale,start_url:'/today',scope:'/',display:'standalone',background_color:'#f4f7fa',theme_color:s.accentColor,icons:[icon]}};
 }
 return Object.freeze({read});
}
