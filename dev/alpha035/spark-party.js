/* Persistent casual party, independent of the current Spark match.
   All seat claims and queue publication use conditional writes; the party is never an auth bypass. */
(()=>{"use strict";
const ROOT="rpbSparkPartyV1",TS={".sv":"timestamp"},KEY="rpb.spark.party.v1",codePattern=/^[A-F0-9]{12}$/;
function mount(opts){
 const {transport:t,assign,getSession,getRoom,config,notice,leaveMatch}=opts,$=id=>document.getElementById(id),panel=$("rpbParty");
 if(!panel)return null;
 let id="",party=null,uid="",busy=false,polling=false,holdUntil=0,published="",pending=false,lastRender="",own=null,ownUid="";
 const canAccess=()=>!!t.uid&&(t.accessState===undefined||t.accessState==="ready");
 const members=()=>Object.entries(party?.members||{}).filter(([,p])=>p?.uid).sort((a,b)=>Number(a[0])-Number(b[0]));
 const mine=()=>members().find(([,p])=>p.uid===t.uid),host=()=>party?.meta?.host===t.uid;
 const active=()=>!!party?.launch,valid=()=>t.uid&&t.uid===uid;
 const store=()=>{try{if(id)sessionStorage.setItem(KEY,JSON.stringify({id,uid}));else sessionStorage.removeItem(KEY);}catch{}};
 const reset=()=>{id="";party=null;pending=false;published="";holdUntil=0;store();render()};
 const req=(path,method="GET",value,options={})=>t.request(path,method,value,ROOT,options);
 function render(){
  const list=$("rpbPartySlots"),group=members(),leader=host(),display=id?group:[[0,ownUid===t.uid&&own?own:{uid:t.uid||"local",name:t.uid?"Tu jugador":"Tú · Invitado",char:"ruby"}]],key=JSON.stringify([id,display,t.uid,party?.launch,party?.done,!!getSession()]);
  if(key!==lastRender){lastRender=key;list.replaceChildren();for(let i=0;i<5;i++){
   const card=document.createElement("article"),m=display[i]?.[1];card.className="rpb-party-seat";card.dataset.occupied=m?"yes":"no";
   if(m){const img=document.createElement("img");img.src="../../assets/rig/"+m.char+"/base.png";img.alt="";card.append(img);}
   else{const empty=document.createElement("span");empty.className="rpb-party-empty";empty.textContent="＋";card.append(empty);}
   const label=document.createElement("strong");label.textContent=m?m.name:"Plaza libre";card.append(label);
   const role=document.createElement("small");role.textContent=m?(!id?(t.uid?"Tú · Líder":"Elige tu nombre"):m.uid===party?.meta?.host?(m.uid===t.uid?"Tú · Líder":"Líder"):m.uid===t.uid?"Tú":"Integrante"):"Invita a un amigo";card.append(role);if(!m){const invite=document.createElement("button");invite.type="button";invite.className="rpb-party-invite";invite.textContent="Invitar";invite.disabled=!!getSession();invite.onclick=()=>{if(id)$("rpbPartyCopy").onclick();else $("rpbPartyCreate").onclick();};card.append(invite);}list.append(card);
  }}
  $("rpbPartyCode").textContent=id||"1 / 5 · Equipo local";
  $("rpbPartyCreate").disabled=busy||!!id||!!getSession();
  $("rpbPartyJoin").disabled=busy||!!id||!!getSession();
  $("rpbPartyCopy").disabled=!id;
  $("rpbPartyLeave").disabled=busy||!id||active()||!!getSession();
  $("rpbPartyStart").disabled=busy||!id||!leader||group.length<2||active()||!!getSession();
  $("rpbPartyCancel").disabled=busy||!leader||!active()||!!getRoom()?.start;
  $("rpbPartyState").textContent=!id?"Crea un grupo o únete mediante un código.":active()?(pending?"Reuniendo al equipo para la partida…":"Grupo vinculado a la partida actual"):leader?"Eres el líder · "+group.length+"/5 integrantes":"En el grupo · esperando al líder";
 }
 async function act(fn){if(busy||polling)return;busy=true;render();try{await fn();}catch(e){notice(e.message,"error");}finally{busy=false;render();}}
 async function identity(){const p=(await t.readProfile()).value?.profile;if(!p?.name||!["ruby","neko","guizz","meli","zomby"].includes(p.char))throw Error("Completa tu perfil o entra como invitado.");return {uid:t.uid,name:p.name,char:p.char};}
 async function refresh(){party=await req(id);if(!party?.meta||!mine()){reset();return false;}render();return true;}
 $("rpbPartyCreate").onclick=()=>act(async()=>{
  if(!canAccess()){opts.requestAccess?.();return;}if(id||getSession())return;uid=t.uid;const who=await identity(),next=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,"0")).join("").toUpperCase();
  await req(next+"/meta","PUT",{host:uid,createdAt:TS});
  try{await req(next+"/members/0","PUT",who);}catch(e){try{await req(next,"DELETE",null);}catch{}throw e;}
  id=next;store();await refresh();notice("Grupo creado. Comparte el código con tus amigos.");
 });
 $("rpbPartyJoin").onclick=()=>act(async()=>{
  if(!canAccess()){opts.requestAccess?.();return;}if(id||getSession())return;const next=$("rpbPartyInput").value.trim().toUpperCase();
  if(!codePattern.test(next))throw Error("Introduce un código de grupo válido.");
  const who=await identity(),p=await req(next);if(!p?.meta||p.launch)throw Error("Grupo no disponible.");
  const existing=Object.entries(p.members||{}).find(([,m])=>m?.uid===t.uid);
  if(!existing){let joined=false;for(let i=1;i<5;i++){if(p.members?.[i])continue;const path=next+"/members/"+i,v=await req(path,"GET",undefined,{versioned:true});if(v.value!==null)continue;try{await req(path,"PUT",who,{etag:v.etag});joined=true;break;}catch(e){if(![401,403,412].includes(e.status))throw e;}}if(!joined)throw Error("Grupo lleno o acceso no autorizado.");}
  uid=t.uid;id=next;store();await refresh();notice("Te uniste al grupo.");
 });
 $("rpbPartyCopy").onclick=()=>{if(id)navigator.clipboard.writeText(id).then(()=>notice("Código de grupo copiado.")).catch(()=>notice("Selecciona y copia el código del grupo."));};
 $("rpbPartyLeave").onclick=()=>act(async()=>{if(!id||active()||getSession())return;if(host())await req(id,"DELETE",null);else await req(id+"/members/"+mine()[0],"DELETE",null);reset();});
 $("rpbPartyStart").onclick=()=>act(async()=>{
  if(!host()||active()||getSession()||members().length<2)return;
  const size=Number($("size").value),mode=$("roomSetup").dataset.mode==="private"?"private":"public";
  if(size<members().length)throw Error("Elige un formato con espacio para todo el grupo.");
  pending=true;const chosen=config(mode,size);let s;
  try{s=await t.create(chosen);await req(id+"/launch","PUT",{room:s.id,size,mode,at:TS});party.launch={room:s.id,size,mode,at:t.now()};assign(s,mode==="public");}
  catch(e){pending=false;if(s)try{await t.leave(s.slot);}catch{}throw e;}
 });
 $("rpbPartyCancel").onclick=()=>act(async()=>{if(!host()||!active()||getRoom()?.start)return;if(getSession())await leaveMatch();await req(id+"/launch","DELETE",null);pending=false;published="";holdUntil=0;await refresh();});
 async function tick(){
  if(busy||polling)return;
  if(!t.uid){own=null;ownUid="";if(uid)reset();uid='';render();return;}
  if(uid&&uid!==t.uid)reset();uid=t.uid;
  if(canAccess()&&ownUid!==uid){const current=uid;polling=true;try{const profile=await identity();if(t.uid===current){own=profile;ownUid=current;}}catch{}finally{polling=false;}if(t.uid!==current)return;render();}
  if(!id){try{const saved=JSON.parse(sessionStorage.getItem(KEY)||"null");if(saved?.uid===uid&&codePattern.test(saved.id))id=saved.id;}catch{}if(!id){render();return;}}
  polling=true;try{
   if(!await refresh()||!valid())return;const launch=party.launch;
   if(!launch){pending=false;published="";holdUntil=0;return;}
   const group=members(),done=party.done||{},finished=group.every(([,m])=>done[m.uid]===launch.room);
   if(host()&&(finished||done[uid]===launch.room&&t.now()-launch.at>1800000)){await req(id+"/launch","DELETE",null);pending=false;published="";return;}
   if(done[uid]===launch.room)return;
   if(!getSession()){
    const remote=await t.request(launch.room);
    if(!remote?.meta||remote.start&&t.now()>=remote.start+7000+remote.meta.durationMs){await complete(launch.room);return;}
    const slot=group.findIndex(([,m])=>m.uid===uid);
    if(slot>=0){if(slot===0)pending=true;const s=await t.join(launch.room,slot===0?null:slot);assign(s,launch.mode==="public");}
   }
   if(host()&&getSession()?.id===launch.room&&!getRoom()?.start){
    const r=getRoom(),all=group.every(([,m],i)=>r?.slots?.[i]?.uid===m.uid);
    if(!all){pending=true;if(t.now()-launch.at>45000)notice("Un integrante no se conectó. Cancela y vuelve a buscar.","error");return;}
    if(launch.mode==="public"&&published!==launch.room){pending=true;if(await t.publishPartyMatch(launch.room,launch.size)){published=launch.room;holdUntil=t.now()+8000;}return;}
    pending=false;
   }
  }catch(e){notice("Grupo: "+e.message,"error");}finally{polling=false;render();}
 }
 async function complete(room){if(!id||!valid()||party?.launch?.room!==room)return;try{await req(id+"/done/"+uid,"PUT",room);}catch(e){notice("No se pudo confirmar el regreso del grupo.","error");}}
 const timer=setInterval(tick,2500);window.addEventListener("pagehide",()=>clearInterval(timer),{once:true});render();
 return {tick,complete,render,has:()=>!!id,active,blocks:()=>pending||t.now()<holdUntil,leader:host,reset};
}
window.RPBSparkParty={mount};
})();
