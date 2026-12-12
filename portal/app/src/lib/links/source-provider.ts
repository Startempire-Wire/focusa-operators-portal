/** Presentation of server-attested identity only; never infer a provider from titles. */
export type SourceProvider={id:string;label:string;provenance?:string};
export const PROVIDER_ASSETS:Record<string,{label:string;asset:string}>={
 'google-calendar':{label:'Google Calendar',asset:'/icons/providers/google-calendar.webp'},
 gmail:{label:'Gmail',asset:'/icons/providers/gmail.webp'},
 'google-drive':{label:'Google Drive',asset:'/icons/providers/google-drive.webp'},
 'google-docs':{label:'Google Docs',asset:'/icons/files/google-docs.png'},
 'google-sheets':{label:'Google Sheets',asset:'/icons/files/google-sheets.png'}
};
export function sourceProvider(value:SourceProvider|null|undefined){
 if(!value||value.provenance!=='verified-adapter'||typeof value.id!=='string'||!/^[-a-z0-9]{1,80}$/.test(value.id)||typeof value.label!=='string'||!value.label.trim()||value.label.length>80||/[\x00-\x1f<>]/.test(value.label))return null;
 const known=Object.hasOwn(PROVIDER_ASSETS,value.id)?PROVIDER_ASSETS[value.id]:null;
 return{id:value.id,label:known?.label??value.label.trim(),asset:known?.asset??null};
}
export function sourceHref(value:unknown):string|null{
 if(typeof value!=='string'||!value||value.length>2048||/[\x00-\x20\\]/.test(value)||value.startsWith('//'))return null;
 try{const u=new URL(value,'https://portal.invalid'),local=value.startsWith('/');if(u.username||u.password||!local&&u.protocol!=='https:'||[...u.searchParams.keys()].some(k=>/token|secret|password|authorization|signature|jwt|credential/i.test(k))||/(?:token|secret|password|authorization|signature|jwt|credential)=/i.test(decodeURIComponent(u.hash)))return null;return value;}catch{return null;}
}
