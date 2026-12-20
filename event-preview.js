// Event 01 is a local Expert level. Keep the signed Arena catalogue unchanged.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const events=$('event01Dialog'),shell=$('shell');
 if(!events||!shell)return;
 const resume=()=>{
  if(!window.RPBTutorial?.active&&window.CBGame?.canSwitch()&&!shell.inert&&!shell.classList.contains('hidden'))window.CBLobby?.play();
 };
 $('event01Open').addEventListener('click',()=>{
  events.showModal();
  window.CBLobby?.stop(false);
 });
 $('event01Close').onclick=()=>events.close();
 events.addEventListener('close',resume);
 function selectLevel(){
  if(!window.CBGame?.canSwitch()||window.CBOnline?.busy||window.CBOnline?.room||shell.inert)return;
  for(const dialog of [events,$('levelEventNotice')])if(dialog.open)dialog.close();
  $('rpbSongSearch').value='';
  $('rpbSongFilter').value='all';
  $('rpbSongSearch').dispatchEvent(new Event('input'));
  document.querySelector('.sidebar [data-page="play"]').click();
  const track=document.querySelector('#soloTracks [data-song="synth-wars"]');
  track.click();
  const list=track.parentElement;
  if(list.scrollHeight>list.clientHeight)list.scrollTop=list.scrollHeight;
  if(matchMedia('(max-width:760px)').matches)document.querySelector('#play .track').scrollIntoView({block:'start'});
  document.querySelector('[data-solo-route][aria-pressed=true]').focus({preventScroll:true});
 }
 $('synthEvent').onclick=selectLevel;
 for(const id of ['synthVersus','synthNow','swLobby'])$(id).onclick=()=>window.SynthDuel.open();
})();
