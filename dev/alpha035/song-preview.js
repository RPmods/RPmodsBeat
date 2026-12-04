/* Catalog clips use the Lite rendition on both devices; prefetch is optional, bounded and never gates startup. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),v=$('rpbSongPreview'),lang=$('rpbPracticeLanguage'),box=$('rpbPracticeAudio'),play=$('play'),shell=$('shell'),load=$('songLoad'),boot=$('boot'),library=$('soloTracks'),start=$('startNormal');
if(!v||!lang||!box||!play||!shell||!load||!boot||!library||!start)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),connection=navigator.connection;
const selected=()=>library.querySelector('[aria-pressed="true"]')?.dataset.song||library.querySelector('.selected')?.dataset.song;
const button=document.createElement('button');button.type='button';button.className='secondary rpb-preview-action';button.hidden=true;v.parentElement.append(button);
let lastSong='',activeKey='',startAt=0,endAt=0,previewTimer=0,retryTimer=0,retryKey='',objectURL='',generation=0,manual=false,manualId='';
let prefetchJob=null,prefetchTimer=0,prefetchChecking=false,started=document.documentElement.dataset.rpbStartup==='loading';
const attempted=new Set(),saved=new Set();
const manifest=window.RPBMediaManifest||{};
const lite=id=>window.RPBRhythmTools?.songPaths(id)?.lite;
const catalogVisible=()=>window===window.top&&!document.hidden&&play.classList.contains('active')&&!shell.classList.contains('hidden')&&!shell.inert&&load.classList.contains('hidden')&&boot.classList.contains('hidden')&&!window.RPBTutorial?.active;
function syncLanguage(id){
 if(id!==lastSong){lang.value='ja';lastSong=id;manual=false;manualId='';retryKey='';}
 box.hidden=id!==window.RPBGeraPo?.level.id;
 const alt=!box.hidden&&lang.value!=='ja';
 start.textContent=alt?'▶ Entrenar canción':'▶ Jugar canción';
 $('rpbLanguageHint').textContent=alt?'Esta pista usa la ruta japonesa y no concede recompensas ni récords.':'Audio original · válido para SOLO normal. Versus siempre usa japonés.';
}
function offer(label){button.textContent=label;button.hidden=false;}
function hideVideo(){v.classList.remove('preview-ready');v.parentElement.classList.remove('rpb-preview-playing');}
function clear(){
 generation++;clearTimeout(retryTimer);clearTimeout(previewTimer);
 if(activeKey){activeKey='';v.pause();v.removeAttribute('src');v.load();}
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL='';}
 hideVideo();delete v.dataset.previewManual;
}
function canPrefetch(){
 if(window!==window.top||document.hidden||reduce.matches||connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||'')||window.RPBTutorial?.active)return false;
 const entering=document.documentElement.dataset.rpbStartup==='loading'&&!boot.classList.contains('hidden');
 return entering||(!boot.classList.contains('hidden')?false:load.classList.contains('hidden')&&!shell.classList.contains('hidden')&&!shell.inert&&!play.classList.contains('active')&&!!window.CBGame?.canSwitch?.());
}
function schedulePrefetch(){
 if(!canPrefetch()){clearTimeout(prefetchTimer);prefetchJob?.abort();return;}
 if(prefetchJob||prefetchChecking||!started)return;
 clearTimeout(prefetchTimer);prefetchTimer=setTimeout(prefetchNext,250);
}
async function prefetchNext(){
 if(!canPrefetch()||prefetchJob||prefetchChecking||!window.RPBMediaCache)return;
 prefetchChecking=true;
 try{
  const status=await RPBMediaCache.status();if(!status.available||!canPrefetch())return;
  saved.clear();for(const f of status.files)saved.add(f.path);
  const ids=[selected(),...(window.CBGame?.songs?.()||[]).map(s=>s.id)];
  const paths=[...new Set(ids.map(lite).filter(p=>p&&manifest[p]&&p.endsWith('/background-lite.mp4')))];
  const path=paths.find(p=>!saved.has(p)&&!attempted.has(p)&&status.bytes+manifest[p].bytes<=450*1024*1024);
  if(!path)return;
  attempted.add(path);const ac=new AbortController();prefetchJob=ac;
  const timer=setTimeout(()=>ac.abort(Error('Precarga lenta')),20000);
  try{await RPBMediaCache.load([path],{signal:ac.signal});}
  catch{if(ac.signal.aborted&&!canPrefetch())attempted.delete(path);}
  finally{clearTimeout(timer);prefetchJob=null;}
 }catch{/* No cache, no blocking startup. */}
 finally{prefetchChecking=false;}
 // Queue the next resource only after the current one completed or stopped.
 if(canPrefetch()&&prefetchJob===null) {
  const paths=(window.CBGame?.songs?.()||[]).map(s=>lite(s.id)).filter(p=>p&&manifest[p]);
  if(paths.some(p=>!saved.has(p)&&!attempted.has(p)))schedulePrefetch();
 }
}
function refresh(){
 const id=selected();syncLanguage(id);
 schedulePrefetch();
 if(!catalogVisible()){clear();button.hidden=true;return;}
 const path=lite(id),meta=manifest[path];
 if(!meta){clear();button.hidden=true;return;}
 const allowed=manual&&manualId===id;
 if((reduce.matches||connection?.saveData)&&!allowed){clear();offer('Reproducir vídeo');return;}
 const key=path+'?rpbMedia='+meta.version;
 if(activeKey===key)return;
 clear();activeKey=key;const run=generation,level=window.CHERRY_LEVELS?.find(l=>l.id===id);
 startAt=Math.max(0,level?.chart?.introEnd||0);endAt=startAt+12;
 v.muted=true;v.defaultMuted=true;v.playsInline=true;v.autoplay=true;v.loop=true;v.preload='auto';
 if(allowed)v.dataset.previewManual='yes';
 offer('Cargando vídeo…');
 previewTimer=setTimeout(async()=>{
  const cachedJob=(async()=>{try{
   const cacheName=window.RPBMediaCache?.cacheName;if(!cacheName||!window.caches)return null;
   const cache=await caches.open(cacheName),hit=await cache.match(new URL(key,document.baseURI).href);
   if(hit?.status===200){const blob=await hit.blob();if(blob.size===meta.bytes)return blob;}
  }catch{}return null;})();
  // A slow cache lookup must not delay progressive network playback.
  let timeout;const cached=await Promise.race([cachedJob,new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),600);})]);clearTimeout(timeout);
  if(activeKey!==key||run!==generation)return;
  if(cached)objectURL=URL.createObjectURL(cached);
  v.src=objectURL||key;
  attemptPlay(key,run);
 },allowed?0:100);
}
function attemptPlay(key=activeKey,run=generation){
 if(!key||!v.getAttribute('src'))return;
 v.muted=true;
 Promise.resolve(v.play()).catch(()=>{if(activeKey===key&&run===generation){hideVideo();offer('Reproducir vídeo');}});
}
v.addEventListener('loadedmetadata',()=>{if(!activeKey)return;endAt=Math.min(endAt,v.duration||endAt);startAt=Math.min(startAt,Math.max(0,endAt-1));try{if(Math.abs(v.currentTime-startAt)>.2)v.currentTime=startAt;}catch{}});
function showFrame(){if(activeKey&&v.readyState>=2&&!v.paused){v.classList.add('preview-ready');v.parentElement.classList.add('rpb-preview-playing');button.hidden=true;}}
v.addEventListener('playing',showFrame);
v.addEventListener('stalled',()=>{if(activeKey&&!v.classList.contains('preview-ready'))offer('Reintentar vídeo');});
v.addEventListener('timeupdate',()=>{showFrame();if(activeKey&&v.currentTime>=endAt&&!v.seeking)try{v.currentTime=startAt;}catch{}});
v.addEventListener('error',()=>{
 hideVideo();const key=activeKey,run=generation;if(!key)return;offer('Reintentar vídeo');
 if(retryKey===key)return;retryKey=key;clearTimeout(retryTimer);
 retryTimer=setTimeout(()=>{if(activeKey!==key||generation!==run)return;clear();refresh();},900);
});
button.addEventListener('click',()=>{
 const id=selected();manual=true;manualId=id;
 if(activeKey&&!v.error&&v.getAttribute('src')&&v.readyState>=2){v.dataset.previewManual='yes';attemptPlay();return;}
 retryKey='';clear();refresh();
});
lang.addEventListener('change',()=>syncLanguage(selected()));
const obs=new MutationObserver(refresh);
for(const el of [play,shell,load,boot])obs.observe(el,{attributes:true,attributeFilter:['class','inert']});
obs.observe(library,{attributes:true,attributeFilter:['aria-pressed'],subtree:true,childList:true});
const startup=new MutationObserver(()=>{if(document.documentElement.dataset.rpbStartup==='loading')started=true;schedulePrefetch();});
startup.observe(document.documentElement,{attributes:true,attributeFilter:['data-rpb-startup']});
const tutorial=$('rpbTutorial');if(tutorial)obs.observe(tutorial,{attributes:true,attributeFilter:['open']});
$('settings')?.addEventListener('close',refresh);document.addEventListener('visibilitychange',refresh);reduce.addEventListener?.('change',refresh);connection?.addEventListener?.('change',refresh);
play.addEventListener('pointerup',()=>{if(activeKey&&v.getAttribute('src')&&v.paused&&!v.error&&!document.hidden)attemptPlay();});
window.RPBPreviewStatus=()=>({activeKey,prefetching:!!prefetchJob,started,saved:[...saved],attempted:[...attempted]});
refresh();
})();
