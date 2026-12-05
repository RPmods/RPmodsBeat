/* Per-file multimedia cache. No service worker or account data. */
(function(root){
'use strict';
function create({manifest,base,storage,fetcher,namespace='public',limit=450*1024*1024}){
 const scope=new URL('.',base),cacheName='rpb-media-v1:'+scope.pathname+':'+namespace;
 const entries=new Map(Object.entries(manifest).map(([path,meta])=>{const url=new URL(path,scope);url.searchParams.set('rpbMedia',meta.version);return [url.href,{...meta,path}]}));
 let writes=Promise.resolve(),active=0;
 const aborted=signal=>{if(signal?.aborted)throw signal.reason||Error('Cancelado');};
 const open=async()=>{try{return await storage?.open(cacheName)||null;}catch{return null;}};
 const validKeys=async c=>(await c.keys()).filter(k=>entries.has(k.url));
 async function save(c,url,blob,type,signal){
  if(!c||!entries.has(url))return;
  const task=writes.then(async()=>{
   if(signal?.aborted)return;
   try{
    for(const key of await c.keys())if(!entries.has(key.url))await c.delete(key);
    const keys=await validKeys(c),used=keys.reduce((n,k)=>n+entries.get(k.url).bytes,0);
    if(used+(keys.some(k=>k.url===url)?0:blob.size)>limit)return;
    await c.put(url,new Response(blob,{headers:{'Content-Type':type,'Content-Length':String(blob.size)}}));
   }catch{/* Quota/private mode is nonfatal. */}
  });
  writes=task.catch(()=>{});await task;
 }
 function describe(path){
  const url=new URL(path,scope),meta=manifest[path];
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))throw Error('Ruta multimedia inválida');
  if(meta)url.searchParams.set('rpbMedia',meta.version);
  return {url:url.href,meta,type:path.endsWith('.png')?'image/png':path.endsWith('.jpg')?'image/jpeg':path.endsWith('.mp3')?'audio/mpeg':'video/mp4'};
 }
 async function one(path,c,signal,notify){
  const {url,meta,type}=describe(path);aborted(signal);
  if(c&&meta){
   try{
    const hit=await c.match(url);aborted(signal);
    if(hit&&hit.status===200){
     const blob=await hit.blob();aborted(signal);
     if(blob.size===meta.bytes){notify({bytes:blob.size,total:blob.size,source:'cache',done:true});return {blob,cached:true};}
    }
    if(hit)await c.delete(url);
   }catch(e){aborted(signal);}
  }
  aborted(signal);
  notify({bytes:0,total:meta?.bytes||0,source:'network',done:false});
  const res=await fetcher(url,{signal});
  if(res.status!==200)throw Error('HTTP '+res.status);
  const total=meta?.bytes||Number(res.headers.get('content-length'))||0;
  const reader=res.body?.getReader();let blob;
  if(reader){
   const chunks=[];let n=0,complete=false;
   try{
    while(true){aborted(signal);const {value,done}=await reader.read();if(done){complete=true;break;}chunks.push(value);n+=value.byteLength;notify({bytes:n,total,source:'network',done:false});}
    blob=new Blob(chunks,{type});
   }finally{if(!complete)try{await reader.cancel();}catch{}reader.releaseLock();}
  }else blob=new Blob([await res.blob()],{type});
  aborted(signal);
  if(!blob.size||meta&&blob.size!==meta.bytes)throw Error('Archivo incompleto o versión incorrecta: '+path.split('/').at(-1));
  notify({bytes:blob.size,total:blob.size,source:'network',done:true});
  await save(c,url,blob,type,signal);aborted(signal);
  return {blob,cached:false};
 }
 async function load(paths,{signal,onProgress=()=>{}}={}){
  active++;
  try{
   const c=await open();aborted(signal);
   const states=paths.map(path=>({bytes:0,total:manifest[path]?.bytes||0,source:'checking',done:false}));
   function report(i,value){
    states[i]=value;
    const known=states.every(s=>s.total>0),total=states.reduce((n,s)=>n+s.total,0),bytes=states.reduce((n,s)=>n+s.bytes,0);
    const fraction=known?bytes/total:states.reduce((n,s)=>n+(s.done?1:s.total?Math.min(.99,s.bytes/s.total):0),0)/states.length;
    onProgress({fraction:Math.max(0,Math.min(1,fraction||0)),states:states.map(s=>({...s}))});
   }
   const results=await Promise.allSettled(paths.map((path,i)=>one(path,c,signal,v=>report(i,v))));
   aborted(signal);const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
   return results.map(r=>r.value);
  }finally{active--;}
 }
 // Audio is mandatory. Uncached video uses the browser's progressive loader.
 // Explicit downloads still use load() and store complete, verified files.
 async function loadForPlayback(paths,{signal,onProgress=()=>{}}={}){
  if(paths.length<1||paths.length>2)throw Error('Recursos de partida inválidos');
  const audio=(await load([paths[0]],{signal,onProgress}))[0];
  if(paths.length===1)return [audio];
  return [audio,await playbackSource(paths[1],{signal})];
 }
 // Read an optional media resource without forcing a complete network download.
 async function playbackSource(path,{signal}={}){
  const {url,meta}=describe(path);aborted(signal);
  const c=await open();aborted(signal);
  if(c&&meta)try{
   const hit=await c.match(url);aborted(signal);
   if(hit?.status===200){
    const blob=await hit.blob();aborted(signal);
    if(blob.size===meta.bytes)return {blob,cached:true};
   }
   if(hit)await c.delete(url);
  }catch(e){aborted(signal);}
  return {url,cached:false,streaming:true};
 }
 async function status(){
  const c=await open();if(!c)return {available:false,bytes:0,count:0,files:[]};
  try{const files=(await validKeys(c)).map(k=>entries.get(k.url));return {available:true,bytes:files.reduce((n,f)=>n+f.bytes,0),count:files.length,files};}catch{return {available:false,bytes:0,count:0,files:[]};}
 }
 async function clear(){if(active)return false;try{if(!storage)return false;await writes;await storage.delete(cacheName);return true;}catch{return false;}}
 async function remove(paths){if(active)return false;try{const c=await open();if(!c)return false;await writes;for(const path of paths){const {url,meta}=describe(path);if(meta)await c.delete(url);}return true;}catch{return false;}}
 return {load,loadForPlayback,playbackSource,status,clear,remove,cacheName,readyDuration:cached=>cached?180:700};
}
if(typeof module==='object'&&module.exports){module.exports={create};return;}
let storage;try{storage=root.caches;}catch{}
root.RPBMediaCache=create({manifest:root.RPBMediaManifest||{},base:document.baseURI,storage,fetcher:(...args)=>root.fetch(...args),namespace:root.RPB_DEV_MODE?'dev':'public'});
// One shared decoded source per cover for this document, including SOLO and Versus.
const coverSources=new Map();
const bypass=!!root.RPB_RESUME_LOBBY||new URLSearchParams(location.search).has('rpb-gameplay-frame');
function coverURL(path,options={}){
 if(!root.RPBMediaManifest?.[path]||!path.endsWith('/cover.jpg'))return Promise.resolve(path);
 if(coverSources.has(path))return coverSources.get(path);
 const ac=options.signal?null:new AbortController(),timer=ac?setTimeout(()=>ac.abort(Error('Portada no disponible')),8000):null;
 const task=root.RPBMediaCache.load([path],{...options,signal:options.signal||ac.signal}).then(([r])=>URL.createObjectURL(r.blob)).catch(e=>{coverSources.delete(path);throw e;}).finally(()=>clearTimeout(timer));
 coverSources.set(path,task);return task;
}
function applyCover(img,path){
 if(!img)return;img.dataset.rpbCover=path;
 const show=()=>{if(img.dataset.rpbCover!==path)return;coverURL(path).then(url=>{if(img.dataset.rpbCover===path)img.src=url;},()=>{if(img.dataset.rpbCover===path){const meta=root.RPBMediaManifest?.[path];img.src=path+(meta?'?rpbMedia='+meta.version:'');}});};
 if(bypass||document.documentElement.dataset.rpbPreflight==='ready')show();
 else document.addEventListener('rpb-preflight-finished',show,{once:true});
}
root.RPBCovers={prepare:coverURL,apply:applyCover};
for(const img of document.querySelectorAll('img[data-rpb-cover]'))applyCover(img,img.dataset.rpbCover);
const info=document.getElementById('rpbMediaStorageStatus'),button=document.getElementById('rpbMediaStorageClear');
async function refresh(){if(!info||!button)return;const s=await root.RPBMediaCache.status();info.textContent=s.available?s.count+' archivos · '+(s.bytes/1e6).toFixed(1)+' MB guardados':'Almacenamiento multimedia no disponible';button.disabled=!s.available||!s.count;}
if(button){button.addEventListener('click',async()=>{if(root.CBGame&&!root.CBGame.canSwitch())return;button.disabled=true;const ok=await root.RPBMediaCache.clear();await refresh();if(!ok&&info)info.textContent='No se pudo borrar la caché. Inténtalo después.';});document.getElementById('settingsBtn')?.addEventListener('click',refresh);refresh();}
})(globalThis);
