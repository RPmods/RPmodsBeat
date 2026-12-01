import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import vm from "node:vm";
const root=new URL("../../",import.meta.url);
const read=p=>readFileSync(new URL(p,root),"utf8");
const baseline="f784ee3f36b896abea3bdf72ea6631e76f98f98c";
const source=execFileSync("git",["show",baseline+":motion.js"],{cwd:root,encoding:"utf8"});
const window={};vm.runInNewContext(read("rig-data.js"),{window});
function load(src){const w={CBRigData:window.CBRigData};vm.runInNewContext(src,{window:w});return w.CherryMotion}
const old=load(source),next=load(read("alpha035-motion.js"));let poses=0,coords=0;
for(const c of Object.keys(window.CBRigData))for(const action of old.actions)for(const t of [0,.11,.37,.81,1.8,3.2]){
 const a=old.sample(action,t,1),b=old.vertices(c,a),n=next.vertices(c,next.sample(action,t,1));
 assert.equal(n.length,b.length);for(let i=0;i<b.length;i++)assert.equal(n[i],b[i],c+" "+action+" "+i);poses++;coords+=b.length;
}
console.log("PASS mesh equality",poses,"poses",coords,"coordinates");
const lobby=next.sample('idle-lobby',0);
assert.deepEqual(lobby,next.sample('idle-lobby',3.2));
assert.equal(next.sample('idle-lobby',.72).x,-8);
assert.equal(next.sample('idle-lobby',2.32).x,8);
assert.ok(Math.abs(next.sample('idle-lobby',3.199).x-lobby.x)<.001);
console.log("PASS lobby keyframes and seamless repeat");
const choreography=createRequire(import.meta.url)("./choreography.js");
const left=choreography.sample("strike-left",.13),right=choreography.sample("strike-right",.13);
assert.equal(left.x,-right.x);
assert.equal(left.la,-right.ra);
assert.ok(choreography.sample("strike-up",.15).y<0);
assert.ok(choreography.sample("strike-down",.14).y>0);
assert.ok(choreography.sample("recovery",.25).face<0);
assert.ok(choreography.sample("release",.12).fx>.5);
assert.ok(choreography.sample("reward-elite",.51).y<choreography.sample("reward-rare",.51).y);
assert.equal(choreography.sample("strike-right",1).x,0);
const sustained=choreography.hold("left",28);
assert.equal(sustained.x,-6);
assert.notEqual(sustained.y,choreography.hold("left",28.2).y);
const comboStrike=choreography.sample("strike-right",.13);
choreography.mixCombo(comboStrike,.32);
assert.equal(comboStrike.x,right.x);
assert.ok(comboStrike.face>right.face&&comboStrike.fx>right.fx);
for(const clip of ["greet","ready-beat","reward-elite","victory","defeat","wardrobe-spin"]){
 const duration=choreography.duration(clip);
 assert.ok(duration>0);
 for(let i=0;i<=60;i++){
  const frame=choreography.sample(clip,duration*i/60);
  assert.ok(Object.values(frame).every(Number.isFinite));
  assert.ok(frame.alpha>=0&&frame.alpha<=1);
 }
}
console.log("PASS authored key poses, mirroring, sustain, combo layering and interpolation");
const artistIds=Object.keys(window.CBRigData),base=()=>choreography.sample("greet",0);
const signatures=[];
for(const id of artistIds){
 const period=choreography.idlePeriod(id);
 assert.deepEqual(choreography.artist("idle-lobby",id,0,0,base()),choreography.artist("idle-lobby",id,period,0,base()));
 const gesture=choreography.artist("greet",id,.62,1,base());
 signatures.push(JSON.stringify([gesture.x,gesture.y,gesture.la,gesture.ra]));
 const frames=Array.from({length:80},(_,i)=>choreography.artist("idle-lobby",id,i/15,i/15,base()));
 assert.ok(frames.some(frame=>frame.blink>.64),id+" never blinks");
 assert.ok(frames.some(frame=>Math.abs(frame.hair)>.1),id+" has no follow-through");
 assert.ok(frames.every(frame=>Object.values(frame).every(Number.isFinite)));
 for(const asset of ["base-hd.webp","face-blink.webp"]) assert.ok(readFileSync(new URL(`assets/rig/${id}/${asset}`,root)).length>32);
}
assert.equal(new Set(signatures).size,artistIds.length);
console.log("PASS five avatar-specific idle, greeting, blink and follow-through tracks");

for(const [hostname,protocol,search,expected] of [["rpmods.github.io","https:","?rpb-emulator=1",false],["localhost","http:","",false],["localhost","http:","?rpb-emulator=1",true],["127.0.0.1","http:","?rpb-emulator=1",true],["example.org","http:","",false],["[::1]","http:","?rpb-emulator=1",false],["localhost","https:","?rpb-emulator=1",false],["localhost","http:","?rpb-emulator=0",false]]){
 const w={CB_FIREBASE:{projectId:"production"}},entry={hidden:true},document={readyState:"complete",getElementById:id=>id==="rpbOnlineDemoEntry"?entry:null};
 vm.runInNewContext(read("dev/alpha035/dev-guard.js"),{window:w,location:{hostname,protocol,search},URLSearchParams,document});
 assert.equal(!!w.CB_FIREBASE.useEmulators,expected);assert.equal(entry.hidden,!expected);assert.notEqual(w.CB_FIREBASE.projectId,"production");assert.equal(w.RPB_DEV_MODE,true);
}
console.log("PASS production isolation and guarded entry, eight host/protocol/query cases");
for(const path of ["index.html","alpha035.html","dev/alpha035/index.html"]){const src=read(path);const ids=[...src.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map(x=>x[1]);assert.equal(ids.length,new Set(ids).size,path+" duplicate ids");}
console.log("PASS HTML id uniqueness");
for(const path of ["alpha035-game.js","alpha035-online.js","alpha035-motion.js","alpha035-alpha-notice.js","dev/alpha035/studio-intro.js","dev/alpha035/dev-guard.js","dev/alpha035/perf.js"])new vm.Script(read(path),{filename:path});
console.log("PASS JavaScript syntax");

await import("./rank-transport.test.mjs");

 // A requestAnimationFrame timestamp can precede performance.now() in the same frame.
 // Exercise the actual production fade function with a strict HTMLMediaElement-like volume setter.
 {
 const src=read("alpha035-game.js");
 const start=src.indexOf("function fadeCelebration(token)"),end=src.indexOf("function stopCelebration()",start);
 assert.ok(start>=0&&end>start);
 let callback,volumes=[];
 const celebration={paused:false,set volume(v){assert.ok(Number.isFinite(v)&&v>=0&&v<=1,"Invalid audio volume "+v);volumes.push(v);}};
 const settings={volume:65};
 const context={celebration,settings,celebrationEpoch:1,celebrationRaf:0,state:"results",performance:{now:()=>100},clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),requestAnimationFrame:f=>{callback=f;return 1},cancelAnimationFrame:()=>{}};
 vm.runInNewContext(src.slice(start,end)+";fadeCelebration(1);",context);
 callback(87.3);assert.equal(volumes.at(-1),0);
 callback(600);assert.ok(Math.abs(volumes.at(-1)-.21125)<1e-9);
 callback(1200);assert.ok(Math.abs(volumes.at(-1)-.4225)<1e-9);
 settings.volume=-30;vm.runInNewContext("fadeCelebration(1)",context);callback(1200);assert.equal(volumes.at(-1),0);
 settings.volume=500;vm.runInNewContext("fadeCelebration(1)",context);callback(1200);assert.equal(volumes.at(-1),1);
 settings.volume=NaN;vm.runInNewContext("fadeCelebration(1)",context);callback(1200);assert.equal(volumes.at(-1),.325);
 console.log("PASS actual celebration fade: early timestamp and invalid volume preferences");
 }
