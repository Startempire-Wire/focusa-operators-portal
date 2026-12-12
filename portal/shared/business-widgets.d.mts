export type RoutineCatalogDetails={schema:'business-routine-catalog.v1';observedAt:string;complete:boolean;totalRoutines:number;enabledRoutines:number;disabledRoutines:number;unknownRoutines:number;totalJobs:number;coveredJobs:number;enabledJobs:number;disabledJobs:number;missingJobs:number;routines:{id:string;label:string;enabled:boolean|null;enabledWhen:'all'|'any';jobCount:number;enabledJobCount:number;disabledJobCount:number;missingJobCount:number;jobs:{label:string;enabled:boolean|null;lastRunAt:string|null;lastRunStatus:string;lastDeliveryStatus:string}[]}[];attention?:{count:number;observedAt:string;state:'current'|'stale'}};
export type WidgetTypeId='operating-partner'|'needs-you'|'agent-work'|'deadlines'|'inbox'|'client-pipeline'|'client-work'|'bookings'|'receivables'|'bills-payments'|'cash-position'|'revenue'|'expenses'|'payroll'|'documents'|'intake'|'reports'|'routines'|'follow-ups'|'sales-marketing'|'service-quality'|'issues-recovery'|'team-capacity'|'goals-health';
export type WidgetConfig={title?:string;showMetric?:boolean;collapsed?:boolean;period?:'7d'|'30d'|'quarter'|'year';limit?:number;mobileLimit?:number};
export type WidgetInstance={id:string;typeId:WidgetTypeId;x:number;y:number;w:number;h:number;config:WidgetConfig};
export type WidgetAction={id:string;label:string;href:string;requires:string;effect:'read-only'};
export type WidgetDefinition={readonly id:WidgetTypeId;readonly title:string;readonly purpose:string;readonly scope:'installation';readonly sourceRequirement:{readonly kind:string;readonly capability:string;readonly maxAgeMs:number};readonly capabilities:readonly string[];readonly metric:{readonly label:string;readonly meaning:string;readonly format:'count'|'money'};readonly operatorRole:string;readonly safeActions:readonly WidgetAction[];readonly configFields:readonly (keyof WidgetConfig)[];readonly size:{readonly minW:number;readonly maxW:number;readonly minH:number;readonly maxH:number;readonly defaultW:number;readonly defaultH:number}};
export type WidgetSourceView={sourceStatus:'not-connected'|'current'|'stale'|'error'|'unknown';sourceMessage:string;metric:{label:string;meaning:string;format:'count'|'money';value:number|null;currency:string|null;qualifier:string};observedAt:string|null;verifiedAt:string|null;sourceDate:string|null;evidence:{kind:string;label:string;reference:string}[];actions:(WidgetAction&{available:boolean})[];sourceVerified:boolean;routineDetails?:RoutineCatalogDetails|null};
export const BUSINESS_WIDGET_REGISTRY_VERSION:1;
export const WIDGET_SOURCE_MAX_AGE_MS:Readonly<Record<WidgetTypeId,number>>;
export const BUSINESS_WIDGETS:readonly WidgetDefinition[];
export function widgetDefinition(id:string):WidgetDefinition|null;
export function validateWidgetLayout(widgets:unknown):WidgetInstance[];
export function defaultWidgetLayout(types?:readonly WidgetTypeId[]):WidgetInstance[];
export function normalizeWidgetSource(typeId:WidgetTypeId,raw:unknown,options?:{now?:number;config?:WidgetConfig}):WidgetSourceView;

export function normalizeRoutineDetails(raw:unknown,options?:{now?:number}):RoutineCatalogDetails|null;
