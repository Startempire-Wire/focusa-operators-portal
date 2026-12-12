<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
  import { onMount } from 'svelte';
  import { appendUnique, mergeConversationSources, recordsUrl } from '$lib/conversations/model.mjs';
  type Item={key:string;kind:'web'|'record';id:string;label:string;channel:string;at:string;preview:string;count:number|null;source:any;hasUncertainSend?:boolean};
  let legacy:any[]=$state([]), records:any[]=$state([]), items:Item[]=$derived(mergeConversationSources(legacy,records));
  let selected:Item|null=$state(null), legacyTurns:any[]=$state([]), messages:any[]=$state([]), attachments:Record<string,any[]>=$state({});
  let recordsCursor:string|null=$state(null), messageCursor:string|null=$state(null);
  let loading=$state(true), detailLoading=$state(false), recordsState=$state('loading'), legacyState=$state('loading'), error=$state('');
  const date=(value:string)=>value?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'';
  function displayInput(value:string){const marker='\nPORTAL_OFFICE_REQUEST_V1:';const at=value.lastIndexOf(marker);if(at<0)return value;try{const d=JSON.parse(value.slice(at+marker.length));return d.version===1&&typeof d.title==='string'?(d.mode==='check'?'Requested a status check: ':'Requested follow-through: ')+d.title:value.slice(0,at);}catch{return value.slice(0,at);}}
  async function api(path:string){const technicalPath=path.replace(/^\/api\/chat\//,'/api/chat/technical/');const response=await fetch(technicalPath,{cache:'no-store'});const body=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error(body.error||'Request failed'),{status:response.status,code:body.code});return body;}
  const friendly=(e:any)=>e?.status===401?'Sign-in is required to view conversations.':e?.code==='records_unavailable'?'Shared channel records are temporarily unavailable. Existing website history remains available.':'Conversation records could not be loaded.';
  async function loadLists(){
    loading=true;error='';
    const [web,common]=await Promise.allSettled([api('/api/chat/conversations'),api(recordsUrl('conversations'))]);
    if(web.status==='fulfilled'){legacy=web.value.conversations||[];legacyState='ready';}else legacyState='unavailable';
    if(common.status==='fulfilled'){records=common.value.conversations||[];recordsCursor=common.value.nextCursor||null;recordsState='ready';}else{recordsState='unavailable';error=friendly(common.reason);}
    loading=false;
    if(!selected&&items[0])await choose(items[0]);
  }
  async function loadOlderConversations(){if(!recordsCursor)return;const result=await api(recordsUrl('conversations',recordsCursor));records=appendUnique(records,result.conversations||[]);recordsCursor=result.nextCursor||null;}
  async function choose(item:Item){
    selected=item;detailLoading=true;error='';legacyTurns=[];messages=[];attachments={};messageCursor=null;
    try{if(item.kind==='web')legacyTurns=(await api(`/api/chat/conversations/${item.id}/messages`)).turns||[];else{const result=await api(recordsUrl(`conversations/${item.id}/messages`,null,100));messages=result.messages||[];messageCursor=result.nextCursor||null;}}
    catch(e){error=friendly(e);}finally{detailLoading=false;}
  }
  async function loadOlderMessages(){if(!selected||selected.kind!=='record'||!messageCursor)return;const result=await api(recordsUrl(`conversations/${selected.id}/messages`,messageCursor,100));messages=appendUnique(messages,result.messages||[]);messageCursor=result.nextCursor||null;}
  async function loadAttachments(message:any){if(attachments[message.id])return;try{attachments={...attachments,[message.id]:(await api(`/api/chat/records/messages/${message.id}/attachments`)).attachments||[]};}catch(e){error=friendly(e);}}
  onMount(()=>{void loadLists();});
</script>

<svelte:head><title>Conversations · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<header class="page-header"><h1>Conversation history</h1><button onclick={()=>loadLists()} disabled={loading}>Refresh history</button></header>
{#if error}<p class="notice" role="status">{error}</p>{/if}
<div class="conversation-layout">
  <section class="catalog" aria-labelledby="conversation-list-title">
    <h2 id="conversation-list-title">Saved conversations</h2>
    {#if loading}<p role="status">Loading saved conversations…</p>
    {:else if !items.length}<p>{legacyState==='ready'&&recordsState==='ready'?'No saved conversations yet.':'No conversation list is currently available.'}</p>
    {:else}<div class="conversation-list">{#each items as item (item.key)}
      <button class:active={selected?.key===item.key} aria-pressed={selected?.key===item.key} onclick={()=>choose(item)}>
        <span class="row"><strong>{item.label}</strong><span class="badge">{item.channel}</span></span>
        <small>{date(item.at)}{item.count!==null?` · ${item.count} messages`:''}</small>
        {#if item.preview}<span class="preview">{item.preview}</span>{/if}
        {#if item.hasUncertainSend}<span class="warning">Delivery needs reconciliation</span>{/if}
      </button>
    {/each}</div>{/if}
    {#if recordsCursor}<button class="secondary" onclick={loadOlderConversations}>Load older channel conversations</button>{/if}
    {#if recordsState==='unavailable'}<p class="source-state">Channel records unavailable; website history is shown independently.</p>{/if}
  </section>
  <section class="detail" aria-labelledby="conversation-detail-title">
    <h2 id="conversation-detail-title">{selected?.label||'Choose a conversation'}</h2>
    {#if selected?.source}<p class="provenance">{selected.source.channelLabel||selected.source.channel} · {date(selected.at)}</p>{/if}
    {#if detailLoading}<p role="status">Loading messages…</p>
    {:else if selected?.kind==='web'}
      {#if !legacyTurns.length}<p>No messages saved in this website conversation.</p>{/if}
      <div class="messages">{#each legacyTurns as turn (turn.id)}
        <article><header><strong>You</strong><time datetime={turn.created_at}>{date(turn.created_at)}</time></header><p>{displayInput(turn.input)}</p></article>
        <article class="lucy"><header><strong>{portalProfile.assistantName}</strong><span class="badge">Website</span></header>{#if turn.status==='complete'}<p>{turn.output}</p>{:else}<p class="warning">{turn.status==='pending'?'Reply is still pending.':'No completed reply was recorded.'}</p>{/if}</article>
      {/each}</div>
    {:else if selected?.kind==='record'}
      {#if !messages.length}<p>No authorized messages are saved for this source.</p>{/if}
      <div class="messages">{#each messages as message (message.id)}
        <article class:lucy={message.direction==='outbound'} class:deleted={!!message.deleted_at}>
          <header><strong>{message.direction==='outbound'?portalProfile.assistantName:'Participant'}</strong><time datetime={message.occurred_at}>{date(message.occurred_at)}</time></header>
          {#if message.deleted_at}<p class="warning">Deleted at the source. Preserved as record evidence.</p>{:else}<p>{message.content||'No text content.'}</p>{/if}
          <footer><span>Saved {date(message.observed_at)}</span>{#if message.delivery_state}<span>{message.delivery_state}</span>{/if}</footer>
          {#if message.attachment_count>0}<button class="secondary" onclick={()=>loadAttachments(message)}>{attachments[message.id]?'Attachment metadata':'Show attachment metadata'} ({message.attachment_count})</button>{/if}
          {#if attachments[message.id]}<ul class="attachments">{#each attachments[message.id] as attachment}<li>{attachment.filename||'Unnamed file'} · {attachment.content_type||'unknown type'}{attachment.byte_size!==null?` · ${attachment.byte_size} bytes`:''}</li>{/each}</ul>{/if}
        </article>
      {/each}</div>
      {#if messageCursor}<button class="secondary" onclick={loadOlderMessages}>Load older messages</button>{/if}
    {/if}
  </section>
</div>

<style>
  .page-header{display:flex;justify-content:space-between;align-items:start;gap:var(--space);flex-wrap:wrap;margin-bottom:var(--space)}h1{font-size:clamp(2rem,1.5rem + 2vw,3.4rem);margin:.25rem 0}h2{margin-top:0}.conversation-layout{display:grid;gap:var(--space)}.catalog,.detail{min-width:0;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:var(--card-pad)}.conversation-list,.messages{display:grid;gap:.65rem}.conversation-list button{text-align:left;width:100%;min-width:0}.conversation-list button.active{border-color:var(--accent);background:var(--accent-bg)}button{padding:var(--control-pad);border:1px solid var(--border);border-radius:.7rem;background:var(--accent-bg);color:var(--text);cursor:pointer}button:disabled{opacity:.55}.row,article header,article footer{display:flex;justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap}.badge{font-size:.75rem;padding:.2rem .5rem;border-radius:999px;background:var(--surface-alt);color:var(--muted)}small,.preview,.provenance,.source-state,article footer{display:block;color:var(--muted);font-size:.82rem}.preview{margin-top:.35rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.notice,.warning{color:var(--error)}.messages article{min-width:0;padding:var(--card-pad);border:1px solid var(--border);border-radius:var(--radius);background:var(--surface-alt)}.messages article.lucy{background:var(--accent-bg)}.messages article.deleted{border-style:dashed}.messages p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:var(--reading-line)}article footer{justify-content:flex-start}.secondary{margin-top:.75rem;background:var(--surface-alt)}.attachments{overflow-wrap:anywhere;color:var(--muted)}
  @media(min-width:900px){.conversation-layout{grid-template-columns:minmax(16rem,23rem) minmax(0,1fr);align-items:start}.catalog{position:sticky;top:var(--space);max-height:calc(100dvh - 2 * var(--space));overflow:auto}}
  .row>*,article header>*,article footer>* { min-width:0; }
  @container page (max-width:52rem) { .conversation-layout{grid-template-columns:minmax(0,1fr)}.catalog{position:static;max-height:none} }
</style>
