import type{PortalControls,PortalControlSpec}from'./portal-agent-controls.mjs';
export function createSystemNetworkControls(options:{origin:string;installationId:string;actorScope?:string|null;fetchImpl?:typeof fetch}):PortalControls&{catalog():PortalControlSpec[]};
