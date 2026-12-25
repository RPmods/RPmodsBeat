import assert from "node:assert/strict";
import {createRequire} from "node:module";
const S=createRequire(import.meta.url)("./resonance-summon.js");
const kinds=["rare","epic","legendary","exotic"];
assert.deepEqual(kinds.map(r=>S.plan(r).duration),[840,1530,1880,2250]);
assert.deepEqual(kinds.map(r=>S.plan(r,false,true).duration),[620,980,1210,1460]);
assert.equal(S.plan("exotic",true,true).duration,180);
assert.ok(S.plan("exotic",false,false,10).duration > S.plan("exotic").duration);
for(const r of kinds)for(const lite of [false,true]){
 const {release,reveal,duration}=S.plan(r,false,lite);
 assert.ok(release>0&&release<reveal&&reveal<duration);
}
for(const r of kinds){assert.equal(S.plan(r).rarity,r);assert.equal(S.plan(r,true).duration,180);assert.equal(S.plan(r,true).reduced,true)}
assert.throws(()=>S.plan("invalid"));assert.throws(()=>S.plan("__proto__"));assert.equal(S.begin({rarity:"rare"}),1800);
console.log("PASS cinematic presentation plans: rarity, reduced motion, fallback");

for(const rarity of ['common','rare'])assert.deepEqual(S.spotlightIndices([{rarity}]),[]);
for(const rarity of ['epic','legendary','exotic'])assert.deepEqual(S.spotlightIndices([{rarity}]),[0]);
assert.deepEqual(S.spotlightIndices([{rarity:'rare'},{rarity:'epic'},{rarity:'legendary'},{rarity:'exotic'},{rarity:'rare'}]),[1,2,3]);
assert.deepEqual(S.spotlightIndices(Array.from({length:10},()=>({rarity:'epic'}))),[0,1,2,3,4,5,6,7,8,9]);
assert.deepEqual(S.spotlightIndices(Array.from({length:10},()=>({rarity:'exotic'}))),[0,1,2,3,4,5,6,7,8,9]);
console.log('PASS selective ten-pull cinematics and original reward order');

// Drive the production dialog with deterministic timers, including interruption.
class NodeStub {
 children=[];dataset={};style={setProperty(){}};nodes={};
 prepend(...items){this.children.unshift(...items);} append(...items){this.children.push(...items);}
 querySelector(key){return this.nodes[key]??=new NodeStub();}
 replaceChildren(){this.children=[];}
 getContext(){return null;} removeAttribute(){} setAttribute(){} focus(){} remove(){} addEventListener(){}
 showModal(){this.open=true;} close(){this.open=false;}
}
const timers=new Map();
let serial=0;
const doc={documentElement:{dataset:{pulseReveal:'still'}},body:new NodeStub(),
 createElement:()=>new NodeStub(),getElementById:()=>({dataset:{banner:'winter'}})};
const {runInNewContext}=await import('node:vm');
const {readFileSync}=await import('node:fs');
const env={document:doc,performance:{now:()=>0},setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id)};
runInNewContext(readFileSync(new URL('resonance-summon.js',import.meta.url),'utf8'),env);
const api=env.RPBSummon;
function drain(){
 while(timers.size){const [id,fn]=timers.entries().next().value;timers.delete(id);fn();}
}
const pulls=['rare','epic','rare','exotic','legendary','rare','rare','epic','rare','rare'].map((rarity,i)=>({rarity,item:{name:String(i)}}));
let ended=0;
const start=()=>api.begin({rarity:'exotic',count:10,pulls,skip:new NodeStub(),onSkip(){ended++;api.end();}});
assert.equal(start(),-1);
const dialog=doc.body.children.at(-1),cards=dialog.querySelector('.rpb-pull-signals').children;
assert.equal(dialog.dataset.theme,'winter');
assert.equal(cards[3].dataset.rarity,'mystery');
pulls[0].item.currency='coins';pulls[2].item.currency='tickets';
for(const i of pulls.keys()){
 drain();
 assert.equal(cards.filter(x=>x.dataset.revealed==='yes').length,i+1);
 assert.equal(dialog.dataset.rarity,pulls[i].rarity);
 const stage=dialog.children.find(n=>n.className==='rpb-prize-stage');
 assert.equal(stage.children.find(c=>c.className==='rpb-prize-counter').textContent,'RECOMPENSA '+(i+1)+' / 10');
 if(i===0||i===2)assert.equal(stage.children.find(c=>c.className==='rpb-prize-acquisition').textContent,'AÑADIDO A TU SALDO');
 stage.children.at(-1).onclick();
}
drain();
assert.equal(ended,1);
assert.deepEqual(cards.map(c=>c.dataset.rarity),pulls.map(p=>p.rarity));
start();api.end();assert.equal(timers.size,0);drain();assert.equal(ended,1);
console.log('PASS Winter mixed batch, concealed tiers, sequential arrivals and cancellation');

// Exercise the animation frame outside advance(), including currency between portraits.
doc.documentElement.dataset.pulseReveal='full';
let frame=null;
const poses=[];
env.requestAnimationFrame=fn=>{frame=fn;return 1;};
env.cancelAnimationFrame=()=>{frame=null;};
env.CherryMotion={update(_preview,character,_look,clip,_time,stamp){poses.push([character,clip,stamp]);}};
assert.equal(api.begin({rarity:'exotic',count:10,pulls,skip:new NodeStub(),
 renderArt:(_preview,item)=>item.currency?null:{character:'ruby',look:{}},
 onSkip(){ended++;api.end();}
}),-1);
const animatedStage=doc.body.children.at(-1).children.find(n=>n.className==='rpb-prize-stage');
for(const [i,pull] of pulls.entries()){
 drain();
 const before=poses.length;
 frame(100+i*30);
 if(pull.item.currency)assert.equal(poses.length,before);
 else assert.deepEqual(poses.at(-1),['ruby',pull.rarity==='rare'?'reward-rare':'reward-elite',i]);
 animatedStage.children.at(-1).onclick();
}
assert.equal(ended,2);
assert.equal(frame,null);
console.log('PASS animated ten-pull tracks the visible prize and stops at the summary');
