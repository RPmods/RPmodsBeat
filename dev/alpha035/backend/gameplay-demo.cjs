/* Demo input adjudication only. Server receipt time, no trusted client score/time.
 * Source files are available in the isolated repository emulator, not a deployable bundle.
 */
const fs=require("node:fs"),path=require("node:path"),Team=require("../../../alpha035-team33.js");
const {tracks,revision}=require("./catalog.cjs");
const levels=JSON.parse(fs.readFileSync(path.join(__dirname,"../../../levels.js"),"utf8").replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;\s*$/,""));
const windows={easy:[65,115,175],normal:[45,85,135],hard:[30,60,105]};
const weight={perfect:1,great:.8,good:.5,miss:0};
const routeCache=new Map(),MAX_ROUTE_ROOMS=32;
function chartFor(room){
 const c=room.config,t=tracks.find(t=>t.id===c?.song),level=levels.find(l=>l.id===c?.song&&!l.eventOnly);
 if(!t||!level||c.hash!==t.hash||c.revision!==revision||c.duration!==t.duration||!windows[c.difficulty]||c.size!==room.size)throw Error("Invalid chart");
 const chart=level.chart;
 const key=JSON.stringify([room.id,c.song,c.hash,c.difficulty,c.revision,room.size]);
 let entry=routeCache.get(key);
 if(!entry){
  const base=chart.charts[c.difficulty],sections=chart.teamSections?.[c.difficulty]||[];
  const plan=room.size>=3?Team.plan(base,room.size,sections,room.id):null;
  const raw=room.size===1?[base]:room.size===2?Team.splitRoutes(base,2):plan.routes;
  const routes=Object.freeze(raw.map(route=>Object.freeze(route.map(n=>Object.freeze({...n})))));
  entry={routes,plan,length:base.length};
  if(routeCache.size>=MAX_ROUTE_ROOMS)routeCache.delete(routeCache.keys().next().value);
  routeCache.set(key,entry);
 }
 return entry;
}
function routeFor(room,uid){
 const side=room.players.cherry.includes(uid)?"cherry":room.players.nova.includes(uid)?"nova":null;
 if(!side)throw Error("Not a participant");
 const slot=room.players[side].indexOf(uid);if(slot<0||slot>=room.size)throw Error("Invalid slot");
 return chartFor(room).routes[slot];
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
  const pending=Object.entries(own).filter(([,e])=>e&&!e.grade&&Number.isSafeInteger(e.pressedAt));
  if(!pending.length)continue;
  const route=routeFor(room,uid);
  for(const [key,e] of pending){
   const n=route[Number(key)];
   if(!n?.hold||now>=songEnd||now>room.startAt+Math.round((n.t+n.hold)*1000)+1500){
    if(updated===own)updated={...own};
    updated[key]={...e,grade:"miss",expired:true,expiredAt:Math.ceil(Math.min(songEnd,n?.hold?room.startAt+Math.round((n.t+n.hold)*1000)+1501:now))};
   }
  }
  if(updated!==own){if(next===room.inputs)next={...room.inputs};next[uid]=updated;}
 }
 return next===room.inputs?room:{...room,inputs:next};
}
function pendingHolds(room,uid){
 const route=routeFor(room,uid);
 return Object.entries(room.inputs?.[uid]||{}).filter(([key,e])=>e&&!e.grade&&route[Number(key)]?.hold).map(([key])=>({note:Number(key),direction:route[Number(key)].d,endAt:room.startAt+Math.round((route[Number(key)].t+route[Number(key)].hold)*1000)}));
}
function summary(room,uid){
 const route=routeFor(room,uid),events=Object.entries(room.inputs?.[uid]||{}).filter(([key,e])=>e&&route[Number(key)]&&Object.hasOwn(weight,e.grade));
 let lastAction=null;
 for(const [key,e] of events){
  const at=e.releasedAt??e.expiredAt??e.pressedAt;
  if(Number.isSafeInteger(at)&&(!lastAction||at>lastAction.at||at===lastAction.at&&Number(key)>lastAction.note))lastAction={note:Number(key),at,direction:route[Number(key)].d,grade:e.grade};
 }
 return {hits:events.filter(([,e])=>e.grade!=="miss").length,judged:events.length,notes:route.length,points:Math.round(13000*events.reduce((a,[,e])=>a+weight[e.grade],0)/Math.max(1,route.length)),lastAction};
}
// Canonical team scoring: solo/duel use the original base normalization; 3–5 use original shared-note scoring.
function teamScores(room){
 const chart=chartFor(room),members=["cherry","nova"].flatMap((side,i)=>room.players[side].map((uid,idx)=>{
  const route=chart.routes[idx],events=[];
  for(const [key,e] of Object.entries(room.inputs?.[uid]||{})){
   const n=route[Number(key)];
   if(!n||!e||!Object.hasOwn(weight,e.grade))continue;
   events.push({t:n.t,teamIndex:n.teamIndex,g:e.grade});
  }
  return {side:i,idx,stats:{events}};
 }));
 const totals=chart.plan?Team.totals(chart.plan,members,weight):[0,1].map(side=>{
  const value=members.filter(m=>m.side===side).reduce((sum,m)=>sum+m.stats.events.reduce((n,e)=>n+weight[e.g],0),0);
  const base=Math.round(Team.baseMax*value/Math.max(1,chart.length));return {base,bonus:0,total:base};
 });
 return {cherry:totals[0],nova:totals[1]};
}
// Final demonstration result: no settlement, rewards, rank or external writes.
function finalResult(room,now){
 if(room.final)return room.final;
 if(room.status!=="scheduled"||!Number.isSafeInteger(now)||now<room.startAt+room.config.duration*1000)return null;
 room=expireHolds(room,now);
 const scores=teamScores(room);
 const teams=Object.fromEntries(["cherry","nova"].map(side=>{
  const players=room.players[side].map(uid=>{const p=summary(room,uid);return {...p,misses:p.notes-p.hits};});
  return [side,{players,points:scores[side].total,base:scores[side].base,bonus:scores[side].bonus}];
 }));
 const winner=teams.cherry.points===teams.nova.points?"draw":teams.cherry.points>teams.nova.points?"cherry":"nova";
 return {winner,teams,endedAt:Math.ceil(room.startAt+room.config.duration*1000),experimental:true};
}
function sealResult(room,now){
 if(room.final)return room;
 const final=finalResult(room,now);
 return final?{...expireHolds(room,now),final}:room;
}
module.exports={routeFor,validInput,submitInput,summary,finalResult,expireHolds,pendingHolds,sealResult,teamScores};
