/* Presentation only: actual reward is already committed. Never draws or writes wallet. */
(function(root,factory){const api=factory(root);if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBSummon=api})(typeof globalThis!=="undefined"?globalThis:this,root=>{
"use strict";
const labels={rare:"RARO",epic:"ÉPICO",legendary:"LEGENDARIO",exotic:"EXÓTICO"},durations={rare:2400,epic:3100,legendary:3900,exotic:4700};
function plan(rarity,reduced=false){if(!Object.hasOwn(labels,rarity))throw Error("Rareza inválida");return {rarity,label:labels[rarity],duration:reduced?180:durations[rarity],reduced:!!reduced}}
let scene=null,skip=null,origin=null,focus=null;
function end(){if(!scene)return;try{if(scene.open)scene.close();if(skip&&origin)origin.append(skip);scene.remove();focus?.focus({preventScroll:true})}finally{scene=skip=origin=focus=null}}
function begin({rarity,count,skip:button,onSkip}){if(!root.document||!button)return 1800;end();const d=root.document,p=plan(rarity,root.matchMedia?.("(prefers-reduced-motion: reduce)").matches||false);
try{scene=d.createElement("dialog");scene.className="rpb-resonance";scene.dataset.rarity=p.rarity;scene.setAttribute("aria-label","Cinemática de invocación");scene.style.setProperty("--summon-duration",p.duration+"ms");
scene.innerHTML='<div class="rpb-resonance-field" aria-hidden="true"><div class="rpb-orbit orbit-a"></div><div class="rpb-orbit orbit-b"></div><div class="rpb-orbit orbit-c"></div><div class="rpb-wave"></div><div class="rpb-portal"></div><img class="rpb-resonance-crystal" src="dev/alpha035/assets/beat-crystal.png" alt=""><div class="rpb-resonance-flare"></div></div><div class="rpb-resonance-title"><span>RPB / RESONANCE SUMMON</span><h2>Sincronizando frecuencia</h2><p></p></div><div class="rpb-resonance-bottom"><span class="rpb-reveal-rarity"></span><div class="rpb-resonance-timeline"><i></i></div></div>';
scene.querySelector("p").textContent=count===10?"10 recompensas":"1 recompensa";scene.querySelector(".rpb-reveal-rarity").textContent=p.label;skip=button;origin=button.parentNode;focus=d.activeElement;scene.append(button);d.body.append(scene);scene.addEventListener("cancel",e=>{e.preventDefault();onSkip()});scene.showModal();button.focus();return p.duration
}catch(e){end();return 1800}}
function pity(p,b){const d=root.document,panel=d?.getElementById("rpbPityPanel");if(!panel)return;panel.hidden=false;d.getElementById("rpbPityNumber").textContent=p.exotic+" / 60";d.getElementById("rpbPityMeter").value=p.exotic;panel.dataset.guaranteed=String(b.group==="limited"&&p.guaranteed)}
return {plan,begin,end,pity};
});
