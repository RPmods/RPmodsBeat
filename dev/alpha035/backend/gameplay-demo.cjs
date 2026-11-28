/* Demo input adjudication only. Server receipt time, no trusted client score/time.
 * Source files are available in the isolated repository emulator, not a deployable bundle.
 */
const fs=require("node:fs"),path=require("node:path"),Team=require("../../../team33.js");
const {tracks,revision}=require("./catalog.cjs");
const levels=JSON.parse(fs.readFileSync(path.join(__dirname,"../../../levels.js"),"utf8").replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;\s*$/,""));
const windows={easy:[65,115,175],normal:[45,85,135],hard:[30,60,105]};
const weight={perfect:1,great:.8,good:.5,miss:0};
const routeCache=new Map(),MAX_ROUTE_ROOMS=32;
function routeFor(room,uid){
 const c=room.config,t=tracks.find(t=>t.id===c?.song),level=levels.find(l=>l.id===c?.song&&!l.eventOnly);
 if(!t||!level||c.hash!==t.hash||c.revision!==revision||c.duration!==t.duration||!windows[c.difficulty]||c.size!==room.size)throw Error("Invalid chart");
 const side=room.players.cherry.includes(uid)?"cherry":room.players.nova.includes(uid)?"nova":null;
 if(!side)throw Error("Not a participant");
 const slot=room.players[side].indexOf(uid),chart=level.chart;
 if(slot<0||slot>=room.size)throw Error("Invalid slot");
 const key=JSON.stringify([room.id,c.song,c.hash,c.difficulty,c.revision,room.size]);
 let routes=routeCache.get(key);
 if(!routes){
  const base=chart.charts[c.difficulty],sections=chart.teamSections?.[c.difficulty]||[];
  const raw=room.size===1?[base]:room.size===2?Team.splitRoutes(base,2):Team.plan(base,room.size,sections,room.id).routes;
  routes=Object.freeze(raw.map(route=>Object.freeze(route.map(n=>Object.freeze({...n})))));
  if(routeCache.size>=MAX_ROUTE_ROOMS)routeCache.delete(routeCache.keys().next().value);
  routeCache.set(key,routes);
 }
 return routes[slot];
}
function validInput(q){return q&&Number.isSafeInteger(q.note)&&q.note>=0&&q.note<100000&&["left","up","down","right"].includes(q.direction)&&["press","release"].includes(q.edge)}
function submitInput(room,uid,q,now){
 if(!validInput(q)||!Number.isSafeInteger(now))throw Error("Invalid input");
 const route=routeFor(room,uid),n=route[q.note];
 if(room.final||room.status!=="scheduled"||now<room.startAt||now>=room.startAt+room.config.duration*1000)throw Error("Not playing");
 if(!n||n.d!==q.direction)throw Error("Wrong note");
 const all=room.inputs||{},own=all[uid]||{},old=own[String(q.note)];
 if(old?.grade||q.edge==="press"&&old)return room;
 const delta=now-room.startAt-Math.round(n.t*1000),w=windows[room.config.difficulty];
 let next;
 if(q.edge==="press"){
  if(Math.abs(delta)>w[2])throw Error("Outside timing window");
  const grade=Math.abs(delta)<=w[0]?"perfect":Math.abs(delta)<=w[1]?"great":"good";
  next=n.hold?{pressedAt:now,startGrade:grade}:{pressedAt:now,grade};
 }else{
  if(!n.hold||!old?.pressedAt)throw Error("No active hold");
  const end=room.startAt+Math.round((n.t+n.hold)*1000);
  if(now>end+1500)throw Error("Hold expired");
  next={...old,releasedAt:now,grade:now>=end-75?old.startGrade:"miss"};
 }
 return {...room,inputs:{...all,[uid]:{...own,[String(q.note)]:next}}};
}
// A disconnected or abandoned hold is never awarded a hit without a valid release.
function expireHolds(room,now){
 if(room.final||room.status!=="scheduled"||!Number.isSafeInteger(now)||!room.inputs)return room;
 let next=room.inputs;
 const songEnd=room.startAt+room.config.duration*1000;
 for(const uid of [...room.players.cherry,...room.players.nova]){
  const own=room.inputs[uid];if(!own)continue;
  let updated=own;
  const pending=Object.entries(own).filter(([,e])=>!e.grade&&Number.isSafeInteger(e.pressedAt));
  if(!pending.length)continue;
  const route=routeFor(room,uid);
  for(const [key,e] of pending){
   const n=route[Number(key)];
   if(!n?.hold||now>=songEnd||now>room.startAt+Math.round((n.t+n.hold)*1000)+1500){
    if(updated===own)updated={...own};
    updated[key]={...e,grade:"miss",expired:true};
   }
  }
  if(updated!==own){if(next===room.inputs)next={...room.inputs};next[uid]=updated;}
 }
 return next===room.inputs?room:{...room,inputs:next};
}
function pendingHolds(room,uid){
 const route=routeFor(room,uid);
 return Object.entries(room.inputs?.[uid]||{}).filter(([key,e])=>!e.grade&&route[Number(key)]?.hold).map(([key])=>({note:Number(key),direction:route[Number(key)].d,endAt:room.startAt+Math.round((route[Number(key)].t+route[Number(key)].hold)*1000)}));
}
function summary(room,uid){
 const route=routeFor(room,uid),events=Object.values(room.inputs?.[uid]||{}).filter(e=>Object.hasOwn(weight,e.grade));
 return {hits:events.filter(e=>e.grade!=="miss").length,judged:events.length,notes:route.length,points:Math.round(13000*events.reduce((a,e)=>a+weight[e.grade],0)/Math.max(1,route.length))};
}
// Final demonstration result: no settlement, rewards, rank or external writes.
function finalResult(room,now){
 if(room.final)return room.final;
 if(room.status!=="scheduled"||!Number.isSafeInteger(now)||now<room.startAt+room.config.duration*1000)return null;
 room=expireHolds(room,now);
 const teams=Object.fromEntries(["cherry","nova"].map(side=>{
  const players=room.players[side].map(uid=>{const p=summary(room,uid);return {...p,misses:p.notes-p.hits};});
  return [side,{players,points:players.reduce((n,p)=>n+p.points,0)}];
 }));
 const winner=teams.cherry.points===teams.nova.points?"draw":teams.cherry.points>teams.nova.points?"cherry":"nova";
 return {winner,teams,endedAt:Math.ceil(room.startAt+room.config.duration*1000),experimental:true};
}
function sealResult(room,now){
 if(room.final)return room;
 const final=finalResult(room,now);
 return final?{...expireHolds(room,now),final}:room;
}
module.exports={routeFor,validInput,submitInput,summary,finalResult,expireHolds,pendingHolds,sealResult};
