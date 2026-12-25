
/* Presentation for a pull that the game has already committed. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.RPBSummon=api;
})(typeof globalThis!=="undefined"?globalThis:this,root=>{
 "use strict";
 const labels={rare:"RARO",epic:"ÉPICO",legendary:"LEGENDARIO",exotic:"EXÓTICO"};
 const durations={rare:840,epic:1530,legendary:1880,exotic:2250};
 const liteDurations={rare:620,epic:980,legendary:1210,exotic:1460};
 const timing={release:.51,reveal:.74};
 const art="assets/ui/performance/";
 const sprites=[art+"resonance-seal.webp",art+"resonance-core.webp","assets/ui/encore/coffer-latched.webp","assets/ui/encore/coffer-unsealed.webp"];
 const compactSeal=art+"resonance-seal-compact.webp";
 const gate="assets/ui/resonance/resonance-gate-v2.png";
 const warmed=new Map();
 let active=null;

 function preferences(){
  const reduced=root.document?.documentElement?.dataset?.pulseReveal==="still"||root.matchMedia?.("(prefers-reduced-motion: reduce)").matches||false;
  const lite=root.document?.documentElement.dataset.rpbMenuFx==="off";
  return {reduced,lite};
 }

 function plan(rarity,reduced=false,lite=false,count=1){
  if(!Object.hasOwn(labels,rarity))throw Error("Rareza inválida");
  const sequence=reduced?180:(lite?liteDurations:durations)[rarity];
  const duration=sequence+(count===10?(reduced?0:220):0);
  return {rarity,label:labels[rarity],duration,reduced:!!reduced,release:Math.round(sequence*timing.release),reveal:Math.round(sequence*timing.reveal)};
 }

 // All pull counts reserve individual cinematics for premium rewards.
 function spotlightIndices(pulls){return pulls.flatMap((pull,i)=>['epic','legendary','exotic'].includes(pull.rarity)?[i]:[]);}

 function compactArt(){return root.matchMedia?.("(max-width: 820px)").matches||false;}

 function warm(){
  if(!root.Image)return;
  const {reduced,lite}=preferences();
  const small=compactArt();
  const vault="assets/ui/encore/resonance-tunnel"+(small?"-compact":"")+".webp";
  for(const url of [gate,...(reduced?sprites.slice(2):[lite||small?compactSeal:sprites[0],...sprites.slice(1),vault])]){
   if(warmed.has(url))continue;
   const image=new root.Image();
   image.decoding="async";
   image.onerror=()=>warmed.delete(url);
   warmed.set(url,image);
   image.src=url;
  }
 }

 function playSound(p,volume){
  const Audio=root.AudioContext||root.webkitAudioContext;
  if(!Audio||!(volume>0)||p.reduced)return null;
  let audio;
  try{
   audio=new Audio();
   const mix=audio.createGain();
   mix.gain.value=Math.min(.15,volume*.12);
   mix.connect(audio.destination);
   const start=audio.currentTime+.025;
   const themes={
    rare:[262,392,523],
    epic:[294,440,587,698],
    legendary:[262,330,392,523,659],
    exotic:[294,440,587,740,880,1175]
   };
   const notes=themes[p.rarity];
   const ping=(frequency,at,length,type="sine")=>{
    const tone=audio.createOscillator(),envelope=audio.createGain();
    tone.type=type;
    tone.frequency.value=frequency;
    envelope.gain.setValueAtTime(.001,at);
    envelope.gain.exponentialRampToValueAtTime(.22,at+.025);
    envelope.gain.exponentialRampToValueAtTime(.001,at+length);
    tone.connect(envelope);
    envelope.connect(mix);
    tone.start(at);
    tone.stop(at+length+.01);
   };
   notes.forEach((frequency,index)=>ping(frequency,start+.07+index*p.release/(1000*notes.length*1.55),.24));
   const release=start+p.release/1000;
   ping(notes[0]/2,release,.29,"triangle");
   ping(notes.at(-1),start+p.reveal/1000,.31);
   audio.resume().catch(()=>{});
   return audio;
  }catch{
   audio?.close().catch(()=>{});
   return null;
  }
 }

 // Keep the clock in the game. A cold decoder, rejected autoplay or skip cannot hold up a pull.
 function flight(session,p){
  if(p.reveal<900||root.navigator?.connection?.saveData)return;
  const video=root.document.createElement('video');
  if(!video.canPlayType?.('video/mp4'))return;
  const start=performance.now(),span=p.release+85;
  const stop=()=>{
   if(!session.stopFlight)return;
   session.stopFlight=null;
   video.pause();video.removeAttribute('src');video.load();video.remove();
  };
  session.stopFlight=stop;
  try{
   video.className='rpb-flight';
   video.setAttribute('aria-hidden','true');
   video.muted=true;video.playsInline=true;video.disablePictureInPicture=true;
   video.addEventListener('error',stop,{once:true});
   video.addEventListener('playing',()=>{
    if(active!==session||!session.stopFlight)return;
    const elapsed=performance.now()-start;
    if(elapsed>span*.28){stop();return;}
    video.playbackRate=Math.min(2.5,1500/(span-elapsed));
    video.dataset.ready='yes';
   },{once:true});
   video.src='dev/alpha035/assets/encore-flight.mp4';
   session.scene.append(video);
   video.play().catch(stop);
   session.timers.push(setTimeout(()=>{video.dataset.ready='no'},span-55));
  }catch{stop()}
 }

 function end(){
  const current=active;
  if(!current)return;
  active=null;
  current.stopFlight?.();
  current.timers.forEach(timer=>clearTimeout(timer));
  if(current.frame)cancelAnimationFrame(current.frame);
  current.resize?.disconnect();
  (current.scene.getAnimations?.({subtree:true})||[]).forEach(animation=>animation.cancel());
  current.audio?.close().catch(()=>{});
  if(current.scene.open)current.scene.close();
  if(current.origin)current.origin.append(current.skip);
  current.scene.remove();
  current.focus?.focus({preventScroll:true});
 }

 function begin({rarity,count,pulls=[],renderArt,skip:button,onSkip,volume=0,sound=false}){
  if(!root.document||!button)return 1800;
  end();
  const d=root.document,{reduced,lite}=preferences(),p=plan(rarity,reduced,lite,count);
  // Currency is already credited. Keep its animation short even on single pulls.
  if(pulls.length&&pulls.every(r=>r.item?.currency)){
   p.duration=reduced?100:430;p.release=Math.round(p.duration*.4);p.reveal=Math.round(p.duration*.75);
  }
  const scene=d.createElement("dialog");
  active={scene,skip:button,origin:button.parentNode,focus:d.activeElement,timers:[],audio:null};
  try{
   const seal=lite||compactArt()?compactSeal:sprites[0];
   scene.className="rpb-resonance";
   const winter=d.getElementById('gacha')?.dataset.banner==='winter';
   scene.dataset.theme=winter?'winter':'concert';
   const premium=p.rarity!=='rare';
   scene.dataset.rarity="rare";
   scene.dataset.presentation=reduced?"still":lite?"lite":"full";
   scene.dataset.phase="charge";
   scene.dataset.count=String(count);
   scene.setAttribute("aria-labelledby","rpbSummonTitle");
   scene.style.setProperty("--summon-duration",p.duration+"ms");
   scene.style.setProperty("--summon-release",p.release+"ms");
   scene.innerHTML=`
    <header class="rpb-resonance-title">
     <div><h2 id="rpbSummonTitle">${winter?'Winter Resonance':'Cofre Resonance'}</h2><p>${count===10?"10 recompensas":"1 recompensa"}</p></div>
    </header>
    <div class="rpb-resonance-field" aria-hidden="true">
     ${reduced||lite?"":'<i class="liveOrbit"></i>'}<div class="rpb-vault-light"></div><div class="rpb-resonance-transit"></div>
     <img class="rpb-gate-prop" src="${gate}" alt="" width="1254" height="1254">
     ${reduced?"":`<img class="rpb-seal" src="${seal}" alt="" width="600" height="600">`}
     <i class="rpb-resonance-wave"></i>
     ${reduced?"":`<div class="coffer-audio-ring"></div><div class="coffer-beam"></div>
      <div class="coffer-trails">${Array.from({length:count===10?10:3},(_,i)=>`<i style="--track:${i};--drift:${i%2?-1:1}"></i>`).join("")}</div>`}
     <div class="rpb-resonance-case">
      <img class="case-closed" src="${sprites[2]}" alt="" width="600" height="540">
      <img class="case-open" src="${sprites[3]}" alt="" width="600" height="540">
      ${reduced?"":'<i class="case-flare"></i><i class="coffer-seam"></i>'}
      ${reduced?"":`<img class="case-core" src="${sprites[1]}" alt="" width="420" height="420">`}
     </div>
     <div class="rpb-signal-sparks"></div>
    </div>
    ${reduced?"":'<canvas class="rpb-vfx-canvas" aria-hidden="true"></canvas>'}
    <ol class="rpb-pull-signals" aria-label="Rareza y objeto de cada invocación"></ol>
    <footer class="rpb-resonance-bottom">
     <div class="rpb-signal-readout" role="status"><span class="rpb-phase-name">Sintonizando</span><strong class="rpb-reveal-rarity" hidden></strong></div>
     <div class="rpb-resonance-timeline" aria-hidden="true"><i></i></div>
    </footer>`;
   const status=scene.querySelector(".rpb-phase-name");
   const rarityLabel=scene.querySelector(".rpb-reveal-rarity");
   const signals=scene.querySelector(".rpb-pull-signals");
   const sparks=scene.querySelector(".rpb-signal-sparks");
   if(!reduced){
    const total=lite?count===10?17:11:count===10?34:23;
    for(let index=0;index<total;index++){
     const particle=d.createElement("i"),angle=index*2.399963,reach=30+(index*17%47);
     particle.style.setProperty("--spark-x",Math.cos(angle)*reach+"vw");
     particle.style.setProperty("--spark-y",Math.sin(angle)*Math.min(reach,45)+"dvh");
     particle.style.setProperty("--spark-delay",(index%7)*28+"ms");
     particle.style.setProperty("--spark-size",(index%4+2)+"px");
     sparks.append(particle);
    }
   }
   const revealSignals=pulls.map((pull,index)=>{
    const item=d.createElement("li"),mark=d.createElement("span"),name=d.createElement("strong"),tier=d.createElement("small");
    const itemRarity=Object.hasOwn(labels,pull.rarity)?pull.rarity:"rare";
    item.dataset.rarity=itemRarity==='rare'?'rare':'mystery';
    item.dataset.number=String(index+1).padStart(2,"0");
    item.setAttribute("aria-hidden","true");
    mark.className="rpb-signal-gem";
    mark.setAttribute("aria-hidden","true");
    name.textContent=pull.item?.name||"Recompensa "+(index+1);
    tier.textContent=labels[itemRarity];
    item.append(mark,name,tier);
    signals.append(item);
    return ()=>{
     item.dataset.revealed="yes";
     item.removeAttribute("aria-hidden");
     if(renderArt&&pull.item){
      renderArt(mark,pull.item);
      mark.dataset.art="yes";
     }
    };
   });
   const stage=d.createElement("section"),counter=d.createElement("p"),preview=d.createElement("div"),tier=d.createElement("p"),title=d.createElement("h2"),description=d.createElement("p"),acquisition=d.createElement("p"),next=d.createElement("button");
   stage.className="rpb-prize-stage";stage.hidden=true;
   counter.className="rpb-prize-counter";counter.setAttribute("role","status");preview.className="rpb-prize-art";preview.setAttribute("aria-hidden","true");
   tier.className="rpb-prize-tier";description.className="rpb-prize-description";
   acquisition.className="rpb-prize-acquisition";
   next.type="button";next.className="primary rpb-prize-next";
   stage.append(counter,preview,tier,title,description,acquisition,next);scene.append(stage);
   const rays=d.createElement('div');rays.className='rpb-prize-rays';rays.setAttribute('aria-hidden','true');
   if(!reduced)for(let j=0;j<(lite||compactArt()?8:16);j++){
    const ray=d.createElement('i');ray.style.setProperty('--ray-angle',j*137.508+'deg');ray.style.setProperty('--ray-delay',j%5*90+'ms');rays.append(ray);
   }
   stage.prepend(rays);
   const dial=d.createElement('div');
   dial.className='resonanceDial';dial.setAttribute('aria-hidden','true');
   for(let j=0;j<12;j++){
    const spark=d.createElement('span');
    spark.style.setProperty('--bearing',j*30+'deg');
    dial.append(spark);
   }
   rays.append(dial);
   let cursor=0;
   function deal(){
    if(active!==session)return;
    if(cursor===pulls.length){onSkip();return;}
    const slot=cursor++,signal=signals.children[slot];
    const common=pulls[slot].rarity==='rare';
    if(common&&count===1){
     signal.dataset.wave='yes';
     revealSignals[slot]();
     session.timers.push(setTimeout(deal,reduced?0:105));
     return;
    }
    signal.dataset.dealing='yes';
    session.timers.push(setTimeout(()=>{
     if(active!==session)return;
     signal.dataset.rarity=pulls[slot].rarity;
     delete signal.dataset.dealing;
     advance(slot);
    },reduced?0:common?30:lite?80:180));
   }
   let metadata=null,startAt=0,token=0,rewardClip='reward-rare';
   const session=active;
   const canvas=scene.querySelector('.rpb-vfx-canvas'),ctx=canvas?.getContext('2d');
   let width=0,height=0,burstAt=0,burstRarity=rarity;
   let dirty=true,ratio=1,density=0;
   if(ctx&&root.ResizeObserver){
    session.resize=new root.ResizeObserver(()=>{dirty=true});
    session.resize.observe(scene);
   }
   function rewardSound(kind,delay){
    const audio=session.audio;if(!audio||audio.state==='closed')return;
    try{
     const chord={rare:[392,587],epic:[440,659,880],legendary:[523,659,784,1047],exotic:[587,880,1175,1480]}[kind]||[392,587];
     chord.forEach((hz,j)=>{
      const tone=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+delay/1000+j*.07;
      tone.type='sine';tone.frequency.value=hz;
      gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(Math.min(.035,volume*.03),at+.035);gain.gain.exponentialRampToValueAtTime(.001,at+.65);
      tone.connect(gain);gain.connect(audio.destination);tone.start(at);tone.stop(at+.7);
     });
    }catch{/* Audio is decorative; a closed/suspended context never blocks the reward. */}
   }
   const colors={rare:'#94c5ff',epic:'#c5a0ff',legendary:'#ffe1a0',exotic:'#a9fff1'};
   // Analytic particles need no allocations per frame and keep the same timing at 30/60/120 Hz.
   function particles(now){
    if(!ctx||d.hidden)return;
    if(dirty||!session.resize||density!==(root.devicePixelRatio||1)){
     width=scene.clientWidth;height=scene.clientHeight;
     if(!width||!height)return;
     dirty=false;density=root.devicePixelRatio||1;
     ratio=Math.min(density,lite?1:1.5,1920/width,1080/height);
     const px=Math.round(width*ratio),py=Math.round(height*ratio);
     if(canvas.width!==px)canvas.width=px;
     if(canvas.height!==py)canvas.height=py;
     ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    const w=width,h=height;
    ctx.clearRect(0,0,w,h);
    if(winter){
     ctx.fillStyle='#efffff';ctx.font='16px serif';
     for(let j=0;j<(lite?12:44);j++){
      const y=(now*(.03+j%5*.01)+j*97)%(h+32)-16;
      ctx.globalAlpha=.35+(j%4)*.14;
      ctx.fillText(j%4?'·':'❄',j*137%Math.max(1,w)+14*Math.sin(y/60+j),y);
     }
     ctx.globalAlpha=1;
    }
    const age=now/1000-burstAt,premium=['legendary','exotic'].includes(burstRarity),total=lite?16:premium?64:32;
    const inPrize=['prize','spotlight'].includes(scene.dataset.phase),portrait=w<761&&h>w;
    const cx=inPrize&&!portrait?w*.32:w*.5,cy=inPrize?h*.44:h*.49;
    ctx.fillStyle=colors[burstRarity]||colors.rare;
    const charging=scene.dataset.phase==='charge'||scene.dataset.phase==='anticipation';
    if(!charging&&age>=0&&age<.46){
     const f=age/.46,r=Math.min(w,h)*(.05+.32*f*(2-f));
     ctx.strokeStyle=ctx.fillStyle;
     ctx.globalAlpha=.85*(1-f);ctx.lineWidth=1+3*(1-f);
     ctx.beginPath();ctx.ellipse(cx,cy,r,r*.68,-.18,0,2*Math.PI);ctx.stroke();
     ctx.globalAlpha=1;
    }
    for(let k=0;k<total;k++){
     const angle=k*2.399963+(charging?age*1.35:age*.24),life=2.1+(k%7)*.25;
     if(charging){
      const f=(age/(1.2+k%4*.19)+k*.139)%1;
      const radius=Math.min(w,h)*(.08+.46*(1-f));
      ctx.globalAlpha=Math.sin(f*Math.PI)*.84;
      ctx.save();ctx.translate(cx+Math.cos(angle)*radius,cy+Math.sin(angle)*radius*.8);
      ctx.rotate(angle);ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(0,-2);ctx.lineTo(4+11*f,0);ctx.lineTo(0,2);ctx.closePath();ctx.fill();ctx.restore();
      continue;
     }
     const t=age<.85?Math.max(0,age-(k%5)*.018):((age+k*.033)%life+life)%life;
     const speed=(22+k%9*7)*(premium?1.35:1),reach=t*speed+Math.min(1,t*2.5)*Math.min(w,h)*.16;
     const x=cx+Math.cos(angle)*reach,y=cy+Math.sin(angle)*reach*.7-t*t*9;
     ctx.globalAlpha=Math.max(0,Math.sin(t/life*Math.PI))*(lite?.4:.7);
     const size=1+k%3;
     if(k%4===0){ctx.save();ctx.translate(x,y);ctx.rotate(angle+age*.3);ctx.fillRect(-size/2,-size*2,size,size*4);ctx.fillRect(-size*2,-size/2,size*4,size);ctx.restore();}
     else {ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fill();}
    }
    ctx.globalAlpha=1;
   }
   function advance(index){
    if(active!==session)return;
    const pull=pulls[index],premium=pull.rarity!=='rare';
    rewardClip=premium?'reward-elite':'reward-rare';
    const stamp=++token;
    scene.dataset.rarity=pull.rarity;
    scene.dataset.phase=premium&&!reduced?"spotlight":"prize";
    stage.hidden=false;
    const arrival=reduced?0:premium?(lite?390:pull.rarity==='exotic'?1080:pull.rarity==='legendary'?810:590):lite?100:125;
    stage.style.setProperty('--prize-arrival',arrival+'ms');
    stage.dataset.arriving='yes';
    for(const [i,signal] of [...signals.children].entries()){
     if(i===index)signal.setAttribute('aria-current','step');else signal.removeAttribute('aria-current');
    }
    counter.textContent="RECOMPENSA "+(index+1)+" / "+pulls.length;
    const currency=pull.item?.currency;
    stage.dataset.prize=currency||'item';
    tier.textContent=currency==='coins'?'BEAT COINS':currency==='tickets'?'TICKET BCR':labels[pull.rarity];title.textContent=pull.item?.name||"Recompensa";
    description.textContent=pull.item?.desc||"";
    stage.dataset.duplicate=String(pull.duplicate);
    acquisition.dataset.duplicate=String(pull.duplicate);
    acquisition.textContent=currency?'AÑADIDO A TU SALDO':pull.duplicate?(pull.shards?'DUPLICADO · +'+pull.shards+' Echo Shards':'DUPLICADO · +15 Beat Coins'):'NUEVO EN TU COLECCIÓN';
    preview.replaceChildren();preview.removeAttribute("style");
    const portrait=renderArt&&pull.item?renderArt(preview,pull.item):null;
    metadata=portrait?{character:portrait.character,look:portrait.look,index}:null;
    startAt=performance.now()/1000;
    burstAt=startAt;burstRarity=pull.rarity;
    rewardSound(pull.rarity,arrival*.52);
    next.textContent=cursor===pulls.length?"Ver resumen":"Continuar";
    next.disabled=!reduced;
    next.setAttribute('aria-label',cursor===pulls.length?'Ver el resumen de las recompensas':'Revelar la recompensa '+(cursor+1)+' de '+pulls.length);
    // The stage is hidden between prizes, so its CSS animations restart on display.
    stage.style.setProperty('--prize-tone',colors[pull.rarity]||colors.rare);
    const unveil=()=>{
     if(active!==session||token!==stamp)return;
     scene.dataset.phase="prize";next.disabled=false;
     stage.dataset.arriving='no';
     revealSignals[index]?.();next.focus({preventScroll:true});
    };
    if(next.disabled)session.timers.push(setTimeout(unveil,arrival));
    else unveil();
   }
   next.onclick=()=>{
    if(next.disabled)return;
    next.disabled=true;stage.hidden=true;metadata=null;
    scene.dataset.phase='release';scene.dataset.rarity='rare';
    if(cursor===pulls.length)onSkip();
    else {button.focus({preventScroll:true});deal();}
   };
   let lastPaint=-Infinity;
   const animate=now=>{
    if(active!==session)return;
    if(d.hidden||now-lastPaint<(lite?32:15)){
     session.frame=requestAnimationFrame(animate);return;
    }
    lastPaint=now;
    particles(now);
    if(metadata&&root.CherryMotion&&!reduced&&!d.hidden){
     const t=now/1000;
     root.CherryMotion.update(preview,metadata.character,metadata.look,t-startAt<2?rewardClip:"idle-breathe",t,metadata.index,1,{start:startAt,quiet:lite});
    }
    session.frame=requestAnimationFrame(animate);
   };
   const reveal=()=>{
    session.stopFlight?.();
    status.hidden=true;rarityLabel.hidden=true;
    scene.dataset.dealing='yes';
    deal();
   };
   scene.querySelector(".rpb-resonance-title").append(button);
   scene.addEventListener("cancel",event=>{event.preventDefault();onSkip();});
   d.body.append(scene);
   scene.showModal();
   if(!reduced&&!lite)flight(session,p);
   burstAt=performance.now()/1000;
   if(!reduced)session.frame=requestAnimationFrame(animate);
   button.focus({preventScroll:true});
   const charge=setTimeout(()=>{
    if(!premium||reduced)return;
    scene.dataset.phase="anticipation";
    scene.dataset.rarity=premium?'epic':'rare';
    status.textContent="Señal especial detectada";
   },Math.round(p.release*.69));
   const release=setTimeout(()=>{
    scene.dataset.rarity=premium?'epic':'rare';
    scene.dataset.phase="release";
    burstAt=performance.now()/1000;burstRarity=p.rarity;
    status.textContent="Abriendo cofre";
   },p.release);
   active.timers.push(charge,release,setTimeout(reveal,p.reveal));
   if(sound&&!reduced)active.audio=playSound(p,volume);
   return pulls.length?-1:p.duration;
  }catch{
   end();
   return 1800;
  }
 }

 function pity(p,b){
  const d=root.document,panel=d?.getElementById("rpbPityPanel");
  if(!panel)return;
  panel.hidden=false;
  const limited=b.group==="limited",limit=limited?120:80;
  d.getElementById("rpbPityNumber").textContent=(limited?p.since:p.exotic)+" / "+limit;
  d.getElementById("rpbPityMeter").max=limit;
  d.getElementById("rpbPityMeter").value=limited?p.since:p.exotic;
  const caption=panel.querySelector('div > span');
  if(caption)caption.textContent=limited?'GARANTÍA DEL DESTACADO':'GARANTÍA EXÓTICA';
  const meter=d.getElementById('rpbPityMeter');
  meter.setAttribute('aria-label',limited?'Progreso del destacado':'Progreso del exótico');
  panel.dataset.guaranteed=String(b.group==="limited"&&p.guaranteed);
  const hint=panel.querySelector('.resonance-guarantee');
  if(hint){
   const left=Math.max(1,Math.min(80-p.exotic,120-p.since)),epic=Math.max(1,10-p.epic);
   hint.textContent='Exótico en ≤ '+left+(limited?(p.guaranteed?' · Destacado asegurado':' · 50/50 · Destacado en ≤ '+(120-p.since)):'')+' · Épico o superior en ≤ '+epic;

  }
 }
 return {plan,begin,end,pity,warm,spotlightIndices};
});

