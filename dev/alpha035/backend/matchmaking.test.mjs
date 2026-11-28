import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {planMatch}=createRequire(import.meta.url)("./matchmaking.cjs");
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
