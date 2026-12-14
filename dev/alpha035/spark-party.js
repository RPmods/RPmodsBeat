/* Persistent casual party, independent of the current Spark match.
   All seat claims and queue publication use conditional writes; the party is never an auth bypass. */
(()=>{"use strict";
const ROOT="rpbSparkPartyV1",INBOX="rpbPartyInvitesV1",TS={".sv":"timestamp"},KEY="rpb.spark.party.v1",codePattern=/^[A-F0-9]{12}$/;
const {ids:artists,active:activeArtist,isStored,equippedLook}=window.RPBArtists;
function mount(opts){
 const {transport:t,assign,getSession,getRoom,config,notice,leaveMatch}=opts,$=id=>document.getElementById(id),panel=$("rpbParty");
 if(!panel)return null;
 let completedLocally="",lastOpponents="",pollTask=null,joining=false;
 let id="",party=null,uid="",busy=false,polling=false,holdUntil=0,published="",pending=false,lastRender="",own=null,nextIdentityAt=0,nextAppearanceAt=0;
 const canAccess=()=>!!t.uid&&(t.accessState===undefined||t.accessState==="ready");
 const members=()=>Object.entries(party?.members||{}).filter(([,p])=>p?.uid).sort((a,b)=>Number(a[0])-Number(b[0]));
 const participants=(launch,group=members())=>launch?.seats
  ?Object.values(launch.seats).map(uid=>group.find(([,m])=>m.uid===uid)).filter(Boolean)
  :launch?.opponent
  ?group.filter(([,m])=>m.uid===party?.meta?.host||m.uid===launch.opponent):group;
 const mine=()=>members().find(([,p])=>p.uid===t.uid),host=()=>party?.meta?.host===t.uid;
 const opened=()=>party?.open===true;
 const active=()=>!!party?.launch,valid=()=>t.uid&&t.uid===uid;
 const store=()=>{try{if(id)sessionStorage.setItem(KEY,JSON.stringify({id,uid}));else sessionStorage.removeItem(KEY);}catch{}};
 const reset=()=>{id="";party=null;pending=false;published="";holdUntil=0;nextAppearanceAt=0;store();render()};
 const req=(path,method="GET",value,options={})=>t.request(path,method,value,ROOT,options);
 function render(){
  const list=$("rpbPartySlots"),group=members(),leader=host(),local=own?.uid===t.uid?own:null;
  const display=id?group.map(([slot,m])=>[slot,m.uid===t.uid&&local?local:m]):[[0,local||{uid:t.uid||"local",name:t.uid?"Tu jugador":"Tú · Invitado",char:"ruby"}]];
  const key=JSON.stringify([id,display,t.uid,party?.launch,party?.done,party?.open,!!getSession()]);
  if(key!==lastRender){lastRender=key;list.replaceChildren();for(let i=0;i<5;i++){
   const card=document.createElement("article"),seat=display.find(([slot])=>Number(slot)===i),m=seat?.[1];card.className="rpb-party-seat";card.dataset.occupied=m?"yes":"no";card.dataset.self=m&&(m.uid===t.uid||!id)?"yes":"no";
   if(m){
    const char=activeArtist(m.char),art=document.createElement("div");
    art.className="rpb-party-avatar painted";art.setAttribute("aria-hidden","true");card.append(art);
    if(window.CherryMotion)window.CherryMotion.applyStatic(art,char,char===m.char?equippedLook(char,m.look):{},"idle",true,false);
    else art.style.background=`url("../../assets/rig/${char}/base.png") center / contain no-repeat`;
   }
   else{const empty=document.createElement("span");empty.className="rpb-party-empty";empty.textContent="＋";card.append(empty);}
   const label=document.createElement("strong");label.textContent=m?m.name:"Plaza libre";if(m)label.title=m.name;card.append(label);
   const role=document.createElement("small");role.textContent=m?(!id?(t.uid?"Tú · Líder":"Elige tu nombre"):m.uid===party?.meta?.host?(m.uid===t.uid?"Tú · Líder":"Líder"):m.uid===t.uid?"Tú":"Integrante"):"Invita a un amigo";card.append(role);if(!m){const invite=document.createElement("button");invite.type="button";invite.className="rpb-party-invite";invite.textContent="Invitar";invite.disabled=!!getSession()||!!id&&!leader||active();invite.onclick=()=>{if(!canAccess())opts.requestAccess?.();else opts.openFriends?.();};card.append(invite);}else if(id&&leader&&m.uid!==t.uid&&!active()&&!getSession()){const kick=document.createElement("button");kick.type="button";kick.className="rpb-party-kick";kick.textContent="Expulsar";kick.onclick=()=>act(async()=>{if(!host()||active()||getSession()||!members().some(([slot,v])=>slot===seat[0]&&v.uid===m.uid))return;if(opts.confirm&&!await opts.confirm("Expulsar integrante","¿Expulsar a "+m.name+" del grupo?","Expulsar"))return;await req(id+"/blocked/"+m.uid,"PUT",true);await req(id+"/members/"+seat[0],"DELETE",null);await refresh();notice("Integrante expulsado.");});card.append(kick);}list.append(card);
  }}
  $("rpbPartyCode").textContent=opened()?id:"Solo amigos · "+(id?group.length:1)+"/5";
  const count=id?group.length:1;const privacy=active()?(getRoom()?.start?"En partida":"Buscando partida"):opened()?"Abierto por código":"Solo amigos";$("rpbPartyPrivacy").textContent=privacy+" · "+count+"/5";panel.dataset.visibility=opened()?"open":"private";panel.dataset.phase=active()?"active":"idle";$("rpbPartyShare").hidden=!opened();$("rpbPartyJoinBox").hidden=!!id||!!getSession();$("rpbPartyFriends").disabled=busy||!!getSession()||active()||!!id&&(!leader||count>=5);$("rpbPartyCodeHint").textContent=opened()?"Comparte este código con quien quieras invitar.":"Abre el grupo para permitir el acceso de otros jugadores.";
  $("rpbPartyCreate").textContent=opened()?"Cerrar acceso por código":"Abrir grupo con código";$("rpbPartyCreate").disabled=busy||!!getSession()||active()||!!id&&!leader;
  const joinButton=$("rpbPartyJoin");
  joinButton.disabled=busy||!!id||!!getSession();
  joinButton.textContent=joining?"Uniéndote…":"Unirme";
  joinButton.setAttribute("aria-busy",String(joining));
  $("rpbPartyCopy").disabled=!id||!opened();$("rpbPartyCopy").hidden=!opened();$("rpbPartyInvites").disabled=!!getSession();$("rpbPartyLeave").textContent=leader?"Disolver grupo":"Salir del grupo";
  $("rpbPartyLeave").disabled=busy||!id||active()||!!getSession();
  const duel=$("rpbPartyDuel"),opponents=$("rpbPartyDuelOpponent"),format=$("rpbPartyFormat"),lineup=$("rpbPartyLineup");
  format.children[1].disabled=count<4;
  format.children[2].disabled=count<3;
  if(format.selectedOptions[0]?.disabled)format.value="duel";
  $("rpbPartyRivalLabel").hidden=format.value!=="duel";
  lineup.hidden=format.value==="duel";
  $("rpbPartyCreatePrivate").hidden=!!id||!!getSession();
  $("rpbPartyCreatePrivate").disabled=busy;
  duel.hidden=!id||!leader||count<2||active()||!!getSession();
  const rivals=group.filter(([,m])=>m.uid!==t.uid);
  const signature=JSON.stringify([format.value,rivals.map(([,m])=>[m.uid,m.name])]);
  if(signature!==lastOpponents){
   lastOpponents=signature;
   const selected=opponents.value;
   opponents.replaceChildren(...rivals.map(([,m])=>{
    const option=document.createElement("option");
    option.value=m.uid;option.textContent=m.name;return option;
   }));
   opponents.value=rivals.some(([,m])=>m.uid===selected)?selected:rivals[0]?.[1].uid||"";
   lineup.replaceChildren();
   if(!lineup.hidden)for(const [index,[,m]] of rivals.entries()){
    const row=document.createElement("label"),field=document.createElement("select");
    row.textContent=m.name;field.dataset.uid=m.uid;
    for(const [value,label] of format.value==="pairs"?[["ally","Mi equipo"],["rival","Rival"],["out","En espera"]]:[["rival","Participa"],["out","En espera"]]){
     const option=new Option(label,value);field.append(option);
    }
    field.value=format.value==="pairs"?["ally","rival","rival","out"][index]:"rival";
    field.onchange=render;row.append(field);lineup.append(row);
   }
  }
  const choices=lineup.querySelectorAll?.("select")||[];
  const countByRole=role=>[...choices].filter(field=>field.value===role).length;
  const rivalsCount=countByRole("rival");
  const validFormat=format.value==="duel"?!!opponents.value:format.value==="pairs"?countByRole("ally")===1&&rivalsCount===2:rivalsCount>=2;
  const displayFormat=format.value==="free"?Array(1+rivalsCount).fill("1").join("v"):format.value==="pairs"?"2v2":"1v1";
  const formatStatus=validFormat?"Formato "+displayFormat+" · quien quede en espera conserva su plaza.":format.value==="pairs"?"Selecciona un compañero y dos rivales.":"Selecciona al menos dos rivales.";
  if($("rpbPartyFormatStatus").textContent!==formatStatus)$("rpbPartyFormatStatus").textContent=formatStatus;
  $("rpbPartyDuelStart").disabled=busy||duel.hidden||!validFormat;
  $("rpbPartyStart").disabled=busy||!id||!leader||group.length<2||active()||!!getSession();
  $("rpbPartyCancel").disabled=busy||!leader||!active()||!!getRoom()?.start;$("rpbPartyCancel").hidden=!leader||!active()||!!getRoom()?.start;$("rpbPartyLeave").hidden=!id||active()||!!getSession();
  $("rpbPartyState").textContent=!id?"Puedes buscar partida solo o formar un equipo.":active()?((party.launch.opponent||party.launch.seats)&&!participants(party.launch).some(([,m])=>m.uid===t.uid)?"Hay una partida interna en curso. Sigues en el grupo.":pending?"Esperando a los jugadores…":party.launch.opponent?"Duelo 1v1 del grupo":"Grupo vinculado a la partida actual"):leader?"Eres el líder · "+group.length+"/5 integrantes":"En el grupo · esperando al líder";
 }
 async function act(fn){if(busy)return;busy=true;render();try{await pollTask;return await fn();}catch(e){notice(e.message,"error");return false;}finally{busy=false;render();}}
 async function identity(){
  const account=t.uid,p=(await t.readProfile()).value?.profile;
  if(account!==t.uid)throw Error("La sesión cambió.");
  if(!p?.name||!isStored(p.char))throw Error("Completa tu perfil o entra como invitado.");
  const look=artists.includes(p.char)?equippedLook(p.char,p.looks?.[p.char]):{};
  return {uid:account,name:p.name,char:p.char,...(Object.keys(look).length?{look}:{})};
 }
 async function syncAppearance(){
  const [slot,member]=mine()||[];
  if(!member||own?.uid!==t.uid||getSession()||t.now()<nextAppearanceAt)return;
  if(member.name===own.name&&member.char===own.char&&JSON.stringify(equippedLook(member.char,member.look))===JSON.stringify(own.look||{}))return;
  const path=id+"/members/"+slot;
  try{
   const current=await req(path,"GET",undefined,{versioned:true});
   if(!valid()||current.value?.uid!==t.uid)return;
   await req(path,"PUT",own,{etag:current.etag});
   if(valid())party.members[slot]=own;
  }catch(e){
   // Older Firebase rules accept the member's identity and can reject optional cosmetics.
   if(e.status!==412)nextAppearanceAt=t.now()+60000;
  }
 }
 async function refresh(){try{party=await req(id);}catch(e){if(e.status===401||e.status===403){reset();notice("Ya no perteneces a este grupo.");return false;}throw e;}if(!party?.meta||!mine()){reset();notice("Ya no perteneces a este grupo.");return false;}render();return true;}
 async function ensureGroup(){
  if(id)return;uid=t.uid;own=await identity();const {look,...who}=own,next=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,"0")).join("").toUpperCase();
  await req(next+"/meta","PUT",{host:uid,createdAt:TS});
  try{await req(next+"/members/0","PUT",who);}catch(e){try{await req(next,"DELETE",null);}catch{}throw e;}
  id=next;store();await refresh();
 }
 $("rpbPartyFriends").onclick=()=>{if(!canAccess())opts.requestAccess?.();else opts.openFriends?.();};
 $("rpbPartyCreatePrivate").onclick=()=>act(async()=>{
  if(!canAccess()){opts.requestAccess?.();return;}
  if(id||getSession())return;
  await ensureGroup();notice("Grupo creado. Ya puedes invitar a tus amigos.");
 });
 $("rpbPartyCreate").onclick=()=>act(async()=>{if(!canAccess()){opts.requestAccess?.();return;}if(getSession()||active()||id&&!host())return;await ensureGroup();await req(id+"/open","PUT",!opened());await refresh();notice(opened()?"Grupo abierto por código.":"Acceso por código cerrado.");});
 async function inviteFriend(other,groupCode){return act(async()=>{
  if(!canAccess()){opts.requestAccess?.();return false;}
  if(getSession()||active()||id&&!host())throw Error("Solo el líder de un grupo disponible puede invitar.");
  if(groupCode&&groupCode!==id)throw Error("Esta solicitud corresponde a un grupo anterior.");
  if(id&&members().length>=5)throw Error("El grupo ya tiene cinco integrantes.");
  await ensureGroup();await t.request(other+"/"+id,"PUT",t.uid,INBOX);
  notice("Invitación enviada al amigo.");return true;
 });}
 async function joinGroup(next,invited=false){
  if(!canAccess()){opts.requestAccess?.();return;}if(id||getSession())throw Error("Sal de tu grupo o partida antes de unirte a otro.");
  if(!codePattern.test(next))throw Error("Introduce un código de grupo válido.");
  own=await identity();const {look,...who}=own,p=await req(next);if(!p?.meta||p.launch||p.blocked?.[t.uid]||(!invited&&p.open!==true))throw Error("Grupo no disponible o cerrado.");
  const existing=Object.entries(p.members||{}).find(([,m])=>m?.uid===t.uid);
  if(!existing){let joined=false;for(let i=1;i<5;i++){if(p.members?.[i])continue;const path=next+"/members/"+i,v=await req(path,"GET",undefined,{versioned:true});if(v.value!==null)continue;try{await req(path,"PUT",who,{etag:v.etag});joined=true;break;}catch(e){if(![401,403,412].includes(e.status))throw e;}}if(!joined)throw Error("Grupo lleno o acceso no autorizado.");}
  uid=t.uid;id=next;store();if(!await refresh())return false;
  // Membership is committed before the inbox cleanup. A cleanup failure
  // must not turn a successful join into a failed response.
  if(invited)await t.request(t.uid+"/"+next,"DELETE",null,INBOX).catch(()=>{});
  notice("Te uniste al grupo.","success");return true;
 }
 $("rpbPartyJoin").onclick=async()=>{
  if(busy||joining)return;
  joining=true;
  const status=$("rpbPartyJoinStatus");
  status.textContent="Conectando con el grupo…";
  try{
   const joined=await act(()=>joinGroup($("rpbPartyInput").value.trim().toUpperCase()));
   if(joined)$("rpbPartyCodesClose")?.click?.();
   else status.textContent="No se pudo entrar. Revisa el código y si el grupo admite jugadores.";
  }finally{
   joining=false;render();
  }
 };
 let copyTimer=0;
 $("rpbPartyCopy").onclick=async()=>{if(!id||!opened())return;const code=id,button=$("rpbPartyCopy");clearTimeout(copyTimer);try{await navigator.clipboard.writeText(code);if(id!==code||!opened())return;button.textContent="✓ Código copiado";button.dataset.copied="yes";$("rpbPartyCopyStatus").textContent="Código copiado al portapapeles.";notice("Código de grupo copiado.","success");}catch{if(id!==code||!opened())return;$("rpbPartyCopyStatus").textContent="No se pudo copiar. Selecciona el código y cópialo manualmente.";button.textContent="Copiar código";delete button.dataset.copied;}copyTimer=setTimeout(()=>{button.textContent="Copiar código";delete button.dataset.copied;$("rpbPartyCopyStatus").textContent="";},3000);};
 $("rpbPartyLeave").onclick=()=>act(async()=>{if(!id||active()||getSession())return;if(host())await req(id,"DELETE",null);else await req(id+"/members/"+mine()[0],"DELETE",null);reset();});
 async function launchMatch(mode,size,opponent,formation){
  pending=true;
  const chosen={...config(mode,size),...(opponent?{duelParty:id,duelOpponent:opponent}:formation?{groupMatch:id,...formation}:{})};
  let s;
  try{
   s=await t.create(chosen);
   const launch={room:s.id,size,mode,at:TS,...(opponent?{opponent}:formation||{})};
   await req(id+"/launch","PUT",launch);
   party.launch={...launch,at:t.now()};assign(s,mode==="public");
  }catch(e){
   pending=false;
   if(s)try{await t.request(s.id,"DELETE",null);t.stop?.();}catch{}
   if((opponent||formation)&&[401,403].includes(e.status))throw Error("La partida de grupo requiere actualizar las reglas de Versus en Firebase.");
   throw e;
  }
 }
 $("rpbPartyStart").onclick=()=>act(async()=>{
  if(!host()||active()||getSession()||members().length<2)return;
  const size=Number($("size").value),mode=$("roomSetup").dataset.mode==="private"?"private":"public";
  if(mode!=="public")return;
  if(size<members().length)throw Error("Elige un formato con espacio para todo el grupo.");
  await launchMatch(mode,size);
 });
 $("rpbPartyFormat").onchange=render;
 $("rpbPartyDuelForm").onsubmit=event=>{
  event.preventDefault();
  return act(async()=>{
   if(!host()||active()||getSession())return;
   const format=$("rpbPartyFormat").value;
   if(format!=="duel"){
    const entries=[...$("rpbPartyLineup").querySelectorAll("select")].filter(field=>members().some(([,m])=>m.uid===field.dataset.uid));
    const allies=entries.filter(field=>field.value==="ally").map(field=>field.dataset.uid);
    const rivals=entries.filter(field=>field.value==="rival").map(field=>field.dataset.uid);
    if(format==="pairs"&&(allies.length!==1||rivals.length!==2))throw Error("Elige un compañero y dos rivales para el 2v2.");
    if(format==="free"&&rivals.length<2)throw Error("Elige al menos dos rivales para todos contra todos.");
    const seats=Object.fromEntries([uid,...allies,...rivals].map((member,index)=>[index,member]));
    return launchMatch("private",Math.ceil(Object.keys(seats).length/2),null,{format,seats});
   }
   const rival=$("rpbPartyDuelOpponent").value;
   if(rival===t.uid||!members().some(([,m])=>m.uid===rival))throw Error("Elige a un integrante del grupo.");
   await launchMatch("private",1,rival);
  });
 };
 $("rpbPartyCancel").onclick=()=>act(async()=>{if(!host()||!active()||getRoom()?.start)return;if(getSession())await leaveMatch();await req(id+"/launch","DELETE",null);pending=false;published="";holdUntil=0;await refresh();});
 async function reconcile(){
  if(busy||polling)return;
  if(!t.uid){own=null;nextIdentityAt=0;if(uid)reset();uid='';render();return;}
  if(uid&&uid!==t.uid)reset();uid=t.uid;
  if(canAccess()&&(own?.uid!==uid||!active()&&!getSession()&&t.now()>=nextIdentityAt)){
   const current=uid;polling=true;try{own=await identity();nextIdentityAt=t.now()+15000;}catch{}finally{polling=false;}
   if(t.uid!==current)return;render();
  }
  if(!id){try{const saved=JSON.parse(sessionStorage.getItem(KEY)||"null");if(saved?.uid===uid&&codePattern.test(saved.id))id=saved.id;}catch{}if(!id){render();return;}}
  polling=true;try{
   if(!await refresh()||!valid())return;const launch=party.launch;
   if(!launch){pending=false;published="";holdUntil=0;await syncAppearance();return;}
   const group=participants(launch),done=party.done||{},finished=group.every(([,m])=>done[m.uid]===launch.room);
   if(host()&&(finished||done[uid]===launch.room&&t.now()-launch.at>1800000)){await req(id+"/launch","DELETE",null);pending=false;published="";return;}
   if((launch.opponent||launch.seats)&&host()&&group.some(([,m])=>m.uid!==uid&&done[m.uid]===launch.room)&&!getRoom()?.start&&getSession()?.id===launch.room){
    await leaveMatch();await req(id+"/launch","DELETE",null);await refresh();
    notice("Un jugador salió antes de iniciar la partida interna.");return;
   }
   if(!group.some(([,m])=>m.uid===uid)||done[uid]===launch.room)return;if(completedLocally===launch.room){await complete(launch.room);return;}
   if(!getSession()){
    const remote=await t.request(launch.room);const ownSeat=Object.entries(remote?.slots||{}).find(([,m])=>m?.uid===uid)?.[0];if(ownSeat!==undefined&&Number.isFinite(remote?.departures?.[ownSeat])){await complete(launch.room);return;}
    if(!remote?.meta||remote.start&&t.now()>=remote.start+7000+remote.meta.durationMs){await complete(launch.room);return;}
    const slot=group.findIndex(([,m])=>m.uid===uid);
    if(slot>=0){if(slot===0)pending=true;const s=await t.join(launch.room,slot===0||launch.opponent?null:slot);assign(s,launch.mode==="public");}
   }
   if(host()&&getSession()?.id===launch.room&&!getRoom()?.start){
    const r=getRoom(),all=group.every(([,m],i)=>r?.slots?.[i]?.uid===m.uid);
    if(!all){pending=true;if(t.now()-launch.at>45000)notice("Un integrante no se conectó. Cancela y vuelve a buscar.","error");return;}
    if(launch.mode==="public"&&published!==launch.room){pending=true;if(await t.publishPartyMatch(launch.room,launch.size)){published=launch.room;holdUntil=t.now()+8000;}return;}
    pending=false;
   }
  }catch(e){notice("Grupo: "+e.message,"error");}finally{polling=false;render();}
 }
 function tick(){
  if(busy)return;
  if(!pollTask)pollTask=reconcile().finally(()=>{pollTask=null;});
  return pollTask;
 }
 async function complete(room){if(!id||!valid()||party?.launch?.room!==room||!participants(party.launch).some(([,m])=>m.uid===uid))return;completedLocally=room;try{await req(id+"/done/"+uid,"PUT",room);}catch(e){notice("No se pudo confirmar el regreso del grupo.","error");}}
 function releaseOnClose(){
  if(!id||!valid()||!mine())return;
  if(active())return;
  t.writeOnClose?.(host()?id:id+"/members/"+mine()[0],"DELETE",null,ROOT);
  try{sessionStorage.removeItem(KEY);}catch{}
 }
 async function leave(){
  if(!id||!valid()||!mine()||active())return;
  await req(host()?id:id+"/members/"+mine()[0],"DELETE",null);
  reset();
 }
 setInterval(tick,2500);
 window.addEventListener("pagehide",event=>{if(!event.persisted&&!opts.isReloading?.())releaseOnClose();});
 render();
 return {tick,complete,render,inviteFriend,leave,joinOpen:code=>act(async()=>{
  const candidate=await req(code).catch(e=>{if(e.status!==403)throw e;return null;});
  return candidate?.open===true?joinGroup(code):false;
 }),acceptInvite:code=>act(()=>joinGroup(code,true)),currentCode:()=>id,has:()=>!!id,count:()=>id?members().length:1,availableCode:()=>id&&host()&&!active()&&!getSession()&&members().length<5?id:"",active,blocks:()=>pending||t.now()<holdUntil,leader:host,appearance:id=>members().find(([,m])=>m.uid===id)?.[1],reset};
}
window.RPBSparkParty={mount};
})();
