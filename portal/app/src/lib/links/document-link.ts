/** Display metadata only: never fetch URLs, infer access or inspect document content. */
export type DocumentKind='excel'|'pdf'|'google-docs'|'google-sheets'|'word'|'file'|'website';
export type LinkMetadata={href:string;mediaType?:string;fileName?:string;service?:string};
export function documentLink(input:LinkMetadata,portalOrigin=''){
 let url:URL;try{url=new URL(input.href,'https://portal.invalid');}catch{return null;}
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||input.href.startsWith('//')||/[\u0000-\u001f\\]/.test(input.href))return null;
 const local=input.href.startsWith('/')&&!input.href.startsWith('//');
 if(!local&&url.protocol!=='https:')return null;
 const mime=(input.mediaType??'').toLowerCase().split(';')[0].trim(),host=url.hostname.toLowerCase();
 let name=input.fileName??'';try{if(!name)name=decodeURIComponent(url.pathname.split('/').pop()??'');}catch{}
 const ext=name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1],service=input.service;
 let kind:DocumentKind='website';
 // Explicit MIME is strongest. Google editor identity uses the exact host and route,
 // never query text, filename-like labels or substring matches in another host.
 if(mime==='application/pdf')kind='pdf';
 else if(['application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'].includes(mime))kind='excel';
 else if(mime==='application/vnd.google-apps.document')kind='google-docs';
 else if(mime==='application/vnd.google-apps.spreadsheet')kind='google-sheets';
 else if(['application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime))kind='word';
 else if(mime&&mime!=='application/octet-stream')kind='file';
 else if(host==='docs.google.com'&&/^\/(?:a\/[^/]+\/)?spreadsheets\//.test(url.pathname))kind='google-sheets';
 else if(host==='docs.google.com'&&/^\/(?:a\/[^/]+\/)?document\//.test(url.pathname))kind='google-docs';
 else if(ext==='pdf')kind='pdf';else if(['xls','xlsx','xlsm','xlsb'].includes(ext??''))kind='excel';else if(['doc','docx'].includes(ext??''))kind='word';
 else if(service==='google-docs'||service==='google-sheets')kind=service;
 else if(host==='drive.google.com'||!!input.fileName)kind='file';
 const labels:Record<DocumentKind,string>={excel:'Microsoft Excel',pdf:'PDF','google-docs':'Google Docs','google-sheets':'Google Sheets',word:'Microsoft Word',file:'Document',website:'Website'};
 return{href:input.href,kind,label:labels[kind],external:!local&&(!portalOrigin||url.origin!==portalOrigin)};
}
