/* Wizz's First Beat: local-only teaching event. Audio is the sole timing clock. */
(()=>{
"use strict";
const $=id=>document.getElementById(id), key="rpb.firstBeat.offer.v1",dirs=["left","up","down","right"],arrows=["←","↑","↓","→"];
const classic={left:"ArrowLeft",down:"ArrowDown",up:"ArrowUp",right:"ArrowRight"},advanced={left:"a",down:"s",up:"w",right:"d"};
const validKey=k=>/^(Arrow(Left|Right|Up|Down)|[a-z0-9])$/.test(k),label=k=>({ArrowLeft:"←",ArrowDown:"↓",ArrowUp:"↑",ArrowRight:"→"}[k]||String(k).toUpperCase());
let newPlayer=false,firstOfferResolve=null,bindingEditor=null;
try{newPlayer=!localStorage.getItem(key)&&!["cherrybeat04.profile","cherrybeat03.profile","cherrybeat02.profile","cherrybeat.profile","cherrybeat04.settings","cherrybeat03.settings","cherrybeat02.settings","rpb-alpha035-dev.profile","rpb-alpha035-dev.settings"].some(k=>localStorage.getItem(k));}catch{}
const markOffer=v=>{newPlayer=false;try{localStorage.setItem(key,v)}catch{}};
let active=false,first=false,stage=0,phase="idle",raf=0,token=0,gradeTime=0,config={},route=[],held=new Map(),pressed=new Set(),ctx=null,videoReady=false,returning=false,hits=0,misses=0,judged=0,pauseAt=0;
let combo=0,bestCombo=0,lastHint=-Infinity,lastMood="idle",hintUntil=0,shownChords=new Set();const arrowMarkup=lane=>`<svg class="tut-arrow" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path transform="rotate(${[270,0,180,90][lane]} 16 16)" d="M16 3 29 16 21 16 21 28 11 28 11 16 3 16Z"/></svg>`;
let lastAudioTime=0,lastAudioAdvance=0,lastVideoSync=0,startAt=0,lastFrameTime=0,lastRenderedAudio=0;const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");const seenCues=new Set();let cueUntil=0;
const routeAPI=()=>window.RPBFirstBeatRoute;
const audio=()=>$("tutAudio"),video=()=>$("tutVideo"),root=()=>$("rpbTutorial"),cover=()=>$("tutCover");
function sound(kind="next"){if(config.effects===false)return;try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==="suspended")void ctx.resume().catch(()=>{});const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(kind==="happy"?660:kind==="hit"?540:440,t);o.frequency.exponentialRampToValueAtTime(kind==="happy"?920:kind==="hit"?720:580,t+.09);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0001,.065*(config.volume??40)/100),t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.13)}catch{}}
function button(text,fn,primary=false){const b=document.createElement("button");b.type="button";b.textContent=text;if(primary)b.className="tut-primary";b.onclick=fn;return b}
function clearCue(){for(let i=0;i<4;i++)delete $("tutLane"+i).dataset.guide;cueUntil=0;}
const expressionCache=new Map();const portraitVersions=new WeakMap();
const versioned=path=>{const meta=window.RPBMediaManifest?.[path];return path+(meta?"?rpbMedia="+meta.version:"");};
let mediaAbort=null;const mediaURLs=new Set();
function releaseMedia(){mediaAbort?.abort();mediaAbort=null;for(const url of mediaURLs)URL.revokeObjectURL(url);mediaURLs.clear();}
function mediaURL(result){if(!result?.blob)return result?.url;const url=URL.createObjectURL(result.blob);mediaURLs.add(url);return url;}
async function expressionImage(name){const path="assets/tutorial/wizz/"+name+".png";let url=versioned(path);const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),3500);try{const r=await window.RPBMediaCache?.playbackSource(path,{signal:ac.signal});if(r?.blob)url=URL.createObjectURL(r.blob);}catch{}finally{clearTimeout(timer);}return new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{if(url.startsWith("blob:")){URL.revokeObjectURL(url);url=versioned(path);im.src=url;}else resolve(null);};im.src=url;});}
function expressionFor(title,value){if(value==='miss'||/Uy|problema|No pasa nada/.test(title))return 'worried';if(/lograste|Última frase/.test(title))return 'proud';if(/combo/.test(title))return 'cheer';if(/Qué tal|cómodo|ajust/.test(title))return 'think';if(/dorada|Dos notas|Dos a la vez|desafío/.test(title))return 'surprised';if(value==='happy'||/Muy bien|Holaaa|Eso es/.test(title))return 'happy';if(/larga|Mantén|Mira|Pulsa|ritmo|Subimos/.test(title))return 'explain';return 'neutral';}
function setExpression(el,name){
 if(!el||el.dataset.expression===name)return;
 el.dataset.expression=name;
 const run=(portraitVersions.get(el)||0)+1;portraitVersions.set(el,run);
 let pending=expressionCache.get(name);
 if(!pending){
  pending=expressionImage(name);expressionCache.set(name,pending);
  pending.then(im=>{if(!im&&expressionCache.get(name)===pending)expressionCache.delete(name);});
 }
 pending.then(im=>{
  if(portraitVersions.get(el)!==run)return;
  if(!im){
   el.querySelectorAll('.tut-expression').forEach(layer=>layer.remove());
   delete el.dataset.expressionReady;delete el.dataset.expression;
   return;
  }
  const host=el.querySelector('.tut-idle-sprite')||el;
  const previous=[...host.querySelectorAll('.tut-expression')].at(-1);
  for(const earlier of host.querySelectorAll('.tut-expression'))if(earlier!==previous)earlier.remove();
  const layer=document.createElement('img');
  layer.className='tut-expression';
  layer.alt='';layer.setAttribute('aria-hidden','true');layer.src=im.src;
  host.append(layer);el.dataset.expressionReady='yes';
  if(previous&&config.effects!==false&&!reducedMotion.matches&&layer.animate){
   const transition=layer.animate([{opacity:0},{opacity:1}],{duration:140,easing:'ease-out'});
   transition.finished.then(()=>previous.remove(),()=>previous.remove());
  }else previous?.remove();
 });
}
// Keep rhythmic motion on the artwork layer, independent of outer reaction animations.
let gesture=null;
const beatSprite=()=>$("tutActorPortrait").querySelector(".tut-motion-sprite");
function resetBeat(){gesture=null;const p=beatSprite();if(p){p.style.transform="none";delete p.dataset.gesture;}}
function animateBeat(t){
 const p=beatSprite();if(!p)return;
 if(config.effects===false||reducedMotion.matches){resetBeat();return;}
 const beat=(t-.318)/routeAPI().beat,frac=beat-Math.floor(beat),bounce=Math.pow(Math.max(0,Math.cos(frac*Math.PI*2)),2),sway=Math.sin(beat*Math.PI);
 // Percentages retain the same visible amplitude at phone and desktop sizes.
 let x=sway*.65,y=-2.2*bounce,tilt=sway*1.4;
 if(gesture){
  const age=t-gesture.at;
  if(age<0||age>=.48){gesture=null;delete p.dataset.gesture;}
  else{
   const envelope=Math.sin(Math.PI*age/.48);
   const offsets=[[-5,-2,-6],[0,-9,0],[0,4,0],[5,-2,6]][gesture.lane];
   x+=offsets[0]*envelope;y+=offsets[1]*envelope;tilt+=offsets[2]*envelope;
  }
 }
 p.style.transform="translate3d("+x.toFixed(2)+"%,"+y.toFixed(2)+"%,0) rotate("+tilt.toFixed(2)+"deg)";
}
// Idle is an independent, subtle character animation, not a hit effect or beat pose.
function syncIdle(){root().dataset.idleMotion="on";}
let poseArt;
function warmPoseArt(){
 const tier=config.deviceProfile==="pc"&&devicePixelRatio>1.25?"-hd":"";
 const path=`assets/poses/ruby-encore${tier}.webp?v=3`;
 if(poseArt?.getAttribute("src")!==path){poseArt=new Image();poseArt.src=path;}
 const image=poseArt;
 image.decode().then(()=>{
  if(image!==poseArt)return;
  root().style.setProperty("--tutorial-pose-image",`url("${image.src}")`);
  root().dataset.poseArt="yes";
 },()=>{if(poseArt===image)poseArt=null;});
}
function cueGesture(lane){if(config.effects===false||reducedMotion.matches)return;gesture={lane,at:audio().currentTime};const p=beatSprite();if(p)p.dataset.gesture=dirs[lane];}
function mood(value){$("tutActor").dataset.mood=value;$("tutActorPortrait").dataset.face=value==="happy"?"happy":value==="miss"?"sad":"neutral";lastMood=value;setExpression($("tutActorPortrait"),expressionFor($("tutGuideTitle").textContent,value));}
function hint(title,body,value="idle",force=false){const now=performance.now();if(!force&&now-lastHint<2200)return;lastHint=now;hintUntil=now+2200;$("tutGuideTitle").textContent=title;$("tutGuideText").textContent=body;mood(value);const el=$("tutGuideBubble");el.classList.remove("tut-pop");void el.offsetWidth;el.classList.add("tut-pop");}
function card(title,body,actions=[],extra=null){bindingEditor?.destroy();bindingEditor=null;cover().hidden=false;root().dataset.scene="dialogue";$("tutChapter").textContent=String(stage+1).padStart(2,"0")+" / 04";$("tutDialoguePortrait").dataset.face=/Uy|problema/.test(title)?"sad":/Muy bien|lograste|Holaaa/.test(title)?"happy":"neutral";setExpression($("tutDialoguePortrait"),expressionFor(title));$("tutPhase").textContent=phase==='loading'?'Preparando escenario':routeAPI().stages[stage].name;$("tutDialogueTitle").textContent=title;$("tutDialogueText").textContent=body;const controls=$("tutControls");controls.replaceChildren();if(extra)controls.append(extra);const a=$("tutActions");a.replaceChildren(...actions.map(x=>button(...x)));controls.closest(".tut-dialogue").scrollTop=0;$("tutExit").textContent="Salir";sound("next");requestAnimationFrame(()=>a.querySelector("button")?.focus({preventScroll:true}));}
function setVolume(){audio().volume=Math.max(0,Math.min(1,Number(config.volume??40)/100));}
function apply(){window.CBGame?.tutorialPreferences?.(config);setVolume();updateLabels();}
function updateLabels(){document.querySelectorAll("#rpbTutorial .tut-key-label").forEach((e,i)=>{e.textContent=config.deviceProfile==="mobile"?arrows[i]:label(config.bindings?.[dirs[i]]||classic[dirs[i]]);$("tutLane"+i).querySelector(".tut-receptor-key").textContent=config.deviceProfile==="mobile"||config.controlMode==="classic"?"":e.textContent;});}
function readConfig(){const p=window.CBGame?.tutorialPreferences?.()||{};const binding=p.bindings||classic;return {volume:Number.isFinite(p.volume)?p.volume:40,lobbyVolume:Number.isFinite(p.lobbyVolume)?p.lobbyVolume:15,offset:Number.isFinite(p.offset)?p.offset:0,effects:p.effects!==false,deviceProfile:p.deviceProfile||"pc",video:p.video!==false,controlMode:p.controlMode||"classic",bindings:{...binding}};}
function showSettings(){
 phase="dialogue";
 const form=document.createElement("div");form.className="tut-config";
 for(const [title,key] of [["Volumen de la canción","volume"],["Volumen del lobby","lobbyVolume"]]){
  const l=document.createElement("label"),out=document.createElement("output"),i=document.createElement("input");
  i.type="range";i.min="0";i.max="100";i.value=config[key];out.textContent=title+" · "+i.value+"%";
  i.oninput=()=>{config[key]=Number(i.value);out.textContent=title+" · "+i.value+"%";setVolume();};l.append(out,i);form.append(l);
 }
 card("Escuchemos a nuestro ritmo ♡","Primero ajustamos el volumen. Aquí puedes elegir cuánto oír de la canción y del lobby. El sonido se prueba al mover la barra de música.",[["Siguiente: mis controles",showControlSettings,true]],form);
}
function showControlSettings(){
 phase="dialogue";
 const form=document.createElement("div");form.className="tut-config";
 if(config.deviceProfile==="mobile"){
  const p=document.createElement("p");p.textContent="En teléfono puedes tocar las cuatro flechas de la pantalla. Estas asignaciones son para el teclado físico.";form.append(p);
  card("¡Ahora tus controles!","Las direcciones del móvil aparecen en la pantalla. Puedes configurar teclas si luego juegas desde PC.",[["Guardar y continuar",()=>{apply();teach(1)},true]],form);return;
 }
 const modes=document.createElement("label"),select=document.createElement("select"),grid=document.createElement("div"),tip=document.createElement("p");
 grid.className="tut-binding-grid";
 for(const [mode,title] of [["classic","Flechas"],["advanced","WASD"],["custom","Personalizar teclas"]])select.add(new Option(title,mode));
 select.value=config.controlMode;modes.append("Elige cómo tocar",select);form.append(modes,grid);
 tip.className="tut-key-help";tip.textContent="Pulsa una casilla y después una tecla. Escape cancela la captura.";form.append(tip);
 card("¡El teclado es tuyo!","Elige Flechas, WASD o tus propias teclas. Primero configura las cuatro direcciones y después guardamos, ¿sí?",[["Guardar controles y continuar",()=>{
  const state=editor.snapshot();if(!state.complete){$("tutDialogueText").textContent="¡Aún falta asignar una dirección! Completa las cuatro antes de continuar.";return;}
  config.controlMode=state.mode;config.bindings=state.bindings;
  apply();sound("happy");teach(1);
 },true]],form);
 const finishBtn=$("tutActions").querySelector("button");
 const editor=bindingEditor=window.RPBKeybindUI.mount(grid,{mode:config.controlMode,bindings:config.bindings,onChange({mode,bindings,complete}){
  config.controlMode=mode;config.bindings=bindings;finishBtn.disabled=!complete;
 }});
 finishBtn.disabled=!editor.snapshot().complete;
 select.onchange=()=>{editor.setMode(select.value,true);};
}
function teach(n){stage=n;phase="dialogue";clearCue();const lines=[
 ["¡Holaaa! Soy Wizz ♡","¡Qué lindo tenerte aquí! Hoy tocarás conmigo. Cuando la flecha de color llegue a la fija, pulsa su dirección. Probemos diez notas, sin presión."],
 ["¡Muy bien!","En Fácil vamos a seguir el pulso de la canción. Perfect es justo a tiempo; Great y Good también cuentan. Si ves temprano o tarde, ajusta un poquito tu pulsación."],
 ["¡Subimos un poquito!","Primero practicaremos notas largas, solitas. Mantén la tecla o el botón hasta que termine la barra. Después te avisaré cuando lleguen dos flechas juntas. ¡Tú puedes!"],
 ["¿Listo para el desafío?","Comenzaremos siguiendo el pulso y luego vendrán ráfagas. Las doradas aparecen más tarde, pero se tocan en el mismo receptor. No importa si fallas; es tu práctica."]];const actions=[["¡Vamos!",()=>playStage(n),true]];if(n>=2)actions.push(["Repetir "+routeAPI().stages[n-1].name,()=>replayStage(n-1)]);card(lines[n][0],lines[n][1],actions,lessonPanel(n));}
function stageStats(n){const a=route.filter(x=>x.stage===n),done=a.filter(x=>x.status==="hit"||x.status==="miss");return {total:a.length,hit:done.filter(x=>x.status==="hit").length,miss:done.filter(x=>x.status==="miss").length,done:done.length};}
function lessonPanel(n){const el=document.createElement("div");el.className="tut-lesson";if(n>0){const prev=stageStats(n-1),p=document.createElement("p");p.className="tut-review";p.textContent=routeAPI().stages[n-1].name+": "+prev.hit+"/"+prev.total+" notas acertadas. "+(prev.hit<prev.total*.6?"Puedes repetir a tu ritmo.":"¡Buen trabajo!");el.append(p);}const goal=document.createElement("p");goal.className="tut-goal";goal.textContent="Objetivo · "+routeAPI().stages[n].goal;el.append(goal);if(n===0){const sample=document.createElement("div");sample.className="tut-demo";sample.innerHTML=arrowMarkup(0)+"<span>→</span>"+arrowMarkup(0);const text=document.createElement("small");text.textContent=config.deviceProfile==="mobile"?"Toca el botón de la misma dirección.":"Pulsa "+label(config.bindings?.left||classic.left)+" cuando coincidan.";el.append(sample,text);}return el;}
function replayStage(n){if(!active||phase!=="dialogue")return;stopClock();clearCue();for(const note of route){if(note.stage===n){note.status="pending";delete note.result;note.el.hidden=true;}}hits=misses=judged=combo=bestCombo=0;for(const note of route){if(note.status==="hit"){hits++;judged++;combo++;bestCombo=Math.max(bestCombo,combo);}else if(note.status==="miss"){misses++;judged++;combo=0;}}for(const cue of routeAPI().cues.filter(c=>c.stage===n))seenCues.delete(cue.at);for(const note of route.filter(x=>x.stage===n))shownChords.delete(note.t);refreshStats();playStage(n);}
function resetPress(){for(const n of held.values())n.status="pending";held.clear();pressed.clear();document.querySelectorAll("#rpbTutorial .tut-lane").forEach(e=>e.dataset.hit="no");}
function stopClock(){cancelAnimationFrame(raf);audio().pause();video().pause();resetPress();resetBeat();$("tutHoldHint").hidden=true;}
function setClock(t){audio().currentTime=t;if(videoReady)try{video().currentTime=t}catch{}}

function playbackTimeout(el,ms=8000){let timer;return Promise.race([Promise.resolve().then(()=>el.play()),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("playback timeout")),ms)})]).finally(()=>clearTimeout(timer));}
function resumePoint(checkpoint=audio().currentTime){const s=routeAPI().stages[stage],raw=Math.min(audio().currentTime,checkpoint);const pending=route.find(n=>n.stage===stage&&(n.status==="pending"||n.status==="holding"));const lead=pending?Math.min(1,routeAPI().leadFor(pending)):0;return Math.max(s.from,Math.min(s.to,raw,pending?pending.t+(config.offset||0)/1000-lead:raw,...Array.from(held.values(),n=>n.t+(config.offset||0)/1000-.8)));}
function recovery(t,videoFailed=false){if(!active)return;token++;stopClock();phase="dialogue";card("¡Uy, un pequeño problema!",videoFailed?"El vídeo HD se ha detenido. Puedes reintentar desde este punto o volver al lobby.":"La música se ha detenido. Puedes reintentar desde este punto o volver al lobby sin perder tus ajustes.",[["Reintentar",()=>resumeStage(t),true],["Salir al lobby",()=>finish(false)]]);}
async function resumeStage(t){
 if(!active||phase==="starting"||phase==="playing")return;
 const k=++token;startAt=t;phase="starting";root().dataset.scene="starting";cover().hidden=true;$("tutExit").textContent="Cancelar / Salir";resetPress();
 let videoFailed=false;
 try{
  const a=audio(),v=video();if(a.error||a.readyState===0)await waitMedia(a,12000);
  if(k!==token||!active)return;
  if(Math.abs(a.currentTime-t)>.06)setClock(t);setVolume();
  if(videoReady&&config.video){videoFailed=true;if(v.error||v.readyState<2)await waitMedia(v,15000);if(k!==token||!active)return;if(Math.abs(v.currentTime-t)>.06)v.currentTime=t;await playbackTimeout(v);if(k!==token||!active)return;videoFailed=false;}
  await playbackTimeout(a);
  if(k!==token||!active)return;
  lastAudioTime=a.currentTime;lastRenderedAudio=a.currentTime;lastFrameTime=lastAudioAdvance=performance.now();lastVideoSync=0;
  // Avoid flushing the decoded HD frame on every successful resume. The
  // running synchronizer corrects real drift, not tiny startup differences.
  if(videoReady&&config.video&&Math.abs(v.currentTime-a.currentTime)>.35){videoFailed=true;v.currentTime=a.currentTime;videoFailed=false;}
  phase="playing";root().dataset.scene="playing";animateBeat(a.currentTime);$("tutExit").textContent="Pausa / Salir";if(document.hidden){pauseForFocus();return;}raf=requestAnimationFrame(tick);
 }catch{if(k===token&&active)recovery(t,videoFailed);}
}
function playStage(n){stage=n;clearCue();root().dataset.stage=String(n);document.querySelectorAll(".tut-steps li").forEach((el,i)=>{el.dataset.state=i===n?"active":i<n?"done":"next"});$("tutPhase").textContent=routeAPI().stages[n].name;$("tutGrade").textContent="";$("tutTiming").textContent="";$("tutHoldHint").hidden=true;hint(["¡Tú puedes!","¡Sigue el ritmo!","¡Atención a las largas!","¡Vamos con todo!"][n],["Pulsa cuando la flecha llegue al receptor.","Perfect, Great y Good cuentan como aciertos.","Mantén las barras y pulsa los acordes juntos.","Las notas doradas viajan más rápido."][n],"idle",true);resumeStage(routeAPI().stages[n].from);}
function endStage(){stopClock();phase="dialogue";const s=routeAPI().stages[stage];setClock(s.to);if(stage===0){card("¿Qué tal te fue?","¡Ya practicamos las diez primeras notas! ¿Te resultan cómodas las teclas y el volumen?",[["Siguiente: volumen y teclas",showSettings,true],["Quiero ajustar",showSettings],["Repetir las 10 notas",()=>replayStage(0)]],lessonPanel(1));}else if(stage<3)teach(stage+1);else{card("¡Lo lograste! ♡","Ya sabes jugar RPmods Beat. En Jugar puedes practicar canciones y en Versus puedes competir solo o con amigos. Puedes volver a verme en Eventos cuando quieras. ¡Nos vemos en el escenario!",[["Ir al lobby",()=>finish(true),true],["Repetir Experto",()=>replayStage(3)]],summary());sound("happy");}}
function summary(){const el=document.createElement("div");el.className="tut-lesson";const p=document.createElement("p");p.textContent=hits+" aciertos · "+misses+" fallos · "+(judged?Math.round(100*hits/judged):0)+"% de notas acertadas. Mejor combo: "+bestCombo+".";el.append(p);for(let i=0;i<routeAPI().stages.length;i++){const r=stageStats(i),row=document.createElement("div");row.className="tut-result-row";const label=document.createElement("span"),value=document.createElement("b");label.textContent=routeAPI().stages[i].name;value.textContent=r.hit+"/"+r.total;row.append(label,value);el.append(row);}const small=document.createElement("small");small.textContent="Práctica libre · Sin recompensas ni ranking.";el.append(small);return el;}
function refreshStats(){$("tutHits").textContent=String(hits);$("tutMisses").textContent=String(misses);$("tutMiniStats").textContent=hits+" ✓ · "+misses+" ✕";$("tutCombo").textContent=String(combo);$("tutMobileCombo").textContent=combo+" COMBO";$("tutBestCombo").textContent=String(bestCombo);$("tutAccuracy").textContent=judged?Math.round(hits/judged*100)+"%":"—";}
function settle(n,result,delta=null){if(n.status==="hit"||n.status==="miss")return;n.status=result==="Miss"?"miss":"hit";n.result=result;if(n.status==="hit"){hits++;combo++;bestCombo=Math.max(bestCombo,combo);}else{misses++;combo=0;}judged++;n.el.hidden=true;held.delete(n.lane);const g=$("tutGrade");g.textContent=result==="Miss"?"FALLO":result.toUpperCase();g.dataset.miss=result==="Miss"?"yes":"no";g.dataset.grade=result.toLowerCase();$("tutTiming").textContent=result==="Miss"?(n.hold&&delta!==null?"Suelta al terminar":"Sigue el ritmo"):delta!==null&&Math.abs(delta)>routeAPI().windowFor(stage)[0]?(delta<0?"Temprano":"Tarde"):"";g.classList.remove("tut-pop");void g.offsetWidth;g.classList.add("tut-pop");const lane=$("tutLane"+n.lane);lane.dataset.feedback=result==="Miss"?"miss":"hit";const receptor=lane.querySelector(".tut-receptor");receptor.classList.remove("tut-impact");void receptor.offsetWidth;receptor.classList.add("tut-impact");gradeTime=performance.now();refreshStats();if(result!=="Miss"){sound("hit");if(combo===1||combo%5===0)hint(combo>=5?"¡"+combo+" de combo!":"¡Eso es!",combo>=5?"¡Vas genial, sigue así!":"¡Muy bien! Sigue las flechas.","happy",stage===0&&hits===1);}else hint("¡No pasa nada!",n.hold?"Mantén hasta el final de la barra.":"Intenta pulsar cuando la flecha coincida con el receptor.","miss");}
function inputDown(lane){if(phase!=="playing"||audio().paused||audio().seeking||audio().readyState<2||pressed.has(lane))return;pressed.add(lane);$("tutLane"+lane).dataset.hit="yes";const time=audio().currentTime-(config.offset||0)/1000;const candidates=route.filter(n=>n.stage===stage&&n.lane===lane&&n.status==="pending"&&Math.abs(n.t-time)<=routeAPI().windowFor(stage)[2]).sort((a,b)=>Math.abs(a.t-time)-Math.abs(b.t-time));const n=candidates[0];if(!n){if(stage<=1){const upcoming=route.find(n=>n.stage===stage&&n.lane===lane&&n.status==="pending"&&n.t>time&&n.t-time<.6);const other=route.find(n=>n.stage===stage&&n.lane!==lane&&n.status==="pending"&&Math.abs(n.t-time)<=routeAPI().windowFor(stage)[2]);if(other)hint("¡Mira la dirección!","Pulsa "+arrows[other.lane]+" cuando llegue al receptor.","idle");else if(upcoming)hint("Un poquito antes de tiempo","Espera a que coincida con la flecha fija.","idle");}return;}const g=routeAPI().grade(time-n.t,stage);if(!g)return;cueGesture(lane);if(n.hold){n.status="holding";n.grade=g;n.delta=time-n.t;held.set(lane,n);hint("¡Mantén, mantén!","Suelta al terminar la barra.","idle");}else settle(n,g,time-n.t);}
function inputUp(lane){if(phase!=="playing")return;pressed.delete(lane);$("tutLane"+lane).dataset.hit="no";const n=held.get(lane);if(n){const t=audio().currentTime-(config.offset||0)/1000;settle(n,t>=n.t+n.hold-.11?n.grade:"Miss",n.delta);}}
function tick(){if(phase!=="playing")return;const now=performance.now();if(document.hidden){pauseForFocus();return;}if(audio().seeking){if(now-lastAudioAdvance>8000){recovery(resumePoint(lastRenderedAudio));return;}lastFrameTime=now;raf=requestAnimationFrame(tick);return;}const raw=audio().currentTime,t=raw-(config.offset||0)/1000,s=routeAPI().stages[stage],lastStage=stage===routeAPI().stages.length-1;
 // A suspended renderer must not turn unseen notes into misses. Check before any judgment.
 if(now-lastFrameTime>900&&raw-lastRenderedAudio>.65){pauseForFocus();return;}lastFrameTime=now;lastRenderedAudio=raw;animateBeat(raw);
 if(Math.abs(raw-lastAudioTime)>.005){lastAudioTime=raw;lastAudioAdvance=now;}
 if(audio().error||(audio().ended&&!lastStage)||(now-lastAudioAdvance>8000&&raw<s.to&&!audio().ended)){recovery(resumePoint());return;}
 if(videoReady&&config.video&&now-lastVideoSync>350){lastVideoSync=now;try{if(video().error||(video().paused&&!video().ended)){recovery(resumePoint(),true);return;}else if(!video().ended&&!video().seeking&&video().readyState>=2&&Math.abs(video().currentTime-raw)>.35)video().currentTime=raw;}catch{recovery(resumePoint(),true);return;}}
 if(cueUntil&&raw>=cueUntil)clearCue();for(const cue of routeAPI().cues){if(cue.stage===stage&&raw>=cue.at&&raw<cue.at+1&&!seenCues.has(cue.at)){seenCues.add(cue.at);hint(cue.title,cue.body,"idle",true);if(Number.isInteger(cue.lane)){$("tutLane"+cue.lane).dataset.guide="yes";cueUntil=raw+2;}}}
 if(stage>=2&&performance.now()-lastHint>2200){const next=route.find(n=>n.stage===stage&&n.status==="pending"&&n.t-t>.35&&n.t-t<1.25&&!shownChords.has(n.t)&&route.some(m=>m.id!==n.id&&m.stage===stage&&m.t===n.t));if(next){shownChords.add(next.t);hint("¡Dos a la vez!","Pulsa las dos flechas juntas.","idle");}}
 const fade=Math.min(1,Math.max(0,(s.to-raw)/.30),Math.max(0,(raw-s.from+.05)/.25));audio().volume=Math.max(0,Math.min(1,(config.volume??40)/100*fade));$("tutProgress").value=Math.min(100,raw/routeAPI().stages.at(-1).to*100);if(performance.now()-gradeTime>650){$("tutGrade").textContent="";$("tutTiming").textContent="";}$("tutHoldHint").hidden=held.size===0;if(lastMood!=="idle"&&performance.now()>hintUntil){mood("idle");setExpression($("tutActorPortrait"),"neutral");}
 for(const n of route){if(n.stage!==stage||n.status==="hit"||n.status==="miss"){n.el.hidden=true;continue;}if(n.status==="holding"){n.el.style.setProperty("--tail",(Math.max(0,n.t+n.hold-t)/routeAPI().leadFor(n)*$("tutBoard").clientHeight*.86)+"px");if(t>=n.t+n.hold){settle(n,n.grade,n.delta);continue;}n.el.hidden=false;n.el.style.top="82%";continue;}if(t>n.t+routeAPI().windowFor(stage)[2]){settle(n,"Miss");continue;}const lead=routeAPI().leadFor(n);const y=82-(n.t-t)/lead*86;n.el.hidden=y< -10||y>110;n.el.style.top=y+"%";n.el.style.setProperty("--tail",(n.hold/lead*($("tutBoard").clientHeight*.86))+"px");}
 if(raw>=s.to||(lastStage&&audio().ended)){for(const n of route.filter(n=>n.stage===stage&&n.status!=="hit"&&n.status!=="miss"))settle(n,"Miss");endStage();return;}raf=requestAnimationFrame(tick);}
function waitMedia(el,ms,signal){return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(Error("cancelado"));let timer;const done=e=>{clearTimeout(timer);el.removeEventListener("loadeddata",ok);el.removeEventListener("error",bad);signal?.removeEventListener("abort",cancel);e?reject(e):resolve();};const ok=()=>done(),bad=()=>done(Error("No se pudo decodificar el recurso")),cancel=()=>done(Error("cancelado"));el.addEventListener("loadeddata",ok,{once:true});el.addEventListener("error",bad,{once:true});signal?.addEventListener("abort",cancel,{once:true});timer=setTimeout(()=>done(Error("Tiempo de carga agotado")),ms);el.load();});}
async function start(isFirst){if(active||!window.CBGame?.canSwitch?.())return;active=true;returning=false;first=isFirst;token++;const k=token;markOffer("accepted");config=readConfig();warmPoseArt();stage=0;phase="loading";hits=misses=judged=combo=bestCombo=0;lastHint=-Infinity;hintUntil=0;shownChords.clear();seenCues.clear();clearCue();mood("idle");root().dataset.stage="0";root().dataset.effects=config.effects===false?"off":"on";syncIdle();resetBeat();held.clear();pressed.clear();refreshStats();$("tutProgress").value=0;$("tutPhase").textContent="Preparando escenario";$("tutGrade").textContent="";updateLabels();window.CBLobby?.stop(true);if($("event01Dialog")?.open)$("event01Dialog").close();if(!root().open)root().showModal();try{routeAPI().validate();}catch{card("Tutorial no disponible","La ruta necesita una corrección.",[["Volver",()=>finish(false),true]]);return;}route=routeAPI().notes.map(n=>{const el=document.createElement("div");el.className="tut-note";el.dataset.rush=n.rush?"yes":"no";el.dataset.hold=n.hold?"yes":"no";el.innerHTML=arrowMarkup(n.lane);el.hidden=true;$("tutLane"+n.lane).append(el);return {...n,status:"pending",el}});
 const a=audio(),v=video();releaseMedia();const ac=new AbortController();mediaAbort=ac;v.hidden=true;v.preload="auto";videoReady=false;let audioPrepared=false;
 const alive=()=>k===token&&!ac.signal.aborted;
 const verifyAudio=()=>{const finalNote=Math.max(...route.map(n=>n.t+n.hold));if(!Number.isFinite(a.duration)||a.duration<finalNote+.24)throw Error("Duración de audio incompatible");};
 async function prepareAudio(){
  const path="assets/tutorial/song.mp3";
  const result=await window.RPBMediaCache.load([path],{signal:ac.signal,onProgress:({states})=>{
   if(!alive())return;const f=states[0];$("tutDialogueText").textContent=(f.retrying?"Reintentando música":f.resumed?"Reanudando música":"Preparando música")+" · "+(f.bytes/1e6).toFixed(2)+" MB";
  }});
  if(!alive())return;
  a.src=mediaURL(result[0]);await waitMedia(a,15000,ac.signal);verifyAudio();
 }
 async function prepareVideo(p){
  const path="assets/tutorial/background.mp4",meta=window.RPBMediaManifest?.[path];
  if(!meta)throw Error("Vídeo HD no registrado");
  const results=await window.RPBMediaCache.load([path],{signal:ac.signal,onProgress:({states})=>{
   if(!alive())return;const f=states[0];p.value=30+Math.round(60*Math.min(1,f.bytes/meta.bytes));
   $("tutDialogueText").textContent=(f.source==="cache"?"Recuperando vídeo HD":f.retrying?"Reintentando vídeo HD":f.resumed?"Reanudando vídeo HD":"Descargando vídeo HD")+" · "+(f.bytes/1e6).toFixed(2)+" / "+(meta.bytes/1e6).toFixed(2)+" MB";
  }});
  if(!alive())return;
  if(!results?.[0]?.blob||results[0].blob.size!==meta.bytes)throw Error("Vídeo HD incompleto");
  v.src=mediaURL(results[0]);v.muted=true;v.playsInline=true;
  $("tutDialogueText").textContent="Comprobando reproducción del vídeo HD…";
  await waitMedia(v,15000,ac.signal);
  if(v.videoWidth!==1920||v.videoHeight!==1080)throw Error("Resolución del vídeo HD incompatible");
 }
 async function prepare(){
  if(!alive())return;
  phase="loading";const p=document.createElement("progress");p.setAttribute("aria-label","Preparación del tutorial");p.max=100;p.value=0;card("Preparando el escenario","Comprobando la música del tutorial…",[["Volver",()=>finish(false)]],p);
  let resource="música";
  try{
   if(!audioPrepared||a.error||a.readyState<2){await prepareAudio();audioPrepared=true;}
   if(!alive())return;p.value=30;
   if(config.video){resource="vídeo HD";await prepareVideo(p);if(!alive())return;videoReady=true;v.hidden=false;}
   p.value=100;teach(0);
  }catch(e){if(alive()){console.warn("RPB tutorial preparation",e.message);phase="dialogue";card("Tutorial no disponible","No se pudo preparar "+(resource==="música"?"la música":"el vídeo HD")+" del evento. Reintenta la descarga o vuelve al lobby.",[["Reintentar",prepare,true],["Volver al lobby",()=>finish(false)]]);}}
 }
 await prepare();
}
function finish(completed){if(!active||returning)return;returning=true;const wasFirst=first;bindingEditor?.destroy();bindingEditor=null;token++;stopClock();phase="idle";for(const n of route)n.el.remove();route=[];audio().removeAttribute("src");audio().load();video().removeAttribute("src");video().load();releaseMedia();root().close();active=false;if(completed)markOffer("completed");if(wasFirst){const resolve=firstOfferResolve;firstOfferResolve=null;resolve?.();}else window.CBGame?.tutorialHandoff?.();returning=false;}
function pauseForFocus(){if(!active)return;if(phase==="playing")pauseManual(true);else if(phase==="starting"){token++;pauseAt=startAt;stopClock();phase="dialogue";showPause(true);}}
function pauseManual(away=false){if(phase!=="playing")return;token++;pauseAt=resumePoint(away?lastRenderedAudio:audio().currentTime);stopClock();phase="dialogue";showPause(away);}
function showPause(away){card(away?"¡Te estaba esperando!":"¿Necesitas un descanso?",away?"Pausé la canción y las notas para que no pierdas tu práctica. Cuando estés listo, continuamos desde el mismo punto.":"La música está pausada. Continúa cuando estés listo.",[["Continuar",()=>resumeStage(pauseAt),true],["Ajustar volumen",()=>{const p=document.createElement("input");p.type="range";p.min=0;p.max=100;p.value=config.volume;p.setAttribute("aria-label","Volumen de partida");p.oninput=()=>{config.volume=Number(p.value);apply();};card("Volumen de partida","Elige un volumen cómodo.",[["Continuar",()=>resumeStage(pauseAt),true]],p)}],["Repetir sección",()=>replayStage(stage)],["Salir",()=>finish(false)]]);}
window.addEventListener("keydown",e=>{if(!active||phase!=="playing"||e.key==="Tab")return;e.stopImmediatePropagation();const k=e.key.length===1?e.key.toLowerCase():e.key;if(k==="Escape"){e.preventDefault();pauseManual();return;}const lane=dirs.findIndex(d=>config.bindings?.[d]===k);if(lane>=0){e.preventDefault();if(!e.repeat)inputDown(lane);}},true);
window.addEventListener("keyup",e=>{if(!active||phase!=="playing")return;e.stopImmediatePropagation();const k=e.key.length===1?e.key.toLowerCase():e.key;const lane=dirs.findIndex(d=>config.bindings?.[d]===k);if(lane>=0){e.preventDefault();inputUp(lane)}},true);
window.addEventListener("blur",pauseForFocus);window.addEventListener("pagehide",pauseForFocus);document.addEventListener("freeze",pauseForFocus);document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseForFocus();});
function mount(){if(!$("rpbTutorial")||new URLSearchParams(location.search).has("rpb-gameplay-frame"))return;const boot=$("bootStart"),offer=$("rpbTutorialOffer");syncIdle();$("tutOfferYes").onclick=()=>{offer.close();if(window.CBGame?.canSwitch?.())start(true);else{markOffer("declined");const resolve=firstOfferResolve;firstOfferResolve=null;resolve?.();}};$("tutOfferNo").onclick=()=>{markOffer("declined");offer.close();const resolve=firstOfferResolve;firstOfferResolve=null;resolve?.();};offer.addEventListener("cancel",e=>{e.preventDefault();$("tutOfferNo").click()});root().addEventListener("cancel",e=>{e.preventDefault();if(phase==="playing")pauseManual();else if(phase==="starting"||phase==="loading")finish(false)});$("tutExit").onclick=()=>{if(phase==="playing")pauseManual();else finish(false)};$("tutEventPlay").onclick=()=>start(false);
 audio().addEventListener("play",()=>{if(active&&phase!=="starting"&&phase!=="playing")audio().pause();});audio().addEventListener("error",()=>{if(active&&phase==="playing")recovery(resumePoint());});video().addEventListener("play",()=>{if(active&&phase!=="starting"&&phase!=="playing")video().pause();});video().addEventListener("error",()=>{if(active&&phase==="playing")recovery(resumePoint(),true);});
 for(let i=0;i<4;i++){const b=$("tutPad"+i);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);inputDown(i)};b.onpointerup=e=>{e.preventDefault();inputUp(i)};b.onpointercancel=e=>{e.preventDefault();pauseForFocus();};b.onlostpointercapture=()=>{if(pressed.has(i))pauseForFocus();};}
}
function offerFirst(){if(!newPlayer||active||returning)return Promise.resolve();return new Promise(resolve=>{firstOfferResolve=resolve;$("rpbTutorialOffer").showModal();});}
window.RPBTutorial={get active(){return active},needsOffer:()=>newPlayer&&!active&&!returning,offerFirst,start};document.addEventListener("DOMContentLoaded",mount,{once:true});
})();