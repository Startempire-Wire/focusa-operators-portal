<script lang="ts">
 import {ChevronDown} from '@lucide/svelte';
 import GuideView from './GuideView.svelte';
 import {DEFAULT_GUIDE,renderPortalGuide,type PortalGuide} from '../../../../shared/portal-guide.mjs';
 let {guide,portalName,assistantName='Your assistant',businessName='Your business'}:{guide?:PortalGuide;portalName?:string;assistantName?:string;businessName?:string}=$props();
 const content=$derived.by(()=>{try{return renderPortalGuide(guide??DEFAULT_GUIDE,{portalName,assistantName,businessName});}catch{return null;}});
</script>
{#snippet readerControls(prefix:string)}
 {#if content}<div class="reader-controls">
  {#if content.intro}<details><summary>About this guide<ChevronDown size={17} aria-hidden="true"/></summary><p>{content.intro}</p></details>{/if}
  <details><summary>Find a section<ChevronDown size={17} aria-hidden="true"/></summary><nav aria-label="Guide sections">{#each content.sections as section}<a href={'#guide-'+prefix+'-'+section.id}>{section.title}</a>{/each}</nav></details>
 </div>{/if}
{/snippet}
<GuideView {guide} {portalName} {assistantName} {businessName} readControls={readerControls}/>
<style>
 .reader-controls{display:none}
 @media screen and (max-width:600px){.reader-controls{display:block;color:var(--guide-ink);font-size:15px;line-height:1.6}details{border-bottom:1px solid var(--guide-line)}summary{display:flex;align-items:center;justify-content:space-between;gap:.65rem;min-height:48px;cursor:pointer;color:var(--guide-link);font-weight:700}summary :global(svg){flex:none}details[open]>summary :global(svg){transform:rotate(180deg)}p{white-space:pre-wrap;margin:0 0 1rem}nav{display:grid;gap:.1rem;padding:0 0 .6rem}a{min-height:44px;display:flex;align-items:center;padding:.45rem .4rem;color:var(--guide-link);line-height:1.45;text-decoration:none}a:hover{text-decoration:underline}:is(summary,a):focus-visible{outline:2px solid var(--guide-link);outline-offset:3px}}
</style>
