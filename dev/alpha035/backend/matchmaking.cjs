/* Server-side candidate selection. Pure planner; no queue claims or database writes. */
const {configFor}=require("./catalog.cjs");
const valid=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(s)&&!["__proto__","constructor","prototype"].includes(s);
function planMatch(anchor,queue,now,{maxCandidates=14}={}){
 if(!Number.isSafeInteger(now)||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>18)throw Error("Invalid search bounds");
 const good=g=>g&&valid(g.id)&&["casual","ranked"].includes(g.mode)&&Number.isInteger(g.size)&&g.size>=1&&g.size<=5&&Number.isSafeInteger(g.createdAt)&&g.createdAt<=now&&["any","easy","normal","hard"].includes(g.difficulty)&&Array.isArray(g.players)&&g.players.length>=1&&g.players.length<=g.size&&g.players.every(p=>p&&valid(p.uid)&&Number.isInteger(p.mmr)&&p.mmr>=0&&p.mmr<=10000&&p.simulated===false)&&new Set(g.players.map(p=>p.uid)).size===g.players.length;
 if(!good(anchor)||!Array.isArray(queue))throw Error("Invalid anchor");
 const mean=g=>g.players.reduce((a,p)=>a+p.mmr,0)/g.players.length;
 const age=now-anchor.createdAt,window=Math.min(1000,150+Math.floor(age/5000)*150);
 const candidates=queue.filter(g=>good(g)&&g.id!==anchor.id&&g.mode===anchor.mode&&g.size===anchor.size&&Math.abs(mean(g)-mean(anchor))<=window).sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id)).slice(0,maxCandidates);
 let best=null;const used=new Set(anchor.players.map(p=>p.uid)),groups=new Set([anchor.id]),a=[anchor],b=[];
 const count=t=>t.reduce((n,g)=>n+g.players.length,0);
 function visit(i,na,nb,diff){
  if(na===anchor.size&&nb===anchor.size){
   const avg=t=>t.flatMap(g=>g.players).reduce((n,p)=>n+p.mmr,0)/anchor.size;
   const gap=Math.abs(avg(a)-avg(b));if(gap>window)return;
   const wait=[...a,...b].reduce((n,g)=>n+now-g.createdAt,0);
   const score=gap*1000-Math.min(wait,999999)/1000;
   if(!best||score<best.score)best={score,gap,difficulty:diff==="any"?"normal":diff,cherry:a.map(g=>g.id),nova:b.map(g=>g.id),players:{cherry:a.flatMap(g=>g.players.map(p=>p.uid)),nova:b.flatMap(g=>g.players.map(p=>p.uid))}};
   return;
  }
  if(i===candidates.length)return;
  const g=candidates[i],n=g.players.length;
  const compatible=diff==="any"||g.difficulty==="any"||diff===g.difficulty;
  if(compatible&&!groups.has(g.id)&&g.players.every(p=>!used.has(p.uid))){
   groups.add(g.id);for(const p of g.players)used.add(p.uid);
   const next=diff==="any"?g.difficulty:diff;
   if(na+n<=anchor.size){a.push(g);visit(i+1,na+n,nb,next);a.pop()}
   if(nb+n<=anchor.size){b.push(g);visit(i+1,na,nb+n,next);b.pop()}
   groups.delete(g.id);for(const p of g.players)used.delete(p.uid);
  }
  visit(i+1,na,nb,diff);
 }
 visit(0,anchor.players.length,0,anchor.difficulty);
 if(!best)return null;const {score,...result}=best;return result;
}
// Server-only state reducer. Persist the returned state in a single RTDB transaction.
// Pending reservations lock both group IDs and UIDs, even across duplicate queue entries.
// No database access, authentication or production writes in this module.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const members=r=>[...r.players.cherry,...r.players.nova];
const locked=(r,now)=>r.status==="ready"||(r.status==="pending"&&r.expiresAt>now);
function expireReservations(state,now){
 if(!Number.isSafeInteger(now)||now<0)throw Error("Invalid server clock");
 const reservations=state.reservations||{};let next=reservations;
 for(const [id,r] of Object.entries(reservations)){
  if(r.status==="pending"&&r.expiresAt<=now){
   if(next===reservations)next={...reservations};
   next[id]={...r,status:"expired",endedAt:now};
  }
 }
 return next===reservations?state:{...state,reservations:next};
}
function reserveMatch(state,anchorId,reservationId,now,ttl=30000){
 if(!valid(anchorId)||!valid(reservationId)||!Number.isSafeInteger(ttl)||ttl<1000||ttl>120000||!Number.isSafeInteger(now+ttl))throw Error("Invalid reservation");
 state=expireReservations(state,now);
 const reservations=state.reservations||{},queue=state.groups||{};
 if(own(reservations,reservationId)){
  const existing=reservations[reservationId];
  if(existing.anchorId!==anchorId)throw Error("Reservation ID conflict");
  return {state,reservation:existing};
 }
 const groupLocks=new Set(),uidLocks=new Set();
 for(const r of Object.values(reservations))if(locked(r,now)){
  if(!state.rooms?.[r.id]?.queueConsumed)for(const id of [...r.cherry,...r.nova])groupLocks.add(id);
  for(const uid of members(r))if(!(state.rooms?.[r.id]?.departed||[]).includes(uid))uidLocks.add(uid);
 }
 const available=Object.entries(queue).filter(([id,g])=>g?.id===id&&!groupLocks.has(id)&&Array.isArray(g.players)&&g.players.every(p=>p&&!uidLocks.has(p.uid))).map(([,g])=>g);
 const anchor=available.find(g=>g.id===anchorId);
 if(!anchor)return {state,reservation:null};
 const plan=planMatch(anchor,available,now);
 if(!plan)return {state,reservation:null};
 const reservation={id:reservationId,anchorId,mode:anchor.mode,size:anchor.size,createdAt:now,expiresAt:now+ttl,status:"pending",accepted:[],...plan};
 return {state:{...state,reservations:{...reservations,[reservationId]:reservation}},reservation};
}
function respondReservation(state,id,uid,accept,now){
 if(!valid(id)||!valid(uid)||typeof accept!=="boolean")throw Error("Invalid response");
 state=expireReservations(state,now);
 const reservations=state.reservations||{};
 if(!own(reservations,id))throw Error("Unknown reservation");
 const r=reservations[id];
 if(!members(r).includes(uid))throw Error("Not a participant");
 if(r.status!=="pending")return {state,reservation:r};
 if(accept&&(r.accepted||[]).includes(uid))return {state,reservation:r};
 const accepted=accept?[...(r.accepted||[]),uid]:(r.accepted||[]);
 const updated={...r,accepted,status:!accept?"declined":accepted.length===members(r).length?"ready":"pending",...(!accept?{endedAt:now}:{})};
 // A declining player's entire premade leaves the search, avoiding immediate rematches.
 // Other groups stay queued with their original wait time.
 let groups=state.groups;
 if(!accept){
  groups={...groups};
  for(const groupId of [...r.cherry,...r.nova])if(groups[groupId]?.players?.some(p=>p.uid===uid))delete groups[groupId];
 }
 return {state:{...state,groups,reservations:{...reservations,[id]:updated}},reservation:updated};
}
// Room handoff: one immutable room per unanimously accepted reservation.
// A room is only a loading/start coordinator; there is no score adjudication here.
function openRoom(state,id,now){
 if(!valid(id)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(now+60000))throw Error("Invalid room");
 const reservations=state.reservations||{},rooms=state.rooms||{};
 if(!own(reservations,id)||reservations[id].status!=="ready")throw Error("Reservation not ready");
 if(own(rooms,id))return state;
 const r=reservations[id],room={id,mode:r.mode,size:r.size,difficulty:r.difficulty,players:r.players,config:configFor(id,r.difficulty,r.size),status:"loading",createdAt:now,expiresAt:now+180000,loaded:[],queueConsumed:true};
 const groups={...(state.groups||{})};for(const key of [...r.cherry,...r.nova])delete groups[key];
 return {...state,groups,rooms:{...rooms,[id]:room}};
}
function closeRoom(state,id,reason,now){
 const room=state.rooms?.[id],r=state.reservations?.[id];
 if(!room||!r||room.status==="closed")return state;
 const groups={...(state.groups||{})};
 if(!room.queueConsumed)for(const key of [...r.cherry,...r.nova])delete groups[key];
 return {...state,groups,reservations:{...state.reservations,[id]:{...r,status:"closed",endedAt:now}},rooms:{...state.rooms,[id]:{...room,status:"closed",reason,closedAt:now}}};
}
function expireRooms(state,now){
 if(!Number.isSafeInteger(now)||now<0)throw Error("Invalid server clock");
 for(const room of Object.values(state.rooms||{})){
  if(room.status!=="closed"&&room.expiresAt<=now)state=closeRoom(state,room.id,"timeout",now);
 }
 return state;
}
function respondRoom(state,id,uid,action,now,config){
 if(!valid(id)||!valid(uid)||!["loaded","leave"].includes(action))throw Error("Invalid room action");
 state=expireRooms(state,now);
 const room=state.rooms?.[id];
 if(!room||!members(room).includes(uid))throw Error("Not a participant");
 if(room.status==="closed")return state;
 if(action==="loaded"&&(!config||config.hash!==room.config?.hash||config.song!==room.config?.song||config.revision!==room.config?.revision))throw Error("Chart mismatch");
 if(action==="leave"){
  if(room.status!=="scheduled"||now<room.startAt+room.config.duration*1000)return closeRoom(state,id,"participant-left",now);
  if((room.departed||[]).includes(uid))return state;
  const departed=[...(room.departed||[]),uid],groups={...(state.groups||{})};
  if(!room.queueConsumed){const r=state.reservations[id];for(const key of [...r.cherry,...r.nova])delete groups[key];}
  const updated={...room,departed,queueConsumed:true};
  const next={...state,groups,rooms:{...state.rooms,[id]:updated}};
  return departed.length===members(room).length?closeRoom(next,id,"completed",now):next;
 }
 if(room.status!=="loading"||(room.loaded||[]).includes(uid))return state;
 const loaded=[...(room.loaded||[]),uid],all=loaded.length===members(room).length;
 const updated={...room,loaded,...(all?{status:"scheduled",startAt:now+5000,expiresAt:now+15*60000}:{})};
 return {...state,rooms:{...state.rooms,[id]:updated}};
}
// Bounded retention for completed/cancelled rooms and terminal reservations only.
function pruneHistory(state,now,retention=15*60000){
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(retention)||retention<60000)throw Error("Invalid retention");
 let rooms=state.rooms||{},reservations=state.reservations||{};
 for(const [id,r] of Object.entries(reservations)){
  if(!["closed","declined","expired"].includes(r.status))continue;
  const room=rooms[id],ended=r.endedAt??room?.closedAt??r.expiresAt;
  if(!Number.isFinite(ended)||ended+retention>now||room&&room.status!=="closed")continue;
  if(reservations===state.reservations)reservations={...reservations};
  delete reservations[id];
  if(room){if(rooms===state.rooms)rooms={...rooms};delete rooms[id];}
 }
 return rooms===state.rooms&&reservations===state.reservations?state:{...state,rooms,reservations};
}
module.exports={planMatch,reserveMatch,respondReservation,expireReservations,openRoom,respondRoom,expireRooms,pruneHistory};
