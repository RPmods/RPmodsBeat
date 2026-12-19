/* Queue lobby notices after loading and the first tutorial, outside gameplay frames. */
(()=>{
 'use strict';
 if(window!==window.top||new URLSearchParams(location.search).has('rpb-gameplay-frame'))return;
 const card=document.getElementById('rpbRigNotice'),close=document.getElementById('rpbRigNoticeClose');
 const boot=document.getElementById('boot'),shell=document.getElementById('shell'),home=document.getElementById('home'),load=document.getElementById('songLoad'),game=document.getElementById('game');
 if(!card||!close||!boot||!shell||!home||!load||!game)return;
 const key='rpb.notice.simple-motion.v3';
 let seen=false;try{seen=sessionStorage.getItem(key)==='1'}catch{}
 const event=document.getElementById('levelEventNotice');
 const later=document.getElementById('levelEventLater');
 if(!event||!later)return;
 const eventKey='rpb.level-event.'+event.dataset.event;
 // A direct Versus handoff must never be blocked by a promotion.
 let announced=Boolean(window.RPB_RESUME_LOBBY);
 try{announced=announced||sessionStorage.getItem(eventKey)==='1'}catch{}
 if(seen&&announced)return;
 later.addEventListener('click',()=>event.close());
 const hidden=e=>e.classList.contains('hidden')||e.hidden;
 let observer,entered=Boolean(window.RPB_RESUME_LOBBY)||boot.classList.contains('boot-done');
 function dismiss(){card.hidden=true;observer?.disconnect();}
 function refresh(){
  if(boot.classList.contains('boot-done'))entered=true;
  const ready=entered&&hidden(boot)&&!shell.inert&&!hidden(shell)&&home.classList.contains('active')&&hidden(load)&&hidden(game);
  const dialogOpen=!!document.querySelector('dialog[open]:not(#levelEventNotice)');
  if(event.open){
   if(!ready||dialogOpen)event.close();
   if(seen&&!event.open)observer.disconnect();
   return;
  }
  if(!ready||dialogOpen){if(seen&&announced)dismiss();return;}
  if(!announced){
   event.showModal();
   announced=true;
   try{sessionStorage.setItem(eventKey,'1')}catch{}
   return;
  }
  // A one-time advisory must not linger over the controls when another panel opens.
  if(seen){if(card.hidden)observer.disconnect();return;}
  seen=true;
  try{sessionStorage.setItem(key,'1')}catch{}
  card.hidden=false;
 }
 close.addEventListener('click',dismiss);
 observer=new MutationObserver(refresh);
 for(const el of [boot,shell,home,load,game,...document.querySelectorAll('dialog')])observer.observe(el,{attributes:true,attributeFilter:['class','hidden','inert','open']});
 refresh();
})();
