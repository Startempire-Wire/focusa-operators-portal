<script lang="ts">
 import BusinessPortfolio from '$lib/business/BusinessPortfolio.svelte';
 import{Bot,LayoutDashboard,BriefcaseBusiness,ChartNoAxesCombined}from'@lucide/svelte';
 import MeetingLinkActions from'$lib/calendar/MeetingLinkActions.svelte';
 import ConnectedCalendar from'$lib/calendar/ConnectedCalendar.svelte';
 import{page}from'$app/state';
 import{browser}from'$app/environment';
 import{portalProfile}from'$lib/portal/installation';
 import WorkspaceWelcome from'$lib/portal/WorkspaceWelcome.svelte';
 import ConnectedBoard from'$lib/widgets/ConnectedBoard.svelte';
 import ConnectedPredictions from'$lib/predictions/ConnectedPredictions.svelte';
 const desk=$derived(browser&&page.url.searchParams.get('view')==='desk');
 const outlook=$derived(browser&&page.url.searchParams.get('view')==='outlook');
</script>
<svelte:head><title>{outlook?'Foresight':'Office'} · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<nav class="office-views" aria-label="Office views"><a href="/today" aria-current={!outlook&&!desk?'page':undefined}><LayoutDashboard size={18} aria-hidden="true"/><span>Overview</span></a><a href="/today?view=desk" aria-current={desk&&page.url.searchParams.get('section')!=='workforce'?'page':undefined}><BriefcaseBusiness size={18} aria-hidden="true"/><span>Business</span></a><a href="/today?view=outlook" aria-current={outlook?'page':undefined}><ChartNoAxesCombined size={18} aria-hidden="true"/><span>Foresight</span></a><a href="/today?view=desk&section=workforce" aria-current={desk&&page.url.searchParams.get('section')==='workforce'?'page':undefined}><Bot size={18} aria-hidden="true"/><span>Bots &amp; workflows</span></a></nav>
{#if outlook}<ConnectedPredictions locale={portalProfile.locale} timeZone={portalProfile.timeZone}/>{:else if desk}<BusinessPortfolio locale={portalProfile.locale} timeZone={portalProfile.timeZone}/>{:else}<ConnectedCalendar compact/><div class="calendar-meeting-tools"><MeetingLinkActions compact/></div><WorkspaceWelcome/><ConnectedBoard/>{/if}
<style>
 .calendar-meeting-tools{display:flex;justify-content:flex-end;max-width:64rem;margin:.2rem 0 .5rem;min-width:0}.calendar-meeting-tools :global(details[open]){width:100%}
 .office-views{display:flex;gap:.25rem;flex-wrap:wrap;width:fit-content;max-width:100%;padding:.2rem;margin-bottom:1rem;border:1px solid var(--border);border-radius:.8rem;background:var(--surface-alt)}.office-views a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:.5rem .85rem;border:1px solid transparent;border-radius:.6rem;color:var(--muted);font-size:.85rem;line-height:1.4;text-decoration:none;overflow-wrap:anywhere}.office-views a[aria-current=page]{background:var(--surface);color:var(--text);border-color:var(--border);font-weight:600}.office-views a:focus-visible{outline:2px solid var(--focus);outline-offset:2px}

/* Keep all destinations identifiable at phone widths. */
@media(max-width:767px){:global(:root) .office-views{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%}:global(:root) .office-views a{display:flex;align-items:center;justify-content:center;gap:.3rem;padding:.4rem;font-size:.8rem;white-space:normal}:global(:root) .office-views a :global(svg){display:block;width:16px;height:16px;flex:none}:global(:root) .office-views a span{white-space:normal}}

@media(min-width:768px) and (max-width:1023px){:global(:root) .office-views a :global(svg){display:block;width:16px;height:16px;flex:none}}
</style>
