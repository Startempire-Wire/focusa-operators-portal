<script lang="ts">
 import{onMount}from'svelte';import NetworkOverview from'./NetworkOverview.svelte';
 import{createBrowserPortalControls}from'../../../../shared/portal-agent-controls.mjs';
 let{locale='en-US',timeZone='UTC'}:{locale?:string;timeZone?:string}=$props();
 let snapshot=$state<any>(null),busy=$state(false),error=$state('');let disposed=false,request:AbortController|undefined;
 async function refresh(){if(busy)return;busy=true;error='';request?.abort();request=new AbortController();try{const signal=AbortSignal.any([request.signal,AbortSignal.timeout(15000)]),health=await fetch('/api/core/health',{credentials:'same-origin',cache:'no-store',redirect:'error',signal});if(!health.ok||!health.headers.get('content-type')?.includes('json'))throw Error('Access could not be checked');const capability=await health.json();if(capability.capabilities?.network?.canRead!==true||typeof capability.installationId!=='string')throw Error('Network access is not assigned');const controls=createBrowserPortalControls({origin:location.origin,installationId:capability.installationId,technicalScope:true,storage:null});const result=await controls.execute('network.read',{}, {signal});if(!disposed)snapshot=result.result;}catch{if(!disposed){snapshot=null;error='Network and system records are not connected, could not be checked, or are not assigned to this signed-in account. No role or device access was changed.';}}finally{if(!disposed)busy=false;}}
 onMount(()=>{disposed=false;void refresh();return()=>{disposed=true;request?.abort();};});
</script>
<NetworkOverview {snapshot} {busy} {error} onrefresh={refresh} {locale} {timeZone}/>
