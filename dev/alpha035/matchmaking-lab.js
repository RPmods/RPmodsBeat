/* Standalone emulator-only client. Never contacts production or stores credentials. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const allowed=["localhost","127.0.0.1"].includes(location.hostname)&&location.protocol==="http:"&&new URLSearchParams(location.search).get("rpb-emulator")==="1";
$("blocked").hidden=allowed;$("workspace").hidden=!allowed;if(!allowed)return;
const host=location.hostname,authURL="http://"+host+":9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",callURL="http://"+host+":5001/demo-rpb-alpha035/us-central1/matchmakingDemo";
let token=null,view={status:"idle"},busy=false,timer=0,serverBase=Date.now(),clientBase=performance.now();
let clockInitialized=false,lastClock=0,lastAudioSync=0;
const now=()=>{const t=serverBase+performance.now()-clientBase;lastClock=Math.max(lastClock,t);return lastClock;};
function syncClock(p,start,end){
 if(!Number.isFinite(p.serverNow))return;
 const sent=Number.isFinite(p.serverSentAt)?p.serverSentAt:p.serverNow;
 const processing=Math.max(0,sent-p.serverNow),network=Math.max(0,end-start-processing);
 const estimate=sent+network/2;
 if(!clockInitialized){serverBase=estimate;clientBase=end;lastClock=estimate;clockInitialized=true;return;}
 const previous=serverBase+end-clientBase;
 serverBase=previous+Math.max(-100,Math.min(100,estimate-previous));clientBase=end;
}
async function post(url,body,auth){
 const res=await fetch(url,{method:"POST",headers:{"content-type":"application/json",...(auth?{authorization:"Bearer "+auth}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const payload=await res.json();if(!res.ok)throw Error(payload.error?.message||"Solicitud rechazada ("+res.status+")");return payload;
}
const chartHashes=new Map();
function localConfig(config){
 if(!config||!window.CBTeam33||config.revision!==CBTeam33.revision)return null;
 const level=(window.CHERRY_LEVELS||[]).find(l=>l.id===config.song&&!l.eventOnly);if(!level)return null;
 if(!chartHashes.has(level.id)){let h=2166136261;const str=CBTeam33.revision+"|"+JSON.stringify(level.chart);for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);chartHashes.set(level.id,(h>>>0).toString(16));}
 if(chartHashes.get(level.id)!==config.hash||level.chart.duration!==config.duration)return null;
 return {song:config.song,hash:config.hash,revision:config.revision};
}
const audio=$("previewAudio"),audioPaths={aiscream:"../../assets/aiscream/song.mp3",nakano:"../../assets/nakano/song.mp3"};
let audioRoom=null;
const mainFrame=$("mainFrame"),mainOverlay=$("mainFrameOverlay");
let main=null,frameEpoch=0;
function closeMain(reason="return"){
 const old=main;main=null;frameEpoch++;
 try{mainFrame.contentWindow?.CBGame?.demoAbort()}catch{}
 mainOverlay.hidden=true;mainFrame.removeAttribute("src");$("workspace").inert=false;
 $("mainStatus").hidden=false;
 preparePreview(reason==="finish"||reason==="closed"?null:view.room);
 setText("mainStatus",reason==="finish"?"Gameplay terminado. Esperando resultados del servidor.":reason==="closed"?"La sala se cerró.":reason==="error"?"No se pudo preparar el gameplay. Puedes reintentar o usar la arena compacta.":"Regresaste a la arena. La sala sigue activa.");
 if(old&&reason==="finish"&&!busy)perform({action:"status"},true);
}
function mainReady(room){return !!(main?.ready&&main.id===room?.id);}
async function prepareMain(){
 const room=view.room;if(!room||!["loading","scheduled"].includes(room.status)||!localConfig(room.config)||main)return;
 audio.pause();const epoch=++frameEpoch,device=matchMedia("(max-width:700px), (pointer:coarse)").matches?"mobile":"pc";
 const session={id:room.id,ready:false,running:false};main=session;preparePreview(null);
 $("mainStatus").hidden=false;setText("mainStatus","Preparando motor original, personajes, audio y vídeo…");
 mainOverlay.hidden=false;$("workspace").inert=true;
 try{
  const api=await new Promise((resolve,reject)=>{
   let timeout=setTimeout(()=>finish(Error("Tiempo de carga agotado")),45000);
   function finish(err){clearTimeout(timeout);mainFrame.removeEventListener("load",loaded);err?reject(err):resolve(mainFrame.contentWindow.CBGame);}
   function loaded(){if(epoch!==frameEpoch){finish(Error("Cancelado"));return;}if(!mainFrame.contentWindow?.CBGame?.demoPrepare){finish(Error("Motor no disponible"));return;}finish();}
   mainFrame.addEventListener("load",loaded);mainFrame.src="../../alpha035.html?rpb-gameplay-frame=1";
  });
  if(main!==session)return;
  const ok=await api.demoPrepare(view.room,{
   now,snapshot:()=>main===session&&view.room?.id===session.id?view.room:null,
   submit:q=>submitMain(session,q),
   exit:reason=>{if(main===session)closeMain(reason);}
  },device);
  if(main!==session)return;
  if(!ok)throw Error("Recursos no disponibles");
  session.ready=true;mainOverlay.hidden=true;$("workspace").inert=false;
  setText("mainStatus","Gameplay principal preparado. Confirma la carga y entra cuando comience la partida.");tick();
 }catch(e){if(main===session)closeMain("error");}
}
async function launchMain(){
 const room=view.room,session=main;if(!mainReady(room)||session.running||room?.status!=="scheduled"||room.result||now()>=room.startAt+room.config.duration*1000)return;
 audio.pause();for(const dir of [...inputHeld.keys()])releaseInput(dir);
 session.running=true;mainOverlay.hidden=false;$("workspace").inert=true;
 try{const ok=await mainFrame.contentWindow.CBGame.demoStart(room);if(main===session&&!ok)closeMain("error");}catch(e){if(main===session)closeMain("error");}
}
// Each player's judged count is monotonic; parallel input and status requests can arrive out of order.
function mergeRoomScores(previous,incoming){
 if(!previous||!incoming||previous.id!==incoming.id)return incoming;
 const newer=(a,b)=>!a?b:!b?a:b.judged>=a.judged?b:a;
 const teams=incoming.teamPerformance||previous.teamPerformance;
 const merged=teams?Object.fromEntries(["cherry","nova"].map(side=>[side,(teams[side]||[]).map((p,i)=>newer(previous.teamPerformance?.[side]?.[i],p))])):undefined;
 const older=previous.performance&&(!incoming.performance||previous.performance.judged>incoming.performance.judged);
 const teamScores=incoming.teamScores||previous.teamScores;
 const mergedScores=teamScores?Object.fromEntries(["cherry","nova"].map(side=>{const a=previous.teamScores?.[side],b=teamScores[side];return [side,!a?b:!b?a:b.total>=a.total?b:a];})):undefined;
 return {...incoming,performance:newer(previous.performance,incoming.performance),teamPerformance:merged,teamScores:mergedScores,
  ownReceipts:[...new Set([...(previous.ownReceipts||[]),...(incoming.ownReceipts||[])])],
  pendingHolds:older?previous.pendingHolds:incoming.pendingHolds??previous.pendingHolds};
}
function mergeInputScores(next){
 if(!next||next.id!==view.room?.id)return;
 const merged=mergeRoomScores(view.room,{...view.room,...next});
 // Input responses cannot roll back the current room lifecycle.
 view.room={...view.room,performance:merged.performance,teamPerformance:merged.teamPerformance,teamScores:merged.teamScores,ownReceipts:merged.ownReceipts,pendingHolds:merged.pendingHolds};
}
async function submitMain(session,q){
 if(main!==session||!session.running||!playing(view.room)||!token||view.room.id!==session.id)return null;
 const n=personalRoute[q.note];if(!n||n.d!==q.direction||!["press","release"].includes(q.edge))return null;
 try{const p=await post(callURL,{data:{action:"input",id:session.id,note:q.note,direction:q.direction,edge:q.edge}},token);
 if(main!==session||view.room?.id!==session.id)return null;
 const receipt=p.result?.receipt;if(!receipt)return null;
 mergeInputScores(p.result.room);
 inputSent.add(q.note);return receipt;
 }catch(e){if(main===session)setText("mainStatus","Entrada no confirmada: "+e.message);return null;}
}
$("prepareMain").onclick=prepareMain;$("launchMain").onclick=launchMain;$("closeMain").onclick=()=>closeMain();$("discardMain").onclick=()=>closeMain();

function preparePreview(room){
 const key=!room?.result&&["loading","scheduled"].includes(room?.status)&&localConfig(room.config)&&Object.hasOwn(audioPaths,room.config.song)?room.id:null;
 if(key===audioRoom)return;
 audioRoom=key;audio.pause();audio.removeAttribute("src");audio.load();
 $("audioStatus").textContent="";$("audioStatus").hidden=!key;
 if(key){audio.preload="auto";audio.src=audioPaths[room.config.song];audio.load();$("audioStatus").textContent="Preparando audio de prueba…";}
}
let routeKey=null,personalRoute=[],routeCursor=-1,routeScan=0,lastRouteTime=-1;
const inputHeld=new Map(),inputSent=new Set(),inputReleasing=new Set();
const arrows={left:"←",up:"↑",down:"↓",right:"→"};
function prepareRoute(room){
 const cfg=room?.config,key=cfg&&localConfig(cfg)?[room.id,cfg.hash,cfg.difficulty,room.size,room.slot].join("|"):null;
 if(key===routeKey){for(const i of room?.ownReceipts||[])inputSent.add(i);return;}
 routeKey=key;personalRoute=[];routeCursor=-1;routeScan=0;lastRouteTime=-1;inputHeld.clear();inputSent.clear();inputReleasing.clear();$("inputFeedback").textContent="";for(const b of $("inputPad").querySelectorAll("button"))b.dataset.held="false";$("routeNotes").replaceChildren();$("routePreview").hidden=true;
 if(!key)return;
 const chart=window.CHERRY_LEVELS.find(l=>l.id===cfg.song).chart;
 try{personalRoute=CBTeam33.assignedRoute(chart.charts[cfg.difficulty],room.size,room.slot,chart.teamSections?.[cfg.difficulty]||[],room.id);}
 catch(e){$("notice").textContent="No se pudo asignar la ruta de prueba.";routeKey=null;return;}
 for(const i of room.ownReceipts||[])inputSent.add(i);
 $("routeSummary").textContent="P"+(room.slot+1)+" · "+personalRoute.length+" notas asignadas";
 $("routePreview").hidden=false;
}
function renderRoute(room){
 if(!routeKey)return;
 const t=room?.startAt?Math.max(0,(now()-room.startAt)/1000):0;
 if(t<lastRouteTime)routeScan=0;lastRouteTime=t;
 while(routeScan<personalRoute.length&&personalRoute[routeScan].t+(personalRoute[routeScan].hold||0)+.18<t)routeScan++;
 const i=routeScan;
 if(i!==routeCursor){
  routeCursor=i;$("routeNotes").replaceChildren();
  for(const n of personalRoute.slice(i,i+4)){
   const cell=document.createElement("div"),arrow=document.createElement("b"),label=document.createElement("small");
   cell.className="routeCue";cell.dataset.shared=String((n.teamWidth||1)>1);arrow.textContent=arrows[n.d]||"?";label.textContent=(n.hold?"Mantener "+n.hold.toFixed(2)+" s":"Toque") + ((n.teamWidth||1)>1?" · Compartida":"");cell.append(arrow,label);$("routeNotes").append(cell);
  }
 }
 const next=personalRoute[i];
 const cues=$("routeNotes").children;
 for(let j=0;j<cues.length;j++){const n=personalRoute[i+j],remaining=n.t-t;const label=cues[j].querySelector("small");const timing=remaining>0?"En "+remaining.toFixed(2)+" s":n.hold&&t<n.t+n.hold?"Mantener":"Ahora";const msg=timing+(n.hold?" · "+n.hold.toFixed(2)+" s":"") + ((n.teamWidth||1)>1?" · Compartida":"");if(label.textContent!==msg)label.textContent=msg;cues[j].dataset.active=String(Math.abs(remaining)<=.15||(n.hold&&remaining<=0&&t<n.t+n.hold));}
 $("routePhase").textContent=!next?"Ruta completada":next.t-t>1.25?"Descanso · próxima nota en "+Math.max(0,next.t-t).toFixed(1)+" s":(next.teamWidth||1)>1?"Sección compartida · "+next.teamWidth+" jugadores":"Tu turno";
}
function playing(room){return !!(routeKey&&room?.status==="scheduled"&&now()>=room.startAt&&now()<room.startAt+room.config.duration*1000)}
function setText(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
function renderInput(room){
 const result=room?.result;
 $("matchResult").hidden=!result;
 if(result){const personal=result.teams[room.team].players[room.slot];$("resultWinner").textContent=result.winner==="draw"?"Empate":result.winner===room.team?"Victoria":"Derrota";$("resultTotals").textContent="Cherry "+result.teams.cherry.points+" · Nova "+result.teams.nova.points+(room.size>=3&&Number.isFinite(result.teams.cherry.bonus)?" · Sincronía +"+result.teams.cherry.bonus+" / +"+result.teams.nova.bonus:"");$("resultPersonal").textContent="Tus puntos: "+personal.points+" · Aciertos: "+personal.hits+" · Fallos: "+personal.misses;}

 $("inputPad").hidden=!playing(room)||!!main?.running;
 const interrupted=(room?.pendingHolds||[]).filter(h=>inputHeld.get(h.direction)?.note!==h.note&&!inputReleasing.has(h.note));
 $("holdRecovery").hidden=!playing(room)||interrupted.length===0;
 setText("holdRecovery",interrupted.length?"Nota larga interrumpida. Sin una liberación válida, se registrará como fallo.":"");
 const own=room?.performance,teams=room?.teamScores;
 setText("demoScores",own?"Puntos personales: "+own.points+" · Aciertos: "+own.hits+"/"+own.notes+(teams?" · Cherry: "+teams.cherry.total+" · Nova: "+teams.nova.total+(room.size>=3?" · Sincronía +"+teams.cherry.bonus+" / +"+teams.nova.bonus:""):""):"");
}
async function sendInput(record,edge){
 if(!token||record.key!==routeKey||record.id!==view.room?.id||!playing(view.room))return false;
 try{
  const p=await post(callURL,{data:{action:"input",id:record.id,note:record.note,direction:record.dir,edge}},token);
  if(record.key!==routeKey||record.id!==view.room?.id)return false;
  const receipt=p.result?.receipt;if(!receipt)throw Error("Sin confirmación del servidor");
  if(p.result.room?.performance&&view.room?.id===record.id){mergeInputScores({...p.result.room,id:record.id});renderInput(view.room);}
 $("inputFeedback").textContent=receipt.grade?({perfect:"Perfect",great:"Great",good:"Good",miss:"Miss"}[receipt.grade]||"Confirmado"):"Mantén pulsado";
  return true;
 }catch(e){if(record.key===routeKey)$("inputFeedback").textContent="Entrada no confirmada: "+e.message;return false;}
}
function pressInput(dir){
 const room=view.room;if(!playing(room)||inputHeld.has(dir))return;
 const t=(now()-room.startAt)/1000;
 let index=-1,delta=.201;
 for(let i=0;i<personalRoute.length;i++){const n=personalRoute[i],d=Math.abs(n.t-t);if(n.d===dir&&!inputSent.has(i)&&d<delta){index=i;delta=d;}}
 if(index<0){$("inputFeedback").textContent="Fuera de tiempo";return;}
 const record={id:room.id,key:routeKey,note:index,dir,hold:!!personalRoute[index].hold};
 inputSent.add(index);inputHeld.set(dir,record);
 $("inputPad").querySelector('[data-dir="'+dir+'"]').dataset.held="true";
 record.pending=sendInput(record,"press").then(ok=>{if(!ok&&record.key===routeKey)inputSent.delete(index);return ok});
}
function releaseInput(dir){
 const record=inputHeld.get(dir);if(!record)return;
 inputHeld.delete(dir);$("inputPad").querySelector('[data-dir="'+dir+'"]').dataset.held="false";
 if(record.hold){inputReleasing.add(record.note);record.pending.then(ok=>ok?sendInput(record,"release"):false).finally(()=>{if(record.key===routeKey)inputReleasing.delete(record.note)});}
}
const keyDirs={ArrowLeft:"left",ArrowUp:"up",ArrowDown:"down",ArrowRight:"right"};
document.addEventListener("keydown",e=>{const dir=keyDirs[e.key];if(!dir||$("inputPad").hidden||e.target.closest("input,select,textarea,[contenteditable=true]"))return;e.preventDefault();if(!e.repeat)pressInput(dir);});
document.addEventListener("keyup",e=>{const dir=keyDirs[e.key];if(dir&&inputHeld.has(dir)){e.preventDefault();releaseInput(dir);}});
for(const b of $("inputPad").querySelectorAll("button")){
 const dir=b.dataset.dir;let owner=null;
 b.addEventListener("pointerdown",e=>{if(e.button!==0||owner!==null||inputHeld.has(dir))return;e.preventDefault();owner=e.pointerId;b.setPointerCapture(e.pointerId);pressInput(dir)});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,e=>{if(owner!==e.pointerId)return;owner=null;releaseInput(dir)});

}
window.addEventListener("blur",()=>{for(const dir of [...inputHeld.keys()])releaseInput(dir)});
function render(){
 const signed=!!token,s=view.status,offer=view.reservation,room=view.room,active=signed&&["queued","pending","ready"].includes(s);
 if(main&&(!signed||main.id!==room?.id))closeMain("closed");
 $("login").hidden=signed;$("account").hidden=!signed;
 $("status").textContent=!signed?"Sin conexión":room?.result?"Partida finalizada":room?.status==="scheduled"?"Inicio programado":room?"Preparación de sala":s==="pending"?"Partida encontrada":s==="queued"?"Buscando jugadores…":"Listo para buscar";
 $("details").textContent=!signed?"Inicia sesión para participar.":room?"Equipo y posición fijados por el servidor.":s==="pending"?"Todos deben aceptar antes de crear la sala.":s==="queued"?"Esperando participantes reales. No se añaden bots.":s==="declined"?"Reserva rechazada. Puedes buscar otra partida.":s==="expired"?"La reserva caducó. Puedes volver a buscar.":"Selecciona formato y dificultad.";
 const size=room?.size||offer?.size||Number($("size").value);
 $("teams").hidden=!active;
 for(const side of ["cherry","nova"]){const team=$(side),slots=team.querySelector(".slots");team.dataset.mine=String(room?.team===side);slots.replaceChildren();for(let i=0;i<size;i++){const e=document.createElement("span");e.className="slot";e.textContent=room?.team===side&&room.slot===i?"Tú":String(i+1);slots.append(e)}}
 $("progress").hidden=!offer&&!room;
 const count=room?room.loaded:offer?.accepted||0,total=room?.required||offer?.required||1,percent=Math.round(100*count/total);
 $("progressText").textContent=count+"/"+total+(room?" rutas confirmadas":" participantes confirmados");$("bar").style.width=percent+"%";$("bar").parentElement.setAttribute("aria-valuenow",String(percent));
 $("song").textContent=room?.config?room.config.title+" · "+room.config.difficulty+(localConfig(room.config)?" · Ruta compatible":" · Ruta incompatible"):"";
 $("accept").hidden=s!=="pending"||!!offer?.acceptedByMe;$("decline").hidden=s!=="pending";
 $("loaded").hidden=room?.status!=="loading"||!!room.loadedByMe;
 $("leave").hidden=!active;
 $("join").disabled=busy||active;$("size").disabled=busy||active;$("difficulty").disabled=busy||active;
 for(const id of ["signIn","signOut","accept","decline","leave"])$(id).disabled=busy;
 $("loaded").disabled=busy||!localConfig(room?.config);
 preparePreview(signed&&!main?room:null);prepareRoute(signed?room:null);tick();
}
function mediaReady(room){return !!(room&&audioRoom===room.id&&audio.readyState>=2&&Number.isFinite(audio.duration)&&audio.duration>0&&!audio.error);}
function tick(){
 const room=view.room,offer=view.reservation,deadline=room?.startAt||room?.expiresAt||(view.status==="pending"?offer?.expiresAt:0);
 $("clock").hidden=!deadline||!!room?.result;renderRoute(room);renderInput(room);
 $("loaded").disabled=busy||!localConfig(room?.config)||!routeKey||(main?!mainReady(room):!mediaReady(room));
 $("prepareMain").hidden=!room||!["loading","scheduled"].includes(room.status)||!!main||!!room.result;
 $("prepareMain").disabled=busy||!localConfig(room?.config);
 $("launchMain").hidden=!mainReady(room)||room?.status!=="scheduled"||!!main?.running||!!room?.result;
 $("launchMain").disabled=busy||!room||now()>=room.startAt+room.config.duration*1000;
 $("discardMain").hidden=!mainReady(room)||!!main?.running;
 $("discardMain").disabled=busy;
 if(main?.running&&room?.result)closeMain("finish");
 $("retryAudio").hidden=!!main||!(room?.status==="loading"&&!room.loadedByMe&&audioRoom&&!mediaReady(room));
 $("retryAudio").disabled=busy;
 $("preview").hidden=room?.status!=="scheduled"||!audioRoom||!!main?.running;
 $("preview").disabled=busy||!audioRoom||audio.readyState<1||now()<(room?.startAt||Infinity)||now()>=((room?.startAt||0)+(room?.config?.duration||0)*1000);
 if(audioRoom&&!audio.paused&&room?.startAt){const target=(now()-room.startAt)/1000;if(target>=room.config.duration){audio.pause();$("audioStatus").textContent="Prueba de audio finalizada.";}else if(audio.readyState>=2&&!audio.seeking&&performance.now()-lastAudioSync>1500&&Math.abs(audio.currentTime-target)>.4){lastAudioSync=performance.now();audio.currentTime=Math.max(0,Math.min(target,audio.duration-.05));}}
 if(deadline){const seconds=Math.max(0,Math.ceil((deadline-now())/1000));$("clock").textContent=room?.status==="scheduled"?(seconds?String(seconds):"Inicio alcanzado · gameplay pendiente"):seconds+" s";}
}
function poll(){clearTimeout(timer);if(token)timer=setTimeout(()=>perform({action:"status"},true),1500)}
async function perform(data,quiet=false){
 if(!token||busy)return;busy=true;clearTimeout(timer);render();
 try{const start=performance.now(),p=await post(callURL,{data},token),end=performance.now();if(!p.result||typeof p.result.status!=="string")throw Error("Respuesta de sala inválida");const incoming=p.result,previous=view.room;
 if(incoming.room&&previous?.id===incoming.room.id)incoming.room=mergeRoomScores(previous,incoming.room);
 view=incoming;syncClock(view,start,end);if(!quiet)$("notice").textContent="";else if($("notice").dataset.network==="true")$("notice").textContent="";$("notice").dataset.network="false";return true;}
 catch(e){$("notice").textContent="No se pudo completar la solicitud: "+e.message;$("notice").dataset.network=String(quiet);return false;}
 finally{busy=false;render();poll();}
}
$("login").addEventListener("submit",async e=>{e.preventDefault();if(busy)return;busy=true;render();try{const p=await post(authURL,{email:$("email").value,password:$("password").value,returnSecureToken:true});if(!p.idToken)throw Error("Sesión no disponible");token=p.idToken;clockInitialized=false;lastClock=0;$("password").value="";$("notice").textContent="";}catch(e){$("notice").textContent="No se pudo conectar: "+e.message;}finally{busy=false;render();}if(token)perform({action:"status"});});
$("signOut").onclick=async()=>{if(busy||!token)return;const left=await perform({action:"leave"});if(!left)return;clearTimeout(timer);token=null;view={status:"idle"};$("notice").textContent="Sesión cerrada.";render()};
$("join").onclick=()=>perform({action:"join",size:Number($("size").value),difficulty:$("difficulty").value});
$("accept").onclick=()=>perform({action:"respond",id:view.reservation.id,accept:true});
$("decline").onclick=()=>perform({action:"respond",id:view.reservation.id,accept:false});
$("loaded").onclick=()=>{const config=localConfig(view.room?.config);if(config&&routeKey&&(main?mainReady(view.room):mediaReady(view.room)))perform({action:"loaded",id:view.room.id,...config});};
audio.addEventListener("loadeddata",()=>{if(audioRoom)$("audioStatus").textContent="Audio preparado. Confirma la carga o espera el inicio.";tick();});
audio.addEventListener("canplay",tick);
$("retryAudio").onclick=()=>{if(audioRoom&&!mediaReady(view.room)){$("audioStatus").textContent="Preparando audio de prueba…";audio.load();}};
audio.addEventListener("error",()=>{if(audioRoom)$("audioStatus").textContent="No se pudo preparar el audio de prueba. Reintenta la carga.";tick();});
$("preview").onclick=async()=>{
 const room=view.room,key=audioRoom;if(!key||$("preview").disabled||!room?.startAt||main?.running)return;
 const target=Math.max(0,(now()-room.startAt)/1000);
 if(!Number.isFinite(audio.duration)||target>=Math.min(audio.duration,room.config.duration))return;
 try{audio.currentTime=target;await audio.play();if(audioRoom===key)$("audioStatus").textContent="Audio de prueba sincronizado con el inicio de sala.";}
 catch(e){if(audioRoom===key)$("audioStatus").textContent="No se pudo reproducir el audio: "+e.message;}
};
$("leave").onclick=()=>perform({action:"leave"});$("size").onchange=render;
setInterval(tick,50);render();
})();
