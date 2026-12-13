document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{let val=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('[data-type]').forEach(r=>r.hidden=val!=='all'&&r.dataset.type!==val);document.getElementById('bom-count').textContent=[...document.querySelectorAll('[data-type]')].filter(r=>!r.hidden).length+' modules shown';}));const search=document.getElementById('faq-search');
if(search){
 const reset=document.getElementById('faq-reset'),empty=document.getElementById('faq-empty');
 const filter=()=>{const term=search.value.toLowerCase().trim();let n=0;document.querySelectorAll('.faq-group').forEach(g=>{let visible=0;g.querySelectorAll('details').forEach(d=>{d.hidden=!!term&&!d.textContent.toLowerCase().includes(term);if(!d.hidden){visible++;n++;}});g.hidden=visible===0});document.getElementById('faq-count').textContent=n+' question'+(n===1?'':'s')+' shown';if(empty)empty.hidden=n!==0;if(reset)reset.hidden=!term;};
 search.addEventListener('input',filter);
 if(reset)reset.addEventListener('click',()=>{search.value='';filter();search.focus()});
 const openAnchor=()=>{let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}const d=document.getElementById(id);if(d&&d.tagName==='DETAILS'){search.value='';filter();d.open=true;d.scrollIntoView({block:'start'})}};
 window.addEventListener('hashchange',openAnchor);openAnchor();
}

/* Optional production binding: set data-availability-url to the reviewed same-origin
   aggregate proxy. A blank URL is deliberately disconnected in this review. */
document.querySelectorAll('[data-ltd-counter]').forEach(card=>{
 const url=card.dataset.availabilityUrl;
 if(!url)return;
 const els={available:card.querySelector('[data-ltd-available]'),sold:card.querySelector('[data-ltd-sold]'),held:card.querySelector('[data-ltd-held]'),status:card.querySelector('[data-ltd-status]'),fresh:card.querySelector('[data-ltd-freshness]'),units:[...card.querySelectorAll('[data-ltd-track] span')]};
 const say=s=>{if(els.status.textContent!==s)els.status.textContent=s};
 const unknown=()=>{els.available.textContent='—';els.sold.textContent='—';els.held.textContent='—';els.units.forEach(u=>delete u.dataset.unit);say('Availability is being confirmed.');els.fresh.textContent='Current inventory could not be verified.'};
 let endpoint;try{endpoint=new URL(url,location.origin);if(endpoint.origin!==location.origin)throw Error('origin')}catch{unknown();return}
 let busy=false;
 const refresh=async()=>{if(busy||document.hidden)return;busy=true;try{
  const r=await fetch(endpoint,{credentials:'omit',cache:'no-store',headers:{Accept:'application/json'}});
  if(!r.ok)throw Error('response');
  const x=await r.json(),t=Date.parse(x.as_of),age=Date.now()-t;
  const counts=[x.sold,x.committed,x.reserved,x.available];
  if(x.cap!==50||!counts.every(n=>Number.isInteger(n)&&n>=0&&n<=50)||counts.reduce((a,b)=>a+b,0)!==50||!Number.isFinite(t)||age>300000||age< -60000||!['available','sold_out','unavailable'].includes(x.status)||x.status==='unavailable'||(x.status==='available'&&x.available===0)||(x.status==='sold_out'&&(x.available!==0||x.reserved!==0)))throw Error('inventory');
  const held=x.committed+x.reserved;
  els.available.textContent=String(x.available);els.sold.textContent=String(x.sold);els.held.textContent=String(held);
  els.units.forEach((u,i)=>u.dataset.unit=i<x.sold?'sold':i<x.sold+held?'held':'available');
  say(x.status==='sold_out'?'Founding lifetime edition sold out.':x.available+' of 50 lifetime licenses currently available.');
  els.fresh.textContent='Last verified '+new Date(t).toLocaleString();
 }catch{unknown()}finally{busy=false}};
 refresh();setInterval(refresh,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
});
