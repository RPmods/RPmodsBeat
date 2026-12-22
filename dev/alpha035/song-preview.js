/* Selected HD clips stream on demand; prefetch is optional, bounded and never gates startup. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),v=$('rpbSongPreview'),lang=$('rpbPracticeLanguage'),box=$('rpbPracticeAudio'),play=$('play'),shell=$('shell'),load=$('songLoad'),boot=$('boot'),library=$('soloTracks'),start=$('startNormal');
if(!v||!lang||!box||!play||!shell||!load||!boot||!library||!start)return;
const connection=navigator.connection;
const selected=()=>library.querySelector('[aria-pressed="true"]')?.dataset.song||library.querySelector('.selected')?.dataset.song;

let lastSong='',activeKey='',startAt=0,endAt=0,previewTimer=0,retryTimer=0,watchdog=0,objectURL='',generation=0,playPending=false,retries=0;
let prefetchJob=null,prefetchTimer=0,prefetchChecking=false,started=document.documentElement.dataset.rpbStartup==='loading';
const attempted=new Set(),saved=new Set();
const manifest=window.RPBMediaManifest||{};
const lite=id=>id==='unity'||window.RPBLevelVideoMode?.(id)==='hd'?null:window.RPBRhythmTools?.songPaths(id)?.lite;
const videoEnabled=()=>window.CBGame?.tutorialPreferences?.()?.video!==false;
const catalogVisible=()=>window===window.top&&videoEnabled()&&!document.hidden&&play.classList.contains('active')&&!shell.classList.contains('hidden')&&!shell.inert&&load.classList.contains('hidden')&&boot.classList.contains('hidden')&&!window.RPBTutorial?.active;
function syncLanguage(id){
 if(id!==lastSong){lang.value='ja';lastSong=id;retries=0;}
 box.hidden=id!==window.RPBGeraPo?.level.id;
 const alt=!box.hidden&&lang.value!=='ja';
 start.textContent=alt?'▶ Entrenar canción':'▶ Jugar canción';
 $('rpbLanguageHint').textContent=alt?'Esta pista usa la ruta japonesa y no concede recompensas ni récords.':'Audio original · válido para SOLO normal. Versus siempre usa japonés.';
}

function hideVideo(){v.classList.remove('preview-ready');v.parentElement.classList.remove('rpb-preview-playing');}
function clear(){
 generation++;clearTimeout(retryTimer);clearTimeout(previewTimer);clearTimeout(watchdog);
 if(activeKey){activeKey='';v.pause();v.removeAttribute('src');v.load();}
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL='';}
 hideVideo();playPending=false;
}
function canPrefetch(){
 if(window!==window.top||!videoEnabled()||document.hidden||connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||'')||window.RPBTutorial?.active||$('rpbTutorialOffer')?.open)return false;
 if(document.documentElement.dataset.rpbPreflight==='loading')return false;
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
  const path=paths.find(p=>!saved.has(p)&&!attempted.has(p)&&status.bytes+manifest[p].bytes<=550*1024*1024);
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
 if(!catalogVisible()){clear();retries=0;return;}
 const path=window.RPBLevelVideoMode?.(id)==='hd'?RPBRhythmTools.songPaths(id).hd:lite(id),meta=manifest[path];
 if(!meta){clear();return;}
 const key=path+'?rpbMedia='+meta.version;
 if(activeKey===key)return;
 clear();activeKey=key;const run=generation,level=window.CHERRY_LEVELS?.find(l=>l.id===id);
 startAt=Math.max(0,level?.chart?.introEnd||0);endAt=startAt+12;
 v.muted=true;v.defaultMuted=true;v.playsInline=true;v.autoplay=true;v.loop=true;v.preload='auto';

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
  // Some browsers leave play() pending without an error. Give slow media time to buffer.
  watchdog=setTimeout(()=>{if(activeKey===key&&run===generation&&!v.classList.contains('preview-ready'))scheduleRetry(key,run,true);},12000);
  attemptPlay(key,run);
 },100);
}
function scheduleRetry(key=activeKey,run=generation,reload=false){
 if(!key||!catalogVisible()||retries>=3)return;
 clearTimeout(retryTimer);
 retryTimer=setTimeout(()=>{
  if(key!==activeKey||run!==generation||!catalogVisible())return;
  retries++;
  if(reload||v.error){clear();refresh();}
  else attemptPlay();
 },[500,1300,3000][retries]);
}
function attemptPlay(key=activeKey,run=generation){
 if(!key||!v.getAttribute('src')||playPending||!catalogVisible())return;
 v.muted=true;v.defaultMuted=true;playPending=true;
 Promise.resolve(v.play()).catch(()=>{if(activeKey===key&&run===generation){hideVideo();scheduleRetry(key,run);}}).finally(()=>{if(generation===run)playPending=false;});
}
v.addEventListener('loadedmetadata',()=>{if(!activeKey)return;endAt=Math.min(endAt,v.duration||endAt);startAt=Math.min(startAt,Math.max(0,endAt-1));try{if(Math.abs(v.currentTime-startAt)>.2)v.currentTime=startAt;}catch{}});
function showFrame(){if(activeKey&&v.readyState>=2&&!v.paused){v.classList.add('preview-ready');v.parentElement.classList.add('rpb-preview-playing');clearTimeout(retryTimer);clearTimeout(watchdog);}}
v.addEventListener('playing',showFrame);
// The initial watchdog, rather than an immediate reload on stalled, allows slow buffering.
v.addEventListener('timeupdate',()=>{showFrame();if(activeKey&&v.currentTime>=endAt&&!v.seeking)try{v.currentTime=startAt;}catch{}});
v.addEventListener('error',()=>{hideVideo();scheduleRetry(activeKey,generation,true);});
v.addEventListener('canplay',()=>{if(v.paused)attemptPlay();});
lang.addEventListener('change',()=>syncLanguage(selected()));
const obs=new MutationObserver(refresh);
for(const el of [play,shell,load,boot])obs.observe(el,{attributes:true,attributeFilter:['class','inert']});
obs.observe(library,{attributes:true,attributeFilter:['aria-pressed'],subtree:true,childList:true});
const startup=new MutationObserver(()=>{if(document.documentElement.dataset.rpbStartup==='loading')started=true;schedulePrefetch();});
startup.observe(document.documentElement,{attributes:true,attributeFilter:['data-rpb-startup']});
for(const id of ['rpbTutorial','rpbTutorialOffer']){const dialog=$(id);if(dialog)obs.observe(dialog,{attributes:true,attributeFilter:['open']});}
$('settings')?.addEventListener('close',refresh);document.addEventListener('visibilitychange',refresh);connection?.addEventListener?.('change',refresh);
// Ordinary navigation/key interaction provides autoplay activation without an extra prompt.
function resumePreview(){
 if(!catalogVisible()||!activeKey)return;
 if(v.error){retries=0;clear();refresh();return;}
 if(v.paused&&v.getAttribute('src')){retries=0;attemptPlay();}
}
document.addEventListener('pointerup',resumePreview,true);
document.addEventListener('keyup',resumePreview,true);
window.RPBPreviewStatus=()=>({activeKey,prefetching:!!prefetchJob,started,saved:[...saved],attempted:[...attempted]});
refresh();
})();
