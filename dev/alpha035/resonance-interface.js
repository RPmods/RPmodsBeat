/* Device-specific menu effects, independent of gameplay preferences. */
(()=>{"use strict";
const key="rpb.resonance.menu-fx.v1",root=document.documentElement,box=document.getElementById("rpbMenuFx");
if(!box)return;
let prefs={};try{prefs=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
const device=()=>root.dataset.device==="mobile"?"mobile":"pc";
function apply(){const d=device(),on=typeof prefs[d]==="boolean"?prefs[d]:d==="pc";box.checked=on;root.dataset.rpbMenuFx=on?"on":"off"}
box.addEventListener("change",()=>{prefs[device()]=box.checked;try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}apply()});
new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:["data-device"]});apply();
const bar=document.getElementById('bootProgress'),percent=document.getElementById('rpbBootPercent');if(bar&&percent){const update=()=>{percent.textContent=Math.round(bar.value)+'%'};new MutationObserver(update).observe(bar,{attributes:true,attributeFilter:['value']});update();}
})();