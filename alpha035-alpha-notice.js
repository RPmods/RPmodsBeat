/* Startup information only. No changes to START, device selection, or loading. */
(()=>{'use strict';
 const notice=document.getElementById('alphaNotice'), button=document.getElementById('alphaNoticeContinue'), boot=document.getElementById('boot');
 const content=boot?.querySelector('.boot-content');
 if(!notice||!button||!content)return;if(window.RPB_RESUME_LOBBY||new URLSearchParams(location.search).has("rpb-gameplay-frame")){notice.hidden=true;content.inert=false;return;}
 const previous=content.inert,root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let closed=false,autoTimer=0,finishTimer=0;
 const finish=()=>{clearTimeout(finishTimer);notice.hidden=true;content.inert=previous;};
 const dismiss=()=>{if(closed)return;closed=true;clearTimeout(autoTimer);const restoreFocus=notice.contains(document.activeElement);root.dataset.rpbStartup='title';notice.classList.add('is-leaving');if(restoreFocus)button.blur();finishTimer=setTimeout(()=>{finish();if(restoreFocus){const chooser=document.getElementById('deviceChooser'),target=chooser&&!chooser.hidden?chooser.querySelector('button'):document.getElementById('bootStart');if(target&&!target.hidden&&!target.disabled)target.focus({preventScroll:true});}},reduced?0:440);};
 button.addEventListener('click',dismiss);
 notice.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dismiss();}});
 content.inert=true;
 notice.classList.add('is-managed');
 const start=()=>{root.dataset.rpbStartup='notice';autoTimer=setTimeout(dismiss,5200)};
 if(notice.dataset.introPending)document.addEventListener('rpb-intro-finished',start,{once:true});else start();
})();
