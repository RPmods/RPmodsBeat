// Event 01 is a local Expert level. Keep the signed Arena catalogue unchanged.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const events=$('event01Dialog'),stage=$('synthStage'),shell=$('shell');
 if(!events||!stage||!shell)return;
 const resume=()=>{
  if(!stage.open&&!window.RPBTutorial?.active&&window.CBGame?.canSwitch()&&!shell.inert&&!shell.classList.contains('hidden'))window.CBLobby?.play();
 };
 $('event01Open').addEventListener('click',()=>{
  events.showModal();
  window.CBLobby?.stop(false);
 });
 $('event01Close').onclick=()=>events.close();
 events.addEventListener('close',resume);
 let frame,focus;
 function launch(e){
  if(stage.open||!window.CBGame?.canSwitch()||window.CBOnline?.busy||window.CBOnline?.room||shell.inert)return;
  if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;
  focus=e.currentTarget===$('synthSolo')?e.currentTarget:$('event01Open');
  for(const dialog of [events,$('levelEventNotice')])if(dialog.open)dialog.close();
  window.CBLobby?.stop(true);
  shell.inert=true;
  frame=document.createElement('iframe');
  frame.title='Synth Wars · Experto';
  frame.src='assets/levels/synth-wars/index.html?v=5';
  frame.onload=()=>{if(stage.open)frame?.focus()};
  stage.append(frame);
  stage.showModal();
 }
 for(const id of ['synthEvent','synthSolo','synthNow'])$(id).onclick=launch;
 $('synthExit').onclick=()=>stage.close();
 stage.addEventListener('close',()=>{
  frame?.remove();frame=null;shell.inert=false;
  focus?.focus({preventScroll:true});resume();
 });
})();
