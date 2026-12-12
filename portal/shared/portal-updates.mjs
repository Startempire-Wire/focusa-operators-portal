/** Display refresh policy; never changes provider quotas, schedulers or account access. */
export const DEFAULT_UPDATES=Object.freeze({refreshSeconds:30});
/** @typedef {{refreshSeconds:10|30|60|120|300}} PortalUpdates */
/** @param {unknown} value @returns {PortalUpdates} */
export function validateUpdates(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).join(',')!=='refreshSeconds')throw Error('Choose one of the listed automatic update speeds.');const v=/** @type {PortalUpdates} */(value);if(![10,30,60,120,300].includes(v.refreshSeconds))throw Error('Choose one of the listed automatic update speeds.');return{refreshSeconds:v.refreshSeconds};}
