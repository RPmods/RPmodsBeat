const assert=require("node:assert/strict");
const fs=require("node:fs");
const C=require("../../chart-schema.js"),E=require("./expert-routes.js"),R=require("./rhythm-tools.js");
const Team=require("../../alpha035-team33.js"),Core=require("./spark-core.js");
const legacy=require("./backend/catalog.cjs").tracks;
const source=C.parse(fs.readFileSync(require.resolve("../../levels.js"),"utf8"));
source.push(require("./gera-po-level.js").level);
const expected={aiscream:696,nakano:737,"yokai-watch-ed-1":712,"asphyxia-co-shu-nie":652,"yokai-gera-gera-po":354};
const identity=n=>[n.t,n.d,n.hold];
for(const level of source.filter(l=>Object.hasOwn(expected,l.id))){
 const original=C.withAlphaChords(level),snapshot=JSON.stringify(original);
 const edited=E.expand(level.id,original),before=original.charts.hard,after=edited.charts.hard;
 assert.equal(after.length,expected[level.id],level.id);
 const simultaneous=new Map();
 for(const {t} of after)simultaneous.set(t,(simultaneous.get(t)||0)+1);
 assert.ok([...simultaneous.values()].includes(2),level.id+" has double chords");
 assert.ok([...simultaneous.values()].includes(3),level.id+" has triple chords");
 const tripleTime=[...simultaneous.keys()].find(t=>simultaneous.get(t)===3);
 const triple=after.filter(n=>n.t===tripleTime).map(n=>({...n,done:false}));
 for(const {d} of [...triple].reverse()){
  const {note}=C.chordTarget(triple,triple.findIndex(n=>!n.done),d,tripleTime+.02,.105);
  assert.equal(note?.d,d,level.id+" accepts the chord in reverse key order");
  note.done=true;
 }
 assert.equal(JSON.stringify(original),snapshot);
 assert.deepEqual(C.validate(edited,true).errors,[]);
 assert.deepEqual(edited.charts.easy,original.charts.easy);
 assert.deepEqual(edited.charts.normal,original.charts.normal);
 assert.deepEqual(edited.timing,original.timing);
 assert.deepEqual(edited.teamSections,original.teamSections);
 assert.deepEqual(after.filter(n=>n.hold).map(identity),before.filter(n=>n.hold).map(identity));
 assert.equal(after[0].t,before[0].t);
 assert.equal(after.at(-1).t,before.at(-1).t);
 const warnings=c=>C.validate(c,true).warnings.filter(w=>w.d==="hard").length;
 assert.ok(warnings(edited)<=warnings(original),level.id);
 const span=after.at(-1).t-after[0].t,oldTimes=new Set(before.map(n=>n.t+"|"+n.d));
 const growth=[0,0,0];
 for(const n of after)if(!oldTimes.has(n.t+"|"+n.d))growth[Math.min(2,Math.floor((n.t-after[0].t)*3/span))]++;
 assert.ok(growth[2]>growth[0],level.id);

 const ordinary=R.markRush(after.map(n=>({...n})),"hard",after);
 const competitive=R.markRush(after.map(n=>({...n})),"hard",after,true);
 assert.deepEqual(competitive.map(identity),after.map(identity));
 assert.ok(competitive.filter(n=>n.rush).length>ordinary.filter(n=>n.rush).length,level.id);
 const rush=competitive.filter(n=>n.rush);
 assert.ok(rush.every(n=>!n.hold&&after.filter(q=>q.t===n.t).length===1));
 assert.ok(rush.at(-1).rush>rush[0].rush);
 const pinned=legacy.find(t=>t.id===level.id);
 if(pinned){
  const upgraded=E.hash(pinned.hash,edited);
  assert.equal(upgraded,E.onlineHashes[level.id]);
  assert.notEqual(upgraded,pinned.hash);
  for(let size=1;size<=5;size++){
   const config={song:level.id,hash:upgraded,difficulty:"hard",size,publicMatch:true};
   assert.equal(E.queueKey(config),size+"_public_hard_expert036");
   assert.equal(E.queueKey({...config,hash:pinned.hash}),size+"_public_hard");
   assert.equal(E.isOnlineVersion({...config,difficulty:"normal"}),false);
   const room=Core.buildRoom(edited,config,"012345ABCDEF",Team);
   for(let slot=0;slot<size;slot++){
    const local=Team.assignedRoute(Core.roomLanes(after,"012345ABCDEF"),size,slot,edited.teamSections?.hard||[],"012345ABCDEF");
    assert.deepEqual(room.routes[slot].map(identity),local.map(identity),[level.id,size,slot]);
   }
  }
 }
}
console.log("PASS five Expert routes, progression, holds, legacy isolation, competitive rush and 1v1–5v5 route parity");
