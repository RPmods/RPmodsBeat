/* RPmods ID authentication only. Legacy economy remains deliberately isolated. */
(()=>{"use strict";
 if(location.origin!=="https://rpmods.github.io"||!/^\/RPmodsBeat\/(?:index\.html|alpha035\.html)?$/.test(location.pathname)||new URLSearchParams(location.search).has("rpb-gameplay-frame"))return;
 const $=id=>document.getElementById(id),key="rpb.resonance.auth.session.v1";
 let transport=null,busy=false,view="menu",syncPending=false;
 const dialog=$("accountDialog"),status=$("accountStatus");
 function msg(s){status.textContent=s;}
 function screen(v){view=v;render();msg("");}
 function render(){
  const signed=!!transport?.uid;
  $("accountGuest").hidden=signed;$("accountSigned").hidden=!signed;$("rpbOfflineAccount").hidden=true;
  for(const [id,v] of [["accountMenu","menu"],["accountLoginView","login"],["accountRegisterView","register"],["accountRecoverView","recover"]])$(id).hidden=view!==v;
  $("accountOpen").textContent=signed?"Mi cuenta":"Iniciar sesión";$("accountBadge").textContent=signed?"RPMODS ID":"INVITADO";
  $("cloudState").textContent=signed?"Cuenta conectada · progreso de juego en este dispositivo":"Conecta tu RPmods ID";
  $("accountEmail").textContent=transport?.email||"Cuenta conectada";$("accountUID").textContent=$("profileUID").textContent=transport?.uid||"—";$("copyProfileUID").disabled=!signed;
  $("accountVerification").textContent="Verificación de correo opcional.";
  $("accountVerifySend").hidden=$("accountVerifyRefresh").hidden=$("accountRefresh").hidden=true;
  for(const id of ["accountLogin","accountRegister","accountReset","accountLogout"])$(id).disabled=busy||!transport;
 }
 function load(src){return new Promise((ok,fail)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>fail(Error("No se pudo cargar RPmods ID."));document.head.append(s);});}
 async function init(){
  const previous=window.CB_FIREBASE;
  try{await load("firebase-config.js");window.RPB_ACCOUNT_FIREBASE=Object.freeze({...window.CB_FIREBASE});}finally{window.CB_FIREBASE=previous;}
  await load("dev/alpha035/spark-environment.js?v=3");await load("dev/alpha035/spark-transport.js?v=11");
  transport=window.RPBSparkTransport.create();await transport.restore();
 }
 async function act(fn){if(busy||!transport)return;busy=true;render();try{await fn();}catch(e){msg(e.message);}finally{busy=false;render();if(syncPending){syncPending=false;queueMicrotask(sync);}}}
 async function sync(){if(!transport)return;if(busy){syncPending=true;return;}await act(()=>transport.syncSession());}
 function bind(){
  $("accountOpen").onclick=()=>{screen("menu");if(!dialog.open)dialog.showModal();};
  document.querySelectorAll("#accountDialog [data-auth-view]").forEach(b=>b.onclick=()=>{if(!busy)screen(b.dataset.authView);});
  $("accountLogin").onclick=()=>act(async()=>{try{await transport.signIn($("accountMail").value.trim(),$("accountPass").value);msg("¡Bienvenido a RPmods Beat!");}finally{$("accountPass").value="";}});
  $("accountRegister").onclick=()=>act(async()=>{try{const p=$("accountRegisterPass").value;if(p!==$("accountConfirmPass").value)throw Error("Las contraseñas no coinciden.");await transport.register($("accountRegisterMail").value.trim(),p);msg("¡Tu RPmods ID está listo!");}finally{$("accountRegisterPass").value=$("accountConfirmPass").value="";}});
  $("accountReset").onclick=()=>act(async()=>{await transport.resetPassword($("accountRecoverMail").value.trim());msg("Si existe la cuenta, recibirás un enlace de recuperación.");});
  $("accountLogout").onclick=()=>act(async()=>{transport.signOut();screen("menu");msg("Sesión cerrada.");});
  $("copyProfileUID").onclick=()=>act(async()=>{if(transport.uid)await navigator.clipboard.writeText(transport.uid);});
  $("accountName").closest("label").hidden=true;
  dialog.addEventListener("close",()=>{$("accountPass").value=$("accountRegisterPass").value=$("accountConfirmPass").value="";});
  window.addEventListener("storage",e=>{if(e.key===key)sync();});
  window.addEventListener("rpb-versus-return",sync);window.addEventListener("focus",sync);
  render();busy=true;render();init().catch(e=>msg(e.message)).finally(()=>{busy=false;render();});
 }
 if(document.readyState==="loading")window.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();
