/* Resolve only the local emulator or a deliberately configured isolated HTTPS staging site. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.RPBSparkEnvironment=api;})(typeof globalThis!=="undefined"?globalThis:this,()=>{
"use strict";
function target(p){
 if(!p?.secureAccounts)return p?.projectId==="rpmodsbeat"&&p.databaseURL==="https://rpmodsbeat-default-rtdb.firebaseio.com";
 const id=p.projectId;
 if(typeof id!=="string"||!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id))return false;
 const prefix="https://"+id+"-default-rtdb";
 return p.databaseURL===prefix+".firebaseio.com"||typeof p.databaseURL==="string"&&p.databaseURL.startsWith(prefix)&&/^\.[a-z0-9-]+\.firebasedatabase\.app$/.test(p.databaseURL.slice(prefix.length));
}
function resolve(loc,config,production){
 const q=new URLSearchParams(loc.search);
 if(loc.protocol==="http:"&&["localhost","127.0.0.1"].includes(loc.hostname)&&q.get("rpb-emulator")==="1")return Object.freeze({kind:"emulator",database:"http://"+loc.hostname+":9000",namespace:"demo-rpb-alpha035-default-rtdb",auth:"http://"+loc.hostname+":9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key"});
 // Production is a distinct, explicitly selected route; never treat it as staging.
 if(q.get("rpb-online")==="1"){
  if(loc.protocol!=="https:"||loc.origin!=="https://rpmods.github.io"||loc.pathname!=="/RPmodsBeat/dev/alpha035/spark-lab.html"||q.has("rpb-staging")||q.has("rpb-emulator")||!production||!target(production)||typeof production.apiKey!=="string"||!production.apiKey.trim())return null;
  return Object.freeze({kind:"production",protectedProject:production.secureAccounts?production.projectId:null,database:production.databaseURL,namespace:null,auth:"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+encodeURIComponent(production.apiKey)});
 }
 if(loc.protocol!=="https:"||q.get("rpb-staging")!=="1"||!config||config.allowedOrigin!==loc.origin)return null;
 const {projectId,apiKey,databaseURL}=config;
 if(typeof projectId!=="string"||!/^rpb-alpha035-test-[a-z0-9]{3,12}$/.test(projectId)||typeof apiKey!=="string"||!apiKey.trim())return null;
 try{
  const db=new URL(databaseURL),prefix=projectId+"-default-rtdb";
  if(db.protocol!=="https:"||db.username||db.password||db.port||db.pathname!=="/"||db.search||db.hash)return null;
  if(db.hostname!==prefix+".firebaseio.com"&&!db.hostname.match(new RegExp("^"+prefix+"(?:\\.[a-z0-9-]+)?\\.firebasedatabase\\.app$")))return null;
  return Object.freeze({kind:"staging",database:db.origin,namespace:null,auth:"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+encodeURIComponent(apiKey)});
 }catch{return null;}
}
function resolveAccount(loc,production){
 if(loc.protocol!=="https:"||loc.origin!=="https://rpmods.github.io"||!/^\/RPmodsBeat\/(?:index\.html|alpha035\.html)?$/.test(loc.pathname)||new URLSearchParams(loc.search).has("rpb-gameplay-frame"))return null;
 return resolve(new URL("/RPmodsBeat/dev/alpha035/spark-lab.html?rpb-online=1",loc.origin),null,production);
}
return {resolve,resolveAccount};
});
