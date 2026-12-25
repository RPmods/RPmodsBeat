/* Pure local-first score ledger. No network, timers or Firebase dependency. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBSparkCore=api;})(typeof globalThis!=="undefined"?globalThis:this,()=>{
"use strict";
const GRADES={perfect:"p",great:"g",good:"o",miss:"m"},DECODE={p:"perfect",g:"great",o:"good",m:"miss"},WEIGHTS={perfect:1,great:.8,good:.5,miss:0};
const MAX_NOTES=2048;
function createLedger(route,initial=""){
 if(!Array.isArray(route)||route.length>MAX_NOTES||!validTrace(initial,route))throw Error("Ruta o registro inválido");
 const trace=Array.from(initial.padEnd(route.length,"-"));let dirty=false,cached=null;
 return {record(index,grade){if(!Number.isInteger(index)||index<0||index>=route.length||!Object.hasOwn(GRADES,grade)||trace[index]!=="-")return false;trace[index]=GRADES[grade];cached=null;dirty=true;return true;},
  snapshot(){return cached??=trace.join("").replace(/-+$/,"");},get dirty(){return dirty;},ack(snapshot){if(snapshot===this.snapshot())dirty=false;},route};
}
function validTrace(trace,route){return typeof trace==="string"&&trace.length<=route.length&&trace.length<=MAX_NOTES&&/^[-pgom]*$/.test(trace);}
function extendsTrace(previous,next){if(typeof previous!=="string"||typeof next!=="string"||next.length<previous.length)return false;return [...previous].every((c,i)=>c==="-"||c===next[i]);}
// Server-observed grades win conflicts; local-only grades are recovered without rewriting them.
function recoverTrace(remote,local,route,elapsedMs){
 if(!validTrace(remote,route))throw Error("Registro remoto inválido");
 if(!checkPlausible(local,route,elapsedMs))return remote;
 const out=Array.from(remote.padEnd(Math.max(remote.length,local.length),"-"));
 for(let i=0;i<local.length;i++)if(out[i]==="-"&&local[i]!=="-")out[i]=local[i];
 return out.join("").replace(/-+$/,"");
}
function summarize(trace,route){
 if(!validTrace(trace,route))throw Error("Registro incompatible");
 let hits=0,judged=0,value=0,lastAction=null;const events=[];
 for(let i=0;i<trace.length;i++){const g=DECODE[trace[i]];if(!g)continue;const n=route[i];judged++;if(g!=="miss")hits++;value+=WEIGHTS[g];events.push({t:n.t,teamIndex:n.teamIndex,g});lastAction={note:i,direction:n.d,grade:g,t:n.t+(n.hold||0)};}
 return {hits,judged,notes:route.length,points:Math.round(13000*value/Math.max(1,route.length)),lastAction,events};
}
// A room-wide lane permutation preserves note IDs, chords, holds and relay allocation.
function roomLanes(notes,id){
 const lanes=['left','up','down','right'],mapped=[...lanes];let seed=2166136261;
 for(const ch of String(id))seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 for(let i=3;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[mapped[i],mapped[j]]=[mapped[j],mapped[i]];}
 if(mapped.every((d,i)=>d===lanes[i]))mapped.push(mapped.shift());
 return notes.map(n=>({...n,d:mapped[lanes.indexOf(n.d)]||n.d}));
}
function buildRoom(chart,config,id,Team){
 const source=chart.charts[config.difficulty],size=config.size,sections=chart.teamSections?.[config.difficulty]||[];
 const base=Array.isArray(source)&&config.difficulty==='hard'?roomLanes(source,id):source;
 if(!Array.isArray(base)||!Number.isInteger(size)||size<1||size>5)throw Error("Configuración inválida");
 const plan=size>=3&&!config.free?Team.plan(base,size,sections,id):null;
 const routes=config.free?Array(size).fill(base):size===1?[base]:size===2?Team.splitRoutes(base,2):plan.routes;
 return {base,plan,routes,size,Team};
}
function calculate(room,traces,startAt){
 const teamPerformance={cherry:[],nova:[]},members=[];
 for(let side=0;side<2;side++)for(let idx=0;idx<room.size;idx++){
  const trace=traces[side*room.size+idx]||"",route=room.routes[idx],{events,...summary}=summarize(trace,route);
  if(summary.lastAction){summary.lastAction={...summary.lastAction,at:startAt+Math.round(summary.lastAction.t*1000)};}
  members.push({side,idx,stats:{events}});teamPerformance[side?"nova":"cherry"].push(summary);
 }
 const scores=room.plan?room.Team.totals(room.plan,members,WEIGHTS):[0,1].map(side=>{const value=members.filter(m=>m.side===side).reduce((a,m)=>a+m.stats.events.reduce((n,e)=>n+WEIGHTS[e.g],0),0),base=Math.round(13000*value/Math.max(1,room.base.length));return {base,bonus:0,total:base};});
 const teamScores={cherry:scores[0],nova:scores[1]};
 return {teamPerformance,teamScores};
}
function checkPlausible(trace,route,elapsedMs){
 if(!validTrace(trace,route)||!Number.isFinite(elapsedMs))return false;
 return [...trace].every((c,i)=>c==="-"||1000*(route[i].t+(route[i].hold||0))<=elapsedMs+300);
}
// Bots occupy only vacant seats in a locked public casual room; no fake auth users or score writes.
function filledSlots(slots,size,elapsedMs,locked=false){
 const empty=Array.from({length:size*2},(_,i)=>i).filter(i=>!slots?.[i]);
 return empty.slice(0,locked?empty.length:Math.max(0,Math.floor(elapsedMs/3500)));
}
function botTrace(route,seed,slot,elapsedMs){
 let state=2166136261;for(const c of seed+":"+slot){state=Math.imul(state^c.charCodeAt(0),16777619)>>>0;}
 let out="";for(const n of route){if((n.t+(n.hold||0))*1000>elapsedMs)break;state=(Math.imul(state,1664525)+1013904223)>>>0;const p=state/4294967296;out+=p<.58?"p":p<.83?"g":p<.94?"o":"m";}return out;
}
function takeoverTrace(route,seed,slot,elapsedMs,departureMs,human=''){
 const bot=botTrace(route,seed,slot,elapsedMs),out=Array.from(bot);for(let i=0;i<out.length;i++){const end=(route[i].t+(route[i].hold||0))*1000;if(end<=departureMs)out[i]=human[i]&&human[i]!=='-'?human[i]:'m';}return out.join('');
}
// Preserve botTrace's stop-at-first-unfinished semantics even for nested holds.
function botTimeline(route,seed,slot,departureMs=null,human=""){
 const full=departureMs===null?botTrace(route,seed,slot,Infinity):takeoverTrace(route,seed,slot,Infinity,departureMs,human);
 let last=0;
 const gates=route.map(n=>last=Math.max(last,(n.t+(n.hold||0))*1000));
 return elapsed=>{
  let lo=0,hi=gates.length;
  while(lo<hi){
   const mid=(lo+hi)>>>1;
   if(gates[mid]<=elapsed)lo=mid+1;else hi=mid;
  }
  return full.slice(0,lo);
 };
}
// Per-room, one-entry cache. A corrected receipt of equal length must invalidate it.
function scoreReader(room){
 let last=null,result,start;
 return (traces,startAt)=>{
  if(last&&start===startAt&&last.every((value,slot)=>value===(traces[slot]||"")))return result;
  result=calculate(room,traces,startAt);
  last=Array.from({length:2*room.size},(_,i)=>traces[i]||"");
  start=startAt;
  return result;
 };
}
return {botTimeline,scoreReader,takeoverTrace,roomLanes,createLedger,validTrace,extendsTrace,recoverTrace,summarize,buildRoom,calculate,checkPlausible,filledSlots,botTrace,MAX_NOTES};
});
