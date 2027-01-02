/* Shared RPmods ID: recover existing profiles, isolate guests, optimistic legacy saves. */
(()=>{"use strict";
 if(location.origin!=="https://rpmods.github.io"||!/^\/RPmodsBeat\/(?:index\.html|alpha035\.html)?$/.test(location.pathname)||new URLSearchParams(location.search).has("rpb-gameplay-frame"))return;
 const $=id=>document.getElementById(id),key="rpb.resonance.auth.session.v1",game=()=>window.CBGame;
 let transport=null,busy=false,view="menu",syncPending=false,loadedUid=null,baseline=null,cloudRecord=null,baselineEtag=null,saveChain=Promise.resolve(),pending=0,conflict=false,phase="starting",syncTimer=0,saveTimer=0,queuedSaves=[],flushingSaves=false,resolveSaveCycle=null;
 // Batch synchronous rewards without moving the deadline on each new save.
 const SAVE_COALESCE_MS=24;
 const dialog=$("accountDialog"),status=$("accountStatus"),copy=v=>JSON.parse(JSON.stringify(v));
 // Firebase omits empty arrays/objects and can return sparse arrays as maps.
 function canonical(v){if(v===null||v===undefined)return null;if(typeof v!=="object")return v;const out={};for(const k of Object.keys(v).sort()){const c=canonical(v[k]);if(c!==null)out[k]=c;}return Object.keys(out).length?out:null;}
 const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
 function valid(p){return !!p&&typeof p.name==="string"&&p.name.trim().length>0&&p.name.length<=24&&window.RPBArtists.isStored(p.char)&&["coins","tickets","matches","wins"].every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=100000000);}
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
  const canVerify=signed&&!transport.guest&&!!transport.email;
  for(const id of ["accountVerifySend","accountVerifyRefresh"]){
   $(id).hidden=!canVerify;
   $(id).disabled=busy||!canVerify;
  }
  $("accountRefresh").hidden=!signed||(!conflict&&phase==="ready");
  $("accountLogout").hidden=true;
  if(transport?.protectedProject&&loaded){
   $("rankOpen").title="Top 10 en modo de lectura";
   $("accountVerification").textContent="Tus partidas, compras y tiradas se sincronizan como progreso privado sin verificar. No se publican en el Top 10.";
   if(!conflict&&!pending)$("cloudState").textContent="Progreso privado sincronizado · sin verificar";
  }
  document.dispatchEvent(new CustomEvent("rpb-account-state",{detail:{signed,pending,busy,phase,conflict}}));
  $("accountCreateProfile").hidden=!signed||phase!=="missing";
  $("accountRefresh").disabled=busy||pending>0;$("accountCreateProfile").disabled=busy;
  for(const id of ["accountLogin","accountRegister","accountReset","accountLogout"])$(id).disabled=busy||!transport||pending>0;
  $("friendsOpen").disabled=false;$("friendCount").hidden=true;
  $("nameInput").disabled=signed;$("saveProfile").disabled=signed;
  if(signed)$("renameCost").textContent="Nombre de tu cuenta · cambio de nombre pendiente";
 }
 function load(src){return new Promise((ok,fail)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>fail(Error("No se pudo cargar RPmods ID."));document.head.append(s);});}
 function detach(){if(loadedUid){window.RPBWallet?.reset();game().restoreGuest();loadedUid=null;}baseline=null;cloudRecord=null;baselineEtag=null;unsaved=null;conflict=false;phase="guest";}
 async function hydrate(createName){
  if(!game()?.canSwitch())throw Error("Termina la partida antes de cambiar de cuenta.");
  if(!transport.uid){detach();return;}
  const uid=transport.uid;if(loadedUid&&loadedUid!==uid)detach();
  phase="loading";render();
  try{
   let r=await transport.readProfile();if(uid!==transport.uid)throw Error("La sesión cambió.");
   if(r.value===null&&createName){const profile=game().newProfile(createName);await transport.writeProfile({profile,updatedAt:{".sv":"timestamp"}},r.etag);r=await transport.readProfile();}
   if(r.value===null){phase="missing";msg("No se encontró un perfil guardado. No se ha reemplazado ningún dato. Si esta cuenta es nueva, puedes crear su perfil.");return;}
   if(!valid(r.value?.profile)||r.value.profile.wins>r.value.profile.matches)throw Error("El perfil existente no es compatible. No se ha reemplazado.");
   if(uid!==transport.uid||!game().canSwitch())throw Error("Vuelve a abrir tu cuenta desde el lobby.");
   const profile=copy(r.value.profile);
   for(const k of ["owned","history","gachaHistory"])if(profile[k]&&typeof profile[k]==="object"&&!Array.isArray(profile[k]))profile[k]=Object.keys(profile[k]).sort((a,b)=>Number(a)-Number(b)).map(i=>profile[k][i]);
   window.RPBWallet?.reset();game().useProfile(profile);loadedUid=uid;baseline=copy(r.value.profile);cloudRecord=copy(r.value);baselineEtag=r.etag||null;phase="ready";unsaved=null;conflict=false;
  }catch(e){phase="error";throw e;}finally{render();}
 }
 // No guest profile is written to Firebase. The cached record + ETag let ordinary saves
 // issue one conditional PUT instead of a GET followed by a PUT. A 412 still forces a fresh read.
 function sameSession(uid){try{return JSON.parse(localStorage.getItem(key)||sessionStorage.getItem(key)||"null")?.uid===uid;}catch{return false;}}
 let unsaved=null;
 function ensureSaveCycle(){if(!resolveSaveCycle)saveChain=new Promise(resolve=>{resolveSaveCycle=resolve;});}
 async function commit(uid,draft){
  const active=()=>uid===loadedUid&&uid===transport.uid&&sameSession(uid);
  if(!valid(draft))throw Error("El progreso no tiene un formato válido.");
  for(let attempt=0;attempt<3;attempt++){
   if(!active())throw Error("La sesión cambió.");
   if(same(draft,baseline))return;
   if(!cloudRecord||!baselineEtag){
    const current=await transport.readProfile();
    if(!active())throw Error("La sesión cambió.");
    if(!current.value?.profile)throw Error("El perfil ya no está disponible.");
    if(same(current.value.profile,draft)){
     cloudRecord=copy(current.value);baseline=copy(current.value.profile);baselineEtag=current.etag;return;
    }
    if(!same(current.value.profile,baseline))throw Object.assign(Error("El progreso cambió en otro dispositivo."),{stale:true});
    cloudRecord=copy(current.value);baselineEtag=current.etag;
   }
   const expectedBaseline=copy(baseline),expectedEtag=baselineEtag;
   const nextRecord={...cloudRecord,profile:draft,updatedAt:{".sv":"timestamp"}};
   try{
    const written=await transport.writeProfile(nextRecord,expectedEtag);
    if(!active())throw Error("La sesión cambió.");
    if(written?.etag){cloudRecord=copy(written.value??nextRecord);baselineEtag=written.etag;}
    else{
     // Compatibility fallback for older transports that do not return the new ETag.
     const latest=await transport.readProfile();
     if(!active())throw Error("La sesión cambió.");
     if(!latest.value?.profile||!same(latest.value.profile,draft))throw Object.assign(Error("No se pudo confirmar el guardado."),{stale:true});
     cloudRecord=copy(latest.value);baselineEtag=latest.etag||null;
    }
    baseline=copy(draft);return;
   }catch(e){
    if(!active()||[400,401,403].includes(e.status)&&!transport.protectedProject)throw e;
    // A timeout can happen after Firebase committed the PUT. Read once to distinguish
    // that case from an ETag conflict or a write that never reached the database.
    const latest=e.status===412&&e.current?.etag&&e.current.value?.profile
     ?e.current:await transport.readProfile();
    if(!active())throw Error("La sesión cambió.");
    if(!latest.value?.profile)throw e;
    if(same(latest.value.profile,draft)){
     cloudRecord=copy(latest.value);baseline=copy(draft);baselineEtag=latest.etag||null;return;
    }
    if(transport.protectedProject||!same(latest.value.profile,expectedBaseline))throw Object.assign(Error("El progreso cambió en otro dispositivo."),{stale:true});
    cloudRecord=copy(latest.value);baselineEtag=latest.etag||null;
    if(attempt===2)throw e;
    await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
   }
  }
 }
 async function flushSaves(){
  clearTimeout(saveTimer);saveTimer=0;
  if(flushingSaves)return;
  flushingSaves=true;
  try{
   while(queuedSaves.length){
    const item=queuedSaves.shift();
    if(item.uid!==loadedUid||item.uid!==transport?.uid){pending=Math.max(0,pending-item.count);render();continue;}
    if(conflict){pending=Math.max(0,pending-item.count);render();continue;}
    try{await commit(item.uid,item.draft);}
    catch(e){
     if(item.uid===loadedUid){
      conflict=true;
      const newest=[...queuedSaves].reverse().find(x=>x.uid===item.uid);
      if(!e.stale)unsaved={uid:item.uid,draft:newest?.draft??item.draft};
      let dropped=item.count;
      queuedSaves=queuedSaves.filter(x=>{if(x.uid===item.uid){dropped+=x.count;return false;}return true;});
      pending=Math.max(0,pending-dropped);
      msg("No se guardó el progreso. "+e.message);render();break;
     }
    }
    pending=Math.max(0,pending-item.count);render();
   }
  }finally{
   flushingSaves=false;
   if(queuedSaves.length){saveTimer=setTimeout(flushSaves,SAVE_COALESCE_MS);}
   else{const resolve=resolveSaveCycle;resolveSaveCycle=null;resolve?.();}
  }
 }
 function save(value){
  if(!transport?.uid)return phase==="starting";
  if(!loadedUid||loadedUid!==transport.uid||phase!=="ready"||conflict){msg("Esperando la sincronización de tu cuenta.");return true;}
  const uid=loadedUid,draft=copy(value),last=queuedSaves[queuedSaves.length-1];
  if(last?.uid===uid){last.draft=draft;last.count++;}else queuedSaves.push({uid,draft,count:1});
  pending++;ensureSaveCycle();if(pending===1)render();
  if(!flushingSaves&&!saveTimer){saveTimer=setTimeout(flushSaves,SAVE_COALESCE_MS);}
  return true;
 }
 async function recover(){
  if(!unsaved||!conflict||pending||busy||!game()?.canSwitch())return;
  const {uid,draft}=unsaved;
  if(uid!==loadedUid||uid!==transport?.uid)return;
  await act(async()=>{
   const r=await transport.readProfile();
   if(uid!==loadedUid||uid!==transport?.uid||!sameSession(uid))return;
   if(same(r.value?.profile,draft)){baseline=copy(draft);cloudRecord=copy(r.value);baselineEtag=r.etag||null;}
   else await commit(uid,draft);
   unsaved=null;conflict=false;
   const latest=game().profile();
   if(!same(latest,draft))save(latest);
   msg("");
  });
 }
 function guard(){
  if(!transport?.uid||loadedUid===transport.uid&&phase==="ready"&&!conflict)return true;
  const message=conflict?"Saldo pendiente de sincronización. Revisa Mi cuenta.":"Sincronizando tu perfil…";
  for(const id of ["gachaStatus","rpbExchangeStatus","shopStatus","swStatus"])if($(id))$(id).textContent=message;
  msg(message);
  if(unsaved)void recover();else if(!conflict&&!busy)void sync();
  return false;
 }
 // Redeem against the existing legacy account record with one conditional write.
 async function redeem(code){
  if(!/^[a-z0-9_-]{3,40}$/.test(code)||Object.hasOwn(Object.prototype,code))throw Error("Código inválido.");
  if(busy||!transport?.uid||!loadedUid||loadedUid!==transport.uid||phase!=="ready"||conflict||!game()?.canSwitch())throw Error("Sincroniza tu cuenta antes de canjear.");
  const uid=loadedUid,settings=$("settings"),wasInert=settings.inert;
  const sessionValid=()=>uid===loadedUid&&uid===transport?.uid&&sameSession(uid);
  const preventCancel=e=>e.preventDefault();
  busy=true;settings.inert=true;settings.addEventListener("cancel",preventCancel);render();
  let attempted=false;
  try{
   await saveChain;
   if(!sessionValid()||conflict||!game().canSwitch())throw Error("La sesión cambió. Recarga tu cuenta.");
   const cfg=await transport.request(code,"GET",undefined,"codes");
   const coins=cfg?.coins??0,tickets=cfg?.tickets??0;
   if(cfg?.enabled!==true||cfg.repeatable!==false||!Number.isInteger(coins)||coins<0||coins>100000||!Number.isInteger(tickets)||tickets<0||tickets>100||!(coins||tickets)||(cfg.expiresAt!=null&&(!Number.isFinite(cfg.expiresAt)||cfg.expiresAt<transport.now())))throw Error("Código no disponible.");
   if(transport.protectedProject&&coins>10000)throw Error("Código fuera del límite.");
   if(code==="rpmodswelcome"&&(coins!==1000||tickets!==0||cfg.repeatable!==false))throw Error("Configuración incorrecta del código de bienvenida.");
   const r=await transport.readProfile();
   if(!sessionValid()||!game().canSwitch())throw Error("La sesión cambió. Recarga tu cuenta.");
   if(!valid(r.value?.profile)||!same(r.value.profile,baseline)){conflict=true;throw Error("Tu progreso cambió. Recarga tu cuenta antes de canjear.");}
   const redemptions=r.value.redemptions??{};
   if(typeof redemptions!=="object"||Array.isArray(redemptions))throw Error("No se pudo verificar el historial de canjes.");
   const used=Object.hasOwn(redemptions,code)?redemptions[code]:0;
   if(!Number.isSafeInteger(used)||used<0||used>=Number.MAX_SAFE_INTEGER)throw Error("No se pudo verificar el historial de canjes.");
   if(used)throw Error("Código ya utilizado.");
   const profile={...r.value.profile,coins:r.value.profile.coins+coins,tickets:r.value.profile.tickets+tickets};
   if(!valid(profile))throw Error("El saldo excede el límite de la cuenta.");
   attempted=true;
   const nextRecord={...r.value,profile,redemptions:{...redemptions,[code]:used+1},updatedAt:{".sv":"timestamp"}};
   const written=await transport.writeProfile(nextRecord,r.etag,{code,coins,tickets});
   cloudRecord=copy(written?.value??nextRecord);baselineEtag=written?.etag||null;
   attempted=false;
   if(!sessionValid()||!game().canSwitch()){conflict=true;throw Error("Canje registrado. Recarga tu cuenta para ver el saldo.");}
   baseline=copy(profile);
   if(cloudRecord)cloudRecord.profile=copy(profile);
   const display=copy(profile);
   for(const k of ["owned","history","gachaHistory"])if(display[k]&&typeof display[k]==="object"&&!Array.isArray(display[k]))display[k]=Object.keys(display[k]).sort((a,b)=>Number(a)-Number(b)).map(i=>display[k][i]);
   game().useProfile(display);
   return {coins,tickets};
  }catch(e){
   if(attempted){conflict=true;throw Error(e.status===412?"Tu cuenta cambió en otro dispositivo. Recarga antes de canjear.":e.status===401||e.status===403?"Firebase no autorizó el canje. Recarga tu cuenta y comprueba los permisos.":"No se pudo confirmar el canje. Recarga tu cuenta antes de volver a intentarlo.");}
   throw e;
  }finally{settings.inert=wasInert;settings.removeEventListener("cancel",preventCancel);busy=false;render();if(syncPending){syncPending=false;queueMicrotask(sync);}}
 }
 async function rankList(song,diff,hash){if(!transport?.uid)throw Error("Inicia sesión con RPmods ID para consultar el Top 10.");return transport.rankList(song,diff,hash);}
 async function rankSubmit(song,diff,hash,accuracy,notes){if(transport?.protectedProject)return false;const uid=loadedUid;if(!uid||uid!==transport?.uid)return false;await saveChain;if(uid!==loadedUid||uid!==transport.uid||conflict||!sameSession(uid))throw Error("El récord no se guardó: revisa la sincronización de tu cuenta.");const saved=await transport.rankSubmit(song,diff,hash,accuracy,notes);try{if(uid===transport.uid)await transport.publishAppearance();}catch(e){console.warn("Directorio Top 10:",e.message);}return saved;}
 window.RPBAccountProfile={synthTransport:()=>loadedUid&&loadedUid===transport.uid&&phase==="ready"&&!conflict?{get uid(){return transport.uid},now:transport.now,request:(path,method,value,root)=>{if(root==="rpbSynthQueue1"&&path==="slot"&&["GET","PUT"].includes(method))return transport.request(path,method,value,root);if(root!=="rpbSynthDuels1"||!/^([A-F0-9]{12})(\/(a|b|readya|readyb|scorea|scoreb|livea|liveb|expired|cancelled))?$/.test(path))throw Error("Sala inválida");return transport.request(path,method,value,root)}}:null,rankList,rankSubmit,save,guard,async settled(){await saveChain;return !conflict&&pending===0&&queuedSaves.length===0&&(!transport?.uid||phase==="ready"&&loadedUid===transport.uid);},get signed(){return !!transport?.uid;},get loaded(){return !!loadedUid;},get writable(){return !!loadedUid&&!conflict&&phase==="ready";}};
 async function init(){
  const previous=window.CB_FIREBASE;
  try{await load("firebase-config.js");await load("dev/alpha035/secure-project.js?v=1");window.RPB_ACCOUNT_FIREBASE=Object.freeze({...window.CB_FIREBASE});}finally{window.CB_FIREBASE=previous;}
  await load("dev/alpha035/spark-environment.js?v=secure1");await load("dev/alpha035/spark-transport.js?v=verify1");
  transport=window.RPBSparkTransport.create();await transport.restore();await hydrate();
 }
 async function act(fn){if(busy||!transport)return;busy=true;render();try{await fn();}catch(e){msg(e.message);}finally{busy=false;render();if(syncPending){syncPending=false;queueMicrotask(sync);}}}
 async function sync(){
  if(!transport)return;if(unsaved&&!busy&&!pending){await recover();return;}if(busy){syncPending=true;return;}
  if(!game()?.canSwitch()||pending){clearTimeout(syncTimer);syncTimer=setTimeout(sync,1200);return;}
  await act(async()=>{await transport.syncSession();if(pending){syncPending=true;return;}
   if(!transport.uid||loadedUid!==transport.uid||phase==="error"){await hydrate();}
   else if(!conflict){
    const seen=baseline;
    if(transport.protectedProject&&cloudRecord){
     const revision=await transport.request(loadedUid+"/personal/rev","GET",undefined,"users");
     if(pending||seen!==baseline||!game().canSwitch()){syncPending=true;return;}
     if((revision??0)!==cloudRecord.revision)await hydrate();
     return;
    }
    const r=await transport.readProfile();
    if(pending||seen!==baseline||!game().canSwitch()){syncPending=true;return;}
    if(r.value?.profile&&!same(r.value.profile,baseline))await hydrate();
    else if(r.value?.profile){cloudRecord=copy(r.value);baselineEtag=r.etag||null;}
   }});
 }
 let sentTo=null,sentAt=0;
 async function checkEmail(send){
  const id=transport.uid;
  const current=()=>id&&transport.uid===id&&!transport.guest&&transport.email&&sameSession(id);
  if(!current())throw Error("Inicia sesión con tu correo.");
  const verified=await transport.emailVerified();
  if(!current())throw Error("La sesión cambió.");
  if(verified)return msg("Correo verificado. Esta comprobación solo confirma el correo de la cuenta.");
  if(!send)return msg("Correo pendiente. Abre el enlace recibido y vuelve a comprobar.");
  if(sentTo===id&&Date.now()-sentAt<60000)return msg("Espera un minuto antes de solicitar otro enlace.");
  await transport.resendVerification();
  sentTo=id;sentAt=Date.now();
  if(current())msg("Enlace enviado. Revisa tu correo y la carpeta de spam. Después pulsa Comprobar verificación.");
 }
 function bind(){
  $("accountVerifySend").onclick=()=>act(()=>checkEmail(true));
  $("accountVerifyRefresh").onclick=()=>act(()=>checkEmail(false));
  $("friendsOpen").onclick=()=>{if(!transport?.uid){$("accountOpen").click();return;}document.querySelector('.sidebar [data-page="versus"]')?.click();const link=$("rpbOnlineMain"),original=link.getAttribute("href"),url=new URL(link.href);url.searchParams.set("social","1");link.href=url.href;try{link.click();}finally{link.setAttribute("href",original);}};
  // Capture the current-account path before the obsolete Cherry ID handler.
  $("redeemBtn").addEventListener("click",async e=>{
   if(!transport?.uid&&phase!=="starting")return;
   e.preventDefault();e.stopImmediatePropagation();
   const button=$("redeemBtn"),out=$("redeemStatus"),code=$("redeemInput").value.trim().toLowerCase();
   if(button.disabled)return;
   button.disabled=true;out.textContent="Verificando código…";
   try{const r=await redeem(code);out.textContent=[r.coins?"+"+r.coins+" Beat Coins":"",r.tickets?"+"+r.tickets+" BCR":""].filter(Boolean).join(" · ")+" · Canje sincronizado";$("redeemInput").value="";}
   catch(err){out.textContent=err.message;}
   finally{button.disabled=false;}
  },true);
  $("accountOpen").onclick=()=>{screen("menu");if(!dialog.open)dialog.showModal();};
  document.querySelectorAll("#accountDialog [data-auth-view]").forEach(b=>b.onclick=()=>{if(!busy)screen(b.dataset.authView);});
  $("accountLogin").onclick=()=>act(async()=>{if(!game().canSwitch())throw Error("Termina la partida antes de iniciar sesión.");try{await transport.signIn($("accountMail").value.trim(),$("accountPass").value);await hydrate();if(phase==="ready")dialog.close();}finally{$("accountPass").value="";}});
  $("accountRegister").onclick=()=>act(async()=>{if(!game().canSwitch())return;try{const p=$("accountRegisterPass").value,name=$("accountName").value.trim();if(!/^[\p{L}\p{N} _.-]{3,24}$/u.test(name))throw Error("Nombre de 3 a 24 caracteres.");if(p!==$("accountConfirmPass").value)throw Error("Las contraseñas no coinciden.");await transport.register($("accountRegisterMail").value.trim(),p);await hydrate(name);if(phase==="ready")dialog.close();}finally{$("accountRegisterPass").value=$("accountConfirmPass").value="";}});
  $("accountReset").onclick=()=>act(async()=>{await transport.resetPassword($("accountRecoverMail").value.trim());msg("Si existe la cuenta, recibirás un enlace de recuperación.");});
  $("accountRefresh").onclick=()=>act(async()=>{await saveChain;if(conflict&&!confirm("¿Recargar los datos de la nube? Los cambios sin guardar de esta sesión no se incorporarán."))return;await hydrate();if(phase==="ready")dialog.close();});
  $("accountCreateProfile").onclick=()=>act(async()=>{if(phase!=="missing")return;const name=prompt("Nombre de jugador para tu cuenta nueva");if(name===null)return;if(!/^[\p{L}\p{N} _.-]{3,24}$/u.test(name.trim()))throw Error("Nombre de 3 a 24 caracteres.");await hydrate(name.trim());});
  $("accountLogout").onclick=()=>act(async()=>{if(!game().canSwitch())return;await saveChain;if(conflict&&!confirm("Hay cambios sin guardar. ¿Cerrar sesión sin incorporarlos?"))return;transport.signOut();detach();screen("menu");msg("Sesión cerrada.");});
  $("copyProfileUID").onclick=()=>act(async()=>{if(transport.uid)await navigator.clipboard.writeText(transport.uid);});
  dialog.addEventListener("close",()=>{$("accountPass").value=$("accountRegisterPass").value=$("accountConfirmPass").value="";});
  window.addEventListener("storage",e=>{if(e.key===key)sync();});
  window.addEventListener("online",sync);window.addEventListener("rpb-versus-return",sync);window.addEventListener("focus",sync);
  render();busy=true;render();init().catch(e=>{phase="error";msg(e.message);}).finally(()=>{busy=false;render();});
 }
 if(document.readyState==="loading")window.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();
