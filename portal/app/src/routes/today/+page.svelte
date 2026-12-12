<script lang="ts">
 import OfficeFeature from '$lib/portal/OfficeFeature.svelte';
 import BusinessPortfolio from '$lib/business/BusinessPortfolio.svelte';
 import{Bot,LayoutDashboard,BriefcaseBusiness,ChartNoAxesCombined}from'@lucide/svelte';
 import ConnectedCalendar from'$lib/calendar/ConnectedCalendar.svelte';
 import{page}from'$app/state';
 import{browser}from'$app/environment';
 import{portalProfile}from'$lib/portal/installation';
 import ConnectedBoard from'$lib/widgets/ConnectedBoard.svelte';
 import ConnectedPredictions from'$lib/predictions/ConnectedPredictions.svelte';
 const desk=$derived(browser&&page.url.searchParams.get('view')==='desk');
 const outlook=$derived(browser&&page.url.searchParams.get('view')==='outlook');
</script>
<svelte:head><title>{outlook?'Foresight':desk?page.url.searchParams.get('section')==='workforce'?'Bots & workflows':'Business':'Office'} · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<nav class="office-views" aria-label="Office views"><a href="/today" aria-current={!outlook&&!desk?'page':undefined}><LayoutDashboard size={18} aria-hidden="true"/><span>Overview</span></a><a href="/today?view=desk" aria-current={desk&&page.url.searchParams.get('section')!=='workforce'?'page':undefined}><BriefcaseBusiness size={18} aria-hidden="true"/><span>Business</span></a><a href="/today?view=outlook" aria-current={outlook?'page':undefined}><ChartNoAxesCombined size={18} aria-hidden="true"/><span>Foresight</span></a><a href="/today?view=desk&section=workforce" aria-current={desk&&page.url.searchParams.get('section')==='workforce'?'page':undefined}><Bot size={18} aria-hidden="true"/><span>Bots &amp; workflows</span></a></nav>
{#if outlook}<OfficeFeature name="predictions"><ConnectedPredictions locale={portalProfile.locale} timeZone={portalProfile.timeZone}/></OfficeFeature>{:else if desk}<BusinessPortfolio locale={portalProfile.locale} timeZone={portalProfile.timeZone}/>{:else}<ConnectedCalendar compact/><ConnectedBoard/>{/if}
<style>
.office-views{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}.office-views a{display:inline-flex;align-items:center;gap:.45rem;min-height:44px;padding:.6rem .9rem;text-decoration:none;border:1px solid var(--border);border-radius:.65rem;color:var(--muted);background:var(--surface)}.office-views a[aria-current=page]{color:var(--accent);background:var(--accent-bg);border-color:var(--accent);font-weight:650}
/* Mobile first: explicit base widths, with fluid space and natural content between them. */
.office-views{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(.3rem,1vw,.6rem)}.office-views a{justify-content:center;min-width:0;padding:clamp(.4rem,1.1vw,.7rem);font-size:clamp(.76rem,1.25vw,.9rem);line-height:1.35}.office-views a :global(svg){flex:none}
@media(max-width:767px){.office-views{width:100%;isolation:isolate}.office-views a{flex-direction:row;gap:.3rem;text-align:center;min-height:44px;white-space:normal;overflow-wrap:anywhere}.office-views a span{min-width:0}.office-views a :global(svg){display:none}}
@media(min-width:768px){.office-views{display:flex}.office-views a{padding-inline:clamp(.7rem,1.3vw,1rem)}}
@media(min-width:1024px){.office-views{margin-bottom:clamp(.8rem,1.4vw,1.2rem)}}
@media(min-width:1440px){.office-views a{font-size:.9rem}}

@media(max-width:1023px){:global(:root) .office-views a{display:flex;align-items:center;justify-content:center;gap:.3rem}:global(:root) .office-views a :global(svg){display:block;width:16px;height:16px;flex:none}}
</style>
