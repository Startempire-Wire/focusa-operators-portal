const rgb=(hex:string)=>{if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Invalid color');return hex.slice(1).match(/../g)!.map(n=>parseInt(n,16));};
const luminance=(v:number[])=>v.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0);
export const contrast=(a:string,b:string)=>{const [x,y]=[luminance(rgb(a)),luminance(rgb(b))].sort((x,y)=>y-x);return(x+.05)/(y+.05);};
const hex=(v:number[])=>'#'+v.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
export function readableBrand(base:string,surface:string){
 const original=rgb(base),background=rgb(surface),toward=luminance(background)>.4?0:255;let accent=base;const target=toward===255?7:4.8;
 for(let step=0;contrast(accent,surface)<target&&step<=100;step++)accent=hex(original.map(n=>n+(toward-n)*step/100));
 const onAccent=contrast(accent,'#000000')>=contrast(accent,'#ffffff')?'#000000':'#ffffff';
 return {accent,onAccent,focus:accent,background:hex(background.map((n,i)=>n*.88+rgb(accent)[i]*.12))};
}
