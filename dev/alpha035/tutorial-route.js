/* Authored tutorial route: timestamps derived from onset analysis of the supplied 90.12 s recording. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBFirstBeatRoute=api;})(globalThis,()=>{
const lanes=[0,1,2,3],pattern=[0,3,1,2,0,2,3,1];
const stages=[
 {name:"Primeros pasos",from:0,to:15.12,times:[6.32,7.24,8.16,9.08,10,10.93,11.85,12.78,13.7,14.62]},
 {name:"Fácil",from:15.12,to:33.2,times:[16.47,17.39,18.31,19.23,20.16,21.08,22.01,22.93,23.85,24.78,25.69,26.63,27.55,28.47,29.39,30.31,31.24,32.16]},
 {name:"Difícil",from:33.2,to:55.1,times:[34.47,34.93,35.39,36.54,37.24,37.7,38.16,38.62,39.08,39.54,40,40.46,41.39,41.86,42.31,42.77,43.24,43.7,44.16,44.63,45.55,46.01,46.47,46.93,47.85,48.32,48.78,49.24,49.7,50.16,50.62,51.09,51.55,52.47,52.93,53.39,53.85]},
 {name:"Experto",from:55.1,to:90.12,times:[56.16,56.39,56.62,57.09,57.55,58,58.24,58.47,58.93,59.37,60.31,60.78,61.01,61.47,61.7,61.94,62.39,62.86,63.32,63.54,63.78,64.25,64.71,65.17,65.39,65.84,66.55,67.23,67.7,68.16,68.4,68.62,69.08,69.54,70.01,70.24,70.47,70.93,71.39,71.85,72.09,72.31,72.77,73.24,73.47,73.7,74.16,74.62,75.08,75.55,75.78,76.01,76.47,76.93,77.16,77.39,77.85,78.31,78.55,78.78,79.24,79.7,79.93,80.39,80.86,81.55,82,82.47,82.71,82.93,83.39,83.85,84.31,84.78,85.02,85.24,85.7,86.16,86.63,86.85]}
];
const notes=stages.flatMap((s,stage)=>s.times.flatMap((t,i)=>{
 let lane=pattern[i%pattern.length];const hold=stage===2&&[3,12,20,24].includes(i)?.46:stage===3&&[10,27,47,65].includes(i)?.46:0;
 const primary={t,lane,hold,stage,rush:stage===3&&i%8===5};
 return stage>=2&&i%9===5?[primary,{t,lane:(lane+2)%4,hold:0,stage,rush:primary.rush}]:[primary];
})).map((n,id)=>({...n,id}));
function grade(delta){const a=Math.abs(delta);return a<=.075?"Perfect":a<=.135?"Great":a<=.24?"Good":null;}
function validate(){if(stages[0].times.length!==10)throw Error("first ten");for(const n of notes){if(!lanes.includes(n.lane)||n.t<stages[n.stage].from||n.t+n.hold+.24>=stages[n.stage].to)throw Error("tutorial route bounds");if(n.hold&&notes.some(m=>m.id!==n.id&&m.lane===n.lane&&m.t>n.t&&m.t<n.t+n.hold+.15))throw Error("overlapping hold");}return true;}
return {stages,notes,grade,validate};
});
