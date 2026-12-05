/* First startup stage: truthful byte progress, independent of tutorial and gameplay. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),root=document.documentElement;
if(window.RPB_RESUME_LOBBY||new URLSearchParams(location.search).has("rpb-gameplay-frame"))return;
const panel=$("rpbInitialLoad"),bar=$("rpbInitialProgress"),status=$("rpbInitialStatus"),detail=$("rpbInitialDetail"),percent=$("rpbInitialPercent"),notice=$("alphaNotice"),continueButton=$("alphaNoticeContinue"),play=$("bootStart");
if(!panel||!bar||!notice||!continueButton||!play)return;
let begun=false;
const mb=n=>(n/1e6).toFixed(1)+" MB";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function prepare(){
 if(begun)return;begun=true;
 const wasInert=notice.inert,wasDisabled=continueButton.disabled;
 notice.inert=true;continueButton.disabled=true;
 root.dataset.rpbPreflight="loading";panel.hidden=false;
 const manifest=window.RPBMediaManifest||{},cache=window.RPBMediaCache;
 const lite=Object.keys(manifest).filter(p=>p.endsWith("/background-lite.mp4")&&!p.startsWith("assets/tutorial/"));
 const covers=lite.map(p=>p.replace(/background-lite\.mp4$/,"cover.jpg"));
 const images=[...new Set(["assets/ui/rpmods-beat-mark.webp",...covers,...["ruby","neko","guizz","meli","zomby"].map(c=>"assets/rig/"+c+"/base.png")])];
 const total=lite.reduce((n,p)=>n+manifest[p].bytes,0),loaded=new Map(),done=new Set();
 let imagesDone=0,imagesFailed=0,networkBytes=0,cachedBytes=0,finished=false;
 const connection=navigator.connection,skip=!!connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||"");
 const ac=new AbortController(),started=performance.now();
 let current="Comprobando recursos";
 function update(){
  if(finished)return;
  const bytes=[...loaded.values()].reduce((a,b)=>a+b,0);
  const mediaFraction=skip||!cache?1:total?bytes/total:1;
  bar.value=Math.min(100,Math.round(15*imagesDone/images.length+85*mediaFraction));
  percent.textContent=Math.round(bar.value)+"%";
  status.textContent=current+" · "+done.size+"/"+lite.length+" vídeos Lite";
  detail.textContent=mb(bytes)+" / "+mb(total)+" · "+mb(networkBytes)+" descargados · "+mb(cachedBytes)+" en caché · "+imagesDone+"/"+images.length+" imágenes";
 }
 const loadImage=url=>new Promise(resolve=>{const im=new Image();let settled=false;const end=ok=>{if(settled)return;settled=true;clearTimeout(timer);im.onload=im.onerror=null;resolve(ok)};const timer=setTimeout(()=>end(false),8000);im.onload=()=>end(true);im.onerror=()=>end(false);im.src=url;});
 const art=Promise.all(images.map(async p=>{const ok=await loadImage(p);imagesDone++;if(!ok)imagesFailed++;update();}));
 const media=(async()=>{
  if(skip||!cache){current=skip?"Ahorro de datos · descarga bajo demanda":"Sin caché · reproducción bajo demanda";update();return;}
  let storage;try{storage=await cache.status();}catch{return;}
  if(!storage.available){current="Caché no disponible · reproducción bajo demanda";update();return;}
  for(const path of lite){
   if(ac.signal.aborted)break;
   current="Verificando "+path.split("/").at(-2);update();
   let lastNetwork=0,source="";
   try{
    await cache.load([path],{signal:ac.signal,onProgress:({states})=>{
     if(finished||ac.signal.aborted)return;
     const f=states[0];if(!f)return;
     loaded.set(path,Math.min(manifest[path].bytes,f.bytes||0));
     if(f.source==="network"){networkBytes+=Math.max(0,f.bytes-lastNetwork);lastNetwork=f.bytes;}
     if(f.source==="cache"&&source!=="cache")cachedBytes+=f.bytes;
     source=f.source;current=f.source==="cache"?"Reutilizando archivos guardados":"Descargando vídeo Lite";update();
    }});
    done.add(path);update();
   }catch{if(!ac.signal.aborted){loaded.delete(path);current="Recurso pendiente · se reintentará en el menú";update();}}
  }
 })();
 update();
 let timer;
 await Promise.race([Promise.allSettled([art,media]),new Promise(resolve=>{timer=setTimeout(()=>{ac.abort(Error("Límite de preparación inicial"));resolve();},28000);})]);
 clearTimeout(timer);ac.abort();
 const partial=done.size!==lite.length||imagesFailed>0||imagesDone!==images.length;
 current=partial?"Preparación parcial · el resto continuará en el menú":"Archivos comprobados";
 update();finished=true;
 status.textContent=current;detail.textContent+=(partial?" · No se bloquea la entrada.":" · Listo para jugar.");
 await sleep(Math.max(450,900-(performance.now()-started)));
 panel.hidden=true;root.dataset.rpbPreflight="ready";
 notice.inert=wasInert;continueButton.disabled=wasDisabled;
 document.dispatchEvent(new Event("rpb-preflight-finished"));
 if(!notice.hidden)continueButton.focus({preventScroll:true});
}
if($("rpbStudioIntro")&&!$("rpbStudioIntro").hidden)document.addEventListener("rpb-intro-finished",prepare,{once:true});
else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",prepare,{once:true});
else void prepare();
})();
