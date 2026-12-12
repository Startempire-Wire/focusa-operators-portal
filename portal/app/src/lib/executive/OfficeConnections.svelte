<script lang="ts">
 import {connectionState} from '$lib/portal/connectionState';
 import {portalProfile} from '$lib/portal/installation';
 import{onMount}from'svelte';
 let status=$state<{checkedAt:string;gatewayResponding:boolean|null;chatConnected?:boolean;conversations:number|null}|null>(null),error=$state(''),busy=$state(false);
 async function load(){if(busy)return;busy=true;try{const r=await fetch('/api/chat/context',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});if(r.status===401||r.status===403||r.redirected){status=null;throw Error('Sign in again to check your office connection.');}if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('The connection check did not finish.');status=await r.json();error='';}catch(e){error=e instanceof Error?e.message:'The connection check did not finish.';}finally{busy=false;}}
 onMount(()=>{void load();});
</script>
<section class="connections"><div class="heading"><h2>Office connection</h2><button onclick={load} disabled={busy}>{busy?'Checking…':'Check connection'}</button></div>{#if error}<p role="alert">{error}</p>{/if}<dl><div><dt>Private access</dt><dd>{status?'Signed in':'Not checked'}</dd></div><div><dt>{portalProfile.assistantName}</dt><dd>{status?.chatConnected===false?'In-office chat not connected':status?connectionState(status.gatewayResponding)==='responding'?'Responding':connectionState(status.gatewayResponding)==='needs-checking'?'Needs checking':'Not checked by this page':'Not checked'}</dd></div><div><dt>Conversations available here</dt><dd>{status?.conversations??'—'}</dd></div></dl>{#if status}<small>Checked {new Date(status.checkedAt).toLocaleString(portalProfile.locale,{timeZone:portalProfile.timeZone,timeZoneName:'short'})}</small>{/if}</section>
<style>.connections{border:1px solid var(--border);border-radius:.5rem;padding:.75rem;background:var(--surface)}.heading{display:flex;align-items:center;justify-content:space-between;gap:.5rem}h2{margin:0;font-size:1rem}dl{margin:.5rem 0}dl>div{display:flex;justify-content:space-between;gap:1rem;padding:.35rem 0;border-top:1px solid var(--border);font-size:.85rem}dd{margin:0}dt,small{color:var(--muted)}small{font-size:.75rem}button{padding:.35rem .6rem;min-height:36px;border:1px solid var(--border);border-radius:.4rem;color:var(--text);background:var(--surface-alt);font:inherit;font-size:.8rem;cursor:pointer}
 @media(max-width:374px){
  .heading{flex-direction:column;align-items:flex-start;gap:.4rem}
  .heading button{min-height:44px;max-width:100%;white-space:normal}
 }
</style>
