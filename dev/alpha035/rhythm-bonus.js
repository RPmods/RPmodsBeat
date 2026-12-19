/* Optional counter-rhythm taps use the calibrated song clock. Never mutate the chart. */
(function(root){
 'use strict';
 function create(view){
  let streak=0,hold=null,pulses=[];
  function clearHold(){
   if(hold)view.hide();
   hold=null;pulses=[];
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
  // Use a deterministic lane rotation, reserve the held lane throughout
  // and leave at least 200 ms before release. No changes to chart IDs.
  function drawHold(current,t,hit,speed,size,dirs,keyFor,distance){
   if(!current||current.assisted||current.usedAssist||current.n.hold<.85){clearHold();return}
   if(current!==hold){
    clearHold();hold=current;
    const {d,t:start,hold:length}=current.n;
    const free=dirs.filter(dir=>dir!==d);
    const count=length>=2.35?3:length>=1.48?2:1;
    for(let i=0;i<count;i++){
     const dir=free[(Math.round(start*10)+i)%free.length];
     const offset=count===1?length*.63:.60+i*(length-.86)/(count-1);
     pulses.push({dir,lane:dirs.indexOf(dir),time:start+offset,id:i});
    }
   }
   for(const pulse of pulses){
    if(pulse.done)continue;
    if(t>pulse.time+.13){pulse.done=true;view.hide(pulse.id);continue}
    const y=hit-(distance?distance(pulse.time):(pulse.time-t)*speed);
    view.note(pulse,y,size,keyFor(pulse.dir));
   }
  }
  function tap(current,d,t,skill,online=false){
   if(!current||current!==hold||current.assisted||current.usedAssist)return false;
   const pulse=pulses.find(p=>!p.done&&p.dir===d&&Math.abs(t-p.time)<=.13);
   if(!pulse)return false;
   pulse.done=true;
   view.hide(pulse.id);
   // Network matches must never gain charge or send extra grade events.
   if(online)view.message('DOBLE PULSO');
   else award(skill,5,'DOBLE PULSO');
   return true;
  }
  return {drawHold,tap,grade,clearHold,reset};
 }
 if(typeof module!=='undefined'){module.exports={create};return}
 const by=id=>document.getElementById(id);
 const notes=new Map();
 let badge,timeout;
 const allowed=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&!by('game').classList.contains('reduced')&&by('game').dataset.rpbMotion!=='false';
 root.RPBEncore=create({
  note(b,y,size,key){
   let note=notes.get(b.id);
   if(!note){
    note=document.createElement('span');note.className='echoNote';note.setAttribute('aria-hidden','true');
    note.dataset.dir=b.dir;notes.set(b.id,note);by('runway').append(note);
   }
   note.hidden=y< -size;
   const label=key||({left:'←',right:'→',up:'↑',down:'↓'})[b.dir];
   if(note.textContent!==label)note.textContent=label;
   note.style.left=(12.5+25*b.lane)+'%';
   note.style.width=Math.max(18,size*.78)+'px';
   note.style.transform='translate(-50%,calc('+y+'px - 50%))';
  },
  hide(id){
   if(id===undefined){for(const el of notes.values())el.remove();notes.clear()}
   else{notes.get(id)?.remove();notes.delete(id)}
  },
  reset(){clearTimeout(timeout);badge?.remove();badge=null},
  message(text){
   if(!badge){badge=document.createElement('span');badge.className='echoAward';by('hud').append(badge)}
   badge.hidden=false;badge.textContent=text;
   clearTimeout(timeout);timeout=setTimeout(()=>badge.hidden=true,1100);
  },
  hit(g,streak){
   if(!allowed())return;
   if(streak>0&&streak%10===0){
    const keys=document.querySelectorAll('#verticalTargets [data-dir],.touchkeys [data-key]');
    let index=0;
    for(const key of keys){
     key._gold?.cancel();
     key._gold=key.animate?.([
      {boxShadow:'inset 0 0 0 2px #ffdb76,0 0 6px #ffdf75'},
      {boxShadow:'inset 0 0 16px 3px #ffd460cc,0 0 20px #ffcd50',offset:.25},
      {boxShadow:'inset 0 0 0 transparent,0 0 0 transparent'}
     ],{duration:780,delay:55*(index++%4),easing:'ease-out'});
    }
   }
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
