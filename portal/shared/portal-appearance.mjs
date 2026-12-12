/** Business-wide presentation tokens only. No CSS, HTML, assets or data scope. */
export const DEFAULT_APPEARANCE=Object.freeze({background:'plain',typography:'modern',corners:'soft'});
/** @typedef {{background:'plain'|'dots'|'grid'|'glow',typography:'modern'|'humanist',corners:'soft'|'rounded'}} PortalAppearance */
/** @param {unknown} value @returns {PortalAppearance} */
export function validateAppearance(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='background,corners,typography')throw Error('Choose the listed background, type and card styles.');
 const v=/** @type {PortalAppearance} */(value);
 if(!['plain','dots','grid','glow'].includes(v.background)||!['modern','humanist'].includes(v.typography)||!['soft','rounded'].includes(v.corners))throw Error('Choose one of the available office styles.');
 return {...v};
}
