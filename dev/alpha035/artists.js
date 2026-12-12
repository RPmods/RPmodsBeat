/* The active cast is shared by the lobby and Arena. Legacy accounts are safe to load. */
(()=>{
"use strict";
const names=Object.freeze({ruby:"WizzSv",neko:"Keeylongas",guizz:"GizzMurdock",zomby:"Zombyexx"});
const ids=Object.freeze(Object.keys(names));
const retired="meli";
const retiredItems=new Set(["winter-cloth-"+retired,"winter-set-"+retired,"set-encore-"+retired]);
const active=id=>Object.hasOwn(names,id)?id:"ruby";
function migrate(profile){
 profile.char=active(profile.char);
 if(profile.looks&&typeof profile.looks==="object"&&Object.hasOwn(profile.looks,retired)){
  const {[retired]:removed,...looks}=profile.looks;
  profile.looks=looks;
 }
 if(Array.isArray(profile.owned))profile.owned=profile.owned.filter(id=>!retiredItems.has(id));
 if(Array.isArray(profile.gachaHistory))profile.gachaHistory=profile.gachaHistory.filter(item=>!retiredItems.has(item?.id));
}
function equippedLook(char,look){
 if(!ids.includes(char))return {};
 if(look?.cloth==="winter-"+char)return {cloth:look.cloth};
 const equipped={};
 for(const slot of ["cloth","hair","eyes","accessory"]){
  const value=look?.[slot];
  if(typeof value==="string"&&value!=="original"&&/^[a-z0-9-]{1,32}$/.test(value))equipped[slot]=value;
 }
 return equipped;
}
window.RPBArtists=Object.freeze({names,ids,active,equippedLook,migrate,isStored:id=>ids.includes(id)||id===retired});
})();
