/** Settings-only transport ceiling. Other routes retain their own bounds. */
export const PORTAL_SETTINGS_MAX_BYTES=786432;
export function portalSettingsPayloadBytes(value){return new TextEncoder().encode(JSON.stringify(value)).byteLength;}
export function assertPortalSettingsPayload(value){if(portalSettingsPayloadBytes(value)>PORTAL_SETTINGS_MAX_BYTES)throw Object.assign(Error('The logo or settings are too large. Keep this change within 768 KiB.'),{status:413,code:'settings_payload_too_large'});return value;}
