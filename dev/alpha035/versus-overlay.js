/* Keep Versus in the existing lobby; never restart boot or expose auth data to the parent. */
(()=>{"use strict";
 if(location.origin!=="https://rpmods.github.io"||!/^\/RPmodsBeat\/(?:index\.html|alpha035\.html)?$/.test(location.pathname))return;
 const dialog=document.getElementById("rpbVersusOverlay"),frame=document.getElementById("rpbVersusFrame");
 if(!dialog||!frame)return;
 let previousFocus=null;
 if(window.RPB_RESUME_LOBBY){try{const raw=sessionStorage.getItem("rpb.resonance.cpu");sessionStorage.removeItem("rpb.resonance.cpu");history.replaceState(null,"",location.pathname);if(window.CBGame?.resumeLobby?.()){if(raw){const config=JSON.parse(raw);window.CBGame.startCpuMatch(config);}else window.CBGame.menuHandoff?.();}}catch{window.CBGame?.resumeLobby?.();}}
 function open(url){
  if(dialog.open)return;
  previousFocus=document.activeElement;
  for(const id of ["accountDialog","settingsDialog"])document.getElementById(id)?.close?.();
  window.CBLobby?.play?.();
  frame.src=url.href;dialog.showModal();
 }
 function close(resume=true){
  if(dialog.open)dialog.close();frame.removeAttribute("src");
  if(resume){window.CBLobby?.play?.();window.CBGame?.menuHandoff?.();}
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  previousFocus=null;window.dispatchEvent(new Event("rpb-versus-return"));
 }
 document.addEventListener("click",event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const anchor=event.target.closest?.("a[href]");if(!anchor)return;
  const url=new URL(anchor.href,location.href);
  if(url.origin!==location.origin||url.pathname!=="/RPmodsBeat/dev/alpha035/spark-lab.html"||url.searchParams.get("rpb-online")!=="1")return;
  event.preventDefault();open(url);
 });
 dialog.addEventListener("cancel",event=>{event.preventDefault();frame.contentWindow?.postMessage({type:"rpb-versus-request-close"},location.origin);});
 window.addEventListener("message",event=>{
  if(event.origin!==location.origin||event.source!==frame.contentWindow||!dialog.open)return;
  const data=event.data;if(data?.type==="rpb-versus-close")close();
  else if(data?.type==="rpb-versus-audio"){if(data.playing===true)window.CBLobby?.stop?.(true);else if(data.playing===false)window.CBLobby?.play?.();}
  else if(data?.type==="rpb-versus-cpu"){
   const c=data.config;if(!c||!["aiscream","nakano"].includes(c.song)||!["easy","normal","hard"].includes(c.difficulty)||!Number.isInteger(c.size)||c.size<1||c.size>5)return;
   close(false);if(!window.CBGame?.startCpuMatch?.(c))window.CBLobby?.play?.();
  }
 });
})();
