/* Muted bounded music preview and language selection, with no gameplay media side effects. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),v=$('rpbSongPreview'),lang=$('rpbPracticeLanguage'),box=$('rpbPracticeAudio'),play=$('play'),shell=$('shell'),load=$('songLoad'),boot=$('boot'),library=$('soloTracks'),start=$('startNormal');
if(!v||!lang||!box||!play||!shell||!load||!boot||!library||!start)return;
let lastSong='',activeKey='',startAt=0,endAt=0,previewTimer=0,retryTimer=0,retryKey='',objectURL='',generation=0;
const selected=()=>library.querySelector('[aria-pressed="true"]')?.dataset.song||library.querySelector('.selected')?.dataset.song;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function syncLanguage(id){
 if(id!==lastSong){lang.value='ja';lastSong=id;}
 box.hidden=id!==window.RPBGeraPo?.level.id;
 const alt=!box.hidden&&lang.value!=='ja';
 start.textContent=alt?'▶ Entrenar canción':'▶ Jugar canción';
 $('rpbLanguageHint').textContent=alt?'Esta pista usa la ruta japonesa y no concede recompensas ni récords.':'Audio original · válido para SOLO normal. Versus siempre usa japonés.';
}
function clear(){generation++;clearTimeout(retryTimer);if(!activeKey)return;activeKey='';clearTimeout(previewTimer);v.pause();v.removeAttribute('src');v.load();if(objectURL){URL.revokeObjectURL(objectURL);objectURL='';}v.classList.remove('preview-ready');v.parentElement.classList.remove('rpb-preview-playing');}
function refresh(){
 const id=selected();syncLanguage(id);
 if(window!==window.top||document.hidden||!play.classList.contains('active')||shell.classList.contains('hidden')||shell.inert||!load.classList.contains('hidden')||!boot.classList.contains('hidden')||reduce.matches||navigator.connection?.saveData){clear();retryKey='';return;}
 const paths=window.RPBRhythmTools?.songPaths(id),manifest=window.RPBMediaManifest,path=manifest?.[paths?.lite]?paths.lite:paths?.hd,meta=manifest?.[path];
 if(!meta){clear();return;}
 const key=path+'?rpbMedia='+meta.version;if(activeKey===key)return;
 clear();activeKey=key;const run=generation;const level=window.CHERRY_LEVELS?.find(l=>l.id===id);startAt=Math.max(0,level?.chart?.introEnd||0);endAt=startAt+12;
 v.muted=true;v.defaultMuted=true;v.playsInline=true;v.autoplay=true;v.loop=true;
 previewTimer=setTimeout(async()=>{
  let cached;
  try{const cacheName=window.RPBMediaCache?.cacheName;if(cacheName&&window.caches){const cache=await caches.open(cacheName),hit=await cache.match(new URL(key,document.baseURI).href);if(hit?.ok){const blob=await hit.blob();if(blob.size===meta.bytes)cached=blob;}}}catch{}
  if(activeKey!==key||run!==generation)return;
  if(cached)objectURL=URL.createObjectURL(cached);
  v.src=objectURL||key;v.play().catch(()=>{if(activeKey===key&&run===generation){v.classList.remove('preview-ready');v.parentElement.classList.remove('rpb-preview-playing');}});
 },180);
}
v.addEventListener('loadedmetadata',()=>{if(!activeKey)return;endAt=Math.min(endAt,v.duration||endAt);startAt=Math.min(startAt,Math.max(0,endAt-1));try{v.currentTime=startAt;}catch{}});
const showFrame=()=>{if(activeKey&&v.readyState>=2&&!v.paused){v.classList.add('preview-ready');v.parentElement.classList.add('rpb-preview-playing');}};
v.addEventListener('playing',showFrame);v.addEventListener('timeupdate',showFrame);
v.addEventListener('timeupdate',()=>{if(activeKey&&v.currentTime>=endAt)try{v.currentTime=startAt;}catch{}});
v.addEventListener('error',()=>{
 v.classList.remove('preview-ready');v.parentElement.classList.remove('rpb-preview-playing');
 const key=activeKey,run=generation;if(!key||retryKey===key)return;
 retryKey=key;clearTimeout(retryTimer);
 retryTimer=setTimeout(()=>{if(activeKey!==key||generation!==run)return;clear();refresh();},900);
});
lang.addEventListener('change',()=>syncLanguage(selected()));
const obs=new MutationObserver(refresh);
for(const el of [play,shell,load,boot])obs.observe(el,{attributes:true,attributeFilter:['class','inert']});
obs.observe(library,{attributes:true,attributeFilter:['aria-pressed'],subtree:true,childList:true});
$('settings')?.addEventListener('close',refresh);document.addEventListener('visibilitychange',refresh);reduce.addEventListener?.('change',refresh);
// A blocked autoplay may succeed after a real interaction. Do not reload the media.
play.addEventListener('pointerup',()=>{
 if(!activeKey||document.hidden)return;
 if(v.error){retryKey='';clear();refresh();return;}
 if(v.getAttribute('src')&&v.paused)v.play().catch(()=>{});
});
refresh();
})();
