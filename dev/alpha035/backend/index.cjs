/* Experimental Firebase callable. NOT deployed and NOT connected to legacy profile. */
const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
const {getDatabase}=require("firebase-admin/database");
const {accountRewards}=require("./domain.cjs");
const demo=process.env.FUNCTIONS_EMULATOR==="true"&&process.env.GCLOUD_PROJECT==="demo-rpb-alpha035";
initializeApp(demo?{projectId:"demo-rpb-alpha035",databaseURL:"https://demo-rpb-alpha035-default-rtdb.firebaseio.com"}:undefined);
exports.claimAccountRewards=onCall({region:"us-central1",maxInstances:5},async request=>{
 if(!request.auth)throw new HttpsError("unauthenticated","Inicia sesión primero.");
 const uid=request.auth.uid;
 let identity;try{identity=await getAuth().getUser(uid)}catch{throw new HttpsError("failed-precondition","Cuenta no disponible.")}
 if(identity.disabled||!identity.email)throw new HttpsError("failed-precondition","Cuenta no elegible.");
 const ref=getDatabase().ref("rpbSecure/users").child(uid),now=Date.now();
 try{
  const result=await ref.transaction(current=>{const next=accountRewards(current,identity,now);return next.record});
  const record=result.snapshot.val()||{};
  return {wallet:record.wallet||{coins:0,crystals:0},registrationClaimed:!!record.claims?.register,verificationClaimed:!!record.claims?.verify,emailVerified:identity.emailVerified===true};
 }catch(e){console.error("claimAccountRewards failed",e?.code||"unknown");throw new HttpsError("internal","No se pudo comprobar la recompensa.");}
});

const Gacha=require("./gacha.cjs");
exports.drawBanner=onCall({region:"us-central1",maxInstances:5},async request=>{
 if(!request.auth)throw new HttpsError("unauthenticated","Inicia sesión primero.");
 const q=request.data;if(!Gacha.validRequest(q))throw new HttpsError("invalid-argument","Invocación inválida.");
 const identity=await getAuth().getUser(request.auth.uid);
 if(identity.disabled||!identity.emailVerified)throw new HttpsError("failed-precondition","Verifica tu correo primero.");
 const ref=getDatabase().ref("rpbSecure/users").child(identity.uid),seed=Gacha.newSeed(),now=Date.now();
 try{
  // Read before transaction: Admin transactions may initially see a null local cache.
  // Do not abort on a stale insufficient-balance snapshot; return it unchanged and verify committed receipt.
  await ref.get();
  const result=await ref.transaction(current=>{
   try{return Gacha.settle(current,q,seed,now)}catch(e){if(["insufficient-crystals","request-conflict"].includes(e.message))return current;throw e}
  });
  const record=result.snapshot.val(),receipt=record?.draws?.[q.requestId];
  if(!receipt)throw new HttpsError("failed-precondition","Cristales insuficientes.");
  if(receipt.banner!==q.banner||receipt.count!==q.count)throw new HttpsError("already-exists","Identificador de invocación utilizado.");
  return {receipt,wallet:record.wallet,pity:record.pity,shards:record.shards||0};
 }catch(e){if(e instanceof HttpsError)throw e;console.error("drawBanner failed",e?.code||"unknown");throw new HttpsError("internal","No se pudo completar la invocación.")}
});

// Emulator-only queue transport. No legacy profile access and no Ranked settlement.
const Match=require("./matchmaking.cjs");
const {randomUUID}=require("node:crypto");
exports.matchmakingDemo=onCall({region:"us-central1",maxInstances:5},async request=>{
 const receivedAt=Date.now();
 if(!demo)throw new HttpsError("failed-precondition","Solo disponible en el emulador.");
 if(!request.auth)throw new HttpsError("unauthenticated","Inicia sesión primero.");
 const identity=await getAuth().getUser(request.auth.uid),uid=identity.uid;
 if(identity.disabled||!identity.emailVerified)throw new HttpsError("failed-precondition","Verifica tu correo primero.");
 const q=request.data||{},action=q.action;
 if(!["join","status","respond","leave","loaded","input"].includes(action))throw new HttpsError("invalid-argument","Acción inválida.");
 if(action==="join"&&(!Number.isInteger(q.size)||q.size<1||q.size>5||!["any","easy","normal","hard"].includes(q.difficulty)))throw new HttpsError("invalid-argument","Formato inválido.");
 if(action==="respond"&&(typeof q.id!=="string"||!/^[a-f0-9-]{36}$/.test(q.id)||typeof q.accept!=="boolean"))throw new HttpsError("invalid-argument","Respuesta inválida.");
 if(action==="loaded"&&(typeof q.id!=="string"||!/^[a-f0-9-]{36}$/.test(q.id)||typeof q.song!=="string"||typeof q.hash!=="string"||typeof q.revision!=="string"))throw new HttpsError("invalid-argument","Sala inválida.");
 const Gameplay=require("./gameplay-demo.cjs");
 if(action==="input"&&(typeof q.id!=="string"||!/^[a-f0-9-]{36}$/.test(q.id)||!Gameplay.validInput(q)))throw new HttpsError("invalid-argument","Entrada inválida.");
 const now=Date.now(),id=randomUUID(),ref=getDatabase().ref("rpbSecure/matchmakingDemo");
 const mine=(state)=>Object.values(state.reservations||{}).filter(r=>["pending","ready"].includes(r.status)&&[...r.players.cherry,...r.players.nova].includes(uid)&&!(state.rooms?.[r.id]?.departed||[]).includes(uid))[0];
 try{
  await ref.get();
  const tx=await ref.transaction(current=>{
   let state=Match.pruneHistory(Match.expireRooms(Match.expireReservations(current||{},now),now),now);
   const active=mine(state);
   if(active?.status==="ready"&&state.rooms?.[active.id]){
    const oldRoom=state.rooms[active.id],updated=Gameplay.sealResult(Gameplay.expireHolds(oldRoom,now),now);
    if(updated!==oldRoom)state={...state,rooms:{...state.rooms,[active.id]:updated}};
   }
   const groups={...(state.groups||{})};
   // Do not expire tickets while their participants are reserved.
   const held=new Set(Object.values(state.reservations||{}).filter(r=>["pending","ready"].includes(r.status)&&!state.rooms?.[r.id]?.queueConsumed).flatMap(r=>[...r.cherry,...r.nova]));
   for(const [key,g] of Object.entries(groups))if(!held.has(key)&&g.lastSeen+120000<=now)delete groups[key];
   state={...state,groups};
   if(action==="respond"){
    if(!active||active.id!==q.id||active.status!=="pending")return state;
    const response=Match.respondReservation(state,q.id,uid,q.accept,now);
    return response.reservation.status==="ready"?Match.openRoom(response.state,q.id,now):response.state;
   }
   if(action==="loaded"){
    if(active?.status!=="ready"||active.id!==q.id||!state.rooms?.[q.id])return state;
    const config=state.rooms[q.id].config;
    if(!config||q.song!==config.song||q.hash!==config.hash||q.revision!==config.revision)return state;
    return Match.respondRoom(state,q.id,uid,"loaded",now,q);
   }
   if(action==="input"){
    if(active?.status!=="ready"||active.id!==q.id||!state.rooms?.[q.id])return state;
    const room=state.rooms[q.id];
    try{return {...state,rooms:{...state.rooms,[q.id]:Gameplay.submitInput(room,uid,q,receivedAt)}}}catch(e){if(["Not playing","Wrong note","Outside timing window","No active hold","Hold expired"].includes(e.message))return state;throw e;}
   }
   if(action==="leave"){
    if(active?.status==="ready"&&state.rooms?.[active.id])return Match.respondRoom(state,active.id,uid,"leave",now);
    if(active?.status==="ready")return state;
    if(active)return Match.respondReservation(state,active.id,uid,false,now).state;
    delete groups[uid];return state;
   }
   if(active?.status==="ready"&&!state.rooms?.[active.id])return Match.openRoom(state,active.id,now);
   if(active)return state;
   const old=groups[uid];
   if(action==="join"){
    const same=old?.size===q.size&&old.difficulty===q.difficulty;
    groups[uid]={id:uid,size:q.size,difficulty:q.difficulty,mode:"casual",createdAt:same?old.createdAt:now,lastSeen:now,players:[{uid,mmr:1000,simulated:false}]};
   }else if(old)groups[uid]={...old,lastSeen:now};
   if(!groups[uid])return state;
   return Match.reserveMatch(state,uid,id,now).state;
  });
  const state=tx.snapshot.val()||{},active=mine(state);
  if(action==="respond"&&!active){
   const previous=state.reservations?.[q.id];
   if(!previous||![...previous.players.cherry,...previous.players.nova].includes(uid))throw new HttpsError("permission-denied","Reserva ajena o inexistente.");
   return {status:previous.status,reservation:null};
  }
  if(action==="respond"&&active&&active.id!==q.id)throw new HttpsError("permission-denied","Reserva ajena.");
  if(action==="loaded"&&(!active||active.id!==q.id||!state.rooms?.[q.id]))throw new HttpsError("permission-denied","Sala ajena o cerrada.");
  const room=active&&state.rooms?.[active.id];
  if(action==="loaded"&&(!room.config||q.song!==room.config.song||q.hash!==room.config.hash||q.revision!==room.config.revision))throw new HttpsError("failed-precondition","La canción o versión de la ruta no coincide.");
  if(action==="input"&&(!room||room.id!==q.id))throw new HttpsError("permission-denied","Sala ajena o cerrada.");
  const receipt=action==="input"?room.inputs?.[uid]?.[String(q.note)]||null:null;
  if(action==="input"&&(!receipt||Gameplay.routeFor(room,uid)[q.note]?.d!==q.direction||(q.edge==="release"&&(!receipt.releasedAt))))throw new HttpsError("failed-precondition","Entrada fuera de la ruta o ventana de tiempo.");
  const response={serverNow:now,receipt,room:room?{id:room.id,config:room.config,status:room.status,size:room.size,difficulty:room.difficulty,team:room.players.cherry.includes(uid)?"cherry":"nova",slot:(room.players.cherry.includes(uid)?room.players.cherry:room.players.nova).indexOf(uid),loaded:(room.loaded||[]).length,loadedByMe:(room.loaded||[]).includes(uid),required:room.size*2,startAt:room.startAt||null,expiresAt:room.expiresAt,ownReceipts:Object.entries(room.inputs?.[uid]||{}).filter(([,receipt])=>receipt&&Number.isSafeInteger(receipt.pressedAt)).map(([key])=>Number(key)).filter(Number.isSafeInteger),pendingHolds:Gameplay.pendingHolds(room,uid),result:Gameplay.finalResult(room,now),teamScores:Gameplay.teamScores(room),performance:Gameplay.summary(room,uid),teamPerformance:{cherry:room.players.cherry.map(p=>Gameplay.summary(room,p)),nova:room.players.nova.map(p=>Gameplay.summary(room,p))}}:null,status:active?.status||(state.groups?.[uid]?"queued":"idle"),reservation:active?{id:active.id,size:active.size,difficulty:active.difficulty,expiresAt:active.expiresAt,accepted:(active.accepted||[]).length,required:active.size*2,acceptedByMe:(active.accepted||[]).includes(uid)}:null};
  return {...response,serverSentAt:Date.now()};
 }catch(e){if(e instanceof HttpsError)throw e;console.error("demo matchmaking failed",e?.message);throw new HttpsError("internal","No se pudo procesar la búsqueda.");}
});
