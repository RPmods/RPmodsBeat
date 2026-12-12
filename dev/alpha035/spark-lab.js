/* Local-first experimental casual rooms. No callable functions or per-note requests. */
(()=>{"use strict";
const $=id=>document.getElementById(id),environment=window.RPBSparkEnvironment?.resolve(location,window.RPB_SPARK_STAGING,window.CB_FIREBASE),allowed=!!environment;
$("blocked").hidden=allowed;$("workspace").hidden=!allowed;if(!allowed)return;
window.RPB_SPARK_ENVIRONMENT=environment.kind;
if(environment.kind==="production"){$("onlineHeading").textContent="Versus Arena";$("onlineAccountHeading").textContent="Elige tu partida";$("onlineDescription").textContent="Tu ritmo, tu equipo. Desafía a otros artistas de 1v1 a 5v5 en partidas casuales.";}
const transport=RPBSparkTransport.create({allowGuest:true}),Core=RPBSparkCore,Team=CBTeam33;
let partyController=null;
const expertRoutes=window.RPBExpertRoutes;
const catalog=expertRoutes.onlineTracks;
const stagedExpert=new URLSearchParams(location.search).get("rpb-expert")==="1";
const expandedExpertEnabled=()=>environment.kind==="production"?transport.expertCatalog:stagedExpert;
const availableSongs=()=>Object.keys(catalog).filter(song=>expandedExpertEnabled()||catalog[song].legacy);
let leavingMatch=false,departureRetry=false;const announcedDepartures=new Set();let lastPeerRender="",departureNoticeTimer=0;
let session=null,room=null,model=null,ledger=null,computed=null,dirty=true,accepted={},sequence=0,finalAck=false,writeBusy=false,lastWrite=-Infinity,busy=false,prepared=false,running=false,epoch=0;
const frame=$("frame"),overlay=$("frameOverlay");let audioHeld=false;
function arenaAudio(playing){if(audioHeld===playing)return;audioHeld=playing;if(embedded)parent.postMessage({type:"rpb-versus-audio",playing},location.origin);}
function framePhase(phase,label){overlay.dataset.phase=phase;text("frameTitle",label);}
// Assign the reflected hidden attribute only on an actual visibility transition.
function showFrame(visible){
 if(overlay.hidden!==visible)return;
 overlay.hidden=!visible;
 if(embedded)parent.postMessage({type:"rpb-versus-layout",playing:visible},location.origin);
}
function resultSnapshot(){const m=room.meta,virtual=bots(),traces=Object.fromEntries(Object.entries(accepted).map(([k,v])=>[k,v.trace]));traces[session.slot]=accepted[session.slot]?.final?accepted[session.slot].trace:ledger.snapshot();for(const slot of virtual)traces[slot]=virtualTrace(slot,m.durationMs);const confirmed=Array.from({length:m.size*2},(_,slot)=>virtual.includes(slot)||(slot===session.slot?finalAck||accepted[slot]?.final:accepted[slot]?.final)).filter(Boolean).length;return {traces:Array.from({length:m.size*2},(_,slot)=>traces[slot]||""),scores:Core.calculate(model,traces,room.start+7000).teamScores,confirmed,total:m.size*2};}
async function finalResults(current,stamp){framePhase("results","Versus · Sincronizando resultados");const end=room.start+7000+room.meta.durationMs,deadline=performance.now()+Math.max(0,end-transport.now())+10000;while(session===current&&stamp===epoch&&room?.start){void flush();if(session!==current||stamp!==epoch||!room?.start)return null;const result=resultSnapshot();if(transport.now()>=end&&(result.confirmed===result.total||performance.now()>=deadline)){framePhase("results","Versus · Resultado");$("closeFrame").textContent="Volver a Versus";return result;}if(performance.now()>=deadline)return result;await new Promise(resolve=>setTimeout(resolve,250));}return null;}
const storageKey=()=>transport.uid?"rpb-alpha035-dev.spark."+transport.uid:null;
let savedTrace=null,lastComputed=-Infinity;
function text(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
function saved(){try{const k=storageKey();return k?JSON.parse(sessionStorage.getItem(k)||"null"):null;}catch{return null;}}
function save(){if(!session||!room||!ledger)return;const trace=ledger.snapshot();const next=JSON.stringify({id:session.id,slot:session.slot,hash:room.meta.hash,start:room.start||0,trace,expires:room.meta.createdAt+1800000});if(next===savedTrace)return;try{sessionStorage.setItem(storageKey(),next);savedTrace=next;}catch{}}
function forget(){try{const k=storageKey();if(k)sessionStorage.removeItem(k);}catch{}savedTrace=null;}
window.addEventListener("pagehide",save);
document.addEventListener("visibilitychange",()=>{if(document.hidden)save();});
function notice(s,tone="info"){text("notice",s);$("notice").dataset.tone=tone;}
const embedded=environment.kind==="production"&&parent!==window&&location.origin==="https://rpmods.github.io";
if(embedded){
 document.body.dataset.arenaEmbedded="";
 $("onlineBack").textContent="‹ Modos de Versus";
 const resize=new ResizeObserver(([entry])=>parent.postMessage({type:"rpb-versus-layout",height:entry.target.getBoundingClientRect().height},location.origin));
 resize.observe(document.querySelector("main"));
}
let searchTimer=0,publicMatch=false,autoFailed=false,autoLaunchFailed=false,nextCoordinatorAttempt=0;const production=environment.kind==="production",mixed=production||(environment.kind==="emulator"&&new URLSearchParams(location.search).get("rpb-mixed")==="1"),automatic=production||(environment.kind==="emulator"&&new URLSearchParams(location.search).get("rpb-auto")==="1");
let searchStarted=0,cpuCount=0,cpuSeed="";
function stopSearch(){clearTimeout(searchTimer);searchTimer=0;searchStarted=0;cpuCount=0;cpuSeed="";}
const messageDialog=$("arenaMessage");
let messageResolve=null;
function dismissMessage(answer){if(!messageResolve)return;const done=messageResolve;messageResolve=null;if(messageDialog.open)messageDialog.close();done(answer);}
function ask(title,body,accept,cancel="Cancelar"){if(messageResolve)dismissMessage(false);text("arenaMessageTitle",title);text("arenaMessageText",body);text("arenaMessageAccept",accept);text("arenaMessageCancel",cancel);messageDialog.showModal();return new Promise(resolve=>{messageResolve=resolve;});}
$("arenaMessageAccept").onclick=()=>dismissMessage(true);$("arenaMessageCancel").onclick=$("arenaMessageClose").onclick=()=>dismissMessage(false);messageDialog.addEventListener("cancel",e=>{e.preventDefault();dismissMessage(false);});
async function returnLobby(){if(busy)return;if(session&&!(await ask("Volver al lobby","Saldrás de la sala actual. Tu cuenta seguirá conectada.","Volver al lobby","Continuar aquí")))return;await act(async()=>{stopSearch();if(session&&production&&room?.start){await exitMatch();if(session)return;}else{if(session){if(room?.meta?.duelParty)await partyController?.complete(session.id);await transport.leave(session.slot);}forget();clear();}if(embedded)parent.postMessage({type:"rpb-versus-close"},location.origin);else{try{sessionStorage.setItem("rpb.resonance.return","1");}catch{}location.replace("../../index.html?resume=lobby");}});}
$("onlineBack").onclick=e=>{e.preventDefault();returnLobby();};
window.addEventListener("message",e=>{
 if(!embedded||e.origin!==location.origin||e.source!==parent)return;
 if(e.data?.type==="rpb-versus-request-close")returnLobby();
 if(e.data?.type==="rpb-versus-open-friends")$("arenaSocialOpen").click();
});
function offerFallback(config,current){stopSearch();searchStarted=performance.now();cpuSeed=current.id;}
function bots(){const virtual=room?.meta?.publicMatch?Core.filledSlots(room.slots,room.meta.size,transport.now()-room.meta.createdAt,!!room.prepareAt||!!room.start):[];return [...new Set([...virtual,...Object.keys(room?.departures||{}).map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<room.meta.size*2)])];}
function virtualTrace(slot,elapsed){const route=model.routes[slot%model.size],departed=room.departures?.[slot];return Number.isFinite(departed)?Core.takeoverTrace(route,session.id,slot,elapsed,Math.max(0,departed-room.start-7000),accepted[slot]?.trace||""):Core.botTrace(route,session.id,slot,elapsed);}
function renderPeerFeed(){if(!production||!running||!session||!room?.start||!model)return;const snapshot=scores(),nodes=[];for(let i=0;i<room.meta.size*2;i++){if(i===session.slot)continue;const team=i<room.meta.size?"cherry":"nova",peer=snapshot.teamPerformance?.[team]?.[i%room.meta.size],uid=room.slots?.[i]?.uid;if(!peer)continue;const name=profileNames.get(uid)|| (uid?"Jugador "+(i%room.meta.size+1):CB31.roster(session.id)[(team==="nova"?5:0)+i%room.meta.size]);const bot=Number.isFinite(room.departures?.[i]);const grade=peer.lastAction?.grade;nodes.push({name,team,bot,grade,hits:peer.hits,misses:peer.judged-peer.hits});if(bot&&!announcedDepartures.has(i)){announcedDepartures.add(i);const toast=$("arenaDepartureToast");toast.textContent=name+" salió de la partida. Un bot ocupa su lugar.";toast.hidden=false;clearTimeout(departureNoticeTimer);departureNoticeTimer=setTimeout(()=>toast.hidden=true,5000);}}const key=JSON.stringify(nodes);if(key===lastPeerRender)return;lastPeerRender=key;const list=$("arenaPeerFeed");list.hidden=false;list.replaceChildren();for(const v of nodes){const el=document.createElement("span");el.dataset.team=v.team;el.dataset.grade=v.grade||"";el.textContent=v.name+(v.bot?" · BOT":"")+" · "+({perfect:"Perfect",great:"Great",good:"Good",miss:"Fallo"}[v.grade]||"En espera")+" · "+v.hits+" ✓ / "+v.misses+" ✕";list.append(el);}}
const profileNames=new Map(),profileArts=new Map(),profilePending=new Set();
function fetchNames(){for(const slot of Object.values(room?.slots||{})){const id=slot?.uid;if(!id||profileNames.has(id)||profilePending.has(id))continue;profilePending.add(id);(id===transport.uid?transport.readProfile().then(x=>x.value?.profile):transport.publicProfile(id)).then(p=>{if(p?.name)profileNames.set(id,String(p.name).slice(0,24));else profileNames.set(id,"");if(p?.char)profileArts.set(id,{char:RPBArtists.active(p.char),...(id===transport.uid?{looks:p.looks||{}}:{look:RPBArtists.equippedLook(p.char,p.look)})});lastRoster="";}).catch(()=>{profileNames.set(id,"");}).finally(()=>profilePending.delete(id));}}
function config(){const m=room?.meta;return m?{song:m.song,title:catalog[m.song]?.title,duration:m.durationMs/1000,hash:m.hash,revision:m.revision,difficulty:m.difficulty,size:m.size}:null;}
function view(){const c=config();if(!c||!session)return null;return {id:session.id,size:c.size,slot:session.slot%c.size,team:session.slot<c.size?"cherry":"nova",status:room.start?"scheduled":"loading",startAt:room.start?room.start+7000:null,config:c,identity:{name:profileNames.get(transport.uid)||"Jugador",...(profileArts.get(transport.uid)||{})},roster:Array.from({length:c.size*2},(_,slot)=>{const member=room.slots?.[slot],index=slot%c.size,side=slot>=c.size;const publicArt=profileArts.get(member?.uid),groupArt=partyController?.appearance(member?.uid);
 const char=groupArt?.char||publicArt?.char,look=RPBArtists.equippedLook(char,groupArt?.look||publicArt?.look);
 return {name:member?(groupArt?.name||profileNames.get(member.uid)||"Jugador "+(index+1)):CB31.roster(session.id)[(side?5:0)+index],char,look};}),ownReceipts:[...ledger.snapshot()].flatMap((g,i)=>g==="-"?[]:[i]),...scores(true)};}
function scores(force=false){
 if(!model||!ledger)return {};
 if(!computed||(dirty||room?.start&&bots().length)&&(force||performance.now()-lastComputed>=100)){lastComputed=performance.now();const traces=Object.fromEntries(Object.entries(accepted).map(([k,v])=>[k,v.trace]));traces[session.slot]=ledger.snapshot();if(room.start)for(const slot of bots())traces[slot]=virtualTrace(slot,Math.max(0,transport.now()-room.start-7000));computed=Core.calculate(model,traces,(room.start||0)+7000);dirty=false;}
 return {...computed,performance:computed.teamPerformance[session.slot<model.size?"cherry":"nova"][session.slot%model.size]};
}
let arenaReturnTimer=0;
function arenaReturn(){
 const cover=document.getElementById('rpbArenaReturn');if(!cover)return;
 clearTimeout(arenaReturnTimer);cover.hidden=false;if(embedded)parent.postMessage({type:"rpb-versus-layout",playing:true},location.origin);cover.classList.remove('leaving');setTimeout(()=>{if(!cover.hidden&&!running)arenaAudio(false);},4250);void cover.offsetWidth;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 arenaReturnTimer=setTimeout(()=>{cover.classList.add('leaving');arenaReturnTimer=setTimeout(()=>{cover.hidden=true;if(embedded)parent.postMessage({type:"rpb-versus-layout",playing:!overlay.hidden},location.origin);},reduced?140:600);},5000);
}
function closeFrame(){const wasVisible=!overlay.hidden;if(!wasVisible)arenaAudio(false);epoch++;try{frame.contentWindow?.CBGame?.demoAbort()}catch{}showFrame(false);delete overlay.dataset.phase;frame.removeAttribute("src");$("closeFrame").textContent="Salir de partida";$("workspace").inert=false;prepared=running=false;if(wasVisible)arenaReturn();}
function clear(){departureRetry=false;announcedDepartures.clear();lastPeerRender="";$("arenaPeerFeed").hidden=true;$("arenaDepartureToast").hidden=true;stopSearch();publicMatch=false;autoFailed=false;autoLaunchFailed=false;nextCoordinatorAttempt=0;closeFrame();session=room=model=ledger=computed=null;accepted={};sequence=0;finalAck=false;lastWrite=-Infinity;dirty=true;}
function consume(data){
 if(!session)return;if(!data?.meta){if(room){forget();clear();transport.stop();notice("La sala se cerró.");}return;}
 const m=data.meta,entry=catalog[m.song],level=CHERRY_LEVELS.find(l=>l.id===m.song);
 const expanded=expertRoutes.isOnlineVersion(m);
 if(!entry||!level||m.hash!==entry.hash&&!expanded||m.durationMs!==entry.durationMs||m.revision!==Team.revision||data.slots?.[session.slot]?.uid!==transport.uid){forget();clear();transport.stop();notice('Sala incompatible o puesto no disponible.');return;}
 room=data;dirty=true;if(mixed)publicMatch=!!m.publicMatch||publicMatch;if(production)fetchNames();
 if(!model){const original=CBChart.withAlphaChords(level),chart=expanded?expertRoutes.expand(m.song,original):original;
 if(!chart||expanded&&expertRoutes.hash(entry.hash,chart)!==m.hash){forget();clear();transport.stop();notice("Actualiza el juego para abrir esta ruta de Experto.","error");return;}
 model=Core.buildRoom(chart,config(),session.id,Team);const old=data.scores?.[session.slot];const initial=old&&Core.validTrace(old.trace,model.routes[session.slot%m.size])?old.trace:"";const route=model.routes[session.slot%m.size],checkpoint=saved();
 const match=checkpoint&&checkpoint.id===session.id&&checkpoint.slot===session.slot&&checkpoint.hash===m.hash&&checkpoint.start===(data.start||0)&&checkpoint.expires>transport.now();
 const merged=match&&!old?.final?Core.recoverTrace(initial,checkpoint.trace,route,transport.now()-data.start-7000):initial;
 ledger=Core.createLedger(route,initial);for(let i=0;i<merged.length;i++)if(merged[i]!=="-"&&(initial[i]===undefined||initial[i]==="-"))ledger.record(i,({p:"perfect",g:"great",o:"good",m:"miss"})[merged[i]]);
 sequence=old?.seq||0;finalAck=old?.final===true;if(match&&merged!==initial)notice("Notas pendientes recuperadas.");}
 for(const [slot,s] of Object.entries(data.scores||{})){
  const i=Number(slot),previous=accepted[slot];if(!s||!Number.isInteger(i)||i<0||i>=m.size*2||!data.start||!Number.isFinite(s.at)||!Core.checkPlausible(s.trace,model.routes[i%m.size],s.at-data.start-7000)||previous&&(s.seq<previous.seq||!Core.extendsTrace(previous.trace,s.trace)))continue;
  if(!previous||s.seq>previous.seq){accepted[slot]=s;dirty=true;}
  if(i===session.slot){sequence=Math.max(sequence,s.seq);finalAck=finalAck||s.final===true;const local=ledger.snapshot();if(!Core.extendsTrace(s.trace,local)||finalAck&&local!==s.trace){const merged=finalAck?s.trace:Core.recoverTrace(s.trace,local,ledger.route,transport.now()-data.start-7000);ledger=Core.createLedger(ledger.route,s.trace);for(let j=0;j<merged.length;j++)if(merged[j]!== '-'&&(s.trace[j]===undefined||s.trace[j]==='-'))ledger.record(j,({p:'perfect',g:'great',o:'good',m:'miss'})[merged[j]]);dirty=true;}ledger.ack(s.trace);}
 }
 save();render();
}
transport.subscribe((data)=>consume(data));
async function act(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){notice(e.message,"error");}finally{busy=false;render();}}
function assign(s){clear();profileNames.clear();profileArts.clear();session=s;consume(transport.data);}
const authDialog=$("authDialog");
function authView(view){for(const [id,v] of [["authWarning","warning"],["login","login"],["register","register"],["recover","recover"]])$(id).hidden=view!==v; text("authTitle",view==="warning"?"Acceso a Versus":view==="register"?"Crear RPmods ID":view==="recover"?"Recuperar contraseña":"RPmods ID");text("authStatus","");if(!authDialog.open)authDialog.showModal();}
function closeAuth(){if(busy)return;for(const id of ["password","registerPassword","registerConfirm"])$(id).value="";if(authDialog.open)authDialog.close();}
$("authClose").onclick=$("warningCancel").onclick=closeAuth;
$("openGuest").onclick=()=>authView("warning");
authDialog.addEventListener("cancel",e=>{e.preventDefault();closeAuth();});
for(const id of ["openLogin","warningLogin","registerBack","recoverBack"])$(id).onclick=()=>authView("login");
for(const id of ["openRegister","warningRegister","loginRegister"])$(id).onclick=()=>authView("register");
$("loginRecover").onclick=()=>{$("recoverEmail").value=$("email").value;authView("recover");};
async function authAction(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){text("authStatus",e.message);}finally{busy=false;render();}}
function finishAuth(){if(authDialog.open)authDialog.close();const checkpoint=saved();if(checkpoint?.id&&checkpoint.expires>transport.now()){$("code").value=checkpoint.id;if(production)arenaMode("private");notice("Puedes recuperar tu sala anterior con el código guardado.");}else{forget();notice("");}}
$("login").onsubmit=e=>{e.preventDefault();authAction(async()=>{try{await transport.signIn($("email").value.trim(),$("password").value);finishAuth();}finally{$("password").value="";}});};
$("register").onsubmit=e=>{e.preventDefault();authAction(async()=>{try{if($("registerPassword").value!==$("registerConfirm").value)throw Error("Las contraseñas no coinciden.");const result=await transport.register($("registerEmail").value.trim(),$("registerPassword").value);finishAuth();notice("¡Tu RPmods ID está listo!","success");}finally{$("registerPassword").value=$("registerConfirm").value="";}});};
$("recover").onsubmit=e=>{e.preventDefault();authAction(async()=>{await transport.resetPassword($("recoverEmail").value.trim());text("authStatus","Si existe una cuenta, recibirás un enlace para restablecer la contraseña.");});};
$("verifySend").onclick=()=>act(async()=>{await transport.resendVerification();notice("Correo de verificación enviado. Revisa también la carpeta de spam.");});
$("verifyCheck").onclick=()=>act(async()=>{await transport.verifyAgain();notice("");});
$("guestForm").onsubmit=e=>{e.preventDefault();authAction(async()=>{await transport.signGuest($("guestName").value);finishAuth();notice("Invitado conectado. Ya puedes buscar partidas.","success");});};
function requireAccess(fn){if(!transport.uid){authView("warning");return;}if(transport.accessState!=="ready"){notice("Completa la comprobación de tu cuenta antes de jugar.");$("accessNotice").scrollIntoView({block:"nearest"});return;}return act(fn);}
if(environment.kind!=="production")authView("login");else{const initialAuth=new URLSearchParams(location.search).get("auth");busy=true;transport.restore().then(restored=>{if(restored){finishAuth();if(!saved()?.id)notice("Bienvenido de nuevo a Resonance.","success");if(new URLSearchParams(location.search).get("social")==="1")setTimeout(()=>{$("arenaSocialOpen").click();},0);}else if(["login","register"].includes(initialAuth))authView(initialAuth);}).catch(()=>notice("No se pudo recuperar la sesión. Inténtalo nuevamente.","error")).finally(()=>{busy=false;render();});}
$("signOut").onclick=()=>act(async()=>{if(session&&production&&room?.start){await exitMatch();if(session)return;}else if(session){if(room?.meta?.duelParty)await partyController?.complete(session.id);await transport.leave(session.slot);}forget();clear();transport.signOut();});
function updateSongPreview(){const song=$("songChoice").value;const item=catalog[song];if(!item)return;const path="../../"+item.path+"cover.jpg";if($("arenaSongCover").getAttribute("src")!==path)$("arenaSongCover").src=path;text("arenaSongTitle",item.title);text("arenaSongLength",Math.floor(item.durationMs/60000)+":"+String(Math.floor(item.durationMs/1000)%60).padStart(2,"0"));}
let catalogExpanded;
function renderSongCatalog(){
 const expanded=expandedExpertEnabled();if(catalogExpanded===expanded)return;catalogExpanded=expanded;
 const select=$("songChoice"),prior=select.value,ids=availableSongs();
 select.replaceChildren(...ids.map(song=>new Option(catalog[song].title,song)));
 if(ids.includes(prior))select.value=prior;
 text("arenaCatalogStatus",ids.length+" canciones · selección automática al buscar partida.");
 updateSongPreview();
}
$("songChoice").addEventListener("change",updateSongPreview);renderSongCatalog();if(!production)$("privateOptions").open=true;
function matchConfig(song,difficulty,size){
 const item=catalog[song],hash=expandedExpertEnabled()&&difficulty==="hard"?item.expertHash:item.hash;
 return {song,hash,durationMs:item.durationMs,revision:Team.revision,size,difficulty};
}
function selectedConfig(){return matchConfig($("songChoice").value,$("difficulty").value,Number($("size").value));}
function publicConfig(size){const ids=availableSongs(),song=ids[Math.floor(Math.random()*ids.length)];return {...matchConfig(song,"hard",size),publicMatch:true};}
$("create").onclick=()=>requireAccess(async()=>assign(await transport.create(selectedConfig())));
$("match").onclick=()=>requireAccess(async()=>{const choice=mixed?publicConfig(Number($("size").value)):selectedConfig();notice("Buscando rivales para tu siguiente actuación…");assign(await transport.match(choice));publicMatch=true;notice("Buscando participantes…");if(mixed)offerFallback(choice,session);});
$("join").onclick=()=>requireAccess(async()=>assign(await transport.join($("code").value.trim().toUpperCase())));
$("leave").onclick=()=>{if(production&&room?.start)return exitMatch();return act(async()=>{if(session){if(room?.meta?.duelParty)await partyController?.complete(session.id);await transport.leave(session.slot);}forget();clear();notice("Saliste de la sala.");});};
$("ready").onclick=()=>act(()=>transport.ready(session.slot));
$("start").onclick=()=>{if(partyController?.blocks())return;act(()=>automatic&&!room?.prepareAt?transport.prepare():transport.start());};
async function exitMatch(){const current=session;if(!current){closeFrame();return;}if(leavingMatch)return;if(!production){closeFrame();render();void flush();return;}leavingMatch=true;try{const started=!!room?.start,finished=started&&transport.now()>=room.start+7000+room.meta.durationMs;await flush();if(started&&!finished)await transport.depart(current.slot);await partyController?.complete(current.id);await transport.leave(current.slot);if(session===current){forget();clear();notice(finished?"Partida finalizada. Puedes buscar otra.":"Saliste de la partida. Tu equipo continúa jugando.");}}catch(e){departureRetry=true;closeFrame();notice("No se pudo confirmar la salida. Pulsa Salir de sala para reintentar.","error");}finally{leavingMatch=false;render();}}
$("closeFrame").onclick=()=>{(async()=>{if(running&&overlay.dataset.phase!=="results"&&!(await ask("Salir de la partida","Tu equipo seguirá jugando y un bot ocupará tu lugar.","Salir","Seguir jugando")))return;await exitMatch();})();};
async function prepareResources(){
 const current=session,stamp=++epoch;$("closeFrame").hidden=true;framePhase("boot","Versus · Preparando escenario");showFrame(true);$("workspace").inert=true;if(automatic)arenaAudio(true);notice("Preparando canción…");
 try{
 const api=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>finish(Error("Tiempo de carga agotado")),90000);function finish(err){clearTimeout(timeout);frame.removeEventListener("load",loaded);err?reject(err):resolve(frame.contentWindow.CBGame);}function loaded(){if(epoch!==stamp||!frame.contentWindow?.CBGame?.demoPrepare)finish(Error("Motor no disponible"));else finish();}frame.addEventListener("load",loaded);frame.src="../../alpha035.html?rpb-gameplay-frame=1&v=beta253";});
 if(session!==current||stamp!==epoch)return;
 framePhase("loading","Versus · Cargando canción");const ok=await api.demoPrepare(view(),{localFirst:true,now:transport.now,submit:()=>null,record:(i,g)=>{if(session===current&&ledger.record(i,g))dirty=true;},snapshot:()=>session===current?scores():null,results:()=>finalResults(current,stamp),exit:()=>{if(session===current)void exitMatch();}},matchMedia("(max-width:700px),(pointer:coarse)").matches?"mobile":"pc");
 if(!ok||session!==current||stamp!==epoch)throw Error("No se pudo preparar el gameplay");
 prepared=true;framePhase("ready","Versus · Esperando al equipo");if(!automatic){showFrame(false);$("workspace").inert=false;}notice(production?"Recursos preparados. Esperando al equipo…":"Canción preparada. Confirma que estás listo.");if(automatic&&!room?.start)await transport.ready(current.slot);
 }catch(e){if(session===current&&stamp===epoch)closeFrame();throw e;}
}
$("prepare").onclick=()=>act(async()=>{autoFailed=false;await prepareResources();});
async function launchMatch(){if(!prepared||!room?.start)return;arenaAudio(true);framePhase("playing","Versus · Inicio sincronizado");const current=session,stamp=epoch;running=true;$("closeFrame").hidden=true;showFrame(true);$("workspace").inert=true;const started=await frame.contentWindow.CBGame.demoStart(view());if(session!==current||stamp!==epoch)return;if(!started){running=false;arenaAudio(false);showFrame(false);$("workspace").inert=false;autoLaunchFailed=true;throw Error("Pulsa Jugar para habilitar el audio y entrar.");}framePhase("playing","Versus · Partida");$("closeFrame").hidden=false;}
$("launch").onclick=()=>act(launchMatch);
async function coordinate(){if(!automatic||busy||leavingMatch||departureRetry||!session||!room||!transport.connected||running||messageResolve||partyController?.blocks()||performance.now()<nextCoordinatorAttempt)return;const m=room.meta,virtual=bots(),full=Array.from({length:m.size*2},(_,i)=>!!room.slots?.[i]||virtual.includes(i)).every(Boolean),all=full&&Array.from({length:m.size*2},(_,i)=>room.slots?.[i]?.ready===true||virtual.includes(i)).every(Boolean),host=m.host===transport.uid;if(room.start&&transport.now()>=room.start+7000+m.durationMs)return;if(!room.start&&!room.prepareAt&&publicMatch&&host&&full){nextCoordinatorAttempt=performance.now()+2500;await act(()=>transport.prepare());return;}if((room.prepareAt||room.start)&&!prepared&&!autoFailed){await act(async()=>{try{await prepareResources();}catch(e){autoFailed=true;throw e;}});return;}if(room.prepareAt&&!room.start&&host&&all&&prepared){nextCoordinatorAttempt=performance.now()+2500;await act(()=>transport.start());return;}if(room.start&&prepared&&!autoLaunchFailed)await act(launchMatch);}
async function flush(){
 if(!session||!ledger||!room?.start||finalAck||writeBusy||!transport.connected)return;
 const now=transport.now(),start=room.start+7000,end=start+room.meta.durationMs,final=now>=end;
 if(now<start||(!final&&!ledger.dirty)||performance.now()-lastWrite<1950)return;
 if(!Core.checkPlausible(ledger.snapshot(),ledger.route,now-start))return;
 const current=session,trace=ledger.snapshot(),seq=sequence+1;writeBusy=true;lastWrite=performance.now();
 try{await transport.send(current.slot,{seq,trace,final});if(session===current){sequence=Math.max(sequence,seq);ledger.ack(trace);finalAck=finalAck||final;notice("");}}
 catch(e){if(session===current)notice("Reconectando… La canción continúa.");}
 finally{writeBusy=false;render();}
}
$("copyRoomCode").onclick=async()=>{if(!session)return;try{await navigator.clipboard.writeText(session.id);notice("Código copiado.");}catch{notice("Selecciona y copia el código de sala.");}};
let lastRoster="";
let socialBusy=false,socialDirectoryUid=null;
function arenaMode(mode){$("roomSetup").dataset.mode=mode;for(const b of $("arenaModes").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.mode===mode));if(mode==="private")$("privateOptions").open=true;}
function updateFormats(){const count=Math.max(1,partyController?.count()||1);if(Number($("size").value)<count)$("size").value=String(count);for(const o of $("size").options)o.disabled=Number(o.value)<count;for(const b of $("arenaFormats").children){b.setAttribute("aria-pressed",String(b.dataset.size===$("size").value));b.disabled=$("size").disabled||Number(b.dataset.size)<count;}}
if(production){
 document.body.dataset.rpbPublic="yes";$("arenaModes").hidden=$("arenaFormats").hidden=$("arenaSocialOpen").hidden=false;arenaMode(new URLSearchParams(location.search).get("mode")==="private"?"private":"public");
 for(const b of $("arenaModes").querySelectorAll("button"))b.onclick=()=>arenaMode(b.dataset.mode);
 for(let i=1;i<=5;i++){const b=document.createElement("button");b.type="button";b.dataset.size=String(i);b.textContent=i+"v"+i;b.setAttribute("aria-label",i+" contra "+i);b.onclick=()=>{$("size").value=String(i);$("size").dispatchEvent(new Event("change",{bubbles:true}));updateFormats()};$("arenaFormats").append(b);}
 $("size").addEventListener("change",updateFormats);
 $("rpbPartyDuel").addEventListener("toggle",()=>{if($("rpbPartyDuel").open&&!$("rpbPartyDuel").hidden)arenaMode("private");});
}
const socialDialog=$("arenaSocial");
async function socialAction(fn){if(socialBusy)return;socialBusy=true;const uid=transport.uid;try{if(!uid)throw Error("Inicia sesión para continuar.");await fn(uid);if(transport.uid!==uid)throw Error("La cuenta cambió. Vuelve a abrir Amigos.");}catch(e){text("arenaSocialStatus",e.message||"No se pudo completar la operación.");}finally{socialBusy=false;}}
async function refreshSocial(uid){
 if(socialDirectoryUid!==uid){await transport.socialDirectory();socialDirectoryUid=uid;}
 const links=await transport.socialLinks()||{},entries=Object.entries(links).filter(([id,v])=>/^[-_a-zA-Z0-9]{1,128}$/.test(id)&&["accepted","pending-in","pending-out"].includes(v?.status));
 const profiles=await Promise.all(entries.map(([id])=>transport.publicProfile(id).catch(()=>null)));
 if(transport.uid!==uid||!socialDialog.open)return;
 $("arenaFriends").replaceChildren();$("arenaRequests").replaceChildren();
 entries.forEach(([id,v],i)=>{const row=document.createElement("div");row.className="social-row";const artist=profiles[i],portrait=document.createElement("span"),name=document.createElement("strong");
 portrait.className="arena-friend-avatar";portrait.setAttribute("aria-hidden","true");
 if(artist?.char&&window.CherryMotion)CherryMotion.applyStatic(portrait,RPBArtists.active(artist.char),RPBArtists.equippedLook(artist.char,artist.look),"idle",false,false);
 name.textContent=artist?.name||id;row.append(portrait,name);
 const state=document.createElement("small");state.textContent=v.status==="accepted"?"Amigo":v.status==="pending-in"?"Solicitud recibida":"Solicitud enviada";row.append(state);
 const actions=document.createElement("div");actions.className="actions";
 function button(label,action){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>socialAction(async u=>{await transport.socialFriend(id,action);await refreshSocial(u);text("arenaSocialStatus","Lista actualizada.");});actions.append(b);}
 if(v.status==="accepted"&&partyController){const invite=document.createElement("button");invite.type="button";invite.textContent="Invitar al grupo";invite.onclick=()=>{socialDialog.close();partyController.inviteFriend(id);};actions.append(invite);}
 if(v.status==="pending-in")button("Aceptar","accept");
 button(v.status==="accepted"?"Eliminar":v.status==="pending-in"?"Rechazar":"Cancelar","remove");row.append(actions);$(v.status==="accepted"?"arenaFriends":"arenaRequests").append(row);});
 for(const [id,label] of [["arenaFriends","Todavía no tienes amigos."],["arenaRequests","Sin solicitudes pendientes."]])if(!$(id).children.length){const p=document.createElement("p");p.dataset.listEmpty="";p.textContent=label;$(id).append(p);}
}
$("arenaSocialOpen").onclick=()=>{if(!transport.uid){authView("warning");return;}if(!socialDialog.open)socialDialog.showModal();text("arenaSocialUID",transport.uid);text("arenaSocialStatus","Cargando amigos…");$("arenaFriends").replaceChildren();$("arenaRequests").replaceChildren();socialAction(async uid=>{await refreshSocial(uid);text("arenaSocialStatus","");});};
$("arenaSocialClose").onclick=()=>socialDialog.close();
$("arenaSocialRefresh").onclick=()=>socialAction(async uid=>{await refreshSocial(uid);text("arenaSocialStatus","Lista actualizada.");});
$("arenaSocialCopy").onclick=async()=>{try{await navigator.clipboard.writeText(transport.uid||"");text("arenaSocialStatus","ID copiado.");}catch{text("arenaSocialStatus","Selecciona y copia tu ID.");}};
$("arenaFriendForm").onsubmit=e=>{e.preventDefault();socialAction(async uid=>{const query=$("arenaFriendID").value.trim();
 if(!query)throw Error("Escribe el nombre exacto o RPmods ID.");
 let other=/^[-_a-zA-Z0-9]{1,128}$/.test(query)&&await transport.publicProfile(query)?query:"";
 if(!other){
  const results=await transport.findPublicProfiles(query);
  const ids=Object.keys(results).filter(id=>id!==uid&&/^[-_a-zA-Z0-9]{1,128}$/.test(id));
  if(ids.length!==1)throw Error(ids.length?"Hay varios jugadores con ese nombre. Usa su RPmods ID.":"No se encontró ese jugador. Comprueba el nombre o ID.");
  other=ids[0];
 }
 if(other===uid)throw Error("No puedes agregarte a ti mismo.");await transport.socialFriend(other,"add");$("arenaFriendID").value="";await refreshSocial(uid);text("arenaSocialStatus","Solicitud enviada.");});};
$("arenaSocialPrivate").onclick=()=>{
 socialDialog.close();
 if(session){$("roomPanel").scrollIntoView({block:"start"});return;}
 const control=$(partyController?.has()?"rpbPartyFriends":"rpbPartyCreatePrivate");
 control.scrollIntoView({block:"nearest"});control.focus();
 if(!partyController?.has())control.click();
};
$("shareRoomCode").onclick=async()=>{if(!session||publicMatch)return;const code=session.id,msg="Únete a mi sala privada de RPmods Beat: "+code+" — https://rpmods.github.io/RPmodsBeat/";try{if(navigator.share)await navigator.share({title:"RPmods Beat",text:msg});else{await navigator.clipboard.writeText(msg);notice("Invitación copiada. Compártela con tus amigos.");}}catch(e){if(e.name!=="AbortError")notice("Comparte el código mostrado en la sala.");}};
function render(){
 renderSongCatalog();
 const signed=!!transport.uid,m=room?.meta,start=room?.start?room.start+7000:0,end=start+(m?.durationMs||0),now=transport.now(),finished=!!start&&now>=end;
 $("workspace").dataset.signed=signed?"yes":"no";$("workspace").dataset.inRoom=session?"yes":"no";$("roomPanel").hidden=false;$("roomSetup").hidden=!!session;
 const access=transport.accessState,ready=access==="ready";text("accountState",!signed?"Invitado · elige tu nombre":ready?(transport.guest?"Invitado online":"RPmods ID conectado"):"Sesión iniciada");$("openGuest").hidden=!production||signed;$("openGuest").disabled=busy;$("openLogin").hidden=$("openRegister").hidden=signed;$("signOut").hidden=!signed;$("accessNotice").hidden=!signed||ready;
 $("verifySend").hidden=access!=="verification";$("verifyCheck").disabled=$("verifySend").disabled=busy;
 const messages={verification:"Verifica tu correo electrónico antes de participar. Después pulsa Volver a comprobar.",rules:"Tu cuenta está conectada, pero el servidor aún no permite acceder a Versus. El administrador debe actualizar las reglas de partidas.",connection:"No se pudo comprobar el acceso al servidor. Revisa tu conexión e inténtalo nuevamente.",checking:"Comprobando el acceso…"};text("accessText",messages[access]||"");
 for(const id of ["loginSubmit","registerSubmit","recoverSubmit","authClose","openLogin","openRegister","warningLogin","warningRegister","warningCancel","loginRegister","loginRecover","registerBack","recoverBack"])$(id).disabled=busy;
 const partySize=partyController?.count()||1,grouped=partySize>1,partyActive=!!partyController?.active(),isLeader=!partyController?.has()||partyController.leader();
 for(const id of ["create","match","join","size","songChoice","difficulty"])$(id).disabled=busy||!!session||partyActive||(["create","match","join"].includes(id)&&grouped)||(["size","songChoice","difficulty"].includes(id)&&!isLeader);
 if(production){$("roomSetup").dataset.grouped=grouped?"yes":"no";$("rpbPartyStart").hidden=!grouped||!!session;text("rpbPartyStart",$("roomSetup").dataset.mode==="private"?"Crear sala con el equipo":"Buscar partida en equipo");text("arenaPlayHint",!signed?"Puedes jugar como invitado con solo un nombre.":!ready?"Comprueba tu acceso antes de jugar.":partyActive?"Tu equipo ya está vinculado a una partida.":grouped&&!isLeader?"El líder selecciona el formato e inicia la partida.":grouped?partySize+" jugadores en tu equipo · elige "+partySize+"v"+partySize+" o superior.": "Puedes buscar rivales sin invitar a nadie.");}
 $("signOut").disabled=busy;$("guestSubmit").disabled=busy;text("guestSubmit",busy?"Conectando…":"Jugar como invitado");$("guestForm").hidden=!production;if(production){updateFormats();for(const b of $("arenaModes").children)b.disabled=busy||!!session||partyActive||!isLeader;$("arenaSocialOpen").disabled=busy||running;}
 if(socialDialog.open&&(!signed||$("arenaSocialUID").textContent!==transport.uid))socialDialog.close();
 $("status").textContent=!signed?"Elige una modalidad":!ready?"Acceso pendiente":!session?"Listo para jugar":!room?"Conectando sala…":finished?"Partida finalizada":start?now<start?"Inicio en "+Math.ceil((start-now)/1000)+" s":"Partida en curso":room?.prepareAt?"Preparando escenario":publicMatch?"Buscando jugadores":"Esperando jugadores";
 const groupDuel=!!room?.meta?.duelParty;
 text("roomCode",groupDuel?"Duelo privado del grupo":session&&(!publicMatch||!production)?"Código: "+session.id:"");
 $("copyRoomCode").hidden=!session||groupDuel||(publicMatch&&production);
 $("shareRoomCode").hidden=!production||!session||groupDuel||publicMatch||!!room?.start;
 const virtual=bots(),preview=virtual.length,cpuNames=preview?CB31.roster(session.id):[];
 $("searchWait").hidden=!publicMatch||(!searchStarted&&!room?.meta?.publicMatch)||!!room?.prepareAt||!!room?.start;const elapsed=Math.max(0,Math.floor((room?.meta?.publicMatch?now-room.meta.createdAt:performance.now()-searchStarted)/1000));text("searchTime",String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0"));if(m)$("searchProgress").value=(Object.values(room.slots||{}).filter(Boolean).length+preview)/(m.size*2)*100;
 const rosterKey=JSON.stringify([session?.slot,m?.size,room?.slots,virtual,[...profileNames]]);
 if(rosterKey!==lastRoster){
  lastRoster=rosterKey;
  const roster=$("roster");
  if(!m){if(roster.childElementCount)roster.replaceChildren();}
  else{
   // Preserve the actual slot elements when names, readiness or CPU occupancy change.
   // A stable DOM avoids focus loss, animation restarts and transient detached geometry.
   if(roster.children.length!==2||Array.from(roster.children).some(team=>team.children.length!==m.size+1)){
    const fragment=document.createDocumentFragment();
    for(let side=0;side<2;side++){
     const team=document.createElement("div");team.className="team";
     const heading=document.createElement("strong");heading.textContent=side?"TEAM NOVA":"TEAM CHERRY";team.append(heading);
     for(let i=0;i<m.size;i++){const el=document.createElement("div");el.className="slot";el.append(document.createElement("span"),document.createElement("span"));team.append(el);}
     fragment.append(team);
    }
    roster.replaceChildren(fragment);
   }
   for(let side=0;side<2;side++)for(let i=0;i<m.size;i++){
    const slot=side*m.size+i,s=room.slots?.[slot],el=roster.children[side].children[i+1],bot=virtual.includes(slot);
    const flags={ready:s?.ready?"yes":"no",occupied:s?"yes":"no",self:slot===session.slot?"yes":"no",cpu:bot?"yes":"no"};
    for(const [key,value] of Object.entries(flags))if(el.dataset[key]!==value)el.dataset[key]=value;
    const name=slot===session.slot?"Tú":s?(profileNames.get(s.uid)||"Jugador "+(i+1)):bot?cpuNames[side?5+i:i]:"Buscando…";
    const state=s?.ready?"✓":s?"…":bot?"✓":"—";
    if(el.children[0].textContent!==name)el.children[0].textContent=name;
    if(el.children[1].textContent!==state)el.children[1].textContent=state;
   }
  }
 }
 const all=!!m&&Array.from({length:m.size*2},(_,i)=>room.slots?.[i]?.ready===true||virtual.includes(i)).every(Boolean);
 const full=!!m&&Array.from({length:m.size*2},(_,i)=>!!room.slots?.[i]||virtual.includes(i)).every(Boolean);$("prepare").hidden=automatic?!autoFailed:!m||prepared||running||finished;$("ready").hidden=automatic||!m||!!start||!!room?.slots?.[session?.slot]?.ready;
 $("start").hidden=!m||!!start||m.host!==transport.uid||(automatic&&(!!room?.prepareAt||!!m.publicMatch));$("launch").hidden=!m||!start||!prepared||running||finished||(automatic&&!autoLaunchFailed);$("leave").hidden=!session;text("leave",publicMatch&&!room?.prepareAt&&!room?.start?"Cancelar búsqueda":"Salir de sala");
 $("prepare").disabled=busy;$("ready").disabled=busy||!prepared||!transport.connected;$("start").disabled=busy||!(automatic?full:all)||!transport.connected;$("launch").disabled=busy;$("leave").disabled=busy;
 text("roomProgress",m?(Object.values(room.slots||{}).filter(Boolean).length+preview)+"/"+m.size*2+" jugadores"+(room.prepareAt||start?" · "+(Object.values(room.slots||{}).filter(x=>x?.ready).length+preview)+"/"+m.size*2+" preparados":" · Esperando equipo"):"Elige una modalidad para comenzar");const s=scores();text("scores",s.teamScores&&(!production||start)?"Cherry "+s.teamScores.cherry.total+" · Nova "+s.teamScores.nova.total+" · Tus aciertos "+s.performance.hits:"");
 text("net",session?(transport.connected?"Conectado":"Reconectando…"):"");
 $("result").hidden=!finished;if(finished){const count=Object.values(accepted).filter(x=>x.final).length+preview,total=m.size*2;$("result").textContent=(count===total?"Resultado final":"Esperando resultados · "+count+"/"+total)+" · "+(s.teamScores.cherry.total===s.teamScores.nova.total?"Empate":s.teamScores.cherry.total>s.teamScores.nova.total?"Cherry gana":"Nova gana");}
}
window.addEventListener("storage",e=>{if(!production||e.key!=="rpb.resonance.auth.session.v1"||e.newValue!==null||transport.guest)return;clear();transport.signOut();notice("Tu sesión se ha cerrado.","info");render();});
if(production){$("workspace").prepend($("rpbParty"));$("rpbParty").hidden=false;partyController=window.RPBSparkParty?.mount({transport,openFriends:()=>$("arenaSocialOpen").click(),confirm:ask,requestAccess:()=>{if(!transport.uid)authView("warning");else if(transport.accessState!=="ready")notice("Comprueba tu conexión y el acceso a Versus.","error");},getSession:()=>session,getRoom:()=>room,assign:(s,isPublic)=>{assign(s);publicMatch=isPublic;render();},config:(mode,size)=>{if(mode==="private")return {...selectedConfig(),size};return publicConfig(size);},notice,leaveMatch:async()=>{if(session){if(room?.meta?.duelParty)await partyController?.complete(session.id);await transport.leave(session.slot);}forget();clear();}});}
setInterval(()=>{render();renderPeerFeed();},200);setInterval(coordinate,350);setInterval(()=>{save();flush();},2000);render();
})();
