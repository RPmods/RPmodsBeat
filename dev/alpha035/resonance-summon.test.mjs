import assert from "node:assert/strict";
import {createRequire} from "node:module";
const S=createRequire(import.meta.url)("./resonance-summon.js");
const kinds=["rare","epic","legendary","exotic"];
assert.deepEqual(kinds.map(r=>S.plan(r).duration),[2400,3100,3900,4700]);
for(const r of kinds){assert.equal(S.plan(r).rarity,r);assert.equal(S.plan(r,true).duration,180);assert.equal(S.plan(r,true).reduced,true)}
assert.throws(()=>S.plan("invalid"));assert.throws(()=>S.plan("__proto__"));assert.equal(S.begin({rarity:"rare"}),1800);
console.log("PASS cinematic presentation plans: rarity, reduced motion, fallback");
