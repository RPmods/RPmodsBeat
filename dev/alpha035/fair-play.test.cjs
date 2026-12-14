const assert=require("node:assert/strict");
require("./fair-play.js");

let time=0,exits=0;
const guard=globalThis.RPBFairPlay.createGuard(()=>exits++,()=>time);
const real={isTrusted:true},synthetic={isTrusted:false};

for(let i=0;i<1000;i++)assert.equal(guard.accept(real,true),true);
assert.equal(exits,0,"Identical timing and chords must not count against native input");
for(let i=0;i<10;i++)assert.equal(guard.accept(synthetic,false),false);
assert.equal(exits,0,"Synthetic input outside a running match cannot trigger an exit");

for(const delay of [0,100,1980,190]){
 time+=delay;
 assert.equal(guard.accept(synthetic,true),false);
}
assert.equal(exits,1,"Repeated synthetic input interrupts even with uneven timing");
assert.equal(guard.accept(real,true),false);
assert.equal(guard.accept(synthetic,true),false);
assert.equal(exits,1,"Only one interruption per match");

guard.reset();
assert.equal(guard.accept(real,true),true);
for(let i=0;i<10;i++){
 time+=5100;
 assert.equal(guard.accept(synthetic,true),false);
}
assert.equal(exits,1,"Sporadic synthetic events are blocked without interrupting");
for(let i=0;i<2;i++){
 time+=5100;assert.equal(guard.accept(synthetic,true),false);
}
assert.equal(exits,2,"Sustained synthetic input interrupts even when spaced out");
guard.reset();
assert.equal(guard.accept(real,true),true);
console.log("PASS native input, synthetic bursts, expiry, one exit per match and next-match recovery");
