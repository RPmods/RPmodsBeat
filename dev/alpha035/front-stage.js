/* Presentation only. Reuse the lobby selection and cached costume textures.
   These are poster artists, never online identities or a team assignment. */
(()=>{
 'use strict';
 const byId=id=>document.getElementById(id);
 const stage=document.querySelector('#home .live-lobby'),cast=byId('lobbyCast'),xp=byId('rpbLobbyXP');
 const versus=byId('versus'),artists=window.RPBArtists;
 if(!stage||!cast||!xp||!artists||!versus)return;
 const progress=()=>{
  const label=xp.value>=xp.max?'Nivel máximo':xp.value+' / '+xp.max+' XP';
  const total=byId('stageXpTotal');
  total.textContent=label;
  total.title=xp.value>=xp.max?label:'Faltan '+(xp.max-xp.value)+' XP para subir de nivel';
  xp.setAttribute('aria-valuetext',total.title);
 };
 const refresh=()=>{
  const selected=cast.querySelector('[aria-pressed="true"]');
  if(!selected)return;
  const lead=artists.active(selected.dataset.artist);
  stage.dataset.lead=lead;
  if(!versus.classList.contains('active')||!window.CherryMotion)return;
  const second=artists.ids[(artists.ids.indexOf(lead)+1)%artists.ids.length];
  for(const [id,artist] of [['stageCherry',lead],['stageNova',second]]){
   const portrait=byId(id),thumbnail=cast.querySelector('[data-artist="'+artist+'"] .lobby-thumb');
   const raw=thumbnail?.dataset.look||'{}';
   const key=artist+'|'+raw;
   if(portrait.dataset.styleKey===key)continue;
   let look={};
   try{look=artists.equippedLook(artist,JSON.parse(raw))}catch{/* Default look during a profile refresh. */}
   window.CherryMotion.applyStatic(portrait,artist,look,'idle',true,false);
   portrait.dataset.styleKey=key;
   portrait.dataset.artist=artist;
  }
 };
 const selection=new MutationObserver(refresh);
 selection.observe(cast,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed','data-look']});
 selection.observe(versus,{attributes:true,attributeFilter:['class']});
 new MutationObserver(progress).observe(xp,{attributes:true,attributeFilter:['value','max']});
 progress();
 refresh();
})();
