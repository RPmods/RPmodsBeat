(()=>{
'use strict';
const $=id=>document.getElementById(id),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const opposite=side=>side==='David'?'Gary':'David';
const root='rpbSynthDuels1',stamp={'.sv':'timestamp'};
let current=null,launch=null,context,source,echo,feedback;
const dialog=document.createElement('dialog');
dialog.id='synthDuel';dialog.setAttribute('aria-labelledby','synthHeading');
dialog.innerHTML=`<header><button aria-label="Cerrar" id="swClose">×</button><small>EVENTO 01 · VERSUS 1v1</small><h2 id="synthHeading">Synth Wars</h2></header>
<section><div id="swAccess"><h3>Entra a Versus</h3><p>Inicia sesión para guardar tus premios o juega como invitado en este dispositivo.</p><button id="swLogin">Iniciar sesión</button><button id="swGuest">Jugar como invitado</button></div><div id="swSelect"><div class="swPair"><button data-sw="David" aria-pressed="true">David</button><button data-sw="Gary" aria-pressed="false">Gary</button></div>
<p>Máximo de 13 000 puntos. Hasta 12 000 por precisión y 1 000 por bloques de 10 Perfect consecutivos. La búsqueda rápida te asigna la ruta libre.</p>
<label>Experto · 1v1<select id="swOpponent"><option value="quick">Buscar partida</option><option value="host">Crear sala privada</option><option value="join">Unirme con código</option></select></label>
<input id="swCode" hidden maxlength="12" placeholder="Código de sala" aria-label="Código de sala" autocomplete="off">
<p id="swPrize" class="swPrize">Victoria · 100 BC + 10 BCR<br>Derrota · 50 BC</p>
<small>Solo búsqueda rápida con participación durante la canción. Salas privadas, empates y asistencia sin premios.</small></div>
<div id="swWait" hidden><div class="swPair"><b id="swA"></b><b id="swB"></b></div><strong id="swInvite"></strong></div>
<p role="status" id="swStatus"></p><button id="swStart">Buscar partida</button><button id="swPractice">Practicar sin premios</button></section>`;
document.body.append(dialog);
let guest=null;
function session(){return window.RPBAccountProfile?.synthTransport?.()||(guest?.guest&&guest.uid?guest:null)}
function enter(){
 dialog.close();
 if(!document.querySelector('#versus.active'))document.querySelector('.sidebar [data-page="versus"]')?.click();
 $('swAccess').hidden=true;waiting(false);$('swStatus').textContent='';
 $('swOpponent').value='quick';$('swOpponent').onchange();dialog.showModal();
}
$('swLogin').onclick=()=>{
 dialog.close();
 const account=$('accountDialog');
 account.addEventListener('close',()=>{if(session())enter()},{once:true});
 $('accountOpen').click();
};
$('swGuest').onclick=async()=>{
 const button=$('swGuest');button.disabled=true;
 try{
  if(!window.RPBSparkTransport)throw Error('Versus aún está conectando. Vuelve a intentarlo.');
  const api=window.RPBSparkTransport.create({allowGuest:true,duelGuest:true});
  await api.restore();
  if(!api.uid)await api.signDuelGuest();
  if(!api.guest)throw Error('Vuelve a iniciar sesión con tu cuenta.');
  guest=api;if(dialog.open&&!$('swAccess').hidden)enter();
 }catch(e){$('swStatus').textContent=e.message}
 finally{button.disabled=false}
};
let side='David';
function choose(name){
 side=name;
 for(const b of dialog.querySelectorAll('[data-sw]'))b.setAttribute('aria-pressed',String(b.dataset.sw===side));
}
for(const b of dialog.querySelectorAll('[data-sw]'))b.onclick=()=>choose(b.dataset.sw);
$('swOpponent').onchange=()=>{
 const kind=$('swOpponent').value;
 $('swPrize').hidden=kind!=='quick';
 $('swCode').hidden=kind!=='join';
 dialog.querySelector('.swPair').hidden=kind==='join';
 $('swStart').textContent=kind==='host'?'Crear sala':kind==='join'?'Unirme':'Buscar partida';
 $('swStatus').textContent=kind==='join'?'Jugarás la ruta libre.':'';
};
function waiting(on){
 $('swWait').hidden=!on;
 for(const id of ['swSelect','swStart','swPractice'])$(id).hidden=on;
}
function open(){
 if(!launch||!window.CBGame?.canSwitch()||current||dialog.open)return;
 for(const id of ['event01Dialog','levelEventNotice'])$(id)?.close();
 $('swInvite').textContent='';$('swStatus').textContent='';
 if(session())return enter();
 $('swAccess').hidden=false;waiting(true);$('swWait').hidden=true;dialog.showModal();
}
function reset(){
 if(current?.online&&current.code&&!current.settled)void call(current,'/cancelled',true).catch(()=>{});
 $('swBoard')?.remove();delete $('game').dataset.duel;
 current=null;silence();delete $('game').dataset.synth;
 $('synthDuelScore')?.remove();$('synthBackdrop').querySelector('em')?.remove();
}
dialog.oncancel=()=>reset();
$('swClose').onclick=()=>{reset();dialog.close()};
$('swPractice').onclick=()=>{dialog.close();$('synthEvent').click();document.querySelector('[data-solo-route="'+side+'"]')?.click()};
async function call(d,path='',value){
 if(current!==d||d.api.uid!==d.uid)throw Error('Sesión finalizada.');
 return d.api.request(d.code+path,value===undefined?'GET':'PUT',value,root);
}
async function until(d,predicate,seconds){
 const limit=performance.now()+seconds*1000;
 while(current===d&&performance.now()<limit){
  const room=await call(d);
  if(current!==d)break;
  if(!room||room.cancelled)throw Error('Sala cerrada.');
  if(predicate(room))return room;
  await wait(1100);
 }
 throw Error('Se agotó el tiempo de espera.');
}
function randomCode(){
 return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
}
async function quickMatch(d,who){
 const queue=(code)=>d.api.request('slot',code?'PUT':'GET',code,'rpbSynthQueue1');
 const deadline=performance.now()+12000;
 let offered=false;
 while(current===d&&!offered&&performance.now()<deadline){
  const code=await queue();
  if(current!==d)return;
  if(code){
   d.code=code;
   const other=await call(d);
   if(other?.a?.quick&&!other.cancelled&&!other.expired&&!other.b&&other.a.uid!==d.uid&&d.api.now()-other.a.at<12000){
    try{
     await call(d,'/b',who);
     d.seat='b';d.peer='a';d.side=opposite(other.a.side);d.rival=other.a.name;return;
    }catch(e){if(e.status!==401&&e.status!==403)throw e}
   }
  }
  d.code=randomCode();
  const created=await call(d,'/a',{...who,side:d.side,quick:true});
  if(current!==d)return;
  try{await queue(d.code);offered=true;d.expires=created.at+12000}
  catch(e){
   await call(d,'/cancelled',true);
   if((e.status!==401&&e.status!==403)||await queue()===code)throw e;
   await wait(180);
  }
 }
 if(!offered)throw Error('No se pudo reservar la sala. Inténtalo otra vez.');
 while(current===d){
  const left=d.expires+200-d.api.now();
  const room=await call(d);
  if(!room||room.cancelled)throw Error('Sala cancelada.');
  $('swStatus').textContent='Buscando partida · '+Math.max(0,Math.ceil(left/1000))+' s';
  if(room.b){d.rival=room.b.name;return}
  if(left<=0){
   // Join closes at the server deadline. Recheck the seat before falling back.
   try{await call(d,'/expired',true)}
   catch(e){
    const final=await call(d);
    if(final?.b&&!final.cancelled){d.rival=final.b.name;return}
    throw e;
   }
   d.online=false;
   const roster=[['Nova','neko'],['Pulse','guizz'],['Aria','meli'],['Neon','zomby'],['Luna','ruby']].filter(([,c])=>c!==CBGame.profile().char);
   [d.rival,d.avatar]=roster[Math.floor(Math.random()*roster.length)];
   return;
  }
  await wait(Math.min(850,left));
 }
}
function tracker(total){
 return {total,units:0,streak:0,blocks:0,bonus:0,points:0};
}
function record(s,g,assisted=false){
 s.units+=({perfect:10,great:8,good:5})[g]||0;
 s.streak=g==='perfect'&&!assisted?s.streak+1:0;
 if(s.streak&&s.streak%10===0)s.blocks++;
 s.bonus=Math.round(1000*s.blocks/Math.max(1,Math.floor(s.total/10)));
 s.points=Math.round(1200*s.units/s.total)+s.bonus;
}
function prepare(d){
 const charts=window.CHERRY_LEVELS.find(x=>x.id==='synth-wars').variants;
 const other=charts[opposite(d.side)].charts.hard;
 d.mine=tracker(charts[d.side].charts.hard.length);
 d.foe=tracker(other.length);
 d.cursor=0;d.nextSync=0;
 if(!d.online)d.timeline=other.map(n=>{
  const r=Math.random();
  return {t:n.t+n.hold,g:r<.76?'perfect':r<.92?'great':r<.99?'good':'miss'};
 }).sort((a,b)=>a.t-b.t);
}
function hit(g,assisted,time,delta){
 const d=current;
 if(!d?.mine)return;
 record(d.mine,g,assisted);
 if(g==='miss'||assisted)return;
 d.hits=(d.hits||0)+1;
 d.sections=(d.sections||0)|(time<65?1:time<137?2:4);
 if(Number.isFinite(delta)){
  if(d.delta!==undefined&&d.delta!==delta)d.variation=true;
  d.delta=delta;
 }

}
function advanceRival(d,t){
 if(!d.online){
  while(d.cursor<d.timeline.length&&d.timeline[d.cursor].t<=t)record(d.foe,d.timeline[d.cursor++].g);
  d.score=d.foe.points;
 }else if(!d.busy&&!d.settled&&t>=d.nextSync){
  d.busy=true;d.nextSync=t+1.5;
  const points=d.mine.points;
  const send=points===d.sent?null:call(d,'/live'+d.seat,{at:stamp,points}).then(()=>d.sent=points);
  Promise.allSettled([send,call(d,'/live'+d.peer)]).then(([,read])=>{
   d.busy=false;
   const p=read.value?.points;
   if(current===d&&!d.settled&&Number.isInteger(p)&&p>=d.foe.points&&p<=13000)d.foe.points=p;
  });
 }
}
function complete(){
 if(!current)return;
 if(!current.online)advanceRival(current,Infinity);
 $('swBoard')?.remove();
}
function results(d,profile,paint,fallback,win,tie){
 const review=$('teamReview'),podium=$('teamWinner');
 $('reviewStage').classList.add('hidden');
 $('winnerStage').classList.add('team-result');
 const names=[profile.name,d.rival],scores=[d.mine.points,d.score];
 for(const root of [review,podium]){
  root.replaceChildren();root.classList.remove('hidden');
  const line=document.createElement('div');line.className='swFinal';
  for(let i=0;i<2;i++){
   const side=i?opposite(d.side):d.side;
   const card=document.createElement('section');
   card.className=side;
   const victory=!d.failed&&!tie&&(i?!win:win);
   card.innerHTML='<small></small><div class="winner-team-art"></div><b></b><strong></strong>';
   const [title,art,name,score]=card.children;
   title.textContent=side+(victory?' · VICTORIA':'');
   name.textContent=names[i];
   score.textContent=Number.isInteger(scores[i])?scores[i].toLocaleString('es-PE')+' pts':'Sin conexión';
   line.append(card);
   root.append(line);
   paint(art,i?d.avatar||fallback:profile.char,victory?'victory':tie||d.failed?'ready':'miss',!i);
   if(root===podium&&!tie&&!d.failed){
    art.dataset.motionResult=victory?'victory':'defeat';
    art.dataset.motionCustom=i?'no':'yes';
   }
  }
 }
 $('resultScore').previousElementSibling.textContent=names[0];
 $('resultBot').previousElementSibling.textContent=names[1];
 if(d.failed)$('resultBot').textContent='—';
 let controls=$('winnerActions');
 if(!controls){
  controls=document.createElement('div');controls.id='winnerActions';$('winnerStage').append(controls);
  for(const id of ['resultMusic','againBtn','resultHome'])controls.append($(id));
 }
}
function rivalActor(d){
 // Scene creation and the peer ready signal can both request this pair.
 if(d.actorPanel===d.panel)return;
 const local=CBGame.profile().char;
 const avatar=d.avatar|| (local==='neko'?'ruby':'neko');
 d.avatar=avatar;
 const actor=document.createElement('div');
 actor.className='swActor '+opposite(d.side);
 actor.dataset.artist=avatar;
 const art=document.createElement('div');
 art.className='swChibi';
 art.setAttribute('aria-hidden','true');
 const name=document.createElement('span');
 name.textContent=d.rival;
 actor.append(art);actor.append(name);
 d.panel.append(actor);
 // Both portraits share a stage outside the solo HUD, even during rests.
 const player=CBGame.profile(),self=document.createElement('div');
 self.className='swActor swLocal '+d.side;self.dataset.artist=local;
 const portrait=document.createElement('div'),caption=document.createElement('span');
 portrait.className='swChibi';portrait.setAttribute('aria-hidden','true');
 caption.textContent=player.name;self.append(portrait);self.append(caption);d.panel.append(self);d.actorPanel=d.panel;
 window.CherryMotion?.applyStatic(portrait,local,player.looks?.[local]||{},'idle',true,false);
 window.CherryMotion?.applyStatic(art,avatar,{},'idle',false,false);
}
function board(d){
 $('swBoard')?.remove();
 d.lastMine=d.lastPeer=d.lastStreak=undefined;
 const panel=document.createElement('div');panel.id='swBoard';panel.hidden=true;
 for(const key of ['mine','foe']){
  const card=document.createElement('section'),side=key==='mine'?d.side:opposite(d.side);
  card.className=side;
  card.innerHTML='<b></b><strong></strong><small></small><i></i>';
  card.children[0].textContent=side+' · '+(key==='mine'?'Tú':d.rival);
  panel.append(card);
 }
 $('game').append(panel);d.panel=panel;
 if(!d.online||d.avatar)rivalActor(d);
}
function paint(d,t){
 advanceRival(d,t);
 const panel=d.panel;
 if(!panel)return;
 panel.hidden=false;
 const delta=d.mine.points-d.foe.points;
 if(d.lastMine===d.mine.points&&d.lastPeer===d.foe.points&&d.lastStreak===d.mine.streak)return;
 d.lastMine=d.mine.points;d.lastPeer=d.foe.points;d.lastStreak=d.mine.streak;
 for(const [i,s] of [d.mine,d.foe].entries()){
  const [,points,info,bar]=panel.children[i].children;
  points.textContent=String(s.points).padStart(5,'0');
  info.textContent=i?(delta===0?'Empate':delta>0?'Vas ganando por '+delta:'Te faltan '+(-delta)+' para empatar'):
    'Perfect ×'+s.streak+' · Bono +'+s.bonus;
  bar.style.transform='scaleX('+s.points/13000+')';
 }
}
$('swStart').onclick=async()=>{
 if(current||!window.CBGame.canSwitch()||window.CBOnline?.busy||window.CBOnline?.room)return;
 if(window.RPBAccountProfile&&!RPBAccountProfile.guard())return;
 const kind=$('swOpponent').value,online=true;
 const d=current={kind,online,side};
 waiting(true);$('swA').textContent=side+' · Tú';$('swB').textContent='Esperando rival…';
 $('swStatus').textContent='Preparando duelo…';
 try{
  if(online){
   d.api=session();
   if(!d.api?.uid)throw Error('Entra con tu RPmods ID para jugar en línea.');
   d.uid=d.api.uid;d.seat=kind==='join'?'b':'a';d.peer=d.seat==='a'?'b':'a';
   d.code=kind!=='join'?randomCode().toUpperCase():$('swCode').value.trim().toUpperCase();
   if(!/^[A-F0-9]{12}$/.test(d.code))throw Error('El código debe tener 12 caracteres.');
   const who={uid:d.uid,name:String(CBGame.profile().name).slice(0,24),at:stamp};
   if(kind==='quick'){
    $('swStatus').textContent='Buscando partida · Experto';
    await quickMatch(d,who);
   }else if(kind==='host'){
    await call(d,'/a',{...who,side});
    if(current!==d)return;
    $('swInvite').textContent=d.code;
    $('swStatus').textContent='Comparte el código con tu rival. La sala espera dos minutos.';
   }else{
    const room=await call(d);
    if(!room?.a||room.b||room.a.uid===d.uid)throw Error('Sala no disponible.');
    d.side=opposite(room.a.side);
    await call(d,'/b',who);
   }
   if(kind!=='quick'){
    const room=await until(d,r=>r.a&&r.b,120);
    d.rival=room[d.peer].name;
   }
  }
  if(current!==d)return;
  prepare(d);
  $('swA').textContent=d.side+' · Tú';$('swB').textContent=opposite(d.side)+' · '+d.rival;
  $('swStatus').textContent='Duelo confirmado';await wait(950);
  if(current!==d)return;
  dialog.close();launch(d.side);
 }catch(e){
  if(current!==d)return;
  reset();waiting(false);$('swStatus').textContent=e.status?'No se pudo abrir la sala. Verifica la cuenta, el código y las reglas de Firebase.':e.message;
 }
};
function silence(){
 if(echo){echo.gain.value=0;feedback.gain.value=0;}
}
function sound(clip){
 try{
  if(!context){
   context=new AudioContext();source=context.createMediaElementSource(clip);source.connect(context.destination);
   const delay=context.createDelay(2);delay.delayTime.value=.39;
   echo=context.createGain();feedback=context.createGain();silence();
   source.connect(echo).connect(delay).connect(context.destination);
   delay.connect(feedback).connect(delay);
  }
  context.resume().catch(()=>{});
  clip.ontimeupdate=()=>{
   if(clip.duration-clip.currentTime<1.45){echo.gain.value=.52;feedback.gain.value=.56;}
  };
 }catch{}
}
async function ready(){
 const d=current;if(!d?.online)return true;
 const hint=$('synthDuelScore');if(hint)hint.textContent='Esperando a que ambos estén listos…';
 try{
  const artist=CBGame.profile().char;
  const path='/ready'+d.seat;
  try{
   await call(d,path,{at:stamp,artist});
  }catch(error){
   // Older rules reject the optional field. Keep the original ready handshake.
   if(error.status!==401&&error.status!==403)throw error;
   await call(d,path,{at:stamp});
  }
  const room=await until(d,r=>r.readya&&r.readyb,100);
  const artistId=room['ready'+d.peer].artist;
  if(window.RPBArtists?.ids.includes(artistId))d.avatar=artistId;
  if(d.panel)rivalActor(d);
  d.start=Math.max(room.readya.at,room.readyb.at)+4500;
  await wait(Math.max(0,d.start-d.api.now()));
  return current===d&&d.api.now()-d.start<1200;
 }catch{return false;}
}
async function settle(mine){
 const d=current;
 if(!d?.online||d.settled)return;
 try{
  await call(d,'/score'+d.seat,{at:stamp,points:mine});
  const room=await until(d,r=>r['score'+d.peer],60);
  d.score=room['score'+d.peer].points;
  const peer=room[d.peer],self=room[d.seat];
  if(!peer?.uid||peer.uid===d.uid||self?.uid!==d.uid||room.cancelled||
     d.score<d.foe.points||room['score'+d.peer].at<d.start+199000)d.invalid=true;
  d.peerUid=peer?.uid;
 }catch{d.failed=true}
 d.settled=true;
}
function reward(profile,stats,total,assisted,duel){
 const none={tier:0,coins:0,tickets:0};
 if(!Number.isSafeInteger(total)||total<=0||!duel||duel.failed||duel.consumed||!Number.isInteger(duel.score)||duel.score<0||duel.score>13000||assisted||!total||stats.judged!==total)return none;
 duel.consumed=true;
 if(duel.kind!=='quick')return {...none,reason:'Sala privada · Sin premios de evento'};
 const reject=reason=>({...none,reason});
 const {perfect,great,good,miss}=stats.counts,units=perfect*10+great*8+good*5;
 const m=duel.mine;
 if(duel.invalid||!m||m.total!==total||!Number.isFinite(duel.firstFrame)||performance.now()-duel.firstFrame<195000||
    ![perfect,great,good,miss].every(n=>Number.isSafeInteger(n)&&n>=0)||
    perfect+great+good+miss!==total||m.units!==units||!Number.isInteger(m.blocks)||m.blocks<0||m.blocks>Math.floor(perfect/10)||
    m.points!==Math.round(1200*units/total)+Math.round(1000*m.blocks/Math.max(1,Math.floor(total/10)))||
    (duel.online&&(!duel.settled||!duel.peerUid||duel.peerUid===duel.uid)))
  return reject('Sin premio · No se pudo validar el resultado');
 if(duel.hits!==perfect+great+good||duel.hits<Math.ceil(total*.1)||![3,5,6,7].includes(duel.sections))
  return reject('Sin premio · Se requieren aciertos en al menos dos tramos y el 10 % de las notas');
 if(!duel.variation&&perfect>=total*.95)
  return reject('Sin premio · Patrón de entradas idénticas');
 if(duel.online&&duel.score<500)
  return reject('Sin premio · Participación rival insuficiente');
 if(!Number.isInteger(units)||units<=0||units>10*total)return none;
 const mine=duel.mine.points;
 if(mine===duel.score)return {...none,tie:true};
 const tier=mine>duel.score?100:50;
 // A repeated pairing alone is normal in a small queue. Require alternating
 // one-sided losses with the same opponent within a short window as well.
 if(duel.online){
  const now=Date.now(),key=duel.peerUid;
  const recent=Array.isArray(profile.swRecent)?profile.swRecent.filter(x=>x&&now>=x.at&&now-x.at<1800000).slice(-5):[];
  const low=Math.min(mine,duel.score)<2000&&Math.abs(mine-duel.score)>6500;
  const pair=recent.filter(x=>x.peer===key).slice(-2);
  profile.swRecent=[...recent,{peer:key,at:now,tier,low}];
  if(low&&pair.length===2&&pair.every(x=>x.low)&&pair[0].tier===tier&&pair[1].tier!==tier)
   return reject('Sin premio · Resultados alternos con participación mínima repetida');
 }
 const coins=tier,tickets=tier===100?10:0;
 if(profile.coins+coins>100000000||profile.tickets+tickets>100000000)return {...none,tier};
 profile.tickets+=tickets;
 return {tier,coins,tickets};
}
let last=-1,turn=-1;
function scene(route){
 if(current){$('game').dataset.duel='yes';board(current)}
 last=turn=-1;$('game').dataset.synth='both';
 const wall=$('synthBackdrop');wall.style.opacity='0';
 wall.querySelector('em')?.remove();
 {
  const field=document.createElement('em');
  for(let i=0;i<24;i++){
   const dot=document.createElement('b');dot.style.cssText='left:'+((i*41)%100)+'%;animation-delay:-'+(i*.31)+'s;animation-duration:'+(2+i%5*.45)+'s';field.append(dot);
  }
  field.hidden=true;wall.append(field);
 }
 $('synthDuelScore')?.remove();
 const label=document.createElement('div');label.id='synthDuelScore';$('game').append(label);
 label.textContent=route+' · '+(current?'VS '+current.rival:'Práctica');
}
function draw(t,motion,route){
 const tick=Math.floor(t*25);if(tick===last)return;last=tick;
 if(current){
  if(current.firstFrame===undefined)current.firstFrame=performance.now();
  paint(current,t);
  const fx=motion?'on':'off';
  if(current.panel.dataset.fx!==fx)current.panel.dataset.fx=fx;
 }
 const {spans,energy}=RPBSynthArt,mask=spans.find(([a,b])=>a<=t&&t<b)?.[2]??3;
 const wall=$('synthBackdrop');
 if(wall.style.opacity==='0')wall.style.opacity='1';
 if(mask!==turn){
  turn=mask;$('game').dataset.synth=['rest','david','gary','both'][mask];
  if(current){
   const mine=current.side==='David'?1:2;
   current.panel.dataset.turn=mask===0?'rest':mask===3?'both':mask===mine?'mine':'foe';
   $('synthDuelScore').textContent=mask===0?'INTERLUDIO':mask===3?'DÚO':mask===mine?'TU TURNO':'TURNO RIVAL';
  }else $('synthDuelScore').textContent='Práctica  /  '+(mask===0?'INTERLUDIO':mask===3?'DÚO':mask===1?'DAVID':'GARY');
  wall.lastElementChild.hidden=!motion;
 }
 for(let i=0;i<2;i++){
  const target=mask&(1<<i)?String(Math.round(28+(motion?(energy[tick]?.[i]||0)/2.6:0))/100):'0';
  if(wall.children[i].style.opacity!==target)wall.children[i].style.opacity=target;
 }
}
window.SynthDuel={open,bind(fn){launch=fn},get current(){return current},reset,results,ready,settle,hit,complete,reward,sound,silence,scene,draw};
})();