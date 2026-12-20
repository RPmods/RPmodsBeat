(()=>{
'use strict';
const $=id=>document.getElementById(id),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const opposite=side=>side==='David'?'Gary':'David';
const root='rpbSynthDuels1',stamp={'.sv':'timestamp'};
let current=null,launch=null,context,source,echo,feedback;
const dialog=document.createElement('dialog');
dialog.id='synthDuel';dialog.setAttribute('aria-labelledby','synthHeading');
dialog.innerHTML=`<header><button aria-label="Cerrar" id="swClose">×</button><small>EVENTO 01 · VERSUS 1v1</small><h2 id="synthHeading">Synth Wars</h2></header>
<section><div id="swSelect"><div class="swPair"><button data-sw="David" aria-pressed="true">David</button><button data-sw="Gary" aria-pressed="false">Gary</button></div>
<p>Gana la mayor precisión. Cada uno toca su propia ruta.</p>
<label>Rival<select id="swOpponent"><option value="standard">Bot · Normal</option><option value="easy">Bot · Fácil</option><option value="expert">Bot · Experto</option><option value="host">Jugador · Crear sala</option><option value="join">Jugador · Unirme por código</option></select></label>
<input id="swCode" hidden maxlength="12" placeholder="Código de sala" aria-label="Código de sala" autocomplete="off">
<p class="swPrize">Victoria · 100 BC + 10 BCR<br>Derrota · 50 BC</p>
<small>Premio máximo por evento. Si ganas después de perder, recibes la diferencia. Empate sin premio.</small></div>
<div id="swWait" hidden><div class="swPair"><b id="swA"></b><b id="swB"></b></div><strong id="swInvite"></strong></div>
<p role="status" id="swStatus"></p><button id="swStart">Jugar duelo</button><button id="swPractice">Practicar sin premios</button></section>`;
document.body.append(dialog);
let side='David';
function choose(name){
 side=name;
 for(const b of dialog.querySelectorAll('[data-sw]'))b.setAttribute('aria-pressed',String(b.dataset.sw===side));
}
for(const b of dialog.querySelectorAll('[data-sw]'))b.onclick=()=>choose(b.dataset.sw);
$('swOpponent').onchange=()=>{
 const kind=$('swOpponent').value;
 $('swCode').hidden=kind!=='join';
 dialog.querySelector('.swPair').hidden=kind==='join';
 $('swStart').textContent=kind==='host'?'Crear sala':kind==='join'?'Unirme':'Jugar duelo';
 $('swStatus').textContent=kind==='join'?'Jugarás la ruta libre.':'';
};
function waiting(on){
 $('swWait').hidden=!on;
 for(const id of ['swSelect','swStart','swPractice'])$(id).hidden=on;
}
function open(){
 if(!launch||!window.CBGame?.canSwitch()||current||dialog.open)return;
 for(const id of ['event01Dialog','levelEventNotice'])$(id)?.close();
 waiting(false);$('swStatus').textContent='';$('swInvite').textContent='';dialog.showModal();
}
function reset(){
 if(current?.online&&current.code&&!current.settled)void call(current,'/cancelled',true).catch(()=>{});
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
function botScore(route,kind){
 const chance={easy:.55,standard:.76,expert:.92}[kind];
 const n=window.CHERRY_LEVELS.find(x=>x.id==='synth-wars').variants[route].charts.hard.length;
 let points=0;
 for(let i=0;i<n;i++){
  const r=Math.random();points+=r<chance-.16?10:r<chance?8:r<chance+.07?5:0;
 }
 return Math.round(points*1000/n);
}
$('swStart').onclick=async()=>{
 if(current||!window.CBGame.canSwitch()||window.CBOnline?.busy||window.CBOnline?.room)return;
 if(window.RPBAccountProfile&&!RPBAccountProfile.guard())return;
 const kind=$('swOpponent').value,online=kind==='host'||kind==='join';
 const d=current={kind,online,side};
 waiting(true);$('swA').textContent=side+' · Tú';$('swB').textContent='Esperando rival…';
 $('swStatus').textContent='Preparando duelo…';
 try{
  if(online){
   d.api=window.RPBAccountProfile?.synthTransport?.();
   if(!d.api?.uid)throw Error('Entra con tu RPmods ID para jugar en línea.');
   d.uid=d.api.uid;d.seat=kind==='host'?'a':'b';d.peer=d.seat==='a'?'b':'a';
   d.code=kind==='host'?Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase():$('swCode').value.trim().toUpperCase();
   if(!/^[A-F0-9]{12}$/.test(d.code))throw Error('El código debe tener 12 caracteres.');
   const who={uid:d.uid,name:String(CBGame.profile().name).slice(0,24),at:stamp};
   if(kind==='host'){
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
   const room=await until(d,r=>r.a&&r.b,120);
   d.rival=room[d.peer].name;
  }else{d.rival='CPU · '+opposite(side);d.score=botScore(opposite(side),kind)}
  if(current!==d)return;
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
  await call(d,'/ready'+d.seat,{at:stamp});
  const room=await until(d,r=>r.readya&&r.readyb,100);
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
 }catch{d.failed=true}
 d.settled=true;
}
function reward(profile,stats,total,assisted,duel){
 const none={tier:0,coins:0,tickets:0};
 if(!Number.isSafeInteger(total)||total<=0||!duel||duel.failed||duel.consumed||!Number.isInteger(duel.score)||duel.score<0||duel.score>10000||assisted||!total||stats.judged!==total)return none;
 duel.consumed=true;
 const {perfect,great,good}=stats.counts,units=perfect*10+great*8+good*5;
 if(!Number.isInteger(units)||units<=0||units>10*total)return none;
 const mine=Math.round(1000*units/total);
 if(mine===duel.score)return {...none,tie:true};
 const tier=mine>duel.score?100:50,paid=[50,100].includes(profile.synthDuelReward)?profile.synthDuelReward:0;
 if(paid>=tier)return {...none,tier};
 const coins=tier-paid,tickets=tier===100?10:0;
 if(profile.coins+coins>100000000||profile.tickets+tickets>100000000)return {...none,tier};
 profile.synthDuelReward=tier;profile.tickets+=tickets;
 return {tier,coins,tickets};
}
let last=-1,turn=-1;
function scene(route){
 last=turn=-1;$('game').dataset.synth='both';
 const wall=$('synthBackdrop');wall.style.opacity='1';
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
 const {spans,energy}=RPBSynthArt,mask=spans.find(([a,b])=>a<=t&&t<b)?.[2]||3;
 const wall=$('synthBackdrop');
 if(mask!==turn){
  turn=mask;$('game').dataset.synth=['rest','david','gary','both'][mask];
  $('synthDuelScore').textContent=route+'  /  '+(mask===3?'DÚO':mask===1?'DAVID':'GARY')+(current?'  ·  VS '+current.rival:'  ·  Práctica');
  wall.lastElementChild.hidden=!motion;
 }
 for(let i=0;i<2;i++)wall.children[i].style.opacity=mask&(1<<i)?String(.28+(motion?(energy[tick]?.[i]||0)/260:0)):'0';
}
window.SynthDuel={open,bind(fn){launch=fn},get current(){return current},reset,ready,settle,reward,sound,silence,scene,draw};
})();