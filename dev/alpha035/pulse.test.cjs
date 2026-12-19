const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
require('./fair-play.js');

const summon=require('./resonance-summon.js');

test('Input dispatch is consumed once, with no precision or cadence threshold',()=>{
 const guard=RPBFairPlay.createGuard(()=>assert.fail('legitimate input'));
 const keys=globalThis.KeyboardEvent, pointers=globalThis.PointerEvent;
 try{
  globalThis.KeyboardEvent=class extends Event{get isTrusted(){return true} get eventPhase(){return 2}};
  globalThis.PointerEvent=class extends KeyboardEvent{};
  for(const e of [new KeyboardEvent('keydown'),new KeyboardEvent('keyup'),new PointerEvent('pointerdown'),new PointerEvent('pointercancel')]){
   assert.equal(guard.acceptLive(e,true),true);
   assert.equal(guard.acceptLive(e,true),false);
  }
  assert.equal(guard.acceptLive({isTrusted:true,type:'keydown'},true),false);
  for(let i=0;i<500;i++)assert.ok(guard.acceptLive(new KeyboardEvent('keydown'),true));
 }finally{globalThis.KeyboardEvent=keys;globalThis.PointerEvent=pointers}
});
test('Synthetic burst stops once, inactive events ignored, reset works',()=>{
 let stops=0;
 const guard=RPBFairPlay.createGuard(()=>stops++,()=>0);
 for(let i=0;i<20;i++)assert.equal(guard.acceptLive(new Event('keydown'),false),false);
 assert.equal(stops,0);
 for(let i=0;i<20;i++)assert.equal(guard.acceptLive(new Event('keydown'),true),false);
 assert.equal(stops,1);
 guard.reset();
 assert.ok(guard.accept({isTrusted:true},true));
});
test('Presentation respects reduced motion and preserves premium ordering',()=>{
 const pulls=['rare','exotic','epic','legendary'].map(rarity=>({rarity}));
 assert.deepEqual(summon.spotlightIndices(pulls),[1,2,3]);
 for(const {rarity} of pulls)for(const k of [1,10]){
  const p=summon.plan(rarity,true,false,k);
  assert.ok(p.duration<summon.plan(rarity,false,false,k).duration);
  assert.ok(p.release<p.reveal&&p.reveal<p.duration);
 }
});
test('Both game entry points expose the same controls exactly once',()=>{
 const read=file=>fs.readFileSync(path.join(__dirname,'../..',file),'utf8');
 const html=read('index.html');
 assert.equal(html,read('alpha035.html'));
 for(const id of ['settings','saveSettings','mobileOptions','pcOptions','controlSettings','audioSettings','redeemSettings'])
  assert.equal(html.split('id="'+id+'"').length,2);
});
