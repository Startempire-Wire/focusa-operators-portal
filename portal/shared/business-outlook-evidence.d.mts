export type OutlookSource={id:string;label:string;state:string;checkedAt:string|null;expiresAt:string|null;message:string};
export type OutlookCommitment={id:string;title:string;business:string;at:string;sourceCurrent:boolean;qualification:string;href:string|null};
export type OutlookReview={id:string;business:string;title:string;status:string;summary:string;sourceCurrent:boolean;classification:'source-review';businessOutcomeClaimed:false;notesInReview:number;notesOmitted:number;notes:{title:string;meaning:string;observedAt:string|null;href:string|null}[]};
export type OutlookEvidence={schema:'portal-outlook-evidence.v1';installationId:string;saveScope:string;checkedAt:string;sourceCheckedAt:string|null;horizonDays:number;available:boolean;current:boolean;coverage:{complete:false;scope:string;message:string};sources:OutlookSource[];sourceCount:number;sourcesOmitted:number;reviews:OutlookReview[];reviewsInSnapshot:number;reviewsOmitted:number;commitments:OutlookCommitment[];commitmentsInWindow:number;commitmentsOmitted:number;predictionAuthority:false};
export function buildBusinessOutlookEvidence(records:unknown,options?:{now?:number;horizonDays?:7|30|90}):OutlookEvidence;

/** Opaque identity continuity only, never a permission or role grant. */
export function assertBusinessOutlookEvidenceScope(previous:OutlookEvidence|null,next:OutlookEvidence):OutlookEvidence;
