export type BoardOrder={mode:'automatic'|'manual';manualOrder:string[]};
export type BoardPriority={rank:0|1|2|3|4;level:'decision'|'time-sensitive'|'needs-check'|'in-progress'|'reference';reasons:string[];dueAt:string|null;dueBasis:'verified'|'recorded'|null};
export type BoardInsightPriority={priority:BoardPriority;sourceStatus:string;checkedAt:string|null;sourceDate?:string|null;maxAgeMs?:number};
export function validateBoardOrder(value:unknown):BoardOrder;
export function normalizeBoardPriority(value:unknown,options?:{sourceStatus?:string;checkedAt?:string|null;sourceDate?:string|null;now?:number;maxAgeMs?:number}):(BoardPriority&{checkedAt:string;sourceDate:string|null;qualifier:string})|null;
export function reconcileManualOrder<T extends{id:string}>(savedIds:readonly string[],widgets:readonly T[]):string[];
export function resolveBoardOrder<T extends{id:string;businessInsights?:BoardInsightPriority|null}>(widgets:readonly T[],preference?:BoardOrder,options?:{now?:number}):T[];
export function createBoardOrderController(initialIds?:string[]):{update(nextIds:string[],state?:{focused?:boolean;dragging?:boolean;decisionOpen?:boolean;editing?:boolean;pendingSave?:boolean}):{ids:string[];deferred:boolean};current():string[]};
