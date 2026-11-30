/* Device-specific renderer settings and the shared local PixiJS bundle. */
(function(root,factory){const api=factory(root);if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBRenderPreferences=api;})(typeof globalThis!=="undefined"?globalThis:this,root=>{
"use strict";
const keys=["pcPixiNotes","pcPixiCharacters","mobilePixiNotes","mobilePixiCharacters"];
let current={notes:false,characters:false},bundle;
function normalize(settings){return Object.fromEntries(keys.map(k=>[k,Object.hasOwn(settings||{},k)?settings[k]===true:k.startsWith("pc")]))}
function resolve(settings,device,query=""){const s=normalize(settings),p=device==="mobile"?"mobile":"pc",q=new URLSearchParams(query);function pick(key,value){const v=q.get(key);return v==="1"?true:v==="0"?false:value}return {notes:pick("rpb-pixi",s[p+"PixiNotes"]),characters:pick("rpb-pixi-characters",s[p+"PixiCharacters"])}}
function apply(settings,device){current=resolve(settings,device,root.location?.search||"");return {...current}}
function loadPixi(){
 if(root.PIXI)return Promise.resolve(root.PIXI);
 if(bundle)return bundle;
 bundle=new Promise((resolve,reject)=>{
  const script=root.document.createElement("script");
  script.src="dev/alpha035/vendor/pixi/pixi-8.19.0.min.js";
  function fail(){clearTimeout(timer);script.remove();reject(Error("PixiJS no disponible"))}
  const timer=setTimeout(fail,4500);
  script.onload=()=>{clearTimeout(timer);root.PIXI?resolve(root.PIXI):fail()};
  script.onerror=fail;
  root.document.head.append(script);
 });
 return bundle;
}
return {keys,normalize,resolve,apply,loadPixi,enabled:kind=>current[kind]===true};
});
