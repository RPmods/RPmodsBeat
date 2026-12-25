/* The fitting room never owns a profile. Only the explicit action reaches the game. */
(function(root){
 'use strict';
 const labels={cloth:'Ropa',eyes:'Ojos',hair:'Cabello',accessory:'Accesorio',set:'Set'};
 const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
 const faceSlot=item=>item.slot==='hair'||item.slot==='eyes';
 // Pink Tide has a fixed face baked into the single costume texture.
 const replacesSuit=(look,item)=>look.cloth==='shark'&&faceSlot(item)&&item.value!=='original';
 function compose(current,item,complete){
  if(item.slot==='set')return {...complete(item)};
  const look={...current,[item.slot]:item.value};
  if(replacesSuit(current,item))look.cloth='original';
  return look;
 }
 function open({item,artist,artists,names,current,trial,paint,inventory,action,label,blocked,reason}){
  const d=document;
  if(d.getElementById('rpbFitting'))return;
  const dialog=d.createElement('dialog');
  dialog.id='rpbFitting';
  dialog.setAttribute('aria-labelledby','fitTitle');
  dialog.innerHTML=`
   <div class="fit-room">
    <div class="fit-mirror">
     <div class="fit-half" id="fitAfter"></div>
     <div class="fit-half" id="fitBefore" hidden></div>
     <div class="fit-line" hidden></div>
     <span class="fit-old" hidden>Actual</span><span class="fit-new" hidden>Prueba</span>
     <input id="fitWipe" type="range" min="0" max="100" value="50" aria-label="Proporción visible del estilo actual" hidden>
    </div>
    <section class="fit-panel">
     <header><span class="fit-kind"></span><button type="button" id="fitClose" aria-label="Cerrar probador" autofocus>×</button></header>
     <h2 id="fitTitle"></h2><p id="fitDescription"></p>
     <label class="fit-artist">Personaje<select id="fitArtist"></select></label>
     <div class="fit-views" role="group" aria-label="Encuadre">
      <button type="button" data-view="all">Cuerpo</button>
      <button type="button" data-view="face">Rostro</button>
      <button type="button" data-view="cloth">Ropa</button>
     </div>
     <button type="button" id="fitCompare" aria-pressed="false">Comparar con mi estilo</button>
     <p id="fitStatus" role="status"></p>
     <button type="button" id="fitAction"></button>
    </section>
   </div>`;
  const find=s=>dialog.querySelector(s);
  const artistSelect=find('#fitArtist'),actionButton=find('#fitAction'),compare=find('#fitCompare'),wipe=find('#fitWipe');
  const before=find('#fitBefore'),after=find('#fitAfter');
  const views=Array.from(dialog.querySelectorAll('[data-view]'));
  const compareOnly=[before,wipe,find('.fit-line'),find('.fit-old'),find('.fit-new')];
  find('.fit-kind').textContent=labels[item.slot]+' · Probador';
  find('#fitTitle').textContent=item.name;
  find('#fitDescription').textContent=item.desc||'';
  actionButton.textContent=label;
  actionButton.disabled=blocked;
  for(const id of (inventory||item.character)?[artist]:artists)artistSelect.add(new Option(names[id],id));
  artistSelect.value=artist;
  artistSelect.disabled=artistSelect.length<2;
  const draw=(host,look)=>{
   // Separate static portraits ensure the comparison stays pixel-aligned even mid-pose.
   const target=d.createElement('div');
   target.className='fit-portrait';
   target.setAttribute('aria-hidden','true');
   host.replaceChildren(target);
   paint(target,artist,'idle',true,look);
  };
  const refresh=()=>{
   artist=artistSelect.value;
   const actual=current(artist);
   draw(after,trial(item,artist));
   if(!before.hidden)draw(before,actual);
   const conflict=replacesSuit(actual,item);
   find('#fitStatus').textContent=conflict?'Pink Tide tiene el rostro fijo. Esta prueba usa la ropa original.':reason;
   if(inventory&&!blocked)actionButton.textContent=conflict?'Quitar pijama y equipar':label;
  };
  function view(mode){
   dialog.dataset.view=mode;
   for(const btn of views)btn.setAttribute('aria-pressed',String(btn.dataset.view===mode));
  }
  for(const btn of views)btn.onclick=()=>view(btn.dataset.view);
  artistSelect.onchange=refresh;
  wipe.oninput=()=>{
   dialog.style.setProperty('--cut',wipe.value+'%');
   wipe.setAttribute('aria-valuetext',wipe.value+' % actual, '+(100-Number(wipe.value))+' % prueba');
  };
  compare.onclick=()=>{
   const enabled=before.hidden;
   compare.setAttribute('aria-pressed',String(enabled));
   dialog.dataset.comparing=String(enabled);
   compare.textContent=enabled?'Ver solo la prueba':'Comparar con mi estilo';
   for(const el of compareOnly)el.hidden=!enabled;
   if(enabled){
    draw(before,current(artist));
    wipe.value=50;wipe.oninput();wipe.focus({preventScroll:true});
   }else before.replaceChildren();
  };
  const opener=d.activeElement;
  dialog.onclose=()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true})};
  find('#fitClose').onclick=()=>dialog.close();
  actionButton.onclick=()=>{
   if(actionButton.disabled||!dialog.open)return;
   actionButton.disabled=true;
   dialog.close();
   action();
  };
  d.body.append(dialog);
  dialog.showModal();
  view(faceSlot(item)?'face':item.slot==='cloth'?'cloth':'all');
  refresh();
 }
 const api={labels,normalize,compose,replacesSuit,open};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RPBAtelier=api;
})(globalThis);
