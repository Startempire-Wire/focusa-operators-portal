export type CalendarView='grid'|'list';
export const calendarDisplay=$state<{scope:string;defaultView:CalendarView;firstView:CalendarView;saved:boolean}>({scope:'',defaultView:'grid',firstView:'grid',saved:true});
const valid=(v:unknown):v is CalendarView=>v==='grid'||v==='list';
const key=()=>`portal:calendar-display:v1:${calendarDisplay.scope}`;
export function bindCalendarDisplay(scope:string){
 if(!scope||scope.length>200)throw Error('Calendar display scope unavailable');
 if(calendarDisplay.scope===scope)return;
 calendarDisplay.scope=scope;restoreCalendarDisplay();
}
function restoreCalendarDisplay(){
 calendarDisplay.defaultView='grid';calendarDisplay.firstView='grid';calendarDisplay.saved=true;
 try{const raw=localStorage.getItem(key());if(!raw)return;const value=JSON.parse(raw);if(value.schema===1&&valid(value.defaultView)&&valid(value.firstView)){calendarDisplay.defaultView=value.defaultView;calendarDisplay.firstView=value.firstView;}}catch{calendarDisplay.saved=false;}
}
export function saveCalendarDisplay(change:{defaultView?:CalendarView;firstView?:CalendarView}){
 if(!calendarDisplay.scope)throw Error('Calendar display scope unavailable');
 if(change.defaultView!==undefined&&!valid(change.defaultView)||change.firstView!==undefined&&!valid(change.firstView))throw Error('Invalid calendar display choice');
 if(change.defaultView)calendarDisplay.defaultView=change.defaultView;if(change.firstView)calendarDisplay.firstView=change.firstView;
 const value=JSON.stringify({schema:1,defaultView:calendarDisplay.defaultView,firstView:calendarDisplay.firstView});
 try{localStorage.setItem(key(),value);calendarDisplay.saved=localStorage.getItem(key())===value;}catch{calendarDisplay.saved=false;}
 return calendarDisplay.saved;
}
export function listenCalendarDisplay(){
 const restore=(event:StorageEvent)=>{if(calendarDisplay.scope&&(event.key===null||event.key===key()))restoreCalendarDisplay();};
 window.addEventListener('storage',restore);return()=>window.removeEventListener('storage',restore);
}
