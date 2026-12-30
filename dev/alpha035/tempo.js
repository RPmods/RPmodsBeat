/* Lobby shortcuts and reward feedback. Currency is always read from CBGame. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const anchor=$('headerName').closest('button');
 const menu=document.createElement('div');
 menu.id='tempoProfile';menu.hidden=true;
 menu.setAttribute('role','group');menu.setAttribute('aria-label','Opciones de perfil');
 anchor.setAttribute('aria-controls',menu.id);
 anchor.setAttribute('aria-expanded','false');
 document.body.append(menu);
 function close(){menu.hidden=true;anchor.setAttribute('aria-expanded','false')}
 function option(text,run){
  const b=document.createElement('button');b.type='button';b.textContent=text;
  b.onclick=()=>{close();run()};menu.append(b);return b;
 }
 option('Ver perfil',()=>document.querySelector('.sidebar [data-page="profile"]').click());
 option('Códigos de canje',()=>{
  $('settingsBtn').click();document.querySelector('#settings [data-settings="redeem"]').click();
  $('redeemInput').focus();
 });
 option('Créditos',()=>$('creditsBtn').click());
 const account=option('Iniciar sesión',()=>$('accountOpen').click());
 const logout=option('Cerrar sesión',()=>$('accountLogout').click());
 logout.hidden=true;
 document.addEventListener('rpb-account-state',({detail:s})=>{
  account.textContent=s.signed?(s.conflict?'Revisar sincronización':'Mi cuenta'):'Iniciar sesión';
  logout.hidden=!s.signed;logout.disabled=s.busy||s.pending>0;
 });
 anchor.addEventListener('click',e=>{
  e.preventDefault();e.stopImmediatePropagation();
  if(!menu.hidden)return close();
  const r=anchor.getBoundingClientRect();
  menu.hidden=false;anchor.setAttribute('aria-expanded','true');
  menu.style.right=Math.max(8,innerWidth-r.right)+'px';
  menu.style.top=Math.max(6,Math.min(r.bottom+6,innerHeight-menu.offsetHeight-8))+'px';
  menu.firstElementChild.focus({preventScroll:true});
 },true);
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!anchor.contains(e.target)&&!menu.contains(e.target))close()},true);
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();anchor.focus()}});
 menu.addEventListener('focusout',e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget)&&!anchor.contains(e.relatedTarget))close()});
 window.addEventListener('resize',close);

 const wallet=[['walletCount','BC','beat-coin'],['rpbCrystalBalance','BCR','beat-crystal'],['rpbShardBalance','ES','echo-shards']];
 let previous=null,epoch=0;
 const balance=()=>{const p=CBGame.profile();return [p.coins,p.tickets,Number(p.rpbGacha?.shards)||0]};
 let receipt=null,frame=0;
 function clearReceipt(){
  cancelAnimationFrame(frame);receipt=null;
  $('rpbPayout')?.remove();
  $('rewardText').classList.remove('paid');
  delete $('winnerStage').dataset.outcome;
 }
 function award(before,outcome){
  clearReceipt();
  $('winnerStage').dataset.outcome=outcome;
  // Consume the same mutation the lobby observer would otherwise announce during the replay.
  const now=previous=balance(),gains=now.map((v,i)=>v-before[i]);
  if(!gains.some(n=>n>0))return;
  const entry=receipt={now,gains,shown:false,status:'Saldo local'};
  if(window.RPBAccountProfile?.signed){
   entry.status='Sincronizando…';
   const settle=ok=>{
    if(receipt!==entry)return;
    entry.status=ok?'Saldo guardado':'Sincronización pendiente';
    if(entry.caption)entry.caption.textContent=entry.status;
   };
   Promise.resolve(window.RPBAccountProfile.settled()).then(settle,()=>settle(false));
  }
 }
 function reveal(){
  const entry=receipt;
  if(!entry||entry.shown)return;
  entry.shown=true;
  const panel=document.createElement('div'),caption=document.createElement('small');
  panel.id='rpbPayout';caption.textContent=entry.status;entry.caption=caption;
  panel.append(caption);
  const counters=[];
  wallet.forEach(([,unit,file],i)=>{
   const gain=entry.gains[i],to=entry.now[i],from=to-gain;
   if(!(gain>0))return;
   const row=document.createElement('span'),icon=new Image(),delta=document.createElement('b'),amount=document.createElement('strong');
   icon.src='dev/alpha035/assets/'+file+'.png';icon.alt='';
   delta.textContent='+'+gain+' '+unit;
   row.setAttribute('aria-label',delta.textContent+' · Saldo '+from+' → '+to);
   amount.setAttribute('aria-hidden','true');
   row.append(icon,delta,amount);panel.append(row);
   counters.push(q=>{amount.textContent=(from+Math.round(q*gain)).toLocaleString('es-PE')});
  });
  $('rewardText').after(panel);$('rewardText').classList.add('paid');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||$('game').dataset.rpbMotion==='false';
  const start=performance.now();
  function tick(t){
   if(receipt!==entry)return;
   const q=reduce?1:Math.max(0,Math.min(1,(t-start-120)/700));
   for(const update of counters)update(1-(1-q)**3);
   if(q<1)frame=requestAnimationFrame(tick);
   else if(!reduce)panel.classList.add('settled');
  }
  tick(start);
 }
 window.RPBWallet={award,reveal,clearReceipt,reset(){previous=null;epoch++;clearReceipt()}};
 function celebrate(gains,now){
  const host=document.querySelector('dialog[open]:modal')||document.body;
  const panel=document.createElement('aside');panel.className='tempoPrize';panel.setAttribute('role','status');
  host.append(panel);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||$('game').dataset.rpbMotion==='false';
  wallet.forEach(([target,label,file],i)=>{
   if(gains[i]<=0)return;
   const line=document.createElement('div'),img=new Image(),amount=document.createElement('strong'),total=document.createElement('small');
   img.src='dev/alpha035/assets/'+file+'.png';img.alt='';
   amount.textContent='+'+gains[i]+' '+label;total.textContent='Saldo '+now[i];
   line.append(img,amount,total);panel.append(line);
   if(reduce)return;
   const dest=$(target).closest('.wallet'),to=dest?.getBoundingClientRect();
   if(!to?.width)return;
   setTimeout(()=>{
    if(!img.isConnected)return;
    const start=img.getBoundingClientRect(),dx=to.x+to.width/2-start.x-14,dy=to.y+to.height/2-start.y-14;
    for(let j=0;j<Math.min(5,gains[i]);j++){
     const dot=img.cloneNode();dot.className='tempoToken';dot.style.left=start.x+'px';dot.style.top=start.y+'px';host.append(dot);
     const fly=dot.animate([{transform:'scale(1)'},{transform:'translate('+(.35*dx+j*9)+'px,'+(.35*dy-42-j*8)+'px) scale(1.2)',offset:.42},{transform:'translate('+dx+'px,'+dy+'px) scale(.45)',opacity:.25}],{duration:620,delay:j*55,easing:'ease-in-out',fill:'both'});
     fly.onfinish=()=>{dot.remove();if(!j)dest.animate([{scale:'1'},{scale:'1.12'},{scale:'1'}],{duration:310})};
    }
   },280);
  });
  setTimeout(()=>panel.remove(),1750);
 }
 const observer=new MutationObserver(async()=>{
  const now=balance(),old=previous,stamp=epoch;previous=now;
  if(!old)return;
  const gains=now.map((v,i)=>v-old[i]);
  if(!gains.some(n=>n>0))return;
  const ok=await (window.RPBAccountProfile?.settled?.()??true);
  if(ok&&stamp===epoch)celebrate(gains,now);
 });
 previous=balance();
 for(const [id] of wallet)observer.observe($(id),{childList:true,subtree:true,characterData:true});
})();

// Let the media clock drive scenery even after seeks, pauses and restarts.
(()=>{
 const game=document.getElementById('game'),music=document.getElementById('music'),intro=document.getElementById('intro');
 const unity=window.CHERRY_LEVELS?.find(level=>level.id==='unity')?.chart;
 function update(){
  const t=music.currentTime,id=intro.dataset.song;
  game.classList.toggle('dreamPulse',id==='dreamers'&&t>=14.5);
  game.classList.toggle('unityDrop',id==='unity'&&t>=155&&t<209);
  if(id==='unity'){
   // The last holds finish at the outro. Fade through the remaining music.
   const duration=unity?.duration??236;
   const end=Number.isFinite(music.duration)&&music.duration>0?Math.min(duration,music.duration):duration;
   const start=unity?.outroStart??212;
   const remaining=Math.max(0,Math.min(1,(end-t)/Math.max(.001,end-start)));
   const fade=remaining*remaining*(3-2*remaining);
   const light=music.ended?0:Math.max(0,Math.min(t/6,fade));
   sky.style.setProperty('--sky-light',light);
  }
 }
 const sky=document.getElementById('unitySky');
 new MutationObserver(update).observe(intro,{attributes:true,attributeFilter:['data-song']});
 update();
 for(const name of ['playing','durationchange','timeupdate','seeked','ended','emptied'])music.addEventListener(name,update);
})();
