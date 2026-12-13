<script lang="ts">
 import OfficeSources from '$lib/portal/OfficeSources.svelte';
 import {Tabs} from 'bits-ui';
 import {goto} from '$app/navigation';
 import BusinessSettings from '$lib/portal/BusinessSettings.svelte';
 import {portalProfile} from '$lib/portal/installation';
 import {browser} from '$app/environment';
 import {page} from '$app/stores';
 import NotificationSettings from '$lib/notifications/NotificationSettings.svelte';
 import PageHeader from '$lib/shell/PageHeader.svelte';
 import AppearanceControls from '$lib/shell/AppearanceControls.svelte';
 import InstallControls from '$lib/shell/InstallControls.svelte';
 import ConnectionsSettings from '$lib/portal/ConnectionsSettings.svelte';
 import CalendarDisplaySettings from '$lib/calendar/CalendarDisplaySettings.svelte';
 import CalendarSettings from '$lib/portal/CalendarSettings.svelte';
 import OfficeConnections from '$lib/executive/OfficeConnections.svelte';
 const section=$derived(browser&&['business','personal','connections'].includes($page.url.searchParams.get('section')??'')?$page.url.searchParams.get('section')!:'business');
 const zoneLabel=()=>new Intl.DateTimeFormat(portalProfile.locale,{timeZone:portalProfile.timeZone,timeZoneName:'long'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value??'Office time';
</script>
<svelte:head><title>Settings · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<PageHeader title="Settings" />
<Tabs.Root value={section} onValueChange={value=>{void goto('/settings?section='+value,{noScroll:true,keepFocus:true});}}>
<div class="settings-tabs"><Tabs.List aria-label="Settings sections"><Tabs.Trigger value="business">Business</Tabs.Trigger><Tabs.Trigger value="personal">Your screen</Tabs.Trigger><Tabs.Trigger value="connections">Connections</Tabs.Trigger></Tabs.List></div>
<Tabs.Content value="business"><BusinessSettings/><p class="guide"><a href="/guide" >Open your everyday guide →</a></p></Tabs.Content>
<Tabs.Content value="personal"><section class="preferences"><h2>Your screen</h2><p>These choices affect this browser, not the whole business.</p><AppearanceControls/><CalendarDisplaySettings/></section><NotificationSettings/><details><summary>Install on this device</summary><InstallControls/></details></Tabs.Content>
<Tabs.Content value="connections"><OfficeSources/><CalendarSettings/><ConnectionsSettings/><details><summary>Private office access details</summary><OfficeConnections/></details><section class="workspace-profile"><h2>Office details</h2><p>{portalProfile.businessName}</p><p>Office time: {zoneLabel()}</p><p>Your sign-in controls access to business records. Changing the look does not change that access.</p></section></Tabs.Content>
</Tabs.Root>
<details><summary>Help and questions</summary><a href="/talk">Ask your assistant for help →</a></details>
<style>
.settings-tabs{margin:0 0 1rem}.settings-tabs :global([role=tablist]){display:flex;gap:.5rem;flex-wrap:wrap}.settings-tabs :global([role=tab]){padding:.65rem .9rem;border:1px solid var(--border);border-radius:.6rem;background:var(--surface);text-decoration:none;min-height:44px}.settings-tabs :global([role=tab][aria-selected=true]){background:var(--accent-bg);font-weight:700}.workspace-profile,.preferences{max-width:64rem;padding:1rem;border:1px solid var(--border);border-radius:.7rem;background:var(--surface);margin:1rem 0}.workspace-profile p,.preferences p{line-height:1.6}h2{margin:0 0 .6rem;font-size:1.1rem}details{max-width:64rem;border-top:1px solid var(--border);padding:.5rem 0;margin-top:.6rem}summary{min-height:44px;cursor:pointer;color:var(--muted);font-size:.95rem}a{min-height:44px;display:inline-flex;align-items:center;color:var(--accent);font-size:.95rem}:is(a,summary):focus-visible{outline:2px solid var(--focus);outline-offset:3px}
</style>
