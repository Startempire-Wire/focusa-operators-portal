export type ReportRun = {text:string; strong:boolean};
export function reportLines(text:string):ReportRun[][] {
 return text.split(/\r?\n/).map((line,index)=>{
  // Saved plain email section labels and numbered subject/description rows.
  const heading=(index===0 || (/^\p{Extended_Pictographic}/u.test(line)&&line.length<90&&!/[.!?]$/.test(line)));
  if(heading)return [{text:line,strong:true}];
  const lead=/^(\d+[.)]\s+.{1,140}?)(\s+[—–]\s+)/u.exec(line);
  if(lead)return [{text:lead[1],strong:true},{text:line.slice(lead[1].length),strong:false}];
  // Explicit emphasis only; unmatched markers remain visible as source text.
  const runs:ReportRun[]=[];let cursor=0;
  for(const m of line.matchAll(/\*\*([^*\n]+)\*\*/g)){
   if(m.index!>cursor)runs.push({text:line.slice(cursor,m.index),strong:false});
   runs.push({text:m[1],strong:true});cursor=m.index!+m[0].length;
  }
  if(cursor<line.length||!runs.length)runs.push({text:line.slice(cursor),strong:false});
  return runs;
 });
}
