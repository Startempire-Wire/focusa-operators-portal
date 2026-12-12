<script lang="ts">
 type Learning={status:string;candidateCount?:number;omitted?:number;records?:{id:string;content:string;status:string;qualifier:string}[]};
 type Calibration={status:string;omitted?:number;evaluations?:{id:string;predictionId:string;score:number;correct:boolean;scoringPolicyRef:string;evaluatedAt:string}[];qualifier?:string};
 let{learning=null,calibration=null,metacognition=null}:{learning?:Learning|null;calibration?:Calibration|null;metacognition?:{status:string;selfModelCount?:number;conflictCount?:number;qualifier?:string}|null}=$props();
</script>
{#if learning||calibration}<section class="native-learning" aria-label="Learning and outcome checks"><h3>What we can learn from earlier outcomes</h3>
 {#if learning?.status==='connected'}
 {#if learning.records?.length}{#each learning.records as record (record.id)}<article><h4>{record.status==='active'?'Retained lesson':'Historical lesson · '+record.status}</h4><p>{record.content}</p><p>{record.qualifier}</p></article>{/each}
 {:else}<p>No retained learning records were returned for this assigned workstream. That does not mean there are no lessons in business archives.</p>{/if}
 {:else}<p>Earlier native learning could not be checked. No lesson has been assumed.</p>{/if}
 {#if calibration?.status==='connected'}
 {#if calibration.evaluations?.length}<p>{calibration.evaluations.length} native outcome evaluations returned.</p>{#each calibration.evaluations as evaluation (evaluation.id)}<details><summary>Outcome check · {evaluation.correct?'Matched':'Did not match'} the prediction</summary><p>Recorded score: {evaluation.score}. Scoring policy: {evaluation.scoringPolicyRef}.</p><p>Prediction: {evaluation.predictionId}. Original evaluation: {evaluation.evaluatedAt}.</p></details>{/each}
 {:else}<p>No native outcome evaluations were returned. Predictive accuracy is not yet established.</p>{/if}
 <p>{calibration.qualifier}</p>
 {:else}<p>Native outcome evaluations could not be checked.</p>{/if}
 {#if metacognition?.status==='connected'}<details><summary>How the assistant checks its own advice</summary><p>{metacognition.selfModelCount??0} native self-assessment records and {metacognition.conflictCount??0} learning conflicts returned for this scope.</p><p>{metacognition.qualifier}</p></details>{:else if metacognition}<p>The assistant’s native self-assessment could not be checked.</p>{/if}
 </section>{/if}
<style>.native-learning{margin:1rem 0;color:var(--text)}h3,h4{font-size:1rem}p{font-size:.875rem;line-height:1.6;color:var(--muted);overflow-wrap:anywhere}article{border-left:3px solid var(--accent);padding:.4rem 1rem;margin:.8rem 0}summary{min-height:44px;display:flex;align-items:center;cursor:pointer}summary:focus-visible{outline:2px solid var(--focus)}</style>
