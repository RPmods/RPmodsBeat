/* Shared RPmods ID: recover existing profiles, isolate guests, optimistic legacy saves. */
(()=>{"use strict";
 if(location.origin!=="https://rpmods.github.io"||!/^\/RPmodsBeat\/(?:index\.html|alpha035\.html)?$/.test(location.pathname)||new URLSearchParams(location.search).has("rpb-gameplay-frame"))return;
 const $=id=>document.getElementById(id),key="rpb.resonance.auth.session.v1",game=()=>window.CBGame;
 let transport=null,busy=false,view="menu",syncPending=false,loadedUid=null,baseline=null,saveChain=Promise.resolve(),pending=0,conflict=false,phase="starting",syncTimer=0;
 const dialog=$("accountDialog"),status=$("accountStatus"),copy=v=>JSON.parse(JSON.stringify(v));
 // Firebase omits empty arrays/objects and can return sparse arrays as maps.
 function canonical(v){if(v===null||v===undefined)return null;if(typeof v!=="object")return v;const out={};for(const k of Object.keys(v).sort()){const c=canonical(v[k]);if(c!==null)out[k]=c;}return Object.keys(out).length?out:null;}
 const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
 function valid(p){return !!p&&typeof p.name==="string"&&p.name.trim().length>0&&p.name.length<=24&&["ruby","neko","guizz","meli","zomby"].includes(p.char)&&["coins","tickets","matches","wins"].every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=100000000);}
 function msg(s){status.textContent=s;}
 function screen(v){view=v;render();msg("");}
 function render(){
  const signed=!!transport?.uid,loaded=signed&&loadedUid===transport.uid;
  $("accountGuest").hidden=signed;$("accountSigned").hidden=!signed;$("rpbOfflineAccount").hidden=true;
  for(const [id,v] of [["accountMenu","menu"],["accountLoginView","login"],["accountRegisterView","register"],["accountRecoverView","recover"]])$(id).hidden=view!==v;
  $("accountOpen").textContent=signed?"Mi cuenta":"Iniciar sesión";$("accountBadge").textContent=signed?"RPMODS ID":"INVITADO";
  $("cloudState").textContent=!signed?"Conecta tu RPmods ID":conflict?"Guardado pendiente · revisa tu cuenta":pending?"Guardando progreso…":loaded?"Progreso de cuenta sincronizado":phase==="missing"?"Cuenta sin perfil · no se ha creado uno nuevo":phase==="error"?"No se pudo recuperar el perfil":"Recuperando progreso…";
  $("accountEmail").textContent=transport?.email||"Cuenta conectada";$("accountUID").textContent=$("profileUID").textContent=transport?.uid||"—";$("copyProfileUID").disabled=!signed;
  $("accountVerification").textContent="Verificación de correo opcional.";
  $("accountVerifySend").hidden=$("accountVerifyRefresh").hidden=true;$("accountRefresh").hidden=!signed;
  $("accountCreateProfile").hidden=!signed||phase!=="missing";
  $("accountRefresh").disabled=busy||pending>0;$("accountCreateProfile").disabled=busy;
  for(const id of ["accountLogin","accountRegister","accountReset","accountLogout"])$(id).disabled=busy||!transport||pending>0;
  $("friendsOpen").disabled=false;$("friendCount").hidden=true;
  $("nameInput").disabled=signed;$("saveProfile").disabled=signed;
  if(signed)$("renameCost").textContent="Nombre de tu cuenta · cambio de nombre pendiente";
 }
 function load(src){return new Promise((ok,fail)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>fail(Error("No se pudo cargar RPmods ID."));document.head.append(s);});}
 function detach(){if(loadedUid){game().restoreGuest();loadedUid=null;}baseline=null;conflict=false;phase="guest";}
 async function hydrate(createName){
  if(!game()?.canSwitch())throw Error("Termina la partida antes de cambiar de cuenta.");
  if(!transport.uid){detach();return;}
  const uid=transport.uid;if(loadedUid&&loadedUid!==uid)detach();
  phase="loading";render();
  try{
   let r=await transport.readProfile();if(uid!==transport.uid)throw Error("La sesión cambió.");
   if(r.value===null&&createName){const profile=game().newProfile(createName);await transport.writeProfile({profile,updatedAt:{".sv":"timestamp"}},r.etag);r=await transport.readProfile();}
   if(r.value===null){phase="missing";msg("No se encontró un perfil guardado. No se ha reemplazado ningún dato. Si esta cuenta es nueva, puedes crear su perfil.");return;}
   if(!valid(r.value?.profile))throw Error("El perfil existente no es compatible. No se ha reemplazado.");
   if(uid!==transport.uid||!game().canSwitch())throw Error("Vuelve a abrir tu cuenta desde el lobby.");
   const profile=copy(r.value.profile);
   for(const k of ["owned","history","gachaHistory"])if(profile[k]&&typeof profile[k]==="object"&&!Array.isArray(profile[k]))profile[k]=Object.keys(profile[k]).sort((a,b)=>Number(a)-Number(b)).map(i=>profile[k][i]);
   game().useProfile(profile);loadedUid=uid;baseline=copy(r.value.profile);phase="ready";conflict=false;
  }catch(e){phase="error";throw e;}finally{render();}
 }
 // No guest profile is written to Firebase. Each update requires the last observed cloud profile
 // and an ETag, preserves other account fields, and stops on concurrent changes.
 function sameSession(uid){try{return JSON.parse(localStorage.getItem(key)||sessionStorage.getItem(key)||"null")?.uid===uid;}catch{return false;}}
 function save(value){
  if(!transport?.uid)return phase==="starting";
  if(!loadedUid||loadedUid!==transport.uid||phase!=="ready"||conflict){msg("Progreso de cuenta no disponible para guardar. Recarga tu perfil.");return true;}
  const uid=loadedUid,draft=copy(value);pending++;render();
  saveChain=saveChain.then(async()=>{
   if(conflict||uid!==transport.uid||uid!==loadedUid||!sameSession(uid))return;
   if(!valid(draft))throw Error("El progreso no tiene un formato válido.");
   const r=await transport.readProfile();if(uid!==transport.uid||uid!==loadedUid||!sameSession(uid))return;
   if(!r.value?.profile||!same(r.value.profile,baseline))throw Error("Tu progreso cambió en otro dispositivo. Recarga la cuenta antes de continuar.");
   if(same(draft,baseline))return;
   await transport.writeProfile({...r.value,profile:draft,updatedAt:{".sv":"timestamp"}},r.etag);
   baseline=draft;
  }).catch(e=>{conflict=true;msg("No se guardó el progreso: "+e.message);}).finally(()=>{pending--;render();});
  return true;
 }
 async function rankList(song,diff,hash){if(!transport?.uid)throw Error("Inicia sesión con RPmods ID para consultar el Top 10.");return transport.rankList(song,diff,hash);}
 async function rankSubmit(song,diff,hash,accuracy,notes){const uid=loadedUid;if(!uid||uid!==transport?.uid)return false;await saveChain;if(uid!==loadedUid||uid!==transport.uid||conflict||!sameSession(uid))throw Error("El récord no se guardó: revisa la sincronización de tu cuenta.");const saved=await transport.rankSubmit(song,diff,hash,accuracy,notes);try{const p=game().profile();if(uid===transport.uid)await transport.request(uid,"PUT",{name:p.name,char:p.char},"publicProfiles");}catch(e){console.warn("Directorio Top 10:",e.message);}return saved;}
 window.RPBAccountProfile={rankList,rankSubmit,save,guard(){if(!transport?.uid||loadedUid===transport.uid&&phase==="ready"&&!conflict)return true;screen("menu");msg("Recupera o recarga el perfil de tu cuenta antes de modificar el progreso.");if(!dialog.open)dialog.showModal();return false;},get signed(){return !!transport?.uid;},get loaded(){return !!loadedUid;},get writable(){return !!loadedUid&&!conflict&&phase==="ready";}};
 async function init(){
  const previous=window.CB_FIREBASE;
  try{await load("firebase-config.js");window.RPB_ACCOUNT_FIREBASE=Object.freeze({...window.CB_FIREBASE});}finally{window.CB_FIREBASE=previous;}
  await load("dev/alpha035/spark-environment.js?v=3");await load("dev/alpha035/spark-transport.js?v=15");
  transport=window.RPBSparkTransport.create();await transport.restore();await hydrate();
 }
 async function act(fn){if(busy||!transport)return;busy=true;render();try{await fn();}catch(e){msg(e.message);}finally{busy=false;render();if(syncPending){syncPending=false;queueMicrotask(sync);}}}
 async function sync(){
  if(!transport)return;if(busy){syncPending=true;return;}
  if(!game()?.canSwitch()||pending){clearTimeout(syncTimer);syncTimer=setTimeout(sync,1200);return;}
  await act(async()=>{await transport.syncSession();if(!transport.uid||loadedUid!==transport.uid){await hydrate();}else if(!conflict){const r=await transport.readProfile();if(r.value?.profile&&!same(r.value.profile,baseline))await hydrate();}});
 }
 function bind(){
  $("friendsOpen").onclick=()=>{if(!transport?.uid){$("accountOpen").click();return;}document.querySelector('.sidebar [data-page="versus"]')?.click();const link=$("rpbOnlineMain"),original=link.getAttribute("href"),url=new URL(link.href);url.searchParams.set("social","1");link.href=url.href;try{link.click();}finally{link.setAttribute("href",original);}};
  $("accountOpen").onclick=()=>{screen("menu");if(!dialog.open)dialog.showModal();};
  document.querySelectorAll("#accountDialog [data-auth-view]").forEach(b=>b.onclick=()=>{if(!busy)screen(b.dataset.authView);});
  $("accountLogin").onclick=()=>act(async()=>{if(!game().canSwitch())throw Error("Termina la partida antes de iniciar sesión.");try{await transport.signIn($("accountMail").value.trim(),$("accountPass").value);await hydrate();if(phase==="ready")msg("¡Bienvenido de nuevo, "+game().profile().name+"!");}finally{$("accountPass").value="";}});
  $("accountRegister").onclick=()=>act(async()=>{if(!game().canSwitch())return;try{const p=$("accountRegisterPass").value,name=$("accountName").value.trim();if(!/^[\p{L}\p{N} _.-]{3,24}$/u.test(name))throw Error("Nombre de 3 a 24 caracteres.");if(p!==$("accountConfirmPass").value)throw Error("Las contraseñas no coinciden.");await transport.register($("accountRegisterMail").value.trim(),p);await hydrate(name);if(phase==="ready")msg("¡Tu RPmods ID está listo!");}finally{$("accountRegisterPass").value=$("accountConfirmPass").value="";}});
  $("accountReset").onclick=()=>act(async()=>{await transport.resetPassword($("accountRecoverMail").value.trim());msg("Si existe la cuenta, recibirás un enlace de recuperación.");});
  $("accountRefresh").onclick=()=>act(async()=>{await saveChain;if(conflict&&!confirm("¿Recargar los datos de la nube? Los cambios sin guardar de esta sesión no se incorporarán."))return;await hydrate();if(phase==="ready")msg("Progreso actualizado.");});
  $("accountCreateProfile").onclick=()=>act(async()=>{if(phase!=="missing")return;const name=prompt("Nombre de jugador para tu cuenta nueva");if(name===null)return;if(!/^[\p{L}\p{N} _.-]{3,24}$/u.test(name.trim()))throw Error("Nombre de 3 a 24 caracteres.");await hydrate(name.trim());});
  $("accountLogout").onclick=()=>act(async()=>{if(!game().canSwitch())return;await saveChain;if(conflict&&!confirm("Hay cambios sin guardar. ¿Cerrar sesión sin incorporarlos?"))return;transport.signOut();detach();screen("menu");msg("Sesión cerrada.");});
  $("copyProfileUID").onclick=()=>act(async()=>{if(transport.uid)await navigator.clipboard.writeText(transport.uid);});
  dialog.addEventListener("close",()=>{$("accountPass").value=$("accountRegisterPass").value=$("accountConfirmPass").value="";});
  window.addEventListener("storage",e=>{if(e.key===key)sync();});
  window.addEventListener("rpb-versus-return",sync);window.addEventListener("focus",sync);
  render();busy=true;render();init().catch(e=>{phase="error";msg(e.message);}).finally(()=>{busy=false;render();});
 }
 if(document.readyState==="loading")window.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();
