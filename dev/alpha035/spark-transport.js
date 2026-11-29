/* Emulator-only Spark transport: direct RTDB REST streaming, no callable functions. */
(()=>{"use strict";
const local=location.protocol==="http:"&&["localhost","127.0.0.1"].includes(location.hostname)&&new URLSearchParams(location.search).get("rpb-emulator")==="1";
const TS={".sv":"timestamp"},ns="demo-rpb-alpha035-default-rtdb";
function endpoint(port,path){return "http://"+location.hostname+":"+port+path;}
function create(){
 if(!local)throw Error("Solo emulador local");
 let token=null,uid=null,stream=null,code=null,data=null,offset=0,base=performance.now(),wall=Date.now(),clockReady=false;
 const listeners=new Set();let online=false,writes=0;
 function now(){return wall+performance.now()-base+offset;}
 function calibrate(at,t0,t1){if(!Number.isFinite(at))return;const estimate=at-(wall+(t0+t1)/2-base);offset=clockReady?offset+Math.max(-75,Math.min(75,estimate-offset)):estimate;clockReady=true;}
 function url(path,root="rpbSparkV1"){if(!token)throw Error("Sesión requerida");return endpoint(9000,"/"+root+"/"+path+".json?ns="+ns+"&auth="+encodeURIComponent(token));}
 async function request(path,method="GET",value,root="rpbSparkV1",options={}){
  const t0=performance.now(),res=await fetch(url(path,root),{method,headers:{...(method==="GET"?{}:{"Content-Type":"application/json"}),...(options.versioned?{"X-Firebase-ETag":"true"}:{}),...(options.etag?{"If-Match":options.etag}:{})},...(method==="GET"?{}:{body:JSON.stringify(value)}),signal:AbortSignal.timeout(10000)});
  const payload=await res.json();if(!res.ok){const e=Error("Firebase rechazó la operación ("+res.status+")");e.status=res.status;throw e;}
  if(method!=="GET"){writes++;if(payload&&typeof payload==="object")calibrate(payload.at??payload.createdAt,t0,performance.now());}
  if(options.versioned){const etag=res.headers.get("etag");if(!etag)throw Error("No se pudo confirmar la versión de la sala.");return {value:payload,etag};}
  return payload;
 }
 function emit(){for(const cb of listeners)cb(data,online);}
 function apply(path,value){const keys=path.split("/").filter(Boolean);if(!keys.length){data=value;return;}if(!data)data={};let target=data;for(const key of keys.slice(0,-1)){if(!target[key]||typeof target[key]!=="object")target[key]={};target=target[key];}const key=keys.at(-1);if(value===null)delete target[key];else target[key]=value;}
 function watch(id){
  stop();code=id;data=null;stream=new EventSource(url(id));
  const current=stream;const receive=(e,patch)=>{if(stream!==current)return;try{const p=JSON.parse(e.data);if(patch){for(const [key,value] of Object.entries(p.data||{}))apply(p.path+"/"+key,value);}else apply(p.path,p.data);online=true;emit();}catch{online=false;emit();}};
  current.addEventListener("put",e=>receive(e,false));current.addEventListener("patch",e=>receive(e,true));
  current.addEventListener("cancel",()=>{if(stream===current){online=false;current.close();emit();}});
  current.addEventListener("auth_revoked",()=>{if(stream===current){online=false;current.close();emit();}});
  current.onerror=()=>{if(stream===current){online=false;emit();}};
 }
 function stop(){stream?.close();stream=null;code=null;data=null;online=false;}
 async function provision(meta){const bytes=crypto.getRandomValues(new Uint8Array(6)),id=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();await request(id+"/meta","PUT",{...meta,host:uid,createdAt:TS});try{await request(id+"/slots/0","PUT",{uid,ready:false,at:TS});}catch(e){try{await request(id,"DELETE",null);}catch{}throw e;}return id;}
 async function join(id){if(!/^[A-F0-9]{12}$/.test(id))throw Error("Código inválido");const room=await request(id);if(!room?.meta)throw Error("Sala inexistente");if(room.meta.createdAt+1800000<=now())throw Error("La sala caducó");const own=Object.entries(room.slots||{}).find(([,s])=>s?.uid===uid);if(own){if(!room.start){try{await request(id+"/slots/"+own[0],"PUT",{uid,ready:false,at:TS});}catch(e){const updated=await request(id);if(!updated?.start||updated.slots?.[own[0]]?.uid!==uid)throw e;}}watch(id);return {id,slot:Number(own[0])};}if(room.start)throw Error("La partida ya comenzó");for(let i=1;i<room.meta.size*2;i++){if(room.slots?.[i])continue;try{const key=id+"/slots/"+i,version=await request(key,"GET",undefined,"rpbSparkV1",{versioned:true});if(version.value!==null)continue;await request(key,"PUT",{uid,ready:false,at:TS},"rpbSparkV1",{etag:version.etag});watch(id);return {id,slot:i};}catch(e){if(![401,403,412].includes(e.status))throw e;}}const updated=await request(id);const claimed=Object.entries(updated?.slots||{}).find(([,s])=>s?.uid===uid);if(claimed){watch(id);return {id,slot:Number(claimed[0])};}throw Error("Sala llena o acceso no autorizado");}
 return {get uid(){return uid;},get connected(){return online;},get writes(){return writes;},get data(){return data;},now,request,watch,stop,
 subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
 async signIn(email,password){const res=await fetch(endpoint(9099,"/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password,returnSecureToken:true}),signal:AbortSignal.timeout(10000)}),p=await res.json();if(!res.ok||!p.idToken||!p.localId)throw Error("No se pudo iniciar sesión");token=p.idToken;uid=p.localId;},
 async create(meta){const id=await provision(meta);watch(id);return {id,slot:0};},
 async join(id){return join(id);},
 async match(meta){
  const bucket=meta.size+"_"+meta.song+"_"+meta.difficulty,root="rpbSparkQueueV1";
  if(!/^[1-5]_(aiscream|nakano)_(easy|normal|hard)$/.test(bucket))throw Error("Formato inválido");
  for(let attempt=0;attempt<8;attempt++){
   const version=await request(bucket,"GET",undefined,root,{versioned:true}),existing=version.value;
   if(typeof existing==="string"&&/^[A-F0-9]{12}$/.test(existing)){
    const r=await request(existing);
    if(r?.meta&&!r.start&&r.meta.createdAt+120000>now()&&Object.values(r.slots||{}).filter(Boolean).length<r.meta.size*2){
     try{return await join(existing);}catch(e){if(e.status&&![401,403].includes(e.status))throw e;}
    }
   }
   const id=await provision(meta);
   try{await request(bucket,"PUT",id,root,{etag:version.etag});watch(id);return {id,slot:0};}
   catch(e){
    // An uncertain response may have committed; check the pointer before deleting our room.
    const winner=await request(bucket,"GET",undefined,root);
    if(winner===id){watch(id);return {id,slot:0};}
    if(![401,403,412].includes(e.status))throw e;
    await request(id,"DELETE",null);
    await new Promise(resolve=>setTimeout(resolve,35+attempt*25));
   }
  }
  throw Error("La búsqueda cambió mientras entrabas. Vuelve a intentarlo.");
 },
 async ready(slot){return request(code+"/slots/"+slot,"PUT",{uid,ready:true,at:TS});},
 async start(){return request(code+"/start","PUT",TS);},
 async send(slot,snapshot){return request(code+"/scores/"+slot,"PUT",{...snapshot,at:TS});},
 async leave(slot){if(code&&!data?.start){if(data?.meta?.host===uid)await request(code,"DELETE",null);else await request(code+"/slots/"+slot,"DELETE",null);}stop();},
 signOut(){stop();token=null;uid=null;clockReady=false;offset=0;}
 };
}
window.RPBSparkTransport={create};
})();
