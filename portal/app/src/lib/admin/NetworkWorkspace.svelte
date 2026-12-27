<script lang="ts">
 import{onMount,type ComponentProps}from'svelte';
 import NetworkOverview from'./NetworkOverview.svelte';
 import{createSystemNetworkControls}from'../../../../shared/portal-system-controls.mjs';
 let{locale='en-US',timeZone='UTC'}:{locale?:string;timeZone?:string}=$props();
 let snapshot=$state<ComponentProps<typeof NetworkOverview>['snapshot']>(null),busy=$state(false),error=$state('');
 let disposed=false,request:AbortController|undefined;
 async function refresh(){
  if(busy||disposed)return;busy=true;error='';request?.abort();request=new AbortController();
  try{
   const signal=AbortSignal.any([request.signal,AbortSignal.timeout(15000)]);
   const response=await fetch('/api/chat/technical/network-capabilities',{credentials:'same-origin',cache:'no-store',redirect:'error',signal});
   if([401,403,404].includes(response.status)){snapshot=null;error='Administrator access is required to open this system map. Your business office access is unchanged.';return;}
   if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw Error();
   const capabilities=await response.json();
   if(capabilities.schema==='portal-system-capabilities.v1'&&capabilities.network?.canRead!==true){snapshot=null;error=capabilities.network?.configured===false?'No approved system-map setup is connected for this office. No device access was inferred.':'This system map is not assigned to your signed-in account, or its approved access could not be checked. No access was changed.';return;}
   if(capabilities.schema!=='portal-system-capabilities.v1'||typeof capabilities.installationId!=='string'||!capabilities.installationId||!/^[a-f0-9]{64}$/.test(capabilities.actorScope??''))throw Error();
   const controls=createSystemNetworkControls({origin:location.origin,installationId:capabilities.installationId,actorScope:capabilities.actorScope,fetchImpl:window.fetch.bind(window)});
   const result=await controls.execute('network.read',{}, {signal});
   if(!disposed)snapshot=result.result as ComponentProps<typeof NetworkOverview>['snapshot'];
  }catch{if(!disposed){snapshot=null;error='Network and system records are not connected, could not be checked, or are not assigned to this signed-in account. No role or device access was changed.';}}
  finally{if(!disposed)busy=false;}
 }
 onMount(()=>{disposed=false;void refresh();return()=>{disposed=true;request?.abort();};});
</script>
<NetworkOverview {snapshot} {busy} {error} onrefresh={refresh} {locale} {timeZone}/>
