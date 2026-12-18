/* Preserve the original controls, their listeners and the Save/Cancel boundary. */
(()=>{
 'use strict';
 const by=id=>document.getElementById(id);
 const dialog=by('settings'),tabs=dialog.querySelector('.settings-tabs'),audio=by('audioSettings');
 const controls=by('controlSettings'),redeem=by('redeemSettings');
 const pages={audio,board:document.createElement('div'),video:document.createElement('div'),
  performance:document.createElement('div'),controls,redeem};
 const names=['Sonido','Tablero','Imagen','Rendimiento','Controles','Cuenta'];
 const fields=[
  ['pulseDensity','Partículas en partida',[['full','Normales'],['soft','Discretas'],['off','Ninguna']]],
  ['pulseReveal','Animación del gacha',[['full','Cinemática'],['still','Reducida']]],
  ['pulseDecor','Decoraciones animadas',[['on','Activadas'],['off','Desactivadas']]],
  ['pulseContrast','Contraste del menú',[['normal','Normal'],['high','Alto']]]
 ];
 const scroll=document.createElement('div');
 scroll.className='pulseScroll';
 tabs.after(scroll);
 // Mount every destination before reparenting controls used by boot and device switching.
 scroll.append(...Object.values(pages));
 let group=audio;
 for(const child of [...audio.children]){
  if(child.querySelector('#rpbAdaptiveMotion')||child.matches('#mobileOptions,#pcOptions,fieldset'))group=pages.performance;
  if(child.querySelector('#rpbBoardSize,#gradeFade'))group=pages.board;
  if(child.querySelector('#videoEnabled,#effectsEnabled'))group=pages.video;
  if(child.parentElement!==group)group.append(child);
 }
 // Keep the device selector reachable beside the per-device options.
 const device=by('deviceProfile').closest('label');
 pages.performance.prepend(device);
 for(const [id,name,choices] of fields){
  const label=document.createElement('label'),select=document.createElement('select');
  select.id=id;
  for(const [value,title] of choices)select.add(new Option(title,value));
  label.append(name,select);
  (id==='pulseDensity'?pages.board:pages.video).append(label);
 }
 redeem.prepend(by('rpbSettingsAccount'));
 pages.performance.append(dialog.querySelector('.rpb-motion-help'));
 const info=document.createElement('p');
 info.textContent='Juego limpio activo · Se descartan entradas sintéticas. La precisión y las rachas no generan sanciones.';
 redeem.append(info);
 const buttons=Object.keys(pages).map((key,i)=>{
  const b=tabs.querySelector('[data-settings="'+key+'"]')||document.createElement('button');
  b.type='button';b.textContent=names[i];b.dataset.settings=key;
  const page=pages[key];
  page.id ||= 'pulse-'+key;
  b.setAttribute('aria-controls',page.id);
  tabs.append(b);
  page.classList.remove('hidden');
  const heading=document.createElement('h3');
  heading.textContent=names[i];
  heading.className='pulseHeading';
  page.prepend(heading);
  b.onclick=()=>page.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
  return b;
 });
 function highlight(){
  const top=scroll.getBoundingClientRect().top;
  const section=scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-2
   ? buttons.at(-1)
   : buttons.filter(b=>pages[b.dataset.settings].getBoundingClientRect().top<=top+16).at(-1)||buttons[0];
  for(const b of buttons){
   b.classList.toggle('selected',b===section);
   if(b===section)b.setAttribute('aria-current','location');
   else b.removeAttribute('aria-current');
  }
 }
 scroll.addEventListener('scroll',highlight,{passive:true});
 by('settingsBtn').addEventListener('click',()=>{scroll.scrollTop=0;highlight();});
 function read(){return Object.fromEntries(fields.map(([key])=>[key,by(key).value]));}
 function apply(settings){
  for(const [key,,choices] of fields){
   const value=choices.some(([v])=>v===settings[key])?settings[key]:choices[0][0];
   by(key).value=value;
   document.documentElement.dataset[key]=value;
  }
 }
 // Keep UI preferences independent of the profile, score and account store.
 const storageKey=window.RPB_DEV_MODE?'rpb-alpha035-dev.pulse':'cherrybeat04.pulse';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(storageKey))||{};}catch{}
 apply(saved);
 by('saveSettings').addEventListener('click',()=>{
  if(dialog.open)return; // The existing Save handler must have completed.
  saved=read();
  apply(saved);
  try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}
 });
 dialog.addEventListener('close',()=>apply(saved));
 function syncEncore(){
  const device=document.documentElement.dataset.device==='mobile'?'mobile':'pc';
  const enabled=by('effectsEnabled').checked&&by(device+'ReplayMotion').checked;
  document.documentElement.dataset.pulseEncore=enabled?'on':'off';
 }
 syncEncore();
 dialog.addEventListener('close',syncEncore);
 by('deviceChooser').addEventListener('click',syncEncore);
 for(const id of ['boot','songLoad','home']){
  const lights=document.createElement('div');
  lights.className='pulseLights';lights.setAttribute('aria-hidden','true');
  by(id).prepend(lights);
 }
})();
