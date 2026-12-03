/* First Beat Masterclass — authored phrases, 130 BPM, onset phase 0.318 s.
   Beat numbers are zero-based. Half beats are intentional eighth notes.
   Every lane, hold and chord is explicitly authored; no modulo-generated patterns. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBFirstBeatRoute=api;})(globalThis,()=>{
const BPM=130,phase=.318,beat=60/BPM;
const stages=[
 {name:"Primeros pasos",from:0,to:15.12,lead:2.35,goal:"Pulsa una flecha cada vez",target:.7},
 {name:"Fácil",from:15.12,to:33.2,lead:2.05,goal:"Alterna manos y sigue el pulso",target:.75},
 {name:"Difícil",from:33.2,to:55.1,lead:1.75,goal:"Domina sostenidas y acordes",target:.7},
 {name:"Experto",from:55.1,to:90.12,lead:1.35,goal:"Combina las mecánicas",target:.65}
];
// [beat, lane or two lanes, hold length in beats, rush flag].
const phrases=[
 {stage:0,skill:"tap",events:[[13,0],[15,1],[17,2],[19,3],[21,0],[23,3],[25,1],[27,2],[29,0],[31,3]]},
 {stage:1,skill:"pulse",events:[[35,0],[37,3],[39,1],[41,2],[43,0],[45,3]]},
 {stage:1,skill:"alternation",events:[[47,0],[48,3],[49,0],[51,3],[53,1],[54,2],[55,1],[57,2]]},
 {stage:1,skill:"phrase",events:[[59,0],[60,1],[61,2],[63,3],[65,3],[66,2],[67,1],[69,0]]},
 {stage:2,skill:"hold",events:[[74,0,2],[77,3],[79,2,2],[82,1],[84,3,2],[87,0]]},
 {stage:2,skill:"chord",events:[[89,[0,3]],[91,1],[93,[1,2]],[95,3],[97,[0,2]],[99,1]]},
 {stage:2,skill:"mixed",events:[[101,0,2],[102,3],[104,1],[105,2],[106,[0,3]],[108,2,2],[109,1],[111,[1,3]],[113,0],[114,2],[115,1],[116,3]]},
 {stage:3,skill:"eighths",events:[[121,0],[122,3],[123,1],[124,2],[125,0],[125.5,3],[126,1],[126.5,2],[127,[0,3]],[129,1],[130,2],[130.5,0],[131,3],[132,1],[133,2],[134,[0,3]]]},
 {stage:3,skill:"hold-mix",events:[[137,1,2],[138,3],[140,0],[140.5,2],[141,3],[142,[0,2]],[144,3,2],[145,1],[147,0],[147.5,2],[148,1],[149,[0,3]]]},
 {stage:3,skill:"rush",events:[[152,0],[153,3],[154,1],[155,2,0,true],[156,0],[156.5,3],[157,1],[158,2,0,true],[159,[0,3]],[161,1],[162,2],[163,3,0,true],[164,0]]},
 {stage:3,skill:"finale",events:[[167,0],[167.5,3],[168,1],[168.5,2],[169,[0,3]],[171,2,2],[172,0],[174,1],[174.5,3],[175,2],[176,[0,3]],[178,1],[179,2,0,true],[180,0],[180.5,3],[181,1],[181.5,2],[182,[0,3]],[184,1,2],[185,3],[187,0],[188,[1,2]]]}
];
const round=x=>Math.round(x*1000)/1000;
const notes=phrases.flatMap((p,phrase)=>p.events.flatMap(([b,lanes,hold=0,rush=false])=>(Array.isArray(lanes)?lanes:[lanes]).map(lane=>({t:round(phase+b*beat),lane,hold:round(hold*beat),stage:p.stage,rush,phrase,skill:p.skill})))).sort((a,b)=>a.t-b.t||a.lane-b.lane).map((n,id)=>({...n,id}));
const cues=phrases.filter(p=>["hold","chord","eighths","rush","finale"].includes(p.skill)).map(p=>({stage:p.stage,at:round(phase+p.events[0][0]*beat-1.1),skill:p.skill}));
function grade(delta){const a=Math.abs(delta);return a<=.075?"Perfect":a<=.135?"Great":a<=.24?"Good":null;}
function stats(items){const played=items.filter(n=>n.status==="hit"||n.status==="miss"),hits=played.filter(n=>n.status==="hit").length;return {total:items.length,played:played.length,hits,misses:played.length-hits,accuracy:items.length?hits/items.length:0};}
function validate(){
 if(notes.filter(n=>n.stage===0).length!==10)throw Error("first ten");
 for(let i=0;i<stages.length;i++){const st=stages[i];if(i&&st.from!==stages[i-1].to)throw Error("stage continuity");if(!notes.some(n=>n.stage===i))throw Error("empty stage");}
 for(const n of notes){
  if(![0,1,2,3].includes(n.lane)||n.t<stages[n.stage].from+.65||n.t+n.hold+.24>=stages[n.stage].to)throw Error("tutorial route bounds "+n.id);
  const peers=notes.filter(m=>m.t===n.t);
  if(peers.length>2||new Set(peers.map(m=>m.lane)).size!==peers.length)throw Error("chord lanes");
  if(notes.some(m=>m.id!==n.id&&m.lane===n.lane&&m.t>n.t&&m.t<n.t+n.hold+(n.hold?.15:.2)))throw Error("overlapping notes "+n.id);
  if(n.stage<2&&(n.hold||peers.length>1)||n.stage<3&&n.rush)throw Error("early advanced mechanic");
 }
 return true;
}
return {BPM,phase,stages,phrases,notes,cues,grade,stats,validate};
});
