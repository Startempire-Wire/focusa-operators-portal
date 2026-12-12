import type{PortalControls}from'./portal-agent-controls.mjs';
export type PortalBrowserTools={available:boolean;reason?:string;registered:string[];dispose():void};
export function registerPortalWebMCP(options?:{document?:unknown;controls?:PortalControls;technicalScope?:boolean;signal?:AbortSignal;secureContext?:boolean}):Promise<PortalBrowserTools>;
