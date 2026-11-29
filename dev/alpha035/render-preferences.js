/* Device-specific opt-in renderer settings; diagnostic query flags take precedence. */
(function(root,factory){const api=factory(root);if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBRenderPreferences=api;})(typeof globalThis!=="undefined"?globalThis:this,root=>{
"use strict";
const keys=["pcPixiNotes","pcPixiCharacters","mobilePixiNotes","mobilePixiCharacters"];
let current={notes:false,characters:false};
function normalize(settings){return Object.fromEntries(keys.map(k=>[k,settings?.[k]===true]))}
function resolve(settings,device,query=""){const s=normalize(settings),p=device==="mobile"?"mobile":"pc",q=new URLSearchParams(query);function pick(key,value){const v=q.get(key);return v==="1"?true:v==="0"?false:value}return {notes:pick("rpb-pixi",s[p+"PixiNotes"]),characters:pick("rpb-pixi-characters",s[p+"PixiCharacters"])}}
function apply(settings,device){current=resolve(settings,device,root.location?.search||"");return {...current}}
return {keys,normalize,resolve,apply,enabled:kind=>current[kind]===true};
});
