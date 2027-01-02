/* Library, download manager and calibration. Separate from profile/score data. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),tools=window.RPBRhythmTools,cache=window.RPBMediaCache;
if(!tools||!cache||!window.CBGame)return;
const search=$('rpbSongSearch'),filter=$('rpbSongFilter'),fav=$('rpbSongFavorite'),lib=$('soloTracks'),summary=$('rpbSongSummary');
const dialog=$('rpbDownloads'),list=$('rpbDownloadList'),quality=$('rpbDownloadQuality'),progress=$('rpbDownloadProgress'),status=$('rpbDownloadStatus'),start=$('rpbDownloadStart'),cancel=$('rpbDownloadCancel');
const songs=CBGame.songs(true),ids=new Set(songs.map(s=>s.id)),manifest=window.RPBMediaManifest||{},key='rpb.song.favorites.v1';
let favorites=new Set(),files=[],partials=[],available=false,job=null,refreshSeq=0;
try{const stored=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(stored))favorites=new Set(stored.filter(id=>ids.has(id)));}catch{}
const chosen=()=>lib.querySelector('[aria-pressed="true"]')?.dataset.song||lib.querySelector('.selected')?.dataset.song||songs[0]?.id;
function persist(){try{localStorage.setItem(key,JSON.stringify([...favorites]));}catch{}}
// Match the saved device preference. Cache contents never determine playback.
let appliedQuality=$('videoQuality').value;
$('saveSettings').addEventListener('click',()=>{if(!$('settings').open)appliedQuality=$('videoQuality').value;});
function videoMode(id){
 if(id!=='dreamers'&&id!=='hana-ni-natte')return null;
 return appliedQuality==='hd'?'hd':'lite';
}
window.RPBLevelVideoMode=videoMode;
$('settings').addEventListener('close',render);
function render(){
 const q=search.value.trim().toLocaleLowerCase(),f=filter.value,active=chosen();let visible=0;
 for(const b of lib.querySelectorAll('[data-song]')){
  const id=b.dataset.song,s=songs.find(s=>s.id===id),p=tools.songPaths(id),saved=files.some(x=>x.path===p.audio);
  const show=(!q||(s?.title+' '+(b.querySelector('.solo-artist')?.textContent||'')).toLocaleLowerCase().includes(q))&&(f==='all'||f==='fav'&&favorites.has(id)||f==='saved'&&saved);
  b.hidden=!show;b.style.display=show?'':'none';if(show)visible++;
  let label=b.querySelector('.rpb-song-cache');if(!label){label=document.createElement('small');label.className='rpb-song-cache';b.append(label);}
  const mode=videoMode(id);
  if(mode){
   const playing=CBGame.tutorialPreferences().video===false?'Solo audio':mode==='hd'?'HD 720p':'Lite';
   label.textContent=(favorites.has(id)?'★ · ':'')+playing+(saved?' · Audio guardado':'');
   label.title='Caché: '+tools.cacheLabel(id,files);
   continue;
  }
  label.textContent=(id==='unity'?'Fondo animado · ':'')+(favorites.has(id)?'★ · ':'')+(available?tools.cacheLabel(id,files):'Caché no disponible');
 }
 fav.textContent=favorites.has(active)?'★ Quitar favorito':'☆ Añadir favorito';fav.setAttribute('aria-pressed',String(favorites.has(active)));
 summary.textContent=visible+' de '+songs.length+' canciones'+(visible?'':' · Cambia los filtros');
}
async function refresh(){const n=++refreshSeq,s=await cache.status();if(n!==refreshSeq)return;files=s.files;partials=s.partials||[];available=s.available;render();if(dialog.open)renderDownloads();}
function renderDownloads(){
 const id=chosen(),song=songs.find(x=>x.id===id),paths=tools.songPaths(id),mode=quality.value,requested=[paths.audio,...(mode==='audio'?[]:[paths[mode]])].filter(p=>manifest[p]),saved=new Set(files.map(f=>f.path)),partial=new Map(partials.map(f=>[f.path,f.bytes]));
 const audioOnly=id==='unity'||(!manifest[paths.lite]&&!manifest[paths.hd]);
 if(audioOnly&&mode!=='audio'){quality.value='audio';return renderDownloads();}
 quality.querySelectorAll('option').forEach(o=>o.disabled=audioOnly&&o.value!=='audio');
 list.replaceChildren();
 const title=document.createElement('b');title.textContent=song?.title||'Canción';list.append(title);
 for(const [label,path] of [['Audio',paths.audio],['Vídeo Lite',paths.lite],['Vídeo HD',paths.hd]]){
  if(!manifest[path]||id==='unity'&&path!==paths.audio)continue;
  const row=document.createElement('div');row.className='rpb-resource-row';const info=document.createElement('span');info.textContent=label+' · '+(manifest[path].bytes/1e6).toFixed(1)+' MB · '+(saved.has(path)?'Guardado':partial.has(path)?(partial.get(path)/1e6).toFixed(1)+' MB parciales · Reanudable':'Pendiente');row.append(info);
  if(saved.has(path)||partial.has(path)){const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Eliminar';remove.disabled=!!job;remove.onclick=async()=>{if(job)return;remove.disabled=true;const ok=await cache.remove([path]);await refresh();status.textContent=ok?'Archivo eliminado del almacenamiento gestionado.':'No se pudo eliminar.';};row.append(remove);}
  list.append(row);
 }
 const missing=requested.filter(p=>!saved.has(p));start.disabled=!!job||!available||!missing.length||mode!=='audio'&&!manifest[paths[mode]];quality.disabled=!!job;cancel.hidden=!job;
 const remaining=missing.reduce((n,p)=>n+manifest[p].bytes-(partial.get(p)||0),0);
 start.textContent=missing.length?(missing.some(p=>partial.has(p))?'Reanudar · aprox. ':'Descargar ')+(remaining/1e6).toFixed(1)+' MB':'Recursos guardados';
}
search.addEventListener('input',render);filter.addEventListener('change',render);lib.addEventListener('click',()=>render());
fav.addEventListener('click',()=>{const id=chosen();if(!ids.has(id))return;if(favorites.has(id))favorites.delete(id);else favorites.add(id);persist();render();});
$('rpbDownloadsOpen').addEventListener('click',()=>{if(!CBGame.canSwitch())return;status.textContent='';progress.value=0;const mode=videoMode(chosen());if(mode)quality.value=mode;dialog.showModal();refresh();});
quality.addEventListener('change',renderDownloads);
start.addEventListener('click',async()=>{
 if(job||!CBGame.canSwitch())return;
 const paths=tools.songPaths(chosen()),mode=quality.value,requested=[paths.audio,...(mode==='audio'?[]:[paths[mode]])];if(requested.some(p=>!manifest[p]))return;
 const ac=new AbortController();job=ac;progress.value=0;renderDownloads();
 // Request durable storage only after the user explicitly chooses to download.
 try{navigator.storage?.persist?.().catch(()=>{});}catch{}
 try{await cache.load(requested,{signal:ac.signal,sequential:true,onProgress:({fraction,states})=>{if(job!==ac||ac.signal.aborted)return;progress.value=fraction*100;const r=states.find(s=>!s.done);status.textContent=(r?.retrying?'Reintento automático':r?.resumed?'Reanudando descarga':'Preparando recursos')+' · '+Math.round(fraction*100)+'%'+(r?.total?' · '+(r.bytes/1e6).toFixed(2)+' / '+(r.total/1e6).toFixed(2)+' MB':'');}});
  const s=await cache.status();status.textContent=requested.every(p=>s.files.some(f=>f.path===p))?'Recursos guardados correctamente.':'No hay espacio suficiente o el navegador no permite guardar todos los archivos.';
 }catch(e){status.textContent=ac.signal.aborted?'Descarga cancelada o interrumpida. Se conserva lo descargado cuando el servidor permite reanudar.':'No se pudo descargar: '+e.message;}
 finally{job=null;await refresh();}
});
cancel.addEventListener('click',()=>job?.abort());dialog.addEventListener('close',()=>job?.abort());dialog.addEventListener('cancel',()=>job?.abort());
new MutationObserver(()=>{if($('play').classList.contains('active'))refresh();}).observe($('play'),{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>{if($('songLoad').classList.contains('hidden'))refresh();}).observe($('songLoad'),{attributes:true,attributeFilter:['class']});
$('rpbMediaStorageClear')?.addEventListener('click',()=>setTimeout(refresh,500));refresh();
// Calibration uses HTMLMediaElement.currentTime, like the game, and a generated click track.
const cal=$('rpbCalibration'),calStart=$('rpbCalStart'),tap=$('rpbCalTap'),apply=$('rpbCalApply'),out=$('rpbCalStatus'),meter=$('rpbCalProgress');
let audio=null,url=null,seen=new Map(),result=null,epoch=0,mutedLobby=false;
function stop(){epoch++;if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null;}if(url){URL.revokeObjectURL(url);url=null;}tap.disabled=true;calStart.disabled=false;}
function finish(){result=tools.calibration([...seen.values()]);stop();apply.disabled=!result?.stable;out.textContent=!result?'Muestras insuficientes. Repite la prueba.':!result.stable?'Pulsaciones variables. Repite la prueba en un lugar tranquilo.':'Compensación sugerida: '+(result.offset>0?'+':'')+result.offset+' ms'+(result.clipped?' (límite del ajuste)':'')+' · '+result.count+' pulsaciones. Guarda los ajustes para aplicarla.';}
function hit(){if(!audio||audio.paused)return;const v=tools.tapAt(audio.currentTime,seen);if(!v)return;seen.set(v.i,v.delta);meter.value=seen.size;out.textContent=seen.size+' / '+tools.beat.count+' pulsaciones válidas';if(seen.size===tools.beat.count)finish();}
$('rpbCalibrationOpen').onclick=()=>{if(!CBGame.canSwitch())return;result=null;apply.disabled=true;meter.value=0;out.textContent='Escucha tres señales de preparación. Después pulsa al escuchar cada sonido agudo.';cal.showModal();};
calStart.onclick=async()=>{stop();const token=epoch;seen=new Map();result=null;apply.disabled=true;meter.value=0;calStart.disabled=true;CBLobby.stop(false);mutedLobby=true;
 try{url=URL.createObjectURL(new Blob([tools.wav()],{type:'audio/wav'}));audio=new Audio(url);audio.volume=.65;audio.onended=()=>{if(token===epoch)finish();};await audio.play();if(token!==epoch)return;tap.disabled=false;tap.focus();out.textContent='Escucha y pulsa al ritmo de los sonidos agudos.';}
 catch{if(token===epoch){stop();out.textContent='No se pudo reproducir la calibración.';}}
};
tap.addEventListener('pointerdown',e=>{e.preventDefault();hit();});tap.addEventListener('click',e=>{if(e.detail===0)hit();});
cal.addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='Enter')&&!tap.disabled&&e.target===tap){e.preventDefault();if(!e.repeat)hit();}});
apply.onclick=()=>{if(!result?.stable)return;$('offset').value=result.offset;$('offset').dispatchEvent(new Event('input',{bubbles:true}));cal.close();};
cal.addEventListener('close',()=>{stop();if(mutedLobby){mutedLobby=false;CBLobby.play();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cal.open){stop();out.textContent='Prueba interrumpida. Iníciala nuevamente.';}});
})();
