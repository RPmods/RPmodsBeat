/* Automatic renderer selection. Production avatars retain rigid sprites. */
(function(root,factory){const api=factory(root);if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBRenderPreferences=api;})(typeof globalThis!=="undefined"?globalThis:this,root=>{
"use strict";
const keys=["pcPixiNotes","pcPixiCharacters","mobilePixiNotes","mobilePixiCharacters"];
let current={notes:false,characters:false},bundle,capability,notesState="idle";
function normalize(){return {}}
function migrate(settings){for(const key of keys)delete settings[key];return settings}
function probe(){
 if(capability!==undefined)return capability;
 capability=false;
 if(root.location?.protocol==="file:"||!root.document?.createElement)return capability;
 let gl;
 try{
  const canvas=root.document.createElement("canvas");
  gl=canvas.getContext("webgl2",{alpha:true,antialias:false})||canvas.getContext("webgl",{alpha:true,antialias:false});
  capability=!!gl&&!gl.isContextLost();
 }catch{}
 finally{try{gl?.getExtension("WEBGL_lose_context")?.loseContext()}catch{}}
 return capability;
}
// Query overrides are reserved for diagnostics; saved switches no longer choose the backend.
function resolve(_settings,_device,query="",supported=probe()){
 const q=new URLSearchParams(query),pick=key=>supported&&q.get(key)!=="0";
 return {notes:pick("rpb-pixi"),characters:pick("rpb-pixi-characters")};
}
function refreshStatus(){
 const label=!current.notes?"Compatibilidad":notesState==="ready"?"GPU · WebGL":notesState==="fallback"?"Compatibilidad":notesState==="loading"?"Preparando aceleración…":"GPU disponible · se activa en partida";
 root.document?.querySelectorAll("[data-rpb-auto-notes]").forEach(el=>{el.textContent=label});
}
function reportNotes(state){notesState=state;refreshStatus()}
function apply(settings,device){current=resolve(settings,device,root.location?.search||"");refreshStatus();return {...current}}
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
return {keys,normalize,migrate,resolve,apply,probe,reportNotes,loadPixi,enabled:kind=>current[kind]===true,status:()=>({notes:current.notes?notesState:"compatibility",characters:"rigid-sprites",webgl:probe()})};
});
