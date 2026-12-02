import assert from "node:assert/strict";
import {createRequire} from "node:module";
const S=createRequire(import.meta.url)("./resonance-summon.js");
const kinds=["rare","epic","legendary","exotic"];
assert.deepEqual(kinds.map(r=>S.plan(r).duration),[4400,5000,5600,6200]);
assert.deepEqual(kinds.map(r=>S.plan(r,false,true).duration),[3600,3900,4200,4600]);
assert.equal(S.plan("exotic",true,true).duration,2100);
assert.ok(S.plan("exotic",false,false,10).duration > S.plan("exotic").duration);
for(const r of kinds)for(const lite of [false,true]){
 const {release,reveal,duration}=S.plan(r,false,lite);
 assert.ok(release>0&&release<reveal&&reveal<duration);
}
for(const r of kinds){assert.equal(S.plan(r).rarity,r);assert.equal(S.plan(r,true).duration,2100);assert.equal(S.plan(r,true).reduced,true)}
assert.throws(()=>S.plan("invalid"));assert.throws(()=>S.plan("__proto__"));assert.equal(S.begin({rarity:"rare"}),1800);
console.log("PASS cinematic presentation plans: rarity, reduced motion, fallback");

for(const rarity of ['common','rare','epic'])assert.deepEqual(S.spotlightIndices([{rarity}]),[]);
for(const rarity of ['legendary','exotic'])assert.deepEqual(S.spotlightIndices([{rarity}]),[0]);
assert.deepEqual(S.spotlightIndices([{rarity:'rare'},{rarity:'epic'},{rarity:'legendary'},{rarity:'exotic'},{rarity:'rare'}]),[2,3]);
assert.deepEqual(S.spotlightIndices(Array.from({length:10},()=>({rarity:'epic'}))),[]);
assert.deepEqual(S.spotlightIndices(Array.from({length:10},()=>({rarity:'exotic'}))),[0,1,2,3,4,5,6,7,8,9]);
console.log('PASS selective ten-pull cinematics and original reward order');
