/* Emulator-only Spark transport: direct RTDB REST streaming, no callable functions. */
(()=>{"use strict";
const environment=window.RPBSparkEnvironment?.resolve(location,window.RPB_SPARK_STAGING,window.CB_FIREBASE)||window.RPBSparkEnvironment?.resolveAccount(location,window.RPB_ACCOUNT_FIREBASE);
const TS={".sv":"timestamp"};
function rankPath(song,diff,hash){if(!/^[a-z0-9-]{1,60}$/.test(song)||!["easy","normal","hard"].includes(diff)||!/^[a-f0-9]{1,8}$/.test(hash))throw Error("Clasificación inválida");return [song,diff,hash].join("/");}
function create({allowGuest=false,duelGuest=false}={}){
 if(!environment)throw Error("Entorno de pruebas no autorizado");
 let token=null,uid=null,stream=null,code=null,data=null,offset=0,base=performance.now(),wall=Date.now(),clockReady=false,refreshToken=null,expiresAt=0,refreshing=null,authEpoch=0,accessState='signed-out',email="";
 let trioCatalog=false,expertCatalog=false;
 const listeners=new Set();let online=false,writes=0;
 const sessionKey="rpb.resonance.auth.session.v1",guestKey=duelGuest?"rpb.synth.guest.v1":"rpb.resonance.guest.session.v1";let guest=false;
 function storedSession(){try{const account=JSON.parse(localStorage.getItem(sessionKey)||sessionStorage.getItem(sessionKey)||"null");return account|| (allowGuest?JSON.parse(sessionStorage.getItem(guestKey)||"null"):null);}catch{return null;}}
 const project=environment.protectedProject||null;
 function persist(){if(environment.kind!=="production"||!uid||!refreshToken)return;if(guest){try{sessionStorage.setItem(guestKey,JSON.stringify({uid,refreshToken,email:"",guest:true,project}));}catch{}return;}try{localStorage.setItem(sessionKey,JSON.stringify({uid,refreshToken,email,project}));sessionStorage.removeItem(sessionKey);if(allowGuest)sessionStorage.removeItem(guestKey);}catch{try{sessionStorage.setItem(sessionKey,JSON.stringify({uid,refreshToken,email,project}));}catch{}}}
 function eraseSession(){if(environment.kind==="production"){if(guest){try{sessionStorage.removeItem(guestKey);}catch{}return;}try{localStorage.removeItem(sessionKey);}catch{}try{sessionStorage.removeItem(sessionKey);}catch{}}}
 async function restore(){
  if(environment.kind!=="production"||uid)return false;
  const saved=storedSession();
  if(!saved||(saved.project??null)!==project||typeof saved.uid!=="string"||typeof saved.refreshToken!=="string")return false;
  guest=allowGuest&&saved.guest===true;uid=saved.uid;email=typeof saved.email==="string"?saved.email:"";refreshToken=saved.refreshToken;expiresAt=0;authEpoch++;accessState="checking";
  try{await refreshAuth();await checkAccess();return true;}catch(e){if(e.status===400||e.status===401||e.status===403){eraseSession();uid=refreshToken=token=null;accessState="signed-out";return false;}accessState="connection";return true;}
 }
 function adopt(p,address,isGuest=false){guest=isGuest;email=String(p.email||address||"");if(!p.idToken||!p.localId)throw Error("No se pudo establecer la sesión.");authEpoch++;token=p.idToken;uid=p.localId;refreshToken=p.refreshToken||null;expiresAt=Date.now()+Number(p.expiresIn||3600)*1000;accessState="checking";persist();}
 async function authCall(action,payload){
  const endpoint=new URL(environment.auth);endpoint.pathname=endpoint.pathname.replace(/accounts:[^/]+$/,"accounts:"+action);
  const res=await fetch(endpoint.toString(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});
  const p=await res.json();if(!res.ok){const code=String(p?.error?.message||"").split(" : ")[0];const messages={INVALID_LOGIN_CREDENTIALS:"Correo o contraseña incorrectos.",INVALID_PASSWORD:"Correo o contraseña incorrectos.",EMAIL_NOT_FOUND:"Correo o contraseña incorrectos.",INVALID_EMAIL:"Introduce un correo válido.",EMAIL_EXISTS:"Ya existe una cuenta con ese correo. Inicia sesión.",WEAK_PASSWORD:"La contraseña debe tener al menos 6 caracteres.",TOO_MANY_ATTEMPTS_TRY_LATER:"Demasiados intentos. Inténtalo más tarde.",USER_DISABLED:"Esta cuenta está deshabilitada.",OPERATION_NOT_ALLOWED:"Este método de acceso no está habilitado."};const anonymous=action==="signUp"&&!payload.email;const guestMessages={OPERATION_NOT_ALLOWED:"El acceso de invitados está deshabilitado en Firebase (OPERATION_NOT_ALLOWED).",ADMIN_ONLY_OPERATION:"Firebase no permite crear invitados (ADMIN_ONLY_OPERATION). El administrador debe habilitar el proveedor Anónimo y comprobar que el registro de usuarios esté permitido en Authentication.",CONFIGURATION_NOT_FOUND:"Firebase Authentication no está configurado para este proyecto.",API_KEY_SERVICE_BLOCKED:"La configuración de Firebase bloquea el servicio de autenticación.",API_KEY_INVALID:"La configuración de acceso del juego no es válida."};const safeCode=/^[A-Z0-9_]{1,64}$/.test(code)?code:"";const error=Error((anonymous&&guestMessages[code])||messages[code]||("No se pudo completar la solicitud de cuenta."+(safeCode?" ("+safeCode+")":" Inténtalo de nuevo.")));error.status=res.status;error.code=safeCode;throw error;}return p;
 }
 async function checkAccess(){
  accessState="checking";
  trioCatalog=expertCatalog=false;
  const epoch=authEpoch;
  try{await refreshAuth();
   const root="rpbSparkQueueV1",probe=window.RPBExpertRoutes?.catalogProbe;
   const catalog=allowGuest&&environment.kind==="production"&&window.CB_FIREBASE?.expertRoutes!==false&&probe
    ?request(probe,"GET",undefined,root).then(()=>true,()=>false):false;
   const [,supported]=await Promise.all([request("1_aiscream_easy","GET",undefined,root),catalog]);
   const trio=supported&&await request("1_unity_hard_expert036","GET",undefined,root).then(()=>true,()=>false);
   if(epoch===authEpoch){trioCatalog=trio;expertCatalog=supported;accessState="ready";}
  }catch(e){if(epoch===authEpoch)accessState=[401,403].includes(e.status)?"rules":"connection";}
  return accessState;
 }
 function now(){return wall+performance.now()-base+offset;}
 function calibrate(at,t0,t1){if(!Number.isFinite(at))return;const estimate=at-(wall+(t0+t1)/2-base);offset=clockReady?offset+Math.max(-75,Math.min(75,estimate-offset)):estimate;clockReady=true;}
 function url(path,root="rpbSparkV1"){if(!token)throw Error("Sesión requerida");return environment.database+"/"+[root,path].filter(Boolean).join("/")+".json?"+(environment.namespace?"ns="+encodeURIComponent(environment.namespace)+"&":"")+"auth="+encodeURIComponent(token);}
 async function refreshAuth(){
  if(environment.kind==="emulator"||Date.now()+120000<expiresAt)return;
  if(!refreshToken)throw Error("Vuelve a iniciar sesión");
  if(refreshing)return refreshing;
  const epoch=authEpoch,previousRefresh=refreshToken;
  refreshing=(async()=>{const key=new URL(environment.auth).searchParams.get("key");
   const response=await fetch("https://securetoken.googleapis.com/v1/token?key="+encodeURIComponent(key),{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"refresh_token",refresh_token:refreshToken}),signal:AbortSignal.timeout(10000)});
   const p=await response.json();if(!response.ok||!p.id_token||p.user_id!==uid||epoch!==authEpoch){const e=Error("No se pudo renovar la sesión.");e.status=response.status;throw e;}
   if(environment.kind==="production"){let current;try{current=guest?JSON.parse(sessionStorage.getItem(guestKey)||"null"):JSON.parse(localStorage.getItem(sessionKey)||sessionStorage.getItem(sessionKey)||"null");}catch{}if(!current||current.uid!==uid||(current.project??null)!==project){const e=Error("La sesión se cerró en otra pestaña.");e.status=401;throw e;}if(current.refreshToken&&current.refreshToken!==previousRefresh){refreshToken=current.refreshToken;}else refreshToken=p.refresh_token||refreshToken;}else refreshToken=p.refresh_token||refreshToken;token=p.id_token;expiresAt=Date.now()+Number(p.expires_in||3600)*1000;persist();
   if(code)watch(code,true);
  })();try{await refreshing;}finally{refreshing=null;}
 }
 async function request(path,method="GET",value,root="rpbSparkV1",options={}){
  await refreshAuth();
  const endpoint=new URL(url(path,root));for(const [key,value] of Object.entries(options.query||{}))endpoint.searchParams.set(key,String(value));
  const t0=performance.now(),res=await fetch(endpoint.toString(),{method,headers:{...(method==="GET"?{}:{"Content-Type":"application/json"}),...(options.versioned?{"X-Firebase-ETag":"true"}:{}),...(options.etag?{"If-Match":options.etag}:{})},...(method==="GET"?{}:{body:JSON.stringify(value)}),signal:AbortSignal.timeout(10000)});
  const payload=await res.json();if(!res.ok){const e=Error("Firebase rechazó la operación ("+res.status+")");e.status=res.status;
   // A rejected conditional profile write can already include its current state.
   if(res.status===412&&root==="users"&&path===uid&&method==="PUT"&&options.etag&&options.versioned){
    const etag=res.headers.get("etag");
    if(etag&&payload?.profile)e.current={value:payload,etag};
   }
   throw e;
  }
  if(method!=="GET"){writes++;if(payload&&typeof payload==="object")calibrate(payload.at??payload.createdAt,t0,performance.now());}
  if(options.versioned){const etag=res.headers.get("etag");if(!etag)throw Error("No se pudo confirmar la versión de la sala.");return {value:payload,etag};}
  return payload;
 }
 function writeOnClose(path,method,value,root){
  if(!token)return;
  // Use the existing session token synchronously. A refresh can outlive the page.
  void fetch(url(path,root),{method,keepalive:true,...(method==="DELETE"?{}:{body:JSON.stringify(value)})}).catch(()=>{});
 }
 function releaseRoomOnClose(slot,snapshot=data){
  if(!code||!uid||snapshot?.slots?.[slot]?.uid!==uid)return;
  if(snapshot.start)writeOnClose(code+"/departures/"+slot,"PUT",TS);
  else if(snapshot.meta?.host===uid){
   writeOnClose(code,"DELETE",null);
  }else writeOnClose(code+"/slots/"+slot,"DELETE",null);
 }
 function emit(){for(const cb of listeners)cb(data,online);}
 function apply(path,value){const keys=path.split("/").filter(Boolean);if(!keys.length){data=value;return;}if(!data)data={};let target=data;for(const key of keys.slice(0,-1)){if(!target[key]||typeof target[key]!=="object")target[key]={};target=target[key];}const key=keys.at(-1);if(value===null)delete target[key];else target[key]=value;}
 function watch(id,preserve=false){
  const old=preserve?data:null;stop();code=id;data=old;stream=new EventSource(url(id));
  const current=stream;const receive=(e,patch)=>{if(stream!==current)return;try{const p=JSON.parse(e.data);if(patch){for(const [key,value] of Object.entries(p.data||{}))apply(p.path+"/"+key,value);}else apply(p.path,p.data);online=true;emit();}catch{online=false;emit();}};
  current.addEventListener("put",e=>receive(e,false));current.addEventListener("patch",e=>receive(e,true));
  current.addEventListener("cancel",()=>{if(stream===current){online=false;current.close();emit();}});
  current.addEventListener("auth_revoked",()=>{if(stream===current){online=false;current.close();emit();if(environment.kind!=="emulator"){expiresAt=0;refreshAuth().catch(()=>{});}}});
  current.onerror=()=>{if(stream===current){online=false;emit();}};
 }
 function stop(){stream?.close();stream=null;code=null;data=null;online=false;}
 async function publishAppearance(){
  const account=uid;
  if(!account)return;
  const profile=project?await request(account+"/profile","GET",undefined,"users"):(await request(account,"GET",undefined,"users"))?.profile;
  if(uid!==account)throw Error("La sesión cambió.");
  const knownArtist=window.RPBArtists?.isStored(profile?.char)??["ruby","neko","guizz","zomby"].includes(profile?.char);
  if(!profile?.name||profile.name.length>24||!knownArtist)throw Error("Completa tu perfil de RPmods ID.");
  const {name,char}=profile,look=window.RPBArtists?.equippedLook(char,profile.looks?.[char])||{};
  const snapshot={name,char,...(Object.keys(look).length?{look}:{})};
  try{await request(account,"PUT",snapshot,"publicProfiles");}
  catch(e){if(!snapshot.look||![401,403].includes(e.status))throw e;await request(account,"PUT",{name,char},"publicProfiles");}
 }
 async function provision(meta){await publishAppearance().catch(()=>{});const bytes=crypto.getRandomValues(new Uint8Array(6)),id=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();await request(id+"/meta","PUT",{...meta,host:uid,createdAt:TS});try{await request(id+"/slots/0","PUT",{uid,ready:false,at:TS});}catch(e){try{await request(id,"DELETE",null);}catch{}throw e;}return id;}
 async function join(id,preferred=null){if(!/^[A-F0-9]{12}$/.test(id))throw Error("Código inválido");const room=await request(id);if(!room?.meta)throw Error("Sala inexistente");const assigned=room.meta.seats?Object.keys(room.meta.seats).find(key=>room.meta.seats[key]===uid):null;if(room.meta.seats&&assigned===undefined)throw Error("Esta partida está reservada para los participantes del grupo.");if(room.meta.duelOpponent&&![room.meta.host,room.meta.duelOpponent].includes(uid))throw Error("Este duelo está reservado para dos integrantes del grupo.");if(room.meta.createdAt+1800000<=now())throw Error("La sala caducó");const own=Object.entries(room.slots||{}).find(([,s])=>s?.uid===uid);if(own){if(Number.isFinite(room.departures?.[own[0]]))throw Error('Ya abandonaste esta partida.');if(!room.start){try{await request(id+"/slots/"+own[0],"PUT",{uid,ready:false,at:TS});}catch(e){const updated=await request(id);if(!updated?.start||updated.slots?.[own[0]]?.uid!==uid)throw e;}}watch(id);return {id,slot:Number(own[0])};}if(room.start||room.meta.publicMatch&&room.prepareAt)throw Error("La partida ya comenzó");const order=room.meta.publicMatch?[...Array.from({length:room.meta.size},(_,i)=>room.meta.size+i),...Array.from({length:room.meta.size-1},(_,i)=>i+1)]:Array.from({length:room.meta.size*2-1},(_,i)=>i+1);if(assigned!==null){order.splice(0,order.length,Number(assigned));}else if(preferred!==null){if(!Number.isInteger(preferred)||preferred<1||preferred>=room.meta.size)throw Error('Puesto de grupo inválido');order.splice(0,order.length,preferred);}else if(room.meta.publicMatch)order.sort((a,b)=>{const ac=Object.keys(room.slots||{}).filter(k=>room.slots[k]&&(Number(k)<room.meta.size)===(a<room.meta.size)).length,bc=Object.keys(room.slots||{}).filter(k=>room.slots[k]&&(Number(k)<room.meta.size)===(b<room.meta.size)).length;return ac-bc||a-b;});await publishAppearance().catch(()=>{});for(const i of order){if(room.slots?.[i])continue;try{const key=id+"/slots/"+i,version=await request(key,"GET",undefined,"rpbSparkV1",{versioned:true});if(version.value!==null)continue;await request(key,"PUT",{uid,ready:false,at:TS},"rpbSparkV1",{etag:version.etag});watch(id);return {id,slot:i};}catch(e){if(![401,403,412].includes(e.status))throw e;}}const updated=await request(id);const claimed=Object.entries(updated?.slots||{}).find(([,s])=>s?.uid===uid);if(claimed){watch(id);return {id,slot:Number(claimed[0])};}throw Error("Sala llena o acceso no autorizado");}
 return {get uid(){return uid;},get guest(){return guest;},get email(){return email;},get accessState(){return accessState;},get trioCatalog(){return trioCatalog&&accessState==="ready";},get expertCatalog(){return expertCatalog&&accessState==='ready';},get connected(){return online;},get writes(){return writes;},get data(){return data;},now,request,watch,stop,writeOnClose,releaseRoomOnClose,
 subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
 protectedProject:project,
 async readProfile(){if(!uid)throw Error("Sesión requerida");const response=await request(uid,"GET",undefined,"users",{versioned:true});return project?window.RPBPersonalSave.read(response):response;},
 async writeProfile(record,etag,grant){if(!uid||!etag)throw Error("Sesión requerida");if(project)return window.RPBPersonalSave.write(request,uid,record,etag,grant);return request(uid,"PUT",record,"users",{etag,versioned:true});},
 async rankList(song,diff,hash){
  if(!uid)throw Error("Inicia sesión para consultar el Top 10.");const account=uid,path=rankPath(song,diff,hash);
  const raw=await request(path,"GET",undefined,"leaderboards",{query:{orderBy:JSON.stringify("accuracy"),limitToLast:10}});
  const rows=Object.entries(raw||{}).filter(([id,v])=>/^[-_a-zA-Z0-9]{1,128}$/.test(id)&&Number.isInteger(v?.accuracy)&&v.accuracy>=0&&v.accuracy<=10000).map(([id,v])=>({uid:id,accuracy:v.accuracy,notes:v.notes}));
  rows.sort((a,b)=>b.accuracy-a.accuracy||a.uid.localeCompare(b.uid));
  const result=await Promise.all(rows.slice(0,10).map(async r=>({...r,name:(await request(r.uid,"GET",undefined,"publicProfiles").catch(()=>null))?.name||"Jugador",mine:r.uid===account})));
  if(uid!==account)throw Error("La sesión cambió.");return result;
 },
 async rankSubmit(song,diff,hash,accuracy,notes){
  if(project)return false;
  if(!uid)throw Error("Inicia sesión primero.");if(!Number.isInteger(accuracy)||accuracy<0||accuracy>10000||!Number.isInteger(notes)||notes<1||notes>20000)throw Error("Récord inválido");
  const account=uid,path=rankPath(song,diff,hash)+"/"+uid;
  for(let attempt=0;attempt<3;attempt++){
   const previous=await request(path,"GET",undefined,"leaderboards",{versioned:true});
   if(uid!==account)throw Error("La sesión cambió.");
   if(previous.value?.accuracy>=accuracy)return false;
   try{await request(path,"PUT",{accuracy,notes,updatedAt:TS},"leaderboards",{etag:previous.etag});return true;}
   catch(e){if(e.status!==412)throw e;}
  }throw Error("El récord cambió en otro dispositivo. Inténtalo nuevamente.");
 },
 publishAppearance,
 async socialDirectory(){if(!uid)throw Error("Sesión requerida");await publishAppearance();return request(uid,"GET",undefined,"friendLinks");},
 async socialLinks(){if(!uid)throw Error("Sesión requerida");return request(uid,"GET",undefined,"friendLinks");},
 async socialFriend(other,action){if(!uid||typeof other!=="string"||!/^[-_a-zA-Z0-9]{1,128}$/.test(other)||other===uid)throw Error("ID de jugador inválido");const a="friendLinks/"+uid+"/"+other,b="friendLinks/"+other+"/"+uid;const stamp={".sv":"timestamp"};let patch;
 if(action==="add")patch={[a]:{status:"pending-out",createdAt:stamp},[b]:{status:"pending-in",createdAt:stamp}};
 else if(action==="accept")patch={[a]:{status:"accepted",createdAt:stamp},[b]:{status:"accepted",createdAt:stamp}};
 else if(action==="remove")patch={[a]:null,[b]:null};else throw Error("Acción inválida");
 return request("","PATCH",patch,"");},
 async findPublicProfiles(name){
  if(typeof name!=="string"||name.length<1||name.length>24)return {};
  return (await request("","GET",undefined,"publicProfiles",{query:{orderBy:JSON.stringify("name"),equalTo:JSON.stringify(name),limitToFirst:10}}))||{};
 },
 async publicProfile(id){if(typeof id!=="string"||!/^[-_a-zA-Z0-9]{1,128}$/.test(id))return null;return request(id,"GET",undefined,"publicProfiles");},
 async signIn(email,password){
  const p=await authCall("signInWithPassword",{email,password,returnSecureToken:true});adopt(p,email);
  if(environment.kind!=="production"){accessState="ready";return accessState;}
  return checkAccess();
 },
 async signDuelGuest(){
  if(!allowGuest||environment.kind!=="production"||uid)throw Error("Sesión de invitado no disponible.");
  const p=await authCall("signUp",{returnSecureToken:true});
  adopt(p,"",true);
 },
 async signGuest(name){
  name=String(name||"").trim();
  if(!allowGuest||environment.kind!=="production"||uid||name.length<2||name.length>24||/[\x00-\x1f\x7f]/.test(name))throw Error("Introduce un nombre de 2 a 24 caracteres.");
  const p=await authCall("signUp",{returnSecureToken:true});adopt(p,"",true);
  try{
   const profile={name,char:"ruby",coins:0,tickets:0,matches:0,wins:0,chartVersion:5};
   const current=await request(uid,"GET",undefined,"users",{versioned:true});
   if(!current.value)await request(uid,"PUT",{profile,updatedAt:TS},"users",{etag:current.etag});
   await request(uid,"PUT",{name,char:"ruby"},"publicProfiles");
   if(await checkAccess()!=="ready")throw Error("Firebase todavía no autoriza partidas de invitados.");
   return accessState;
  }catch(e){eraseSession();authEpoch++;stop();uid=token=refreshToken=null;guest=false;expiresAt=0;accessState="signed-out";throw e;}
 },
 async register(email,password){
  if(environment.kind!=="production")throw Error("Registro disponible en el sitio oficial.");
  const p=await authCall("signUp",{email,password,returnSecureToken:true});adopt(p,email);await checkAccess();return {sent:false};
 },
 async restore(){return restore();},
 async syncSession(){if(environment.kind!=="production")return false;const saved=storedSession();if(saved?.uid===uid&&(saved.project??null)===project&&token)return true;authEpoch++;stop();uid=token=refreshToken=null;email="";expiresAt=0;accessState="signed-out";return restore();},
 async verifyAgain(){if(!uid)throw Error("Inicia sesión primero.");await refreshAuth();return checkAccess();},
 async emailVerified(){
  if(!uid||guest||!email)throw Error("Inicia sesión con tu correo.");
  const epoch=authEpoch;
  await refreshAuth();
  if(epoch!==authEpoch)throw Error("La sesión cambió.");
  const {users}=await authCall("lookup",{idToken:token});
  const user=users?.[0];
  if(epoch!==authEpoch||user?.localId!==uid||user.email!==email)throw Error("Vuelve a iniciar sesión para comprobar tu correo.");
  return user.emailVerified===true;
 },
 async resendVerification(){if(!token)throw Error("Inicia sesión primero.");await refreshAuth();await authCall("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:token});},
 async resetPassword(email){await authCall("sendOobCode",{requestType:"PASSWORD_RESET",email});},
 async create(meta){const id=await provision(meta);watch(id);return {id,slot:0};},
 async join(id,preferred=null){return join(id,preferred);},
 async publishPartyMatch(id,size){
  if(!/^[A-F0-9]{12}$/.test(id)||!Number.isInteger(size)||size<2||size>5)throw Error('Partida de grupo inválida');
  const root='rpbSparkQueueV1',candidate=await request(id);
  if(candidate?.meta?.host!==uid||candidate.meta.publicMatch!==true||candidate.meta.size!==size||candidate.start||candidate.prepareAt)throw Error('La partida de grupo cambió.');
  const bucket=window.RPBExpertRoutes?.queueKey(candidate.meta)||size+'_public_hard';
  const current=await request(bucket,'GET',undefined,root,{versioned:true});if(current.value===id)return true;
  try{await request(bucket,'PUT',id,root,{etag:current.etag});return true;}catch(e){if(![401,403,412].includes(e.status))throw e;return (await request(bucket,'GET',undefined,root))===id;}
 },
 async match(meta){
  const fallback=meta.publicMatch?meta.size+"_public_hard":meta.size+"_"+meta.song+"_"+meta.difficulty;
  const bucket=window.RPBExpertRoutes?.queueKey(meta)||fallback,root="rpbSparkQueueV1";
  const pattern=window.RPBExpertRoutes?.queuePattern||/^[1-5]_((aiscream|nakano)_(easy|normal|hard)|public_hard|(aiscream|nakano|public)_hard_expert036)$/;
  if(!pattern.test(bucket))throw Error("Formato inválido");
  for(let attempt=0;attempt<8;attempt++){
   const version=await request(bucket,"GET",undefined,root,{versioned:true}),existing=version.value;
   if(typeof existing==="string"&&/^[A-F0-9]{12}$/.test(existing)){
    const r=await request(existing);
    if(r?.meta&&(!window.RPBExpertRoutes||RPBExpertRoutes.queueKey(r.meta)===bucket)&&!r.start&&!(r.meta.publicMatch&&r.prepareAt)&&r.meta.createdAt+120000>now()&&Object.values(r.slots||{}).filter(Boolean).length<r.meta.size*2){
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
 async prepare(){return request(code+"/prepareAt","PUT",TS);},
 async start(){return request(code+"/start","PUT",TS);},
 async send(slot,snapshot){return request(code+"/scores/"+slot,"PUT",{...snapshot,at:TS});},
 async abandonSolo(id){if(!code||code!==id)return false;const r=await request(id,"GET",undefined,"rpbSparkV1",{versioned:true});if(r.value?.meta?.host!==uid||r.value.start||Object.values(r.value.slots||{}).filter(Boolean).length!==1)return false;try{await request(id,"DELETE",null,"rpbSparkV1",{etag:r.etag});stop();return true;}catch(e){if([401,403,412].includes(e.status))return false;throw e;}},
 async depart(slot){if(!code||!data?.start)throw Error("Partida no iniciada.");const path=code+"/departures/"+slot;try{await request(path,"PUT",TS);}catch(e){if(!Number.isFinite(await request(path)))throw e;}},
 async leave(slot){if(code&&!data?.start){if(data?.meta?.host===uid)await request(code,"DELETE",null);else await request(code+"/slots/"+slot,"DELETE",null);}stop();},
 signOut(){authEpoch++;eraseSession();stop();token=null;uid=null;refreshToken=null;email="";guest=false;expiresAt=0;clockReady=false;offset=0;accessState='signed-out';}
 };
}
window.RPBSparkTransport={create};
})();
