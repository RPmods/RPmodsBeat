/* Per-file multimedia cache. No service worker or account data. */
(function(root){
'use strict';
function create({manifest,base,storage,fetcher,namespace='public',limit=550*1024*1024,partialLimit=128*1024*1024,retries=3,idleMs=20000,checkpointBytes=8*1024*1024,checkpointMs=10000,retryDelay=i=>[500,1500,3000][Math.min(i,2)]}){
 const scope=new URL('.',base),cacheName='rpb-media-v1:'+scope.pathname+':'+namespace,partialName=cacheName+':partial';
 const entries=new Map(Object.entries(manifest).map(([path,meta])=>{const url=new URL(path,scope);url.searchParams.set('rpbMedia',meta.version);return [url.href,{...meta,path}]}));
 let writes=Promise.resolve(),partialWrites=Promise.resolve(),active=0;
 const pending=new Map(),corrupt=new Set();
 const aborted=signal=>{if(signal?.aborted)throw signal.reason||Error('Cancelado');};
 const open=async(name=cacheName)=>{try{return await storage?.open(name)||null;}catch{return null;}};
 const validKeys=async c=>(await c.keys()).filter(k=>entries.has(k.url));
 const serialize=(previous,fn)=>previous.catch(()=>{}).then(fn);
 const hexVersion=meta=>/^[a-f0-9]{40}$/.test(meta?.version||'');
 async function verify(blob,meta){
  if(!blob.size||meta&&blob.size!==meta.bytes)return false;
  // Git blob identity includes the byte-length header, not only the media data.
  if(!hexVersion(meta)||!globalThis.crypto?.subtle)return true;
  const data=await new Blob([new TextEncoder().encode('blob '+blob.size+'\0'),blob]).arrayBuffer();
  const hash=await crypto.subtle.digest('SHA-1',data);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===meta.version;
 }
 async function save(c,url,blob,type,signal){
  if(!c||!entries.has(url))return false;
  const task=serialize(writes,async()=>{
   if(signal?.aborted)return false;
   try{
    for(const key of await c.keys())if(!entries.has(key.url))await c.delete(key);
    const keys=await validKeys(c),used=keys.reduce((n,k)=>n+entries.get(k.url).bytes,0);
    if(used+(keys.some(k=>k.url===url)?0:blob.size)>limit)return false;
    const headers={'Content-Type':type,'Content-Length':String(blob.size)};
    if(hexVersion(entries.get(url))&&globalThis.crypto?.subtle)headers['X-RPB-Verified']=entries.get(url).version;
    await c.put(url,new Response(blob,{headers}));return true;
   }catch{return false;}
  });writes=task;return task;
 }
 function describe(path){
  const url=new URL(path,scope),meta=manifest[path];
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))throw Error('Ruta multimedia inválida');
  if(meta)url.searchParams.set('rpbMedia',meta.version);
  return {url:url.href,meta,type:path.endsWith('.png')?'image/png':path.endsWith('.jpg')?'image/jpeg':path.endsWith('.mp3')?'audio/mpeg':'video/mp4'};
 }
 async function cached(c,url,meta,signal){
  if(!c||!meta)return null;
  try{const hit=await c.match(url);aborted(signal);
   if(hit?.status===200&&!corrupt.has(url)){
    const blob=await hit.blob();aborted(signal);
    if(blob.size===meta.bytes&&(hit.headers.get('X-RPB-Verified')===meta.version||await verify(blob,meta))){
     if(hexVersion(meta)&&globalThis.crypto?.subtle&&hit.headers.get('X-RPB-Verified')!==meta.version)await save(c,url,blob,blob.type,signal);
     aborted(signal);return blob;
    }
   }
   if(hit&&!corrupt.has(url))await c.delete(url);
  }catch(e){aborted(signal);}
  return null;
 }
 const identity=res=>!res.headers.get('content-encoding')||res.headers.get('content-encoding').toLowerCase()==='identity';
 const validator=res=>{const etag=res.headers.get('etag');return etag&&!etag.startsWith('W/')?etag:res.headers.get('last-modified')||'';};
 async function readPartial(c,url,meta){
  if(!c||!meta)return null;
  try{const hit=await c.match(url);if(!hit)return null;
   const tag=hit.headers.get('X-RPB-Validator'),blob=await hit.blob();
   if(tag&&blob.size>0&&blob.size<meta.bytes&&blob.size<=partialLimit)return {tag,blob};
   await c.delete(url);
  }catch{}return null;
 }
 async function checkpoint(c,url,partial){
  if(!c)return;
  const task=serialize(partialWrites,async()=>{
   try{
    for(const key of await c.keys())if(!entries.has(key.url))await c.delete(key);
    if(!partial){await c.delete(url);return;}
    if(partial.blob.size>partialLimit)return;
    let used=0;const others=[];
    for(const key of await validKeys(c)){if(key.url===url)continue;
     const hit=await c.match(key.url),n=Number(hit?.headers.get('Content-Length'))||0;used+=n;others.push([key.url,n]);}
    for(const [key,n] of others){if(used+partial.blob.size<=partialLimit)break;await c.delete(key);used-=n;}
    await c.put(url,new Response(partial.blob,{headers:{'Content-Type':partial.blob.type,'Content-Length':String(partial.blob.size),'X-RPB-Validator':partial.tag}}));
   }catch{}
  });partialWrites=task;await task;
 }
 function pause(ms,signal){return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(signal.reason||Error('Cancelado'));
  const finish=()=>{signal?.removeEventListener('abort',cancel);resolve();},cancel=()=>{clearTimeout(timer);reject(signal.reason||Error('Cancelado'));};
  const timer=setTimeout(finish,ms);signal?.addEventListener('abort',cancel,{once:true});
 });}
 async function transfer(path,c,signal,notify){
  const {url,meta,type}=describe(path);aborted(signal);
  const hit=await cached(c,url,meta,signal);
  if(hit){notify({bytes:hit.size,total:hit.size,source:'cache',done:true,stored:true});return {blob:hit,cached:true,stored:true};}
  const pc=meta?await open(partialName):null;
  let partial=await readPartial(pc,url,meta),attempt=0,network=0;
  for(;;){
   aborted(signal);
   const initial=partial?.blob.size||0,child=new AbortController();let timer,reader,complete=false,resumed=initial;
   let chunks=partial?[partial.blob]:[],n=initial,tag=partial?.tag||'',total=meta?.bytes||0,canResume=!!partial,lastCheckpoint=initial,lastCheckpointAt=Date.now(),savingPrefix=null;
   // Periodically persist a recoverable prefix even if the document closes without
   // firing a cancellation handler. Keep at most one snapshot write in flight.
   const maybeCheckpoint=()=>{
    if(!pc||!canResume||!meta||!tag||savingPrefix||n>=meta.bytes||n>partialLimit)return;
    const delta=n-lastCheckpoint,now=Date.now();
    if(delta<checkpointBytes&&(delta<Math.min(checkpointBytes,1024*1024)||now-lastCheckpointAt<checkpointMs))return;
    lastCheckpoint=n;lastCheckpointAt=now;
    savingPrefix=checkpoint(pc,url,{tag,blob:new Blob(chunks,{type})}).finally(()=>{savingPrefix=null;});
   };
   const cancel=()=>child.abort(signal.reason||Error('Cancelado'));
   const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>child.abort(Error('Descarga sin actividad')),idleMs);};
   const report=(extra={})=>notify({bytes:n,total,source:'network',done:false,attempt:attempt+1,transferred:network,resumed,...extra});
   signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
   try{
    report();arm();
    const headers=partial?{Range:'bytes='+initial+'-','If-Range':partial.tag}:undefined;
    const res=await fetcher(url,{signal:child.signal,headers,cache:attempt?'reload':'default'});
    arm();
    if(res.status===206&&partial){
     const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(res.headers.get('content-range')||'');
     if(!identity(res)||!range||Number(range[1])!==initial||Number(range[2])!==meta.bytes-1||Number(range[3])!==meta.bytes||(validator(res)&&validator(res)!==tag)){
      partial=null;chunks=[];n=0;canResume=false;await checkpoint(pc,url,null);throw Error('Rango de descarga inválido');
     }
    }else if(res.status===200){
     // Server ignored Range or changed the entity: replace, never append.
     if(partial)await checkpoint(pc,url,null);
     partial=null;chunks=[];n=0;resumed=0;lastCheckpoint=0;lastCheckpointAt=Date.now();tag=validator(res);canResume=!!(meta&&tag&&identity(res));
     total=meta?.bytes||Number(res.headers.get('content-length'))||0;
    }else{
     if(res.status===416&&partial){partial=null;chunks=[];n=0;canResume=false;await checkpoint(pc,url,null);}
     else if(res.status!==408&&res.status!==429&&res.status<500){const error=Error('HTTP '+res.status);error.permanent=true;throw error;}
     throw Error('HTTP '+res.status);
    }
    reader=res.body?.getReader();
    if(reader){while(true){aborted(child.signal);const {value,done}=await reader.read();if(done){complete=true;break;}chunks.push(value);n+=value.byteLength;network+=value.byteLength;arm();report();if(meta&&n>meta.bytes){canResume=false;throw Error('Archivo mayor que la versión esperada');}maybeCheckpoint();}}
    else{const b=await res.blob();chunks.push(b);n+=b.size;network+=b.size;complete=true;}
    clearTimeout(timer);aborted(child.signal);
    const blob=new Blob(chunks,{type});
    if(!await verify(blob,meta)){if(meta&&blob.size>=meta.bytes)canResume=false;throw Error('Archivo incompleto o versión incorrecta: '+path.split('/').at(-1));}
    aborted(signal);await checkpoint(pc,url,null);aborted(signal);const stored=await save(c,url,blob,type,signal);aborted(signal);
    if(stored)corrupt.delete(url);report({bytes:blob.size,total:blob.size,done:true,stored});return {blob,cached:false,stored};
   }catch(e){
    clearTimeout(timer);
    if(reader){if(!complete)try{await reader.cancel();}catch{}reader.releaseLock();reader=null;}
    // Keep only a validated prefix of a known version; never present partial data as ready.
    partial=canResume&&tag&&meta&&n>0&&n<meta.bytes?{tag,blob:new Blob(chunks,{type})}:null;
    await checkpoint(pc,url,partial);
    aborted(signal);
    if(e.permanent||attempt>=retries)throw e;
    report({retrying:true,bytes:partial?.blob.size||0});await pause(retryDelay(attempt),signal);attempt++;
   }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);if(reader){if(!complete)try{await reader.cancel();}catch{}reader.releaseLock();}}
  }
 }
 // Serialize per resource within a document. A second caller checks cache after the
 // first finishes or cancels, rather than downloading the same bytes concurrently.
 function waitForTurn(previous,signal){
  if(!signal)return previous.catch(()=>{});
  return new Promise((resolve,reject)=>{
   const done=()=>{signal.removeEventListener('abort',cancel);resolve();},cancel=()=>reject(signal.reason||Error('Cancelado'));
   if(signal.aborted){cancel();return;}
   signal.addEventListener('abort',cancel,{once:true});previous.then(done,done);
  });
 }
 async function one(path,c,signal,notify){
  const {url}=describe(path);aborted(signal);
  const previous=pending.get(url)||Promise.resolve();
  let release;const wait=new Promise(resolve=>release=resolve),tail=previous.catch(()=>{}).then(()=>wait);
  pending.set(url,tail);
  tail.then(()=>{if(pending.get(url)===tail)pending.delete(url);});
  try{await waitForTurn(previous,signal);aborted(signal);return await transfer(path,c,signal,notify);}
  finally{release();}
 }
 async function load(paths,{signal,onProgress=()=>{},sequential=false}={}){
  active++;
  try{
   const c=await open();aborted(signal);
   const states=paths.map(path=>({bytes:0,total:manifest[path]?.bytes||0,source:'checking',done:false}));
   function report(i,value){
    states[i]=value;
    const known=states.every(s=>s.total>0),total=states.reduce((n,s)=>n+s.total,0),bytes=states.reduce((n,s)=>n+s.bytes,0);
    const fraction=known?bytes/total:states.reduce((n,s)=>n+(s.done?1:s.total?Math.min(.99,s.bytes/s.total):0),0)/states.length;
    onProgress({fraction:Math.max(0,Math.min(states.every(s=>s.done)?1:.99,fraction||0)),states:states.map(s=>({...s}))});
   }
   const get=(path,i)=>one(path,c,signal,v=>report(i,v));
   if(sequential){const result=[];for(const [i,path] of paths.entries())result.push(await get(path,i));return result;}
   const results=await Promise.allSettled(paths.map(get));aborted(signal);
   const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;return results.map(r=>r.value);
  }finally{active--;}
 }
 // All selected gameplay media must be downloaded and verified before playback.
 async function loadForPlayback(paths,options={}){
  if(paths.length<1||paths.length>2)throw Error('Recursos de partida inválidos');
  return load(paths,{...options,sequential:true});
 }
 // Previews remain optional and can stream without forcing a full download.
 async function playbackSource(path,{signal}={}){
  const {url,meta}=describe(path);aborted(signal);const c=await open();aborted(signal);
  const blob=await cached(c,url,meta,signal);
  return blob?{blob,cached:true,stored:true}:{url,cached:false,streaming:true};
 }
 async function status(){
  const c=await open();if(!c)return {available:false,bytes:0,count:0,files:[],partials:[],partialBytes:0};
  try{
   const files=(await validKeys(c)).map(k=>entries.get(k.url)),partials=[],pc=await open(partialName);
   if(pc)try{for(const key of await validKeys(pc)){const meta=entries.get(key.url);if(files.some(f=>f.path===meta.path))continue;
    const hit=await pc.match(key.url),bytes=Number(hit?.headers.get('Content-Length'))||0;
    if(hit?.headers.get('X-RPB-Validator')&&bytes>0&&bytes<meta.bytes)partials.push({path:meta.path,bytes,total:meta.bytes});
   }}catch{}
   return {available:true,bytes:files.reduce((n,f)=>n+f.bytes,0),count:files.length,files,partials,partialBytes:partials.reduce((n,f)=>n+f.bytes,0)};
  }catch{return {available:false,bytes:0,count:0,files:[],partials:[],partialBytes:0};}
 }
 async function clear(){if(active)return false;try{if(!storage)return false;await writes;await partialWrites;await storage.delete(cacheName);await storage.delete(partialName);return true;}catch{return false;}}
 async function remove(paths){if(active)return false;try{const c=await open(),pc=await open(partialName);if(!c)return false;await writes;await partialWrites;for(const path of paths){const {url,meta}=describe(path);if(meta){await c.delete(url);await pc?.delete(url);}}return true;}catch{return false;}}
 // A manual deep check re-hashes cached bytes even if a previous write verified them.
 // Keep the original file until a replacement has passed verification.
 async function audit({signal,onProgress=()=>{}}={}){
  const c=await open();
  if(!c)throw Error('Almacenamiento no disponible');
  if(active)throw Error('Espera a que termine la descarga activa');
  active++;
  try{
   await writes;
   const keys=await validKeys(c),bad=[];
   let checked=0,hashed=0;
   for(const {url} of keys){
    aborted(signal);
    const meta=entries.get(url),hit=await c.match(url);
    if(!hit||hit.status!==200||!await verify(await hit.blob(),meta)){bad.push(meta.path);corrupt.add(url)}
    else if(hexVersion(meta)&&globalThis.crypto?.subtle)hashed++;
    aborted(signal);onProgress(++checked,keys.length);
   }
   return {checked,hashed,bad};
  }finally{active--}
 }
 return {audit,load,loadForPlayback,playbackSource,status,clear,remove,cacheName,readyDuration:cached=>cached?180:700};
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
async function refresh(){if(!info||!button)return;const s=await root.RPBMediaCache.status();info.textContent=s.available?s.count+' archivos · '+(s.bytes/1e6).toFixed(1)+' MB guardados'+(s.partialBytes?' · '+(s.partialBytes/1e6).toFixed(1)+' MB parciales':''):'Almacenamiento multimedia no disponible';button.disabled=!s.available||!(s.count||s.partialBytes);}
if(button){button.addEventListener('click',async()=>{if(root.CBGame&&!root.CBGame.canSwitch())return;button.disabled=true;const ok=await root.RPBMediaCache.clear();await refresh();if(!ok&&info)info.textContent='No se pudo borrar la caché. Inténtalo después.';});document.getElementById('settingsBtn')?.addEventListener('click',refresh);refresh();}
if(button){
 const check=document.createElement('button'),report=document.createElement('small');
 check.type='button';check.className='secondary';check.textContent='Verificar descargas';
 report.setAttribute('role','status');button.before(check,report);
 let controller,bad=[];
 const close=()=>controller?.abort();
 document.getElementById('settings').addEventListener('close',close);
 check.onclick=async()=>{
  if(controller){close();return}
  if(root.CBGame&&!root.CBGame.canSwitch())return;
  controller=new AbortController();
  const signal=controller.signal;
  check.textContent='Cancelar';button.disabled=true;
  try{
   if(bad.length){
    const results=await root.RPBMediaCache.load(bad,{signal,sequential:true,onProgress:p=>report.textContent='Reparando · '+Math.round(p.fraction*100)+'%'});
    if(results.some(item=>!item.stored))throw Error('No se pudo guardar la reparación');
   }
   const result=await root.RPBMediaCache.audit({signal,onProgress:(i,n)=>report.textContent='Verificando '+i+' / '+n});
   bad=result.bad;
   report.textContent=bad.length?bad.length+' archivos dañados. Reparar volverá a descargarlos.':
    result.checked?result.checked+' comprobados · '+result.hashed+' validados por huella':'Sin archivos guardados';
  }catch(e){report.textContent=signal.aborted?'Verificación cancelada':e.message}
  finally{controller=null;check.textContent=bad.length?'Reparar archivos':'Verificar descargas';await refresh()}
 };
}
})(globalThis);
