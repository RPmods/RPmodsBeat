/* RPmods Beat Engine Evolution — keyboard binding editor shared by lobby and tutorial. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RPBKeybindUI=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const directions=['left','up','down','right'],names={left:'Izquierda',up:'Arriba',down:'Abajo',right:'Derecha'},icons={left:'←',up:'↑',down:'↓',right:'→'};
const presets={classic:{left:'ArrowLeft',up:'ArrowUp',down:'ArrowDown',right:'ArrowRight'},advanced:{left:'a',up:'w',down:'s',right:'d'}};
const empty=()=>Object.fromEntries(directions.map(d=>[d,'']));
const normalize=k=>typeof k==='string'?(k.length===1?k.toLowerCase():k):'';
const legal=k=>/^(Arrow(Left|Right|Up|Down)|[a-z0-9])$/.test(normalize(k));
const label=k=>({ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓'})[k]||(k?String(k).toUpperCase():'SIN ASIGNAR');
const valid=b=>{const a=directions.map(d=>normalize(b?.[d]));return a.every(legal)&&new Set(a).size===4;};
function mount(host,opts={}){
 if(!host||!host.ownerDocument)throw Error('Contenedor de teclas no disponible');
 const doc=host.ownerDocument;
 let mode=['classic','advanced','custom'].includes(opts.mode)?opts.mode:'classic',bindings={...empty(),...(opts.bindings||presets.classic)},waiting=null,disposed=false;
 const grid=doc.createElement('div'),status=doc.createElement('p');
 grid.className='rpb-keybind-rows';status.className='rpb-keybind-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');host.replaceChildren(grid,status);
 const say=(message,notify=true)=>{status.textContent=message;if(notify)opts.onChange?.({mode,bindings:{...bindings},complete:valid(bindings),message});};
 function draw(){
  if(disposed)return;grid.replaceChildren();host.dataset.rpbKeybindMode=mode;host.dataset.rpbKeybindComplete=String(valid(bindings));
  for(const d of directions){
   const button=doc.createElement('button');button.type='button';button.className='rpb-keybind-row';button.dataset.dir=d;button.dataset.empty=bindings[d]?'no':'yes';button.dataset.listening=waiting===d?'yes':'no';button.disabled=mode!=='custom';
   const icon=doc.createElement('span'),name=doc.createElement('span'),kbd=doc.createElement('kbd');
   icon.className='rpb-keybind-direction';name.className='rpb-keybind-title';icon.textContent=icons[d];name.textContent=names[d];kbd.textContent=waiting===d?'PULSA UNA TECLA…':label(bindings[d]);button.append(icon,name,kbd);
   button.setAttribute('aria-label',names[d]+': '+(waiting===d?'esperando tecla':label(bindings[d])));
   button.onclick=()=>{waiting=d;draw();say('Presiona la tecla de '+names[d]+'. Escape cancela.',false);grid.querySelector('[data-dir="'+d+'"]')?.focus();};
   grid.append(button);
  }
 }
 function keydown(e){
  if(disposed||!waiting)return;e.preventDefault();e.stopImmediatePropagation();
  const key=normalize(e.key);
  if(key==='Escape'){waiting=null;draw();say('Asignación cancelada.',false);return;}
  if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||!legal(key)){say('Usa una letra, número o flecha sin modificadores. Espacio está reservado.',false);return;}
  const duplicate=directions.find(d=>d!==waiting&&bindings[d]===key);
  if(duplicate){say(label(key)+' ya está asignada a '+names[duplicate]+'.',false);return;}
  const current=waiting;bindings[current]=key;waiting=null;draw();say(valid(bindings)?'¡Controles completos! Guarda para aplicarlos.':names[current]+' asignado. Completa los restantes.');
 }
 doc.defaultView?.addEventListener('keydown',keydown,true);draw();
 return {setMode(next,clear=true){if(!['classic','advanced','custom'].includes(next))return;mode=next;waiting=null;bindings=next==='custom'?(clear?empty():bindings):{...presets[next]};draw();say(next==='custom'?'Todas las asignaciones están vacías. Pulsa cada casilla y su tecla.':'Preset seleccionado. Guarda los ajustes.');},snapshot(){return{mode,bindings:{...bindings},complete:valid(bindings)};},destroy(){disposed=true;waiting=null;doc.defaultView?.removeEventListener('keydown',keydown,true);},cancel(){waiting=null;draw();}};
}
return{directions,presets,empty,normalize,legal,label,valid,mount};
});
