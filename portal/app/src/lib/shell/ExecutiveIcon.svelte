<script lang="ts">
 import {CalendarDays,CalendarCheck,FileText,MessageSquare,BriefcaseBusiness,BookOpen,CirclePlus,History,Activity,Settings,Search,Plus,Send,Sparkles,Check,Clock,ChevronRight,CreditCard} from '@lucide/svelte';
 export type IconName='calendar'|'today'|'briefings'|'chat'|'work'|'knowledge'|'decision'|'history'|'activity'|'settings'|'search'|'plus'|'send'|'sparkle'|'check'|'clock'|'chevron'|'money';
 let {name,size=20,label}:{name:IconName;size?:number;label?:string}=$props();
 const icons={calendar:CalendarDays,today:CalendarCheck,briefings:FileText,chat:MessageSquare,work:BriefcaseBusiness,knowledge:BookOpen,decision:CirclePlus,history:History,activity:Activity,settings:Settings,search:Search,plus:Plus,send:Send,sparkle:Sparkles,check:Check,clock:Clock,chevron:ChevronRight,money:CreditCard};
 const Icon=$derived(icons[name]);
</script>
<Icon {size} strokeWidth={1.8} role={label?'img':undefined} aria-label={label} aria-hidden={label?undefined:true}/>
