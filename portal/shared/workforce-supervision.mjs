/** Trusted installation delegation map only; never a browser-supplied grant. */
/** @param {any} options */
export function canReadWorkforceIntent({actor,installationId,intent,delegations={}}){
 if(!intent||intent.installationId!==installationId||typeof actor!=='string')return false;
 if(intent.actor===actor)return true;
 return Array.isArray(delegations[actor])&&delegations[actor].includes(intent.actor)&&intent.dispatchOwner===actor;
}
