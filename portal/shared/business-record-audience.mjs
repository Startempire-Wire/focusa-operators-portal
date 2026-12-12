/** Presentation custody for explicitly unreviewed operator requests. This does
 * not grant or infer a role; original conversation ownership stays server-owned.
 */
export function isUnreviewedOperatorRecord(row){
 return row?.kind==='request'&&row.responsibility?.role==='operator'&&row.responsibility?.basis==='server-bound-assistant-request'&&row.audienceReview?.state==='unclassified'&&row.audienceReview?.basis==='request-purpose-not-established';
}
