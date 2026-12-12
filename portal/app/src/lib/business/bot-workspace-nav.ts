/** Ephemeral rendered navigation projection; the authenticated worker source owns identity and state. */
export type WorkerNavBot={id:string;name:string;status:string;task:string;profileName?:string;businessLabel?:string;href?:string};
export type BotWorkspaceNavUpdate={scope:string;bots:WorkerNavBot[];canAdd?:boolean};
export type BotWorkspaceNavPort={publish:(value:BotWorkspaceNavUpdate)=>void;clear:(scope?:string)=>void};
export const BOT_WORKSPACE_NAV=Symbol('portal-worker-workspace-navigation');
export const botWorkspaceHref=(id:string)=>'/today?view=desk&section=workforce&bot='+encodeURIComponent(id);
