import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const src=readFileSync(new URL("../../alpha035-game.js",import.meta.url),"utf8");
const begin=src.indexOf("function finishLoadingProgress(");
const end=src.indexOf("$('bootStart').onclick",begin);
assert.ok(begin>=0&&end>begin);
async function scenario(reduced,background,cancelAt,duration=5000){
 let now=0,id=0,done,scheduled=new Map(),frames=new Map();
 const bar={value:85,classList:{add(){},remove(){}}};
 const abort=new AbortController();
 const context={bar,duration,signal:abort.signal,performance:{now:()=>now},matchMedia:()=>({matches:reduced}),requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:i=>frames.delete(i),setTimeout:(fn,delay)=>{scheduled.set(++id,{fn,at:now+delay});return id},clearTimeout:i=>scheduled.delete(i)};
 const finish=vm.runInNewContext(src.slice(begin,end)+";finishLoadingProgress(bar,signal,duration)",context);
 finish.then(value=>done=value);
 async function advance(t){now=t;for(const [i,job] of [...scheduled])if(job.at<=now){scheduled.delete(i);job.fn()}if(!background){const pending=[...frames];frames.clear();for(const [,fn] of pending)fn(now)}await Promise.resolve()}
 if(cancelAt!==undefined){await advance(cancelAt);abort.abort();assert.equal(await finish,false);assert.ok(bar.value<100);assert.equal(scheduled.size,0);assert.equal(frames.size,0);return;}
 await advance(duration/2);assert.equal(done,undefined);assert.ok(bar.value<100);if(!reduced&&!background)assert.equal(bar.value,92.5);
 await advance(duration-1);assert.equal(done,undefined);assert.ok(bar.value<100);
 await advance(duration);assert.equal(await finish,true);assert.equal(bar.value,100);assert.equal(scheduled.size,0);assert.equal(frames.size,0);
}
await scenario(false,false);await scenario(true,false);await scenario(false,true);await scenario(false,false,1200);await scenario(true,true,1200);
assert.match(src,/if\(demoMatch\)\{if\(demoMatch\.room\.status==='loading'&&!/);
await scenario(false,false,undefined,180);await scenario(true,true,undefined,700);
console.log("PASS loading: 5 seconds, reduced motion, suspended frames, cancellation, synchronized recovery guard");

// Both sizes must exist for every wallpaper in the rotation.
const poolStart=src.indexOf("const newLoadingArt=["),poolEnd=src.indexOf("let loadingIndex=0;",poolStart);
const rotation=vm.runInNewContext(src.slice(poolStart,poolEnd)+";loadingRotation.map(x=>x.id)");
assert.deepEqual([...rotation].sort(),[
 "astral-raven","guizz-cyberstage","keey-neon","meli-velvet","neon-duel","pink-dream","pink-tide","studio-afterglow","wizz-winter-forest"
]);
for(const id of rotation){
 for(const suffix of ["","-mobile"]){
  const asset=readFileSync(new URL(`../../assets/ui/loading/${id}${suffix}.webp`,import.meta.url));
  assert.equal(asset.toString("ascii",8,12),"WEBP",id+suffix);
 }
}
console.log("PASS nine loading backgrounds with desktop and mobile assets");
