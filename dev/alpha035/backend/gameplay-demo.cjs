/* Demo input adjudication only. Server receipt time, no trusted client score/time.
 * Source files are available in the isolated repository emulator, not a deployable bundle.
 */
const fs=require("node:fs"),path=require("node:path"),Team=require("../../../team33.js");
const {tracks,revision}=require("./catalog.cjs");
const levels=JSON.parse(fs.readFileSync(path.join(__dirname,"../../../levels.js"),"utf8").replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;\s*$/,""));
const windows={easy:[65,115,175],normal:[45,85,135],hard:[30,60,105]};
const weight={perfect:1,great:.8,good:.5,miss:0};
function routeFor(room,uid){
 const c=room.config,t=tracks.find(t=>t.id===c?.song),level=levels.find(l=>l.id===c?.song&&!l.eventOnly);
 if(!t||!level||c.hash!==t.hash||c.revision!==revision||c.duration!==t.duration||!windows[c.difficulty]||c.size!==room.size)throw Error("Invalid chart");
 const side=room.players.cherry.includes(uid)?"cherry":room.players.nova.includes(uid)?"nova":null;
 if(!side)throw Error("Not a participant");
 const slot=room.players[side].indexOf(uid),chart=level.chart;
 return Team.assignedRoute(chart.charts[c.difficulty],room.size,slot,chart.teamSections?.[c.difficulty]||[],room.id);
}
function validInput(q){return q&&Number.isSafeInteger(q.note)&&q.note>=0&&q.note<100000&&["left","up","down","right"].includes(q.direction)&&["press","release"].includes(q.edge)}
function submitInput(room,uid,q,now){
 if(!validInput(q)||!Number.isSafeInteger(now))throw Error("Invalid input");
 const route=routeFor(room,uid),n=route[q.note];
 if(room.status!=="scheduled"||now<room.startAt||now>=room.startAt+room.config.duration*1000)throw Error("Not playing");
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
function summary(room,uid){
 const route=routeFor(room,uid),events=Object.values(room.inputs?.[uid]||{}).filter(e=>Object.hasOwn(weight,e.grade));
 return {hits:events.filter(e=>e.grade!=="miss").length,judged:events.length,notes:route.length,points:Math.round(13000*events.reduce((a,e)=>a+weight[e.grade],0)/Math.max(1,route.length))};
}
// Final demonstration result: no settlement, rewards, rank or external writes.
function finalResult(room,now){
 if(room.status!=="scheduled"||!Number.isSafeInteger(now)||now<room.startAt+room.config.duration*1000)return null;
 const teams=Object.fromEntries(["cherry","nova"].map(side=>{
  const players=room.players[side].map(uid=>{const p=summary(room,uid);return {...p,misses:p.notes-p.hits};});
  return [side,{players,points:players.reduce((n,p)=>n+p.points,0)}];
 }));
 const winner=teams.cherry.points===teams.nova.points?"draw":teams.cherry.points>teams.nova.points?"cherry":"nova";
 return {winner,teams,endedAt:Math.ceil(room.startAt+room.config.duration*1000),experimental:true};
}
module.exports={routeFor,validInput,submitInput,summary,finalResult};
