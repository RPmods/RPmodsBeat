/* Standalone emulator-only client. Never contacts production or stores credentials. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const allowed=["localhost","127.0.0.1"].includes(location.hostname)&&location.protocol==="http:"&&new URLSearchParams(location.search).get("rpb-emulator")==="1";
$("blocked").hidden=allowed;$("workspace").hidden=!allowed;if(!allowed)return;
const host=location.hostname,authURL="http://"+host+":9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",callURL="http://"+host+":5001/demo-rpb-alpha035/us-central1/matchmakingDemo";
let token=null,view={status:"idle"},busy=false,timer=0,serverBase=Date.now(),clientBase=performance.now();
const now=()=>serverBase+performance.now()-clientBase;
async function post(url,body,auth){
 const res=await fetch(url,{method:"POST",headers:{"content-type":"application/json",...(auth?{authorization:"Bearer "+auth}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const payload=await res.json();if(!res.ok)throw Error(payload.error?.message||"Solicitud rechazada ("+res.status+")");return payload;
}
function localConfig(config){
 if(!config||!window.CBTeam33||config.revision!==CBTeam33.revision)return null;
 const level=(window.CHERRY_LEVELS||[]).find(l=>l.id===config.song&&!l.eventOnly);if(!level)return null;
 let h=2166136261;const str=CBTeam33.revision+"|"+JSON.stringify(level.chart);
 for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
 if((h>>>0).toString(16)!==config.hash||level.chart.duration!==config.duration)return null;
 return {song:config.song,hash:config.hash,revision:config.revision};
}
const audio=$("previewAudio"),audioPaths={aiscream:"../../assets/aiscream/song.mp3",nakano:"../../assets/nakano/song.mp3"};
let audioRoom=null;
function preparePreview(room){
 const key=room?.status==="scheduled"&&localConfig(room.config)&&Object.hasOwn(audioPaths,room.config.song)?room.id:null;
 if(key===audioRoom)return;
 audioRoom=key;audio.pause();audio.removeAttribute("src");audio.load();
 $("audioStatus").textContent="";$("audioStatus").hidden=!key;
 if(key){audio.preload="metadata";audio.src=audioPaths[room.config.song];$("audioStatus").textContent="Preparando audio de prueba…";}
}
let routeKey=null,personalRoute=[],routeCursor=-1,routeCells=[];
const arrows={left:"←",up:"↑",down:"↓",right:"→"};
function prepareRoute(room){
 const cfg=room?.config,key=cfg&&localConfig(cfg)?[room.id,cfg.hash,cfg.difficulty,room.size,room.slot].join("|"):null;
 if(key===routeKey)return;
 routeKey=key;personalRoute=[];routeCursor=-1;routeCells=[];$("routeNotes").replaceChildren();$("routePreview").hidden=true;
 if(!key)return;
 const chart=window.CHERRY_LEVELS.find(l=>l.id===cfg.song).chart;
 try{personalRoute=CBTeam33.assignedRoute(chart.charts[cfg.difficulty],room.size,room.slot,chart.teamSections?.[cfg.difficulty]||[],room.id);}
 catch(e){$("notice").textContent="No se pudo asignar la ruta de prueba.";routeKey=null;return;}
 $("routeSummary").textContent="P"+(room.slot+1)+" · "+personalRoute.length+" notas asignadas";
 $("routePreview").hidden=false;
}
function renderRoute(room){
 if(!routeKey)return;
 const t=room?.startAt?Math.max(0,(now()-room.startAt)/1000):0;
 let lo=0,hi=personalRoute.length;while(lo<hi){const m=(lo+hi)>>1,n=personalRoute[m];if(n.t+(n.hold||0)+.18<t)lo=m+1;else hi=m;}
 const i=lo;
 if(i!==routeCursor){
  routeCursor=i;routeCells=[];$("routeNotes").replaceChildren();
  for(const n of personalRoute.slice(i,i+4)){
   const cell=document.createElement("div"),arrow=document.createElement("b"),label=document.createElement("small");
   cell.className="routeCue";cell.dataset.shared=String((n.teamWidth||1)>1);arrow.textContent=arrows[n.d]||"?";label.textContent=(n.hold?"Mantener "+n.hold.toFixed(2)+" s":"Toque") + ((n.teamWidth||1)>1?" · Compartida":"");cell.append(arrow,label);$("routeNotes").append(cell);routeCells.push(cell);
  }
 }
 const next=personalRoute[i];$("routePhase").textContent=!next?"Ruta completada":next.t-t>1.25?"Descanso · próxima nota en "+Math.max(0,next.t-t).toFixed(1)+" s":(next.teamWidth||1)>1?"Sección compartida · "+next.teamWidth+" jugadores":"Tu turno";
}
function render(){
 const signed=!!token,s=view.status,offer=view.reservation,room=view.room,active=signed&&["queued","pending","ready"].includes(s);
 $("login").hidden=signed;$("account").hidden=!signed;
 $("status").textContent=!signed?"Sin conexión":room?.status==="scheduled"?"Inicio programado":room?"Preparación de sala":s==="pending"?"Partida encontrada":s==="queued"?"Buscando jugadores…":"Listo para buscar";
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
 preparePreview(signed?room:null);prepareRoute(signed?room:null);tick();
}
function tick(){
 const room=view.room,offer=view.reservation,deadline=room?.startAt||room?.expiresAt||(view.status==="pending"?offer?.expiresAt:0);
 $("clock").hidden=!deadline;renderRoute(room);
 $("preview").hidden=!audioRoom;
 $("preview").disabled=busy||!audioRoom||audio.readyState<1||now()<(room?.startAt||Infinity)||now()>=((room?.startAt||0)+(room?.config?.duration||0)*1000);
 if(audioRoom&&!audio.paused&&room?.startAt&&now()>=room.startAt+(room.config.duration*1000)){audio.pause();$("audioStatus").textContent="Prueba de audio finalizada.";}
 if(deadline){const seconds=Math.max(0,Math.ceil((deadline-now())/1000));$("clock").textContent=room?.status==="scheduled"?(seconds?String(seconds):"Inicio alcanzado · gameplay pendiente"):seconds+" s";}
}
function poll(){clearTimeout(timer);if(token)timer=setTimeout(()=>perform({action:"status"},true),1500)}
async function perform(data,quiet=false){
 if(!token||busy)return;busy=true;clearTimeout(timer);render();
 try{const start=performance.now(),p=await post(callURL,{data},token),end=performance.now();if(!p.result||typeof p.result.status!=="string")throw Error("Respuesta de sala inválida");view=p.result;if(Number.isFinite(view.serverNow)){serverBase=view.serverNow+(end-start)/2;clientBase=end;}if(!quiet)$("notice").textContent="";else if($("notice").dataset.network==="true")$("notice").textContent="";$("notice").dataset.network="false";return true;}
 catch(e){$("notice").textContent="No se pudo completar la solicitud: "+e.message;$("notice").dataset.network=String(quiet);return false;}
 finally{busy=false;render();poll();}
}
$("login").addEventListener("submit",async e=>{e.preventDefault();if(busy)return;busy=true;render();try{const p=await post(authURL,{email:$("email").value,password:$("password").value,returnSecureToken:true});if(!p.idToken)throw Error("Sesión no disponible");token=p.idToken;$("password").value="";$("notice").textContent="";}catch(e){$("notice").textContent="No se pudo conectar: "+e.message;}finally{busy=false;render();}if(token)perform({action:"status"});});
$("signOut").onclick=async()=>{if(busy||!token)return;const left=await perform({action:"leave"});if(!left)return;clearTimeout(timer);token=null;view={status:"idle"};$("notice").textContent="Sesión cerrada.";render()};
$("join").onclick=()=>perform({action:"join",size:Number($("size").value),difficulty:$("difficulty").value});
$("accept").onclick=()=>perform({action:"respond",id:view.reservation.id,accept:true});
$("decline").onclick=()=>perform({action:"respond",id:view.reservation.id,accept:false});
$("loaded").onclick=()=>{const config=localConfig(view.room?.config);if(config)perform({action:"loaded",id:view.room.id,...config});};
audio.addEventListener("loadedmetadata",()=>{if(audioRoom)$("audioStatus").textContent="Audio preparado. Inicia la prueba cuando termine la cuenta regresiva.";tick();});
audio.addEventListener("error",()=>{if(audioRoom)$("audioStatus").textContent="No se pudo preparar el audio de prueba.";});
$("preview").onclick=async()=>{
 const room=view.room,key=audioRoom;if(!key||$("preview").disabled||!room?.startAt)return;
 const target=Math.max(0,(now()-room.startAt)/1000);
 if(!Number.isFinite(audio.duration)||target>=Math.min(audio.duration,room.config.duration))return;
 try{audio.currentTime=target;await audio.play();if(audioRoom===key)$("audioStatus").textContent="Audio de prueba sincronizado con el inicio de sala.";}
 catch(e){if(audioRoom===key)$("audioStatus").textContent="No se pudo reproducir el audio: "+e.message;}
};
$("leave").onclick=()=>perform({action:"leave"});$("size").onchange=render;
setInterval(tick,250);render();
})();
