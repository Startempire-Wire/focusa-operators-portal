<script lang="ts">
 import {formattedDate} from '$lib/widgets/presentation.js';
 export type NativePrediction={origin:'focusa-native';readOnly:true;id:string;questionId:string;predictedOutcome:string;committedAt:string;probability:number;informationSet:{id:string;version:number};evidenceRefs:string[];receiptRef:string;qualifier:string};
 let {predictions=[],omitted=0,locale,timeZone}:{predictions?:NativePrediction[];omitted?:number;locale:string;timeZone:string}=$props();
</script>
{#if predictions.length||omitted}
<section aria-label="Native prediction history" class="native-history">
 <h3>Predictions from your operating partner</h3>
 <p>Read from the original service. These are separate from saved local forecasts and owner feedback.</p>
 {#each predictions as prediction (prediction.id)}
 <article><h4>{prediction.predictedOutcome}</h4>
 <p><strong>{Math.round(prediction.probability*100)}% forecast probability</strong> · Issued {formattedDate(prediction.committedAt,locale,timeZone)}</p>
 <p>{prediction.qualifier}</p>
 <details><summary>Original evidence and record</summary><dl><dt>Prediction</dt><dd>{prediction.id}</dd><dt>Question</dt><dd>{prediction.questionId}</dd><dt>Information set</dt><dd>{prediction.informationSet.id}, version {prediction.informationSet.version}</dd><dt>Receipt</dt><dd>{prediction.receiptRef}</dd></dl>
 {#if prediction.evidenceRefs.length}<ul>{#each prediction.evidenceRefs as ref}<li>{ref}</li>{/each}</ul>{:else}<p>No evidence references were returned with this commitment.</p>{/if}</details>
 </article>
 {/each}
 {#if omitted}<p role="status">{omitted} service entries could not be safely matched to the supported record format. They have not been changed.</p>{/if}
</section>
{/if}
<style>
 .native-history{margin:1rem 0;color:var(--text)}h3,h4{font-size:1rem;line-height:1.5}article{padding:1rem;margin:.8rem 0;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface);overflow-wrap:anywhere}p,dl,li{font-size:.875rem;line-height:1.6}p{color:var(--muted)}summary{min-height:44px;display:flex;align-items:center;cursor:pointer}summary:focus-visible{outline:2px solid var(--focus)}dt{font-weight:600}dd{margin:0 0 .6rem}
</style>
