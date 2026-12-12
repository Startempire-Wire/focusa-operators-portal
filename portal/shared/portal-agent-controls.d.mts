/** Typed consumer boundary; runtime schemas and server authority remain mandatory. */
export type PortalControlSpec={name:string;title:string;description:string;inputSchema:Record<string,unknown>;readOnly:boolean;resource:string;technical?:boolean};
export type PortalControlResult={state:string;[field:string]:unknown};

export type ControlJournal={get(key:string):Promise<unknown>;create(key:string,value:unknown):Promise<boolean>;set(key:string,value:unknown):Promise<void>;list(filter:{resource:string;saveScope:string}):Promise<{key:string;record:unknown}[]>};
export const PORTAL_CONTROL_CATALOG:readonly PortalControlSpec[];
export function canonicalPortalIntent(value:unknown):string;
export function portalIntentHash(value:unknown):Promise<string>;
export function portalControlCatalog(options?:{technicalScope?:boolean}):PortalControlSpec[];
export function validatePortalControlInput(command:string,input:unknown,options?:{technicalScope?:boolean}):unknown;
export function createPortalControls(options:{request:(request:{method:string;path:string;body?:unknown;signal?:AbortSignal})=>Promise<unknown>;journal?:ControlJournal|null;installationId?:string|null;technicalScope?:boolean}):PortalControls;
export function createBrowserPortalControls(options?:{origin?:string;installationId?:string|null;actorScope?:string|null;technicalScope?:boolean;fetchImpl?:typeof fetch;storage?:Storage|null}):PortalControls;
/** Forecast actions remain local history, not canonical provider writes or independent verification. */
export type PredictionSourceFact={label:string;reference:string;observedAt:string};
export type PredictionIssueInput={id:string;seriesId:string;version:number;replacesId?:string;target:string;checkDate:string;probability:number;recommendedAction:string;why:string;sourceFacts:PredictionSourceFact[]};
export type PredictionOutcomeInput={result:'yes'|'no'|'not-clear'|'disputed';summary:string;observedAt:string;evidence:PredictionSourceFact[]};
export type PredictionHelpfulnessInput={rating:1|2|3|4|5;comment?:string};
export type PredictionControlWrite<T>={expectedSequence:number;requestId:string;input:T};
export type PredictionRequestReceipt={requestId:string;kind:'issued'|'outcome'|'helpfulness';predictionId:string;requestHash:string;saveScope:string;installationId:string;previousSequence:number;appliedSequence:number};

/** Read-only view of admitted records; no provider refresh or prediction authority. */
export type OutlookEvidenceReadInput={horizonDays?:7|30|90};

export function confirmPredictionControlReceipt(record:unknown,receipt:unknown):PortalControlResult|null;

export class PortalControls { constructor(options:{request:Function;journal?:ControlJournal|null;installationId?:string|null;technicalScope?:boolean}); catalog():readonly PortalControlSpec[]; execute(command:string,input?:Record<string,unknown>,options?:{signal?:AbortSignal}):Promise<PortalControlResult>; }
