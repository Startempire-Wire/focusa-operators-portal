<script lang="ts">import{portalProfile}from'$lib/portal/installation';import MeetingLinkActions from'$lib/calendar/MeetingLinkActions.svelte';import ConnectedCalendar from'$lib/calendar/ConnectedCalendar.svelte';</script>
<svelte:head><title>Calendar · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Upcoming calendar events, original times and source freshness."/></svelte:head>
<div class="calendar-meeting-tools"><MeetingLinkActions compact/></div>
<ConnectedCalendar/>
<style>.calendar-meeting-tools{display:flex;justify-content:flex-end;max-width:64rem;margin:.2rem 0 .5rem;min-width:0}.calendar-meeting-tools :global(details[open]){width:100%}</style>
