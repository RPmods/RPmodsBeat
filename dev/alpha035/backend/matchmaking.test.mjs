import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const {planMatch,reserveMatch,respondReservation,expireReservations,openRoom,respondRoom,expireRooms,pruneHistory}=createRequire(import.meta.url)("./matchmaking.cjs");
const {tracks,revision,configFor}=createRequire(import.meta.url)("./catalog.cjs");
const levels=JSON.parse(readFileSync(new URL("../../../levels.js",import.meta.url),"utf8").replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;\s*$/,""));
const team=readFileSync(new URL("../../../alpha035-team33.js",import.meta.url),"utf8");
assert.equal(revision,team.match(/const revision='([^']+)'/)[1]);
const expected=levels.filter(x=>!x.eventOnly&&x.serverMatchmaking!==false).map(x=>{let h=2166136261;const str=revision+"|"+JSON.stringify(x.chart);for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);return {id:x.id,title:x.chart.title,duration:x.chart.duration,hash:(h>>>0).toString(16)}});
assert.deepEqual(tracks,expected);
assert.deepEqual(configFor("same-id","normal",5),configFor("same-id","normal",5));
console.log("PASS server catalog exact parity with original song charts and team revision");
const now=100000;
const group=(id,size,ratings,extra={})=>({id,size,mode:"ranked",createdAt:now-1000,difficulty:"any",players:ratings.map((mmr,i)=>({uid:id+"_"+i,mmr,simulated:false})),...extra});
for(let size=1;size<=5;size++){
 const a=group("a",size,[1000]),q=Array.from({length:2*size-1},(_,i)=>group("q"+i,size,[1000]));
 const r=planMatch(a,q,now);assert.equal(r.players.cherry.length,size);assert.equal(r.players.nova.length,size);assert.equal(new Set([...r.players.cherry,...r.players.nova]).size,2*size);assert.equal(r.gap,0);
}
const a=group("a",3,[1000,1100]),b=group("b",3,[1050,1050,1050]),c=group("c",3,[1050]);
const r=planMatch(a,[b,c],now);assert.deepEqual(r.cherry,["a","c"]);assert.deepEqual(r.nova,["b"]);
assert.equal(planMatch(a,[b],now),null);
assert.equal(planMatch(a,[b,{...c,mode:"casual"}],now),null);
assert.equal(planMatch({...a,difficulty:"hard"},[b,{...c,difficulty:"easy"}],now),null);
assert.equal(planMatch(a,[b,{...c,players:[{uid:"a_0",mmr:1050,simulated:false}]}],now),null);
assert.equal(planMatch(a,[b,{...c,players:[{uid:"bot",mmr:1050,simulated:true}]}],now),null);
const solo=group("solo",1,[1000]),far=group("far",1,[1400]);assert.equal(planMatch(solo,[far],now),null);assert.ok(planMatch({...solo,createdAt:now-10000},[far],now));
console.log("PASS real-team planner: 1v1–5v5, premades, MMR window, difficulty, duplicate and bot exclusion");

const stateFor=groups=>({groups:Object.fromEntries(groups.map(g=>[g.id,g])),reservations:{}});
for(let size=1;size<=5;size++){
 const groups=Array.from({length:2*size},(_,i)=>group("g"+i,size,[1000]));
 const initial=stateFor(groups),snapshot=JSON.stringify(initial);
 let {state,reservation}=reserveMatch(initial,"g0","matchA",now);
 assert.ok(reservation);assert.equal(reservation.status,"pending");
 assert.equal(JSON.stringify(initial),snapshot);
 assert.equal(reserveMatch(state,"g1","matchB",now).reservation,null);
 assert.deepEqual(reserveMatch(state,"g0","matchA",now).reservation,reservation);
 assert.throws(()=>reserveMatch(state,"g1","matchA",now),/conflict/);
 assert.throws(()=>respondReservation(state,"matchA","stranger",true,now),/participant/);
 const uids=[...reservation.players.cherry,...reservation.players.nova];
 for(const uid of uids){
  const response=respondReservation(state,"matchA",uid,true,now+1);
  state=response.state;
  assert.equal(respondReservation(state,"matchA",uid,true,now+1).state,state);
 }
 assert.equal(state.reservations.matchA.status,"ready");
 assert.equal(reserveMatch(state,"g0","matchC",now+60000).reservation,null);
}
const premades=[group("p",2,[1000,1000]),group("q",2,[1000,1000]),group("r",2,[1000,1000],{players:[{uid:"p_0",mmr:1000,simulated:false},{uid:"r_1",mmr:1000,simulated:false}]}),group("s",2,[1000,1000])];
let pending=reserveMatch(stateFor(premades),"p","offer",now,5000);
assert.ok(pending.reservation);
assert.equal(reserveMatch(pending.state,"r","other",now).reservation,null);
const expired=expireReservations(pending.state,now+5000);
assert.equal(expired.reservations.offer.status,"expired");
assert.equal(respondReservation(expired,"offer","p_0",true,now+5000).reservation.status,"expired");
assert.ok(reserveMatch(expired,"p","retry",now+5000).reservation);
const declined=respondReservation(pending.state,"offer","p_0",false,now+1);
assert.equal(declined.reservation.status,"declined");
assert.equal(declined.state.groups.p,undefined);
assert.ok(declined.state.groups.q);
assert.ok(reserveMatch(declined.state,"q","newOffer",now+1).reservation);
console.log("PASS reservation locks, idempotency, authorization, expiry, decline and unanimous acceptance 1v1–5v5");

for(let size=1;size<=5;size++){
 const groups=Array.from({length:2*size},(_,i)=>group("roomg"+i,size,[1000]));
 let {state,reservation}=reserveMatch(stateFor(groups),"roomg0","roomA",now);
 assert.throws(()=>openRoom(state,"roomA",now),/not ready/);
 const uids=[...reservation.players.cherry,...reservation.players.nova];
 for(const uid of uids)state=respondReservation(state,"roomA",uid,true,now+1).state;
 state=openRoom(state,"roomA",now+2);
 assert.equal(openRoom(state,"roomA",now+3),state);
 assert.deepEqual(state.rooms.roomA.players,reservation.players);
 const config=state.rooms.roomA.config;assert.equal(config.size,size);assert.equal(config.difficulty,reservation.difficulty);
 assert.throws(()=>respondRoom(state,"roomA",uids[0],"loaded",now+3,{...config,hash:"wrong"}),/Chart mismatch/);
 assert.throws(()=>respondRoom(state,"roomA","outsider","loaded",now+3),/participant/);
 assert.equal(expireRooms(state,now+60002).rooms.roomA.status,"loading");
 const waiting=expireRooms(state,now+180002);
 assert.equal(waiting.rooms.roomA.status,"closed");
 assert.equal(waiting.reservations.roomA.status,"closed");
 assert.equal(Object.keys(waiting.groups).length,0);
 for(const uid of uids){
  state=respondRoom(state,"roomA",uid,"loaded",now+10,config);
  assert.equal(respondRoom(state,"roomA",uid,"loaded",now+11,config),state);
 }
 assert.equal(state.rooms.roomA.status,"scheduled");
 assert.equal(state.rooms.roomA.startAt,now+5010);
 assert.equal(reserveMatch(state,"roomg0","otherRoom",now+60000).reservation,null);
 const timed=expireRooms(state,now+900010);
 assert.equal(timed.rooms.roomA.status,"closed");
 const left=respondRoom(state,"roomA",uids[0],"leave",now+20);
 assert.equal(left.rooms.roomA.reason,"participant-left");
 assert.equal(left.reservations.roomA.status,"closed");
 assert.equal(Object.keys(left.groups).length,0);
 const end=Math.ceil(state.rooms.roomA.startAt+config.duration*1000);
 const first=respondRoom(state,"roomA",uids[0],"leave",end);
 assert.equal(first.rooms.roomA.status,"scheduled");
 assert.deepEqual(first.rooms.roomA.departed,[uids[0]]);
 assert.equal(respondRoom(first,"roomA",uids[0],"leave",end+1),first);
 assert.equal(first.reservations.roomA.status,"ready");
 const ticket={...groups[0],createdAt:end,lastSeen:end};
 const peerTicket={...group("newpeer",size,[1000]),createdAt:end,lastSeen:end};
 let next={...first,groups:{[ticket.id]:ticket,[peerTicket.id]:peerTicket}};
 for(const uid of uids.slice(1))next=respondRoom(next,"roomA",uid,"leave",end+2);
 assert.equal(next.rooms.roomA.reason,"completed");
 assert.deepEqual(next.groups[ticket.id],ticket);
 assert.deepEqual(next.groups[peerTicket.id],peerTicket);
 assert.equal(pruneHistory(next,end+2+899999).rooms.roomA.status,"closed");
 const pruned=pruneHistory(next,end+2+900000);
 assert.equal(pruned.rooms.roomA,undefined);
 assert.equal(pruned.reservations.roomA,undefined);
 assert.deepEqual(pruned.groups,next.groups);

}
console.log("PASS room handoff, immutable rosters, load barrier, common start, expiry and release 1v1–5v5");

const Team=createRequire(import.meta.url)("../../../alpha035-team33.js");
let routeCases=0;
for(const {chart} of levels.filter(x=>!x.eventOnly))for(const diff of ["easy","normal","hard"])for(let size=1;size<=5;size++){
 const base=chart.charts[diff],sections=chart.teamSections?.[diff]||[],seed="room-canonical";
 const snapshot=JSON.stringify(base);
 const expected=size===1?[base]:size===2?Team.splitRoutes(base,size):Team.plan(base,size,sections,seed).routes;
 const routes=Array.from({length:size},(_,slot)=>Team.assignedRoute(base,size,slot,sections,seed));
 assert.deepEqual(routes,expected);
 assert.deepEqual(routes,Array.from({length:size},(_,slot)=>Team.assignedRoute(base,size,slot,sections,seed)));
 assert.equal(JSON.stringify(base),snapshot);
 assert.ok(routes.every(route=>route.every((n,i)=>i===0||route[i-1].t<=n.t)));
 if(size<=2)assert.equal(routes.flat().length,base.length);
 else assert.equal(new Set(routes.flat().map(n=>n.teamIndex)).size,base.length);
 routeCases+=size;
}
assert.throws(()=>Team.assignedRoute([],5,5),/Invalid route/);
console.log("PASS canonical personal route assignments across "+routeCases+" song/difficulty/slot cases");

const Gameplay=createRequire(import.meta.url)("./gameplay-demo.cjs");
for(let size=1;size<=5;size++){
 const config=configFor("input-test-"+size,"normal",size),uid="testA0";
 let room={id:"input-test-"+size,config,size,status:"scheduled",startAt:1000000,players:{cherry:Array.from({length:size},(_,i)=>"testA"+i),nova:Array.from({length:size},(_,i)=>"testB"+i)}};
 const route=Gameplay.routeFor(room,uid),i=route.findIndex(n=>!n.hold),note=route[i],at=room.startAt+Math.round(note.t*1000),q={note:i,direction:note.d,edge:"press"};
 assert.throws(()=>Gameplay.submitInput(room,"foreign",q,at),/participant/);
 assert.throws(()=>Gameplay.submitInput(room,uid,q,room.startAt-1),/Not playing/);
 assert.throws(()=>Gameplay.submitInput(room,uid,q,at-500),/timing/);
 assert.throws(()=>Gameplay.submitInput(room,uid,{...q,direction:note.d==="left"?"right":"left"},at),/Wrong note/);
 room=Gameplay.submitInput(room,uid,{...q,points:999999,grade:"perfect"},at);
 assert.equal(Gameplay.summary(room,uid).hits,1);
 assert.deepEqual(Gameplay.summary(room,uid).lastAction,{note:i,at,direction:note.d,grade:"perfect"});
 assert.equal(Gameplay.summary(room,"testB0").lastAction,null);
 assert.equal(Gameplay.submitInput(room,uid,q,at+10),room);
 assert.equal(Gameplay.summary(room,"testB0").hits,0);
 const hold=route.findIndex(n=>n.hold>0);
 if(hold>=0){
  const n=route[hold],start=room.startAt+Math.round(n.t*1000),end=room.startAt+Math.round((n.t+n.hold)*1000),input={note:hold,direction:n.d,edge:"press"};
  room=Gameplay.submitInput(room,uid,input,start);
  assert.equal(Gameplay.summary(room,uid).hits,1);
  const released=Gameplay.submitInput(room,uid,{...input,edge:"release"},end);
  assert.equal(Gameplay.summary(released,uid).hits,2);
  assert.equal(Gameplay.submitInput(released,uid,{...input,edge:"release"},end+10),released);
  if(end-start>100)assert.equal(Gameplay.summary(Gameplay.submitInput(room,uid,{...input,edge:"release"},start+10),uid).hits,1);
 }
}
console.log("PASS demo input: server clock, note ownership, holds, duplicate and tampered points");

for(let size=1;size<=5;size++){
 const config=configFor("result-test-"+size,"normal",size),uid="a0";
 let room={id:"result-test-"+size,config,size,status:"scheduled",startAt:1000000,players:{cherry:Array.from({length:size},(_,i)=>"a"+i),nova:Array.from({length:size},(_,i)=>"b"+i)}};
 const end=Math.ceil(room.startAt+config.duration*1000);
 assert.equal(Gameplay.finalResult(room,end-1),null);
 assert.equal(Gameplay.finalResult(room,end).winner,"draw");
 const route=Gameplay.routeFor(room,uid),i=route.findIndex(n=>!n.hold),n=route[i],q={note:i,direction:n.d,edge:"press"};
 room=Gameplay.submitInput(room,uid,q,room.startAt+Math.round(n.t*1000));
 const result=Gameplay.finalResult(room,end);
 assert.equal(result.winner,"cherry");assert.equal(result.teams.cherry.players[0].misses,route.length-1);
 assert.equal(result.teams.nova.points,0);assert.deepEqual(Gameplay.finalResult(room,end+1000),result);
 assert.throws(()=>Gameplay.submitInput(room,uid,q,end),/Not playing/);
 assert.equal(Gameplay.finalResult({...room,status:"closed"},end),null);
 const sealed=Gameplay.sealResult(room,end);
 assert.deepEqual(sealed.final,result);
 assert.equal(Gameplay.sealResult(sealed,end+100),sealed);
 assert.equal(Gameplay.sealResult(room,end-1),room);
 assert.throws(()=>Gameplay.submitInput(sealed,uid,q,room.startAt+Math.round(n.t*1000)),/Not playing/);
 assert.deepEqual(Gameplay.finalResult({...sealed,status:"closed"},end+1),result);

}
console.log("PASS demo final results: all five sizes, draw, winner, misses, immutable score and no early result");

let holdCases=0;
for(let size=1;size<=5;size++){
 const id="hold-expire-"+size,config=configFor(id,"normal",size),uid="a0";
 let room={id,config,size,status:"scheduled",startAt:1000000,players:{cherry:Array.from({length:size},(_,i)=>"a"+i),nova:Array.from({length:size},(_,i)=>"b"+i)}};
 const route=Gameplay.routeFor(room,uid),i=route.findIndex(n=>n.hold>0&&n.t+n.hold+2<config.duration);
 if(i<0)continue;
 const n=route[i],at=room.startAt+Math.round(n.t*1000),end=room.startAt+Math.round((n.t+n.hold)*1000),q={note:i,direction:n.d,edge:"press"};
 room=Gameplay.submitInput(room,uid,q,at);
 assert.deepEqual(Gameplay.pendingHolds(room,uid),[{note:i,direction:n.d,endAt:end}]);
 assert.deepEqual(Gameplay.pendingHolds(room,"b0"),[]);
 assert.equal(Gameplay.expireHolds(room,end+1500),room);
 const expired=Gameplay.expireHolds(room,end+1501);
 assert.equal(expired.inputs[uid][i].grade,"miss");
 assert.equal(expired.inputs[uid][i].expired,true);
 assert.equal(room.inputs[uid][i].grade,undefined);
 assert.equal(Gameplay.summary(expired,uid).hits,0);
 assert.equal(Gameplay.summary(expired,uid).judged,1);
 assert.deepEqual(Gameplay.pendingHolds(expired,uid),[]);
 assert.equal(Gameplay.expireHolds(expired,end+1600),expired);
 assert.equal(Gameplay.submitInput(expired,uid,{...q,edge:"release"},end+1600),expired);
 assert.equal(Gameplay.finalResult(room,Math.ceil(room.startAt+config.duration*1000)).teams.cherry.players[0].judged,1);
 holdCases++;
}
assert.ok(holdCases>0,"Expected at least one canonical hold");
console.log("PASS abandoned holds expire exactly once, remain private and never grant points ("+holdCases+" formats)");

for(let size=1;size<=5;size++){
 const id="cache-check-"+size,config=configFor(id,"normal",size);
 const room={id,config,size,players:{cherry:Array.from({length:size},(_,i)=>"a"+i),nova:Array.from({length:size},(_,i)=>"b"+i)}};
 const chart=levels.find(x=>x.id===config.song).chart;
 for(let slot=0;slot<size;slot++){
  const route=Gameplay.routeFor(room,"a"+slot);
  assert.deepEqual(route,Team.assignedRoute(chart.charts[config.difficulty],size,slot,chart.teamSections?.[config.difficulty]||[],id));
  assert.equal(route,Gameplay.routeFor(room,"b"+slot));
  assert.ok(Object.isFrozen(route));
  if(route.length)assert.ok(Object.isFrozen(route[0]));
 }
 assert.throws(()=>Gameplay.routeFor({...room,config:{...config,hash:"wrong"}},"a0"),/Invalid chart/);
 assert.throws(()=>Gameplay.routeFor(room,"foreign"),/participant/);
}
console.log("PASS immutable cached routes preserve original chart and membership validation for all five formats");

for(let size=1;size<=5;size++){
 const id="team-score-"+size,config=configFor(id,"normal",size);
 let room={id,config,size,status:"scheduled",startAt:1000000,players:{cherry:Array.from({length:size},(_,i)=>"a"+i),nova:Array.from({length:size},(_,i)=>"b"+i)}};
 const chart=levels.find(x=>x.id===config.song).chart,base=chart.charts[config.difficulty];
 const plan=size>=3?Team.plan(base,size,chart.teamSections?.[config.difficulty]||[],id):null;
 assert.deepEqual(Gameplay.teamScores(room),{cherry:{base:0,bonus:0,total:0},nova:{base:0,bonus:0,total:0}});
 if(plan){
  const shared=plan.slots.findIndex(slots=>slots.length>1);assert.ok(shared>=0);
  for(const slot of plan.slots[shared]){
   const uid="a"+slot,route=Gameplay.routeFor(room,uid),i=route.findIndex(n=>n.teamIndex===shared),n=route[i];
   const q={note:i,direction:n.d,edge:"press"};
   room=Gameplay.submitInput(room,uid,q,room.startAt+Math.round(n.t*1000));
   if(n.hold)room=Gameplay.submitInput(room,uid,{...q,edge:"release"},room.startAt+Math.round((n.t+n.hold)*1000));
   if(slot!==plan.slots[shared].at(-1))assert.equal(Gameplay.teamScores(room).cherry.bonus,0);
  }
  assert.ok(Gameplay.teamScores(room).cherry.bonus>0);
 }
 const inputs={};
 for(const uid of room.players.cherry)inputs[uid]=Object.fromEntries(Gameplay.routeFor(room,uid).map((n,i)=>[i,{grade:"perfect"}]));
 const perfect={...room,inputs};
 const expected=plan&&plan.sharedWeight>0?Team.baseMax+Team.bonusMax:Team.baseMax;
 assert.equal(Gameplay.teamScores(perfect).cherry.total,expected);
 assert.equal(Gameplay.teamScores(perfect).nova.total,0);
 const final=Gameplay.sealResult(perfect,Math.ceil(room.startAt+config.duration*1000)).final;
 assert.equal(final.teams.cherry.points,expected);
 assert.equal(final.teams.cherry.bonus,expected-Team.baseMax);
 assert.equal(final.winner,"cherry");
}
console.log("PASS canonical team scoring 1v1–5v5: shared notes require every assigned player, base and bonus caps, identical sealed results");

{
 const id="sparse-receipts",config=configFor(id,"easy",1),room={id,config,size:1,status:"scheduled",startAt:1000000,players:{cherry:["a"],nova:["b"]},inputs:{a:[null,{grade:"perfect",pressedAt:1000100},null]}};
 assert.equal(Gameplay.summary(room,"a").hits,1);
 assert.equal(Gameplay.pendingHolds(room,"a").length,0);
 assert.equal(Gameplay.expireHolds(room,1000200),room);
 assert.ok(Gameplay.teamScores(room).cherry.total>0);
}
console.log("PASS sparse Firebase receipts do not corrupt score or hold processing");
