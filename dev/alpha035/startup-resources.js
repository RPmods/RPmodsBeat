/* Startup stage: prioritize catalog covers, then Lite videos. Never block the title indefinitely. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),root=document.documentElement;
if(window.RPB_RESUME_LOBBY||new URLSearchParams(location.search).has("rpb-gameplay-frame"))return;
const panel=$("rpbInitialLoad"),bar=$("rpbInitialProgress"),status=$("rpbInitialStatus"),detail=$("rpbInitialDetail"),percent=$("rpbInitialPercent"),notice=$("alphaNotice"),continueButton=$("alphaNoticeContinue"),play=$("bootStart");
if(!panel||!bar||!notice||!continueButton||!play)return;
let begun=false;
const mb=n=>(n/1e6).toFixed(2)+" MB";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function prepare(){
 if(begun)return;begun=true;
 const wasInert=notice.inert,wasDisabled=continueButton.disabled;
 notice.inert=true;continueButton.disabled=true;
 root.dataset.rpbPreflight="loading";panel.hidden=false;
 const manifest=window.RPBMediaManifest||{},cache=window.RPBMediaCache;
 const lite=Object.keys(manifest).filter(p=>p.endsWith("/background-lite.mp4")&&!p.startsWith("assets/tutorial/"));
 const covers=lite.map(p=>p.replace(/background-lite\.mp4$/,"cover.jpg")).filter(p=>manifest[p]);
 const catalogAudio=lite.map(p=>p.replace(/background-lite\.mp4$/,"song.mp3")).filter(p=>manifest[p]);
 const tutorialAudio="assets/tutorial/song.mp3",tutorialHD="assets/tutorial/background.mp4";
 const tutorialArt=Object.keys(manifest).filter(p=>p.startsWith("assets/tutorial/wizz/")&&p.endsWith(".png"));
 const videoEnabled=window.CBGame?.tutorialPreferences?.()?.video!==false;
 const tutorial=[tutorialAudio,...tutorialArt,...(videoEnabled?[tutorialHD]:[])].filter(p=>manifest[p]);
 const images=["assets/ui/rpmods-beat-mark.webp",...["ruby","neko","guizz","meli","zomby"].map(c=>"assets/rig/"+c+"/base.png")];
 const connection=navigator.connection,saveData=!!connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||"");
 const ac=new AbortController(),started=performance.now();
 let idleTimer,finishEarly;const deferButton=document.createElement("button");deferButton.type="button";deferButton.className="secondary";deferButton.textContent="Completar descargas después";panel.querySelector(".rpb-initial-footer").append(deferButton);
 const defer=()=>{ac.abort(Error("Descargas pendientes"));finishEarly?.();};deferButton.onclick=defer;
 const activity=()=>{clearTimeout(idleTimer);idleTimer=setTimeout(defer,35000);};
 const catalogVideos=videoEnabled?lite:[];
 let planned=[...covers,...tutorial.filter(p=>!saveData||p!==tutorialHD),...(saveData?[]:[...catalogAudio,...catalogVideos])],imagesDone=0,imagesFailed=0,finished=false,current="Comprobando recursos",deferred=saveData;
 const liteNote=()=>!videoEnabled?" · desactivados":deferred?" · bajo demanda":"";
 const received=new Map(),network=new Map(),cached=new Map(),done=new Set();
 const sum=m=>[...m.values()].reduce((a,b)=>a+b,0);
 const count=paths=>paths.filter(p=>done.has(p)).length;
 function update(){
  if(finished)return;
  const total=planned.reduce((n,p)=>n+manifest[p].bytes,0);
  const bytes=planned.reduce((n,p)=>n+(received.get(p)||0),0);
  const fraction=total?bytes/total:1;
  bar.value=Math.min(100,Math.round(15*imagesDone/images.length+85*fraction));
  if(done.size<planned.length||imagesDone<images.length||imagesFailed)bar.value=Math.min(99,bar.value);
  percent.textContent=Math.round(bar.value)+"%";
  status.textContent=current;
  $("rpbInitialCovers").textContent=count(covers)+" / "+covers.length;
  $("rpbInitialVideos").textContent=count(catalogVideos)+" / "+catalogVideos.length+liteNote();
  $("rpbInitialTutorial").textContent=count(tutorial)+" / "+tutorial.length;
  $("rpbInitialCached").textContent=mb(sum(cached));
  $("rpbInitialDownloaded").textContent=mb(sum(network));
  detail.textContent="Portadas "+count(covers)+"/"+covers.length+" · Tutorial "+count(tutorial)+"/"+tutorial.length+" · Música "+count(catalogAudio)+"/"+catalogAudio.length+" · Vídeos Lite "+count(catalogVideos)+"/"+catalogVideos.length+liteNote()+" · "+mb(bytes)+" / "+mb(total)+" · "+mb(sum(network))+" descargados · "+mb(sum(cached))+" recuperados de caché · "+imagesDone+"/"+images.length+" imágenes de inicio";
 }
 function loadImage(url){return new Promise(resolve=>{const im=new Image();let settled=false;const end=ok=>{if(settled)return;settled=true;clearTimeout(timer);im.onload=im.onerror=null;resolve(ok)};const timer=setTimeout(()=>end(false),8000);im.onload=()=>end(true);im.onerror=()=>end(false);im.src=url;});}
 const art=Promise.all(images.map(async p=>{const ok=await loadImage(p);imagesDone++;if(!ok)imagesFailed++;update();}));
 async function loadAsset(path,isCover){
  if(ac.signal.aborted)return;
  const label=isCover?"portada":path===tutorialAudio?"música del tutorial":path===tutorialHD?"vídeo HD del tutorial":path.startsWith("assets/tutorial/wizz/")?"expresión de Wizz":path.endsWith(".mp3")?"música":"vídeo Lite";
  current="Verificando "+label+" · "+path.split("/").at(-2);update();
  const options={signal:ac.signal,onProgress:({states})=>{
   if(finished||ac.signal.aborted)return;
   const f=states[0];if(!f)return;
   const previous=received.get(path)||0;received.set(path,Math.min(manifest[path].bytes,f.bytes||0));
   if(f.bytes>previous||f.done)activity();
   if(f.source==="network")network.set(path,f.transferred??f.bytes??0);
   if(f.source==="cache")cached.set(path,f.bytes||0);
   current=f.source==="cache"?"Recuperando "+label+" de caché":f.retrying?"Reintento automático · "+label:f.resumed?"Reanudando "+label:"Descargando "+label;update();
  }};
  try{
   if(isCover)await window.RPBCovers.prepare(path,options);
   else await cache.load([path],options);
   received.set(path,manifest[path].bytes);done.add(path);update();
  }catch{if(!ac.signal.aborted){received.delete(path);current="Recurso pendiente · se recuperará al usarlo";update();}}
 }
 const media=(async()=>{
  if(!cache||!window.RPBCovers){deferred=true;planned=[];update();return;}
  // Images are small and needed by every device, even with data saver enabled.
  // The required tutorial audio takes priority; covers and expressions follow before large videos.
  if(manifest[tutorialAudio])await loadAsset(tutorialAudio,false);
  await Promise.all(covers.map(path=>loadAsset(path,true)));
  for(const path of tutorialArt){if(ac.signal.aborted)break;await loadAsset(path,false);}
  if(ac.signal.aborted)return;
  let storage;try{storage=await cache.status();}catch{}
  if(saveData||!storage?.available){deferred=true;planned=[...covers,...tutorial.filter(p=>p!==tutorialHD)];current="Recursos bajo demanda";update();return;}
  if(tutorial.includes(tutorialHD))await loadAsset(tutorialHD,false);
  for(const path of catalogAudio){if(ac.signal.aborted)break;await loadAsset(path,false);}
  for(const path of catalogVideos){if(ac.signal.aborted)break;await loadAsset(path,false);}
 })();
 update();
 activity();
 await Promise.race([Promise.allSettled([art,media]),new Promise(resolve=>{finishEarly=resolve;})]);
 clearTimeout(idleTimer);deferButton.disabled=true;ac.abort();
 const partial=done.size!==planned.length||imagesFailed>0||imagesDone!==images.length||deferred||done.size!==covers.length+catalogVideos.length+tutorial.length+catalogAudio.length;
 current=partial?"Preparación parcial · recursos restantes bajo demanda":"Archivos comprobados";
 update();finished=true;
 status.textContent=current;detail.textContent+=(partial?" · No se bloquea la entrada.":" · Listo para jugar.");
 await sleep(Math.max(450,900-(performance.now()-started)));
 panel.classList.add("rpb-initial-leaving");
 await sleep(matchMedia("(prefers-reduced-motion: reduce)").matches?140:320);
 panel.hidden=true;root.dataset.rpbPreflight="ready";
 notice.inert=wasInert;continueButton.disabled=wasDisabled;
 document.dispatchEvent(new Event("rpb-preflight-finished"));
 if(!notice.hidden)continueButton.focus({preventScroll:true});
}
if($("rpbStudioIntro")&&!$("rpbStudioIntro").hidden)document.addEventListener("rpb-intro-finished",prepare,{once:true});
else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",prepare,{once:true});
else void prepare();
})();
