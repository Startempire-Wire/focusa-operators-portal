import {createPortableBusinessSources} from './portable-business-sources.mjs';
/** New dedicated-installation entry point. No source binding, inherited root,
 * polling loop, provider discovery, or predecessor preparation-program fallback.
 * The existing createBusinessFeed remains legacy until its full routine adapter is extracted.
 */
export function createPortableBusinessFeed(options={}){
 const source=createPortableBusinessSources(options);
 return {async read(actor){const office=await source.read(actor);return {available:office.available,current:office.current,sourceCheckedAt:null,sourceNote:office.available?'':'Business records are not connected for this office yet.',coverage:office.coverage,work:[],documents:[],upcoming:[],attention:[],office};},close(){}};
}
