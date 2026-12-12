import type {GridStackEngine,GridStackNode} from 'gridstack';
import type {WidgetLayout} from './types';
import {layoutOnly} from './presentation';
/** GridStack performs all collision/packing work; this adapter keeps canonical 12-column data. */
export function packGridLayout(order:readonly WidgetLayout[],Engine:typeof GridStackEngine,editableIds?:readonly string[]):WidgetLayout[]{
 const source=layoutOnly(order);if(source.length>24||new Set(source.map(w=>w.id)).size!==source.length)throw Error('Use unique cards within the board limit');
 const allowed=(id:string)=>editableIds===undefined||editableIds.includes(id);
 const engine=new Engine({column:12});engine.batchUpdate(true);
 const node=(w:WidgetLayout):GridStackNode=>({id:w.id,x:w.x,y:w.y,w:w.w,h:w.h,minW:3,maxW:12,minH:2,maxH:12,locked:!allowed(w.id)});
 for(const w of source.filter(w=>!allowed(w.id)))engine.addNode(node(w));
 for(const w of source.filter(w=>allowed(w.id)))engine.addNode({...node(w),autoPosition:true});
 engine.batchUpdate(false);
 const nodes=new Map(engine.nodes.map(n=>[n.id,n]));
 if(nodes.size!==source.length)throw Error('Card layout is incomplete');
 return source.map(w=>{const n=nodes.get(w.id);if(!n)throw Error('Card position missing');return {...w,x:n.x??0,y:n.y??0,w:n.w??w.w,h:n.h??w.h};});
}
