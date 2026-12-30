
/* Presentation for a pull that the game has already committed. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.RPBSummon=api;
})(typeof globalThis!=="undefined"?globalThis:this,root=>{
 "use strict";
 const labels={rare:"RARO",epic:"ÉPICO",legendary:"LEGENDARIO",exotic:"EXÓTICO"};
 const colors={rare:'#94c5ff',epic:'#c5a0ff',legendary:'#ffe1a0',exotic:'#a9fff1'};
 const durations={rare:2320,epic:3100,legendary:3760,exotic:4480};
 const liteDurations={rare:1680,epic:2320,legendary:2700,exotic:3340};
 const harbor="dev/alpha035/assets/resonance-harbor.webp";
 const closed="assets/ui/encore/coffer-latched.webp",open="assets/ui/encore/coffer-unsealed.webp";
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
  const reveal=duration-(reduced?30:100);
  return {rarity,label:labels[rarity],duration,reduced:!!reduced,release:Math.round(reveal*.74),reveal};
 }

 // All pull counts reserve individual cinematics for premium rewards.
 function spotlightIndices(pulls){return pulls.flatMap((pull,i)=>['epic','legendary','exotic'].includes(pull.rarity)?[i]:[]);}

 function warm(){
  if(!root.Image)return;
  for(const url of [harbor,closed,open,gate]){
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
   const beat=p.release/4000;
   for(let i=0;i<4;i++){
    const at=start+i*beat;
    ping(notes[0]/2,at,beat*.93,"triangle");
    ping(notes[i%notes.length],at,.46);
    ping(notes[(i+1)%notes.length]*2,at+beat*.5,.25);
   }
   const release=start+4*beat;
   ping(notes[0]/4,release,.65,"triangle");
   notes.forEach((hz,i)=>ping(hz,release+i*.038,.58));
   ping(notes.at(-1)*2,start+p.reveal/1000,.41);
   audio.resume().catch(()=>{});
   return audio;
  }catch{
   audio?.close().catch(()=>{});
   return null;
  }
 }

 // Isolated preview: no roll, profile write, payment or result dialog.
 function rehearse(item,renderArt,volume=0){
  if(!item||active||!root.document)return;
  function play(rarity){
   const skip=root.document.createElement('button');
   skip.type='button';skip.onclick=end;
   return begin({rarity,count:1,pulls:[{item,rarity}],
    renderArt,skip,onSkip:end,volume,sound:volume>0,demo:true,replay:play});
  }
  return play('exotic');
 }

 function end(){
  const current=active;
  if(!current)return;
  active=null;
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

 function begin({rarity,count,pulls=[],renderArt,skip:button,onSkip,volume=0,sound=false,demo=false,replay}){
  if(!root.document||!button)return 1800;
  end();
  const d=root.document,{reduced,lite}=preferences(),p=plan(rarity,reduced,lite,count);
  const scene=d.createElement("dialog");
  active={scene,skip:button,origin:button.parentNode,focus:d.activeElement,timers:[],audio:null};
  try{
   scene.className="rpb-resonance";
   scene.dataset.show="harbor";
   scene.id="resonanceHarbor";
   scene.dataset.demo=String(demo);
   button.textContent=demo?"Cerrar prueba":"Ver resumen";
   const banner=d.getElementById('gacha')?.dataset.banner||'all';
   scene.dataset.banner=banner;
   const winter=banner==='winter';
   scene.dataset.theme=winter?'winter':'concert';
   const premium=p.rarity!=='rare';
   scene.dataset.rarity="rare";
   scene.dataset.presentation=reduced?"still":lite?"lite":"full";
   scene.dataset.phase="charge";
   scene.dataset.count=String(count);
   scene.setAttribute("aria-labelledby","rpbSummonTitle");
   scene.style.setProperty("--summon-duration",p.duration+"ms");
   scene.style.setProperty("--summon-release",p.release+"ms");
   scene.style.setProperty("--intro",p.reveal+"ms");
   scene.style.setProperty("--drop",p.reveal-p.release+"ms");
   scene.innerHTML=`
    <div class="harbor-sky" aria-hidden="true"></div>
    <header class="rpb-resonance-title">
     <div><h2 id="rpbSummonTitle">${winter?'Concierto de invierno':'Concierto estelar'}</h2>
      <p>${demo?'Vista previa · Sin coste':count===10?'10 recompensas':'1 recompensa'}</p></div>
    </header>
    ${reduced?'':'<canvas class="rpb-vfx-canvas" aria-hidden="true"></canvas>'}
    <div class="rpb-resonance-field" aria-hidden="true">
     <img class="rpb-gate-prop" src="${gate}" alt="" width="1254" height="1254">
     <div class="rpb-resonance-case">
      <img class="case-closed" src="${closed}" alt="" width="600" height="540">
      <img class="case-open" src="${open}" alt="" width="600" height="540">
      <i class="coffer-seam"></i><i class="harbor-flare"></i>
     </div>
    </div>
    <ol class="rpb-pull-signals" aria-label="Progreso de la invocación"></ol>
    <footer class="harbor-meter">
     <span class="rpb-phase-name" role="status">Sintonizando</span><i aria-hidden="true"></i>
    </footer>`;
   const status=scene.querySelector(".rpb-phase-name");
   const signals=scene.querySelector(".rpb-pull-signals");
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
     item.style.setProperty('--signal-color',colors[itemRarity]);
     item.removeAttribute("aria-hidden");
     item.setAttribute("aria-label",item.dataset.number+" · "+name.textContent+" · "+tier.textContent);
     if(!demo&&renderArt&&pull.item){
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
   let cursor=0;
   function deal(){
    if(active!==session)return;
    if(cursor===pulls.length){onSkip();return;}
    const slot=cursor++,signal=signals.children[slot];
    const common=pulls[slot].rarity==='rare';
    signal.dataset.dealing='yes';
    session.timers.push(setTimeout(()=>{
     if(active!==session)return;
     signal.dataset.rarity=pulls[slot].rarity;
     delete signal.dataset.dealing;
     advance(slot);
    },reduced||slot===0?0:common?55:lite?95:165));
   }
   let metadata=null,startAt=0,token=0,rewardClip='reward-rare';
   const session=active;
   // Only the cost-free rehearsal can restart. No callbacks into the roll path.
   if(demo&&replay){
    const strip=d.createElement('div');
    strip.className='harbor-replay';
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label','Repetir la animación por rareza');
    for(const [kind,label] of Object.entries(labels)){
     const choice=d.createElement('button');
     choice.type='button';
     choice.textContent=label;
     choice.dataset.tier=kind;
     choice.setAttribute('aria-pressed',String(kind===rarity));
     choice.setAttribute('aria-label','Probar animación de rareza '+label.toLowerCase());
     choice.style.setProperty('--tone',colors[kind]);
     choice.onclick=()=>{
      if(active!==session)return;
      end();
      replay(kind);
     };
     strip.append(choice);
    }
    scene.append(strip);
   }
   const canvas=scene.querySelector('.rpb-vfx-canvas'),ctx=canvas?.getContext('2d');
   let width=0,height=0,burstRarity=rarity,firstArrival=null;
   const opening=performance.now();
   if(ctx&&root.RPBHarbor&&!reduced)scene.dataset.rendered='yes';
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
   // Cap the backing surface even on high-density and 4K displays.
   function particles(now){
    if(!ctx||d.hidden||!root.RPBHarbor||!scene.dataset.rendered)return;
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
    root.RPBHarbor.draw(ctx,width,height,Math.max(0,now-opening),p,firstArrival!==null,
     Math.max(0,now/1000-startAt),burstRarity,lite,winter,firstArrival===null?0:now/1000-firstArrival);
   }
   function advance(index){
    if(active!==session)return;
    const pull=pulls[index],premium=pull.rarity!=='rare';
    rewardClip=premium?'reward-elite':'reward-rare';
    const stamp=++token;
    scene.dataset.rarity=pull.rarity;
    scene.dataset.phase=premium&&!reduced?"spotlight":"prize";
    stage.hidden=false;
    const arrival=reduced?0:premium?(lite?390:pull.rarity==='exotic'?1080:pull.rarity==='legendary'?810:590):lite?155:225;
    stage.style.setProperty('--prize-arrival',arrival+'ms');
    stage.dataset.arriving='yes';
    for(const [i,signal] of [...signals.children].entries()){
     if(i===index)signal.setAttribute('aria-current','step');else signal.removeAttribute('aria-current');
    }
    counter.textContent=demo?"VISTA PREVIA":"RECOMPENSA "+(index+1)+" / "+pulls.length;
    const currency=pull.item?.currency;
    stage.dataset.prize=currency||'item';
    tier.textContent=currency==='coins'?'BEAT COINS':currency==='tickets'?'TICKET BCR':currency==='shards'?'ECHO SHARDS':labels[pull.rarity];title.textContent=pull.item?.name||"Recompensa";
    description.textContent=pull.item?.desc||"";
    stage.dataset.duplicate=String(pull.duplicate);
    acquisition.dataset.duplicate=String(pull.duplicate);
    acquisition.textContent=demo?'MUESTRA · NO SE ENTREGA':currency==='shards'?'ABONADOS · 10 ES = 1 GIRO':currency?'AÑADIDO A TU SALDO':pull.duplicate?(pull.shards?'DUPLICADO · +'+pull.shards+' Echo Shards':'DUPLICADO · +15 Beat Coins'):'NUEVO EN TU COLECCIÓN';
    preview.replaceChildren();preview.removeAttribute("style");
    const portrait=renderArt&&pull.item?renderArt(preview,pull.item):null;
    metadata=portrait?{character:portrait.character,look:portrait.look,index}:null;
    startAt=performance.now()/1000;
    if(!index)firstArrival=startAt;
    burstRarity=pull.rarity;
    scene.style.setProperty('--record-tone',colors[burstRarity]);
    rewardSound(pull.rarity,arrival*.52);
    next.textContent=demo?"Finalizar":cursor===pulls.length?"Ver resumen":"Siguiente";
    next.disabled=!reduced;
    next.setAttribute('aria-label',demo?'Finalizar vista previa':cursor===pulls.length?'Ver el resumen de las recompensas':'Revelar la recompensa '+(cursor+1)+' de '+pulls.length);
    // The stage is hidden between prizes, so its CSS animations restart on display.
    stage.style.setProperty('--prize-tone',colors[pull.rarity]||colors.rare);
    const unveil=()=>{
     if(active!==session||token!==stamp)return;
     scene.dataset.phase="prize";next.disabled=false;
     stage.dataset.arriving='no';
     revealSignals[index]?.();next.focus({preventScroll:true});
     if(!premium&&count===1&&!demo){
      // A single ordinary pull still reaches the compact summary hands-free.
      session.timers.push(setTimeout(()=>{
       if(active===session&&token===stamp)onSkip();
      },reduced?350:1250));
     }
    };
    if(next.disabled)session.timers.push(setTimeout(unveil,arrival));
    else unveil();
   }
   next.onclick=()=>{
    if(active!==session||next.disabled)return;
    next.disabled=true;stage.hidden=true;metadata=null;
    scene.dataset.phase='release';scene.dataset.rarity='rare';
    if(cursor===pulls.length)onSkip();
    else {button.focus({preventScroll:true});deal();}
   };
   let lastPaint=-Infinity;
   const animate=now=>{
    if(active!==session)return;
    const idle=cursor>0&&now/1000-startAt>2;
    if(d.hidden||now-lastPaint<(idle?48:lite?32:15)){
     session.frame=requestAnimationFrame(animate);return;
    }
    lastPaint=now;
    try{particles(now)}catch{
     // If the renderer fails mid-pull, keep the CSS coffer, controls and award clock.
     delete scene.dataset.rendered;
     if(canvas)canvas.hidden=true;
    }
    if(metadata&&root.CherryMotion&&!reduced&&!d.hidden){
     const t=now/1000;
     root.CherryMotion.update(preview,metadata.character,metadata.look,t-startAt<2?rewardClip:"idle-breathe",t,metadata.index,1,{start:startAt,quiet:lite});
    }
    session.frame=requestAnimationFrame(animate);
   };
   const reveal=()=>{
    status.hidden=true;
    scene.dataset.dealing='yes';
    deal();
   };
   scene.querySelector(".rpb-resonance-title").append(button);
   scene.addEventListener("cancel",event=>{event.preventDefault();onSkip();});
   d.body.append(scene);
   scene.showModal();
   if(!reduced)session.frame=requestAnimationFrame(animate);
   button.focus({preventScroll:true});
   const charge=setTimeout(()=>{
    if(reduced)return;
    scene.dataset.phase="anticipation";
    scene.dataset.rarity=premium?'epic':'rare';
    status.textContent=premium?"Señal especial":"Señal recibida";
   },Math.round(p.release*.69));
   const release=setTimeout(()=>{
    scene.dataset.rarity=premium?'epic':'rare';
    scene.dataset.phase="release";
    scene.style.setProperty("--record-tone",colors[p.rarity]);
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
  const meter=d.getElementById('rpbPityMeter');
  meter.max=limit;
  meter.value=limited?p.since:p.exotic;
  meter.setAttribute('aria-valuetext',meter.value+' de '+limit+' giros');
  const caption=panel.querySelector('div > span');
  if(caption)caption.textContent=limited?'GARANTÍA DEL DESTACADO':'GARANTÍA EXÓTICA';
  meter.setAttribute('aria-label',limited?'Progreso del destacado':'Progreso del exótico');
  panel.dataset.guaranteed=String(b.group==="limited"&&p.guaranteed);
  const hint=panel.querySelector('.resonance-guarantee');
  if(hint){
   const left=Math.max(1,Math.min(80-p.exotic,120-p.since)),epic=Math.max(1,10-p.epic);
   hint.textContent='Exótico en ≤ '+left+(limited?(p.guaranteed?' · Destacado asegurado':' · 50/50 · Destacado en ≤ '+(120-p.since)):'')+' · Épico o superior en ≤ '+epic;

  }
 }
 return {plan,begin,end,pity,warm,spotlightIndices,rehearse};
});

