/* Local optional taps use the calibrated song clock. Never mutate the chart. */
(function(root){
 'use strict';
 function create(view){
  let streak=0,hold=null,bonus=null;
  function clearHold(){
   if(hold)view.hide();
   hold=bonus=null;
  }
  function reset(){streak=0;clearHold();view.reset()}
  function award(skill,amount,label){
   if(skill.active)return;
   const before=skill.charge;
   skill.charge=Math.min(100,before+amount);
   view.message(label+(before<100?'  +'+Number((skill.charge-before).toFixed(1))+'%':''));
  }
  function grade(g,assisted,skill,localDuel){
   streak=g==='perfect'&&!assisted?streak+1:0;
   view.hit(g,streak);
   if(streak&&streak%10===0){
    if(localDuel)award(skill,15,streak+' PERFECT');
    else view.message(streak+' PERFECT');
   }
  }
  function drawHold(current,t,hit,speed,size,dirs,keyFor){
   if(!current||current.assisted||current.usedAssist||current.n.hold<1.2){clearHold();return}
   if(current!==hold){
    clearHold();hold=current;
    const n=current.n;
    const lane=(dirs.indexOf(n.d)+1+Math.floor(n.t*10)%3)%4;
    bonus={lane,dir:dirs[lane],time:n.t+n.hold*.6};
   }
   if(!bonus)return;
   if(t>bonus.time+.13){bonus=null;view.hide();return}
   view.note(bonus,hit-(bonus.time-t)*speed,size,keyFor(bonus.dir));
  }
  function tap(current,d,t,skill){
   if(!bonus||hold!==current||current.assisted||current.usedAssist||d!==bonus.dir||Math.abs(t-bonus.time)>.13)return;
   bonus=null;view.hide();award(skill,5,'DOBLE PULSO');
  }
  return {drawHold,tap,grade,clearHold,reset};
 }
 if(typeof module!=='undefined'){module.exports={create};return}
 const by=id=>document.getElementById(id);
 let note,badge,timeout;
 const allowed=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&!by('game').classList.contains('reduced')&&by('game').dataset.rpbMotion!=='false';
 root.RPBEncore=create({
  note(b,y,size,key){
   if(!note){
    note=document.createElement('span');note.className='echoNote';note.setAttribute('aria-hidden','true');
    by('runway').append(note);
   }
   note.hidden=y< -size;
   const label=key||({left:'←',right:'→',up:'↑',down:'↓'})[b.dir];
   if(note.textContent!==label)note.textContent=label;
   note.style.left=(12.5+25*b.lane)+'%';
   note.style.width=Math.max(18,size*.78)+'px';
   note.style.transform='translate(-50%,calc('+y+'px - 50%))';
  },
  hide(){note?.remove();note=null},
  reset(){clearTimeout(timeout);badge?.remove();badge=null},
  message(text){
   if(!badge){badge=document.createElement('span');badge.className='echoAward';by('hud').append(badge)}
   badge.hidden=false;badge.textContent=text;
   clearTimeout(timeout);timeout=setTimeout(()=>badge.hidden=true,1100);
  },
  hit(g,streak){
   if(!allowed())return;
   const el=by('pFeedback');
   el.dataset.streak=streak>=10?'hot':'normal';
   const target=by('verticalTargets');
   if(g==='miss'||(streak>0&&streak%5===0)){
    target._accent?.cancel();
    target._accent=target.animate?.([{boxShadow:'0 0 0 2px '+(g==='miss'?'#ff668d':'#ffe78c')},{boxShadow:'0 0 0 13px transparent'}],{duration:340});
   }
  }
 });
})(globalThis);
