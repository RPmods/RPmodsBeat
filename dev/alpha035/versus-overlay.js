/* Keep Versus in the existing lobby; never restart boot or expose auth data to the parent. */
(()=>{"use strict";
 if(location.origin!=="https://rpmods.github.io"||!/^\/RPmodsBeat\/(?:index\.html|alpha035\.html)?$/.test(location.pathname))return;
 window.navigation?.addEventListener("navigate",event=>{
  document.documentElement.toggleAttribute("data-rpb-reloading",event.navigationType==="reload");
 });
 const arena=document.getElementById("versus"),panel=document.getElementById("rpbVersusOverlay"),frame=document.getElementById("rpbVersusFrame");
 if(!arena||!panel||!frame)return;
 let previousFocus=null;
 const toast=document.createElement("aside");
 toast.className="rpb-lobby-invite";toast.hidden=true;
 const message=document.createElement("span"),accept=document.createElement("button"),reject=document.createElement("button");
 accept.type=reject.type="button";accept.textContent="Unirme al grupo";reject.textContent="Rechazar";
 toast.setAttribute("aria-label","Invitación a Versus");message.setAttribute("role","status");
 toast.append(message,accept,reject);(document.getElementById("shell")||document.body).append(toast);
 let invitation="";
 const send=(data)=>frame.contentWindow?.postMessage(data,location.origin);
 function respond(accepted){
  const code=invitation;if(!code||accepted&&window.CBGame?.canSwitch?.()===false)return;
  toast.hidden=true;
  if(accepted)open(new URL(defaultEntry.href));
  send({type:"rpb-versus-invite-response",code,accepted});
 }
 accept.onclick=()=>respond(true);reject.onclick=()=>respond(false);
 const defaultEntry=document.getElementById("rpbOnlineMain");
 if(window.RPB_RESUME_LOBBY){try{const raw=sessionStorage.getItem("rpb.resonance.cpu");sessionStorage.removeItem("rpb.resonance.cpu");history.replaceState(null,"",location.pathname);if(window.CBGame?.resumeLobby?.()){if(raw){const config=JSON.parse(raw);window.CBGame.startCpuMatch(config);}else window.CBGame.menuHandoff?.();}}catch{window.CBGame?.resumeLobby?.();}}
 function open(url){
  if(!arena.classList.contains("active"))document.querySelector('.nav[data-page="versus"]')?.click();
  if(!panel.hidden){
   if(url.searchParams.get("mode")==="private")frame.contentWindow?.postMessage({type:"rpb-versus-mode",mode:"private"},location.origin);
   if(url.searchParams.has("friends")||url.searchParams.get("social")==="1")frame.contentWindow?.postMessage({type:"rpb-versus-open-friends"},location.origin);
   return;
  }
  previousFocus=document.activeElement;
  for(const id of ["accountDialog","settingsDialog"])document.getElementById(id)?.close?.();
  window.CBLobby?.play?.();
  if(!frame.hasAttribute("src"))frame.src=url.href;
  else {
   if(url.searchParams.get("mode")==="private")send({type:"rpb-versus-mode",mode:"private"});
   if(url.searchParams.has("friends")||url.searchParams.get("social")==="1")send({type:"rpb-versus-open-friends"});
  }
  toast.hidden=true;panel.hidden=false;arena.dataset.arenaOpen="";send({type:"rpb-versus-visible",visible:true});
 }
 // The local training controls remain available under the online Arena.
 function openActiveArena(){
  if(arena.classList.contains("active")){
   if(panel.hidden&&defaultEntry)open(new URL(defaultEntry.href));
  }else if(!panel.hidden&&!panel.hasAttribute("data-playing"))close(false);
 }
 new MutationObserver(openActiveArena).observe(arena,{attributes:true,attributeFilter:["class"]});
 openActiveArena();
 // Keep one authenticated Arena session available while browsing the lobby.
 frame.addEventListener("load",()=>send({type:"rpb-versus-visible",visible:!panel.hidden}));
 if(defaultEntry&&!frame.hasAttribute("src"))frame.src=defaultEntry.href;
 function close(resume=true){
  panel.hidden=true;delete panel.dataset.playing;delete arena.dataset.arenaOpen;
  toast.hidden=!invitation;
  frame.style.removeProperty("--arena-height");send({type:"rpb-versus-visible",visible:false});
  if(resume){window.CBLobby?.play?.();window.CBGame?.menuHandoff?.();}
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  previousFocus=null;window.dispatchEvent(new Event("rpb-versus-return"));
 }
 document.addEventListener("click",event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  if(event.target.closest?.('[data-page="versus"]'))queueMicrotask(openActiveArena);
  const anchor=event.target.closest?.("a[href]");if(!anchor)return;
  const url=new URL(anchor.href,location.href);
  if(url.origin!==location.origin||url.pathname!=="/RPmodsBeat/dev/alpha035/spark-lab.html"||url.searchParams.get("rpb-online")!=="1")return;
  event.preventDefault();open(url);
 });

 window.addEventListener("message",event=>{
  if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
  const data=event.data;
  if(data?.type==="rpb-versus-invitation"){
   invitation=/^[A-F0-9]{12}$/.test(data.code||"")?data.code:"";
   message.textContent=typeof data.message==="string"?data.message:"";
   toast.hidden=!invitation||!panel.hidden;
   return;
  }
  if(panel.hidden)return;if(data?.type==="rpb-synth-duel"){close(false);window.SynthDuel?.open();return;}if(data?.type==="rpb-versus-close")close();
  else if(data?.type==="rpb-versus-layout"){
   if(typeof data.playing==="boolean")panel.toggleAttribute("data-playing",data.playing);
   if(Number.isFinite(data.height)){
    const available=Math.min(620,window.innerHeight-Math.max(0,frame.getBoundingClientRect().top)-12);
    const height=Math.max(300,Math.min(2800,Math.ceil(data.height)+6),data.modal===true?available:0);
    frame.style.setProperty("--arena-height",height+"px");
   }
  }
  else if(data?.type==="rpb-versus-audio"){if(data.playing===true)window.CBLobby?.stop?.(true);else if(data.playing===false)window.CBLobby?.play?.();}
  else if(data?.type==="rpb-versus-cpu"){
   const c=data.config;if(!c||!["aiscream","nakano"].includes(c.song)||!["easy","normal","hard"].includes(c.difficulty)||!Number.isInteger(c.size)||c.size<1||c.size>5)return;
   close(false);if(!window.CBGame?.startCpuMatch?.(c))window.CBLobby?.play?.();
  }
 });
})();
