/* Level Studio 2: difficulty membership is explicit, not a global toggle. */
(function(root){'use strict';
const C=root.CBChart,D=C.diffs,types=['note','rest','hud','team'],copy=C.clone;
const round=C.round;
// Stable direction order for simultaneous notes, preserving legacy chronological routes.
const noteOrder=(a,b)=>a.t-b.t||C.dirs.indexOf(a.d)-C.dirs.indexOf(b.d);
function key(type,v){return type+'|'+JSON.stringify(type==='note'?[v.t,v.d,v.hold]:type==='team'?[v.start,v.end,v.mode,v.slot??null]:[v.start,v.end]);}
function blank(title='Nueva canción',artist='Artista',duration=180,bpm=120){return {title,artist,duration,bpm,introEnd:0,outroStart:duration,excluded:[],phrases:[[0,duration]],notes:[],charts:{easy:[],normal:[],hard:[]},timing:Object.fromEntries(D.map(d=>[d,{introEnd:0,outroStart:duration,excluded:[],phrases:[[0,duration]],cinematicRests:[]}])),teamSections:Object.fromEntries(D.map(d=>[d,[]]))};}
function importChart(chart,id='nuevo-nivel',path='assets/levels/'+id+'/'){
 if(!chart||!chart.charts||!D.every(d=>Array.isArray(chart.charts[d])))throw Error('El nivel no contiene las tres rutas.');
 const base=copy(chart);C.ensureTiming(base);
 const p={format:'rpb-level-studio-2',id,path,base,items:[],nextId:1,bounds:Object.fromEntries(D.map(d=>[d,{start:C.startFor(base,d),end:C.endFor(base,d)}]))};
 const groups=new Map();
 function add(type,v,d){const k=key(type,v);let i=groups.get(k);if(!i){i={id:p.nextId++,type,...v,diffs:[]};groups.set(k,i);p.items.push(i);}if(!i.diffs.includes(d))i.diffs.push(d);}
 for(const d of D){
  for(const n of base.charts[d])add('note',{t:n.t,d:n.d,hold:n.hold||0},d);
  // Boundary exclusions are derived from playable bounds, never copied as editable rests.
  for(const [a,b] of C.excludedFor(base,d))if(b>p.bounds[d].start&&a<p.bounds[d].end)add('rest',{start:Math.max(a,p.bounds[d].start),end:Math.min(b,p.bounds[d].end)},d);
  for(const [a,b] of C.cinematicFor(base,d))add('hud',{start:a,end:b},d);
  for(const s of C.teamSectionsFor(base,d))add('team',{start:s.start,end:s.end,mode:s.mode,...(s.mode==='relay'?{slot:s.slot}:{})},d);
 }
 return p;
}
function scope(ds){if(!Array.isArray(ds)||!ds.length||ds.some(d=>!D.includes(d)))throw Error('Selecciona al menos una dificultad.');return D.filter(d=>ds.includes(d));}
function upsert(p,item){const x=copy(item);if(!types.includes(x.type))throw Error('Pista inválida');x.diffs=scope(x.diffs);if(x.type==='note'){if(!C.dirs.includes(x.d)||!Number.isFinite(x.t)||x.t<0||!Number.isFinite(x.hold)||x.hold<0)throw Error('Nota inválida');x.t=round(x.t);x.hold=round(x.hold);}else{if(!Number.isFinite(x.start)||!Number.isFinite(x.end)||x.start<0||x.end<=x.start||round(x.end)<=round(x.start))throw Error('Intervalo inválido');x.start=round(x.start);x.end=round(x.end);if(x.type==='team'&&(!['auto','relay','duo','trio','all'].includes(x.mode)||x.mode==='relay'&&(!Number.isInteger(x.slot)||x.slot<1||x.slot>5)))throw Error('Modo de equipo inválido');}
 if(x.id==null){x.id=p.nextId++;p.items.push(x);}else{const i=p.items.findIndex(a=>a.id===x.id);if(i<0)throw Error('Elemento no encontrado');p.items[i]=x;}return x.id;
}
function split(p,id,d){const x=p.items.find(a=>a.id===id);if(!x||!x.diffs.includes(d)||x.diffs.length<2)throw Error('Selecciona un elemento compartido.');x.diffs=x.diffs.filter(a=>a!==d);const detached=copy(x);delete detached.id;detached.diffs=[d];return upsert(p,detached);}
function remove(p,id){p.items=p.items.filter(a=>a.id!==id);}
function cloneDifficulty(p,from,to,kinds){if(from===to||!D.includes(from)||!D.includes(to))throw Error('Selecciona dificultades distintas.');for(const i of p.items)if(kinds.includes(i.type)){i.diffs=i.diffs.filter(d=>d!==to);if(i.diffs.includes(from))i.diffs=scope([...i.diffs,to]);}p.items=p.items.filter(i=>i.diffs.length);if(kinds.includes('bounds'))p.bounds[to]=copy(p.bounds[from]);}
function build(p){
 const c=copy(p.base);C.ensureTiming(c);c.charts={};c.teamSections={};
 for(const d of D){
  const b=p.bounds[d],items=p.items.filter(i=>i.diffs.includes(d)),notes=items.filter(i=>i.type==='note').map(i=>({t:i.t,d:i.d,hold:i.hold})).sort(noteOrder);
  const rests=C.merge([...items.filter(i=>i.type==='rest').map(i=>[i.start,i.end]),[0,b.start],[b.end,c.duration]]).map(s=>s.map(round));
  const hud=items.filter(i=>i.type==='hud').map(i=>[i.start,i.end]).sort((a,b)=>a[0]-b[0]);
  const old=c.timing[d],oldRests=C.merge(old.excluded||[]).map(s=>s.map(round));
  const same=old.introEnd===b.start&&old.outroStart===b.end&&JSON.stringify(oldRests)===JSON.stringify(rests);
  c.timing[d]={...old,introEnd:b.start,outroStart:b.end,excluded:rests,cinematicRests:hud};
  c.timing[d].phrases=same?copy(old.phrases):C.phrases(c,d);
  c.charts[d]=notes;c.teamSections[d]=items.filter(i=>i.type==='team').map(i=>({start:i.start,end:i.end,mode:i.mode,...(i.mode==='relay'?{slot:i.slot}:{})})).sort((a,b)=>a.start-b.start);
 }
 c.introEnd=c.timing.normal.introEnd;c.outroStart=c.timing.normal.outroStart;c.excluded=copy(c.timing.normal.excluded);c.phrases=copy(c.timing.normal.phrases);c.notes=copy(c.charts.normal);return c;
}
function validate(p){const extra=[];if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id))extra.push({msg:'ID inválido: usa minúsculas, números y guiones.'});if(!/^assets\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/$/.test(p.path))extra.push({msg:'Ruta de recursos inválida.'});for(const i of p.items){if(!i.diffs.length)extra.push({msg:'Elemento sin dificultad'});if(i.type!=='note'&&i.end>p.base.duration)extra.push({msg:'Intervalo fuera de la canción',t:i.start});}
 const c=build(p),v=C.validate(c,true);return {chart:c,errors:[...extra,...v.errors],warnings:v.warnings};}
function exportChart(p){const v=validate(p);if(v.errors.length)throw Error(v.errors[0].msg);const c=C.compile(v.chart);const check=C.validate(c,true);if(check.errors.length)throw Error(check.errors[0].msg);return c;}
function openJSON(value,id,path){if(value?.format==='rpb-level-studio-2'){if(!Array.isArray(value.items)||!value.base||!value.bounds||!Number.isInteger(value.nextId))throw Error('Proyecto inválido');return copy(value);}if(value?.chart)return importChart(C.withAlphaChords(value),value.id||id,value.path||path);return importChart(value,id,path);}
root.RPBStudio={D,types,blank,importChart,openJSON,upsert,split,remove,cloneDifficulty,build,validate,exportChart};
})(globalThis);