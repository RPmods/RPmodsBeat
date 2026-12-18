(()=>{
 'use strict';
 const by=id=>document.getElementById(id);
 const lobby=window.CBLobby;
 const sample=new Audio();
 sample.preload='none';
 let timer,owner=null,restore=0,channel='';
 function stop(){
  if(!owner)return;
  clearTimeout(timer);sample.pause();
  lobby.setVolume(owner.id==='settings'?Number(by('lobbyVolume').value)/100:restore);
  owner=null;channel='';
 }
 function preview(input,key){
  const nextOwner=input.closest('#settings,#rpbTutorial');
  if(!nextOwner)return;
  if(owner!==nextOwner){stop();restore=lobby.getVolume();owner=nextOwner}
  const gain=Number(input.value)/100;
  const ambient=key==='lobbyVolume';
  if(channel!==key){sample.pause();channel=key}
  if(ambient&&lobby.isPlaying()){
   lobby.setVolume(gain);void lobby.play();
  }else{
   lobby.setVolume(0);
   const track=ambient?'assets/audio/lobby-loop.mp3':(by('tutAudio').currentSrc||'assets/tutorial/song.mp3');
   if(sample.getAttribute('src')!==track){sample.src=track;sample.currentTime=ambient?2:5}
   sample.volume=gain;
   if(sample.paused)sample.play().catch(e=>{if(e.name!=='AbortError')stop()});
  }
  clearTimeout(timer);timer=setTimeout(stop,3600);
 }
 document.addEventListener('input',e=>{
  const input=e.target,key=input.dataset.soundPreview||input.id;
  if(input.type==='range'&&['volume','lobbyVolume'].includes(key))preview(input,key);
 });
 // Stop before the game restores the saved level on Cancel or saves the new one.
 by('settings').addEventListener('close',stop,{capture:true});
 document.addEventListener('click',e=>{if(owner&&e.target.closest('button'))stop()},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',stop);
 const intro=by('rpbStudioIntro');
 const logo=intro.querySelector('.rpb-intro-games img');
 if(logo){
  const frame=document.createElement('span');frame.className='liveLogo';
  logo.before(frame);frame.append(logo);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const stars=by('pStars');
 let before=0;
 function count(){
  const value=Number(stars.dataset.liveCount||0);
  if(value>before&&!reduced.matches&&by('game').dataset.rpbMotion!=='false'){
   stars._shine?.cancel();
   stars._shine=stars.animate?.([{scale:'1'},{scale:'1.16',color:'#fff6cc',textShadow:'0 0 15px #ffcc60'},{scale:'1'}],{duration:480});
  }
  before=value;
 }
 new MutationObserver(count).observe(stars,{attributes:true,attributeFilter:['data-live-count']});
})();
