(()=>{'use strict';
 const root=document.documentElement,intro=document.getElementById('rpbStudioIntro'),notice=document.getElementById('alphaNotice'),skip=document.getElementById('rpbIntroSkip');
 if(!intro||!notice||!skip)return;
 if(window.RPB_RESUME_LOBBY||new URLSearchParams(location.search).has("rpb-gameplay-frame")){intro.hidden=true;notice.hidden=true;return;}
 let closed=false,leaving=false,timers=[];const previous=notice.inert;
 const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const fade=reduced?0:650;
 function complete(){if(closed)return;closed=true;timers.forEach(clearTimeout);intro.hidden=true;root.dataset.rpbStartup='notice';notice.inert=previous;delete notice.dataset.introPending;document.dispatchEvent(new Event('rpb-intro-finished'));if(document.activeElement===skip)document.getElementById('alphaNoticeContinue')?.focus({preventScroll:true});}
 function finish(){if(leaving||closed)return;leaving=true;timers.forEach(clearTimeout);intro.dataset.leaving='yes';later(complete,fade);}
 notice.dataset.introPending='1';notice.inert=true;root.dataset.rpbStartup='studios';intro.dataset.scene='black';intro.hidden=false;later(()=>{if(!leaving)intro.dataset.scene='projects'},180);
 skip.addEventListener('click',finish);intro.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish()}});
 // Each title has a readable hold, a fade-out and a black interval; no crossfade of titles.
 later(()=>{intro.dataset.scene='between'},3600);
 later(()=>{intro.dataset.scene='games'},4500);
 later(finish,8400);
})();