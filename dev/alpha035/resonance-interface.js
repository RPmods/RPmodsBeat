/* Device-specific menu effects, independent of gameplay preferences. */
(()=>{"use strict";
const key="rpb.resonance.menu-fx.v1",root=document.documentElement,box=document.getElementById("rpbMenuFx");
if(!box)return;
let prefs={};try{prefs=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
const device=()=>root.dataset.device==="mobile"?"mobile":"pc";
function apply(){const d=device(),on=typeof prefs[d]==="boolean"?prefs[d]:d==="pc";box.checked=on;root.dataset.rpbMenuFx=on?"on":"off"}
box.addEventListener("change",()=>{prefs[device()]=box.checked;try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}apply()});
new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:["data-device"]});apply();
for(const [progressId,outputId] of [['bootProgress','rpbBootPercent'],['songProgressLoad','rpbSongLoadPercent']]){
 const bar=document.getElementById(progressId),percent=document.getElementById(outputId);
 if(!bar||!percent)continue;
 const meter=bar.closest('.rpb-load-meter');
 const update=()=>{
  const value=Math.min(100,Math.round(bar.value));
  percent.textContent=value+'%';
  meter?.style.setProperty('--rpb-load-value',bar.value/100);
  meter?.toggleAttribute('data-complete',value===100);
 };
 new MutationObserver(update).observe(bar,{attributes:true,attributeFilter:['value']});
 update();
}
})();
/* Keep the secondary navigation state in sync with the existing game router. */
(()=>{
"use strict";
const menu=document.getElementById("rpbMobileMenu"),more=document.getElementById("rpbMobileMore"),dock=document.querySelector(".rpb-mobile-nav"),crumb=document.getElementById("crumb");
// A narrow desktop window keeps the keyboard client. Remove the touch UI
// once, before attaching any mobile navigation observers.
if(document.documentElement.dataset.device==='pc'){
 // Graphics settings can change independently of the installed controls.
 document.documentElement.dataset.desktopControls='yes';
 dock?.remove();
 menu?.remove();
 document.querySelector('#game .touchkeys')?.remove();
 const touch=document.getElementById('touchMode');
 if(touch){
  touch.value='off';
  touch.disabled=true;
  const field=touch.closest('label');
  if(field){field.hidden=true;field.style.setProperty('display','none','important');}
 }
 return;
}
if(!menu||!more||!dock||!crumb)return;
const mainTabs=Array.from(dock.querySelectorAll("[data-page]")),secondary=Array.from(menu.querySelectorAll("[data-page]"));
function sync(){
 const current=document.querySelector("#shell .page.active")?.id;
 for(const button of [...mainTabs,...secondary]){
  if(button.dataset.page===current)button.setAttribute("aria-current","page");
  else button.removeAttribute("aria-current");
 }
 more.classList.toggle("active",secondary.some(button=>button.dataset.page===current));
 more.setAttribute("aria-expanded",String(menu.open));
 for(const button of menu.querySelectorAll("[data-rpb-open]")){
  const target=document.getElementById(button.dataset.rpbOpen);
  button.disabled=!target||target.disabled;
 }
}
new MutationObserver(sync).observe(crumb,{childList:true,characterData:true,subtree:true});
new MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:["open"]});
for(const button of menu.querySelectorAll("[data-rpb-open]")){
 const target=document.getElementById(button.dataset.rpbOpen);
 if(target)new MutationObserver(sync).observe(target,{attributes:true,attributeFilter:["disabled"]});
}
let outsideDown=false;
function outside(e){const r=menu.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
menu.addEventListener("pointerdown",e=>{outsideDown=e.target===menu&&outside(e)});
menu.addEventListener("click",e=>{if(outsideDown&&e.target===menu&&outside(e)&&menu.open)menu.close();outsideDown=false});
menu.addEventListener("pointercancel",()=>{outsideDown=false});
menu.addEventListener("close",sync);
const compact=matchMedia("(max-width:999px),(max-width:1200px) and (pointer:coarse) and (orientation:landscape)");
const onLayout=()=>{if(!compact.matches&&menu.open)menu.close()};
if(compact.addEventListener)compact.addEventListener("change",onLayout);else compact.addListener(onLayout);
sync();
})();
