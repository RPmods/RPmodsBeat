/* The active cast is shared by the lobby and Arena. Legacy accounts are safe to load. */
(()=>{
"use strict";
// Keep the fifth slot key stable for saved looks, purchases and Arena peers.
const names=Object.freeze({ruby:"WizzSv",neko:"Keeylongas",guizz:"GizzMurdock",zomby:"Zombyexx",meli:"Ladyfuyu"});
const ids=Object.freeze(Object.keys(names));
const active=id=>Object.hasOwn(names,id)?id:"ruby";
function migrate(profile){
 profile.char=active(profile.char);
}
function equippedLook(char,look){
 if(!ids.includes(char))return {};

 const equipped={};
 for(const slot of ["cloth","hair","eyes","accessory"]){
  const value=look?.[slot];
  if(typeof value==="string"&&value!=="original"&&/^[a-z0-9-]{1,32}$/.test(value))equipped[slot]=value;
 }
 return equipped;
}
window.RPBArtists=Object.freeze({names,ids,active,equippedLook,migrate,isStored:id=>ids.includes(id)});
})();
