/* WizzSv First Beat — authored musical phrases on the original 90.12 s track.
   Audio onset analysis: 130 BPM, beat phase ~0.318 s, subdivisions of 0.23077 s.
   Each tuple explicitly defines time, lane(s), hold seconds, and optional rush. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBFirstBeatRoute=api;})(globalThis,()=>{
const bpm=130, beat=60/bpm;
const stages=[
 {name:"Primeros pasos",from:0,to:15.12,lead:2.1,window:[.075,.135,.24],goal:"Pulsa las cuatro direcciones a tiempo."},
 {name:"Fácil",from:15.12,to:33.2,lead:1.95,window:[.07,.125,.21],goal:"Sigue el pulso y reconoce los cambios de ritmo."},
 {name:"Difícil",from:33.2,to:55.1,lead:1.7,window:[.06,.105,.18],goal:"Mantén las notas largas y toca los acordes."},
 {name:"Experto",from:55.1,to:90.12,lead:1.35,window:[.05,.09,.15],goal:"Combina las mecánicas y supera las ráfagas."}
];
// 0=izquierda, 1=arriba, 2=abajo, 3=derecha. Pairs and rests are intentional.
const phrases=[
 [
  [6.32,0],[7.24,0],[8.16,3],[9.08,3],[10,1],[10.93,1],[11.85,2],[12.78,2],[13.7,0],[14.62,3]
 ],
 [
  [16.47,0],[17.39,3],[18.31,1],[19.24,2],
  [20.16,0],[20.63,3],[21.08,0],[22.01,3],
  [22.94,1],[23.86,2],[24.78,1],[25.24,2],[25.70,3],
  [26.63,0],[27.55,3],[28.47,1],[28.93,2],[29.39,3],
  [30.31,0],[30.78,1],[31.24,2],[31.70,3],[32.16,0]
 ],
 [
  // Long notes are introduced alone, then short sequences; chords are later.
  [34.48,0],[35.39,1,.92],[37.24,3],[37.70,0],[38.62,2,.92],
  [40.01,0],[40.47,3],[41.39,0,.92],[42.78,2],[43.24,1],[43.71,3],
  [44.63,[0,3]],[45.55,1],[46.47,[1,2]],[47.85,0],[48.32,3],
  [48.78,[0,3]],[49.70,2,.46],[50.62,1],[51.09,2],[51.55,[0,3]],
  [52.47,1],[52.93,2],[53.85,[1,2]]
 ],
 [
  // Begin at a manageable beat; burst patterns and late-spawn notes come later.
  [56.16,0],[56.62,3],[57.09,1],[57.55,2],[58.01,0],[58.47,3],[58.93,[1,2]],
  [60.32,0],[60.78,1],[61.24,2],[61.70,3],[62.16,2],[62.63,1],[63.09,[0,3]],
  [64.01,0],[64.24,1],[64.47,2],[64.70,3],[65.39,0,.46],
  [66.78,3],[67.24,2],[67.70,1],[68.16,[0,3]],[69.09,1],[69.55,2],
  [70.01,0],[70.24,3],[70.47,1],[70.93,2,0,true],[71.39,0],[71.86,[0,3]],
  [72.78,1],[73.01,2],[73.24,3],[73.47,0],[73.70,1,0,true],[74.63,3],
  [75.09,2],[75.55,0,0,true],[75.78,3],[76.01,1],[76.47,[1,2]],
  [77.39,0],[77.63,1],[77.86,2],[78.09,3],[78.32,0],[78.78,3,0,true],
  [79.24,[0,3]],[79.70,1],[79.93,2],[80.16,3],[80.40,0],[80.63,2,0,true],
  [81.55,1,.92],[82.93,3],[83.39,0],[83.86,2],[84.32,1],
  [84.78,[0,3]],[85.24,1],[85.70,2],[86.16,3],[86.63,0],[87.09,1],[87.55,2],[88.01,[0,3]]
 ]
];
// Enrichment on the source song's beat grid; first ten notes teach the receptor.
// New accents only appear near existing authored phrases, never in long silent gaps.
for (const [index,maximum] of [[1,9],[2,12],[3,20]]) {
 const from=stages[index].from+0.5, until=stages[index].to-1, phase=.318, halfBeat=beat/2;
 let made=0;
 for(let tick=Math.ceil((from-phase)/halfBeat); phase+tick*halfBeat<until&&made<maximum;tick++) {
  const t=Math.round((phase+tick*halfBeat)*1000)/1000;
  const current=phrases[index],nearest=current.reduce((best,n)=>Math.min(best,Math.abs(n[0]-t)),Infinity);
  if(nearest<.19||nearest>.72||current.some(n=>Number(n[2]||0)>.001&&n[0]<t&&n[0]+n[2]+.16>t))continue;
  const lane=[0,3,1,2][(tick+index)%4];
  if(current.some(n=>Math.abs(n[0]-t)<.18&&(Array.isArray(n[1])?n[1]:[n[1]]).includes(lane)))continue;
  current.push([t,lane,0,index===3&&t>=70&&made%4===0]);made++;
 }
 phrases[index].sort((a,b)=>a[0]-b[0]);
}
const notes=phrases.flatMap((rows,stage)=>rows.flatMap(([t,lanes,hold=0,rush=false])=>(Array.isArray(lanes)?lanes:[lanes]).map(lane=>({t,lane,hold,stage,rush})))).map((n,id)=>({...n,id}));
const cues=[
 {stage:0,at:5.0,lane:0,title:"Mira el receptor",body:"Pulsa cuando ambas flechas coincidan."},
 {stage:1,at:19.7,title:"Escucha el pulso",body:"Ahora alternamos dos notas más juntas."},
 {stage:2,at:34.55,lane:1,title:"Una nota larga",body:"Mantén pulsado hasta que termine la barra."},
 {stage:2,at:43.8,title:"Dos notas juntas",body:"Pulsa las dos direcciones al mismo tiempo."},
 {stage:3,at:63.0,title:"Una pequeña ráfaga",body:"Alterna los dedos; no hace falta ir por delante."},
 {stage:3,at:69.85,title:"¡Nota dorada!",body:"Aparece tarde, pero se toca en el mismo receptor."},
 {stage:3,at:84.35,title:"¡Última frase!",body:"Termina con calma, ya casi lo tenemos."}
];
function windowFor(stage=0){return stages[stage]?.window||stages[0].window;}
function grade(delta,stage=0){const a=Math.abs(delta),w=windowFor(stage);return a<=w[0]?"Perfect":a<=w[1]?"Great":a<=w[2]?"Good":null;}
function leadFor(n){return n.rush?.78:stages[n.stage].lead;}
function validate(){
 if(phrases[0].length!==10||new Set(notes.filter(n=>n.stage===0).map(n=>n.lane)).size!==4)throw Error("first ten");
 for(let i=1;i<stages.length;i++)if(stages[i-1].to!==stages[i].from)throw Error("stage boundary");
 for(const n of notes){
  if(!Number.isInteger(n.lane)||n.lane<0||n.lane>3||!Number.isFinite(n.t)||n.t<stages[n.stage].from||n.t+n.hold+.24>=stages[n.stage].to)throw Error("tutorial route bounds");
  if(n.rush&&(n.stage!==3||n.t<70))throw Error("premature rush");
  if(notes.some(m=>m.id!==n.id&&m.lane===n.lane&&m.stage===n.stage&&m.t>=n.t&&m.t<n.t+Math.max(.15,n.hold+.15)))throw Error("overlapping lane");
  if(notes.filter(m=>m.stage===n.stage&&m.t===n.t).length>2)throw Error("chord too large");
  const grid=(n.t-.318)/(beat/2);if(Math.abs(grid-Math.round(grid))*(beat/2)>.04)throw Error("off-grid note");
 }
 const hard=notes.filter(n=>n.stage===2),firstHold=hard.find(n=>n.hold),firstChord=hard.find(n=>hard.some(m=>m.id!==n.id&&m.t===n.t));
 if(!firstHold||!firstChord||firstHold.t+firstHold.hold>=firstChord.t)throw Error("teach holds before chords");
 return true;
}
return {bpm,beat,stages,notes,cues,grade,windowFor,leadFor,validate};
});
