/* Read-only match summary. Holds can be judged after taps with a later chart time. */
(function(root){
 'use strict';
 const bins=48;
 function timeline(members,weights,end){
  const graph=Array.from({length:2},()=>Array.from({length:bins},()=>({sum:0,n:0})));
  const players=new Map();
  for(const member of members){
   const hits=member.stats.events.slice().sort((a,b)=>a.t-b.t);
   for(const hit of hits){
    const k=Math.max(0,Math.min(bins-1,Math.floor(hit.t/end*bins)));
    const cell=graph[member.side][k];
    cell.sum+=weights[hit.g];cell.n++;
   }
   let first=0,count=0,value=0,combo=0,max=0,rolling=0;
   const counts={perfect:0,great:0,good:0,miss:0};
   // The recap clock advances monotonically. Each hit enters and leaves the window once.
   players.set(member,(time,span=9)=>{
    while(count<hits.length&&hits[count].t<=time){
     const {g}=hits[count++];
     counts[g]++;value+=weights[g];rolling+=weights[g];
     combo=g==='miss'?0:combo+1;max=Math.max(max,combo);
    }
    while(first<count&&hits[first].t<=time-span)rolling-=weights[hits[first++].g];
    return {count,value,max,counts,recent:count-first,quality:count===first?0:rolling/(count-first),last:hits[count-1]?.g};
   });
  }
  return {graph,bins,players};
 }
 function progress(solo,team,short){
  return short?2500:solo?3600:team?4600:4000;
 }
 const api={timeline,progress};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RPBFinale=api;
})(typeof window==='object'?window:globalThis);
