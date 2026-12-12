<script lang="ts">
 import{formattedDate}from'$lib/widgets/presentation.js';
 export type ArchiveAssessment={status:string;message:string;assessedAt:string;sourceCutoff?:string;omitted?:number;assessment?:{observation:string;conditionalImplication:string;nextCheck:string;uncertainty:string};reports:{id:string;title:string;reportDate:string;sentAt:string;bodySha256:string;openingAssessment:string;truncated:boolean;role:string}[]};
 let{assessment=null,locale,timeZone}:{assessment?:ArchiveAssessment|null;locale:string;timeZone:string}=$props();
</script>
{#if assessment}
<section class="archive-outlook" aria-label="Archive-backed planning assessment">
 <h3>A starting point for what comes next</h3>
 <p>{assessment.message}</p>
 {#if assessment.status==='connected'&&assessment.assessment}
 <p>Latest readable original sent {formattedDate(assessment.sourceCutoff,locale,timeZone)}. Archive checked {formattedDate(assessment.assessedAt,locale,timeZone)}; its historical claims were not rechecked.</p>
 {#if assessment.omitted}<p role="status">{assessment.omitted} selected {assessment.omitted===1?'original could':'originals could'} not be verified and {assessment.omitted===1?'is':'are'} not shown. The latest readable original may not be the latest report.</p>{/if}
 <p><strong>Next planning check:</strong> {assessment.assessment.conditionalImplication}</p>
 {#each assessment.reports as report,i (report.id)}
 {#if i===0}<article><h4>{report.title}</h4><p class="quotation">{report.openingAssessment}{report.truncated?'…':''}</p><p>Original assessment dated <time datetime={report.reportDate}>{report.reportDate}</time>; not rechecked by this page.</p><a href={'/briefings?report='+encodeURIComponent(report.id)}>Read the original report</a></article>
 {:else}<details><summary>Earlier context · {report.reportDate}</summary><h4>{report.title}</h4><p>{report.openingAssessment}{report.truncated?'…':''}</p><p>Earlier context may have been superseded by later receipts. Original sent {formattedDate(report.sentAt,locale,timeZone)}.</p><a href={'/briefings?report='+encodeURIComponent(report.id)}>Read this original report</a></details>{/if}
 {/each}
 <p><strong>Next partner check:</strong> {assessment.assessment.nextCheck}</p>
 <p>{assessment.assessment.uncertainty}</p>
 {:else}
 <p>Historical context is unavailable in this view. This does not establish that there are no open matters or no saved reports.</p>
 <p>Technical source checks belong to the operating partner. No report claims or new predictions have been assumed.</p>
 {/if}
</section>
{/if}
<style>
 .archive-outlook{padding:1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface);margin:1rem 0;color:var(--text);overflow-wrap:anywhere}h3,h4{font-size:1rem;line-height:1.5}p{font-size:.875rem;line-height:1.65;color:var(--muted)}.quotation{border-left:3px solid var(--accent);padding-left:.8rem;color:var(--text)}summary,a{min-height:44px;display:flex;align-items:center}summary{cursor:pointer}a{color:var(--accent)}a:focus-visible,summary:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
</style>
