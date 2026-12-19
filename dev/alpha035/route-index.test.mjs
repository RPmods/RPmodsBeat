import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),R=require("./route-index.js");
const stage=require('../../stage32.js');
function compare(route,t,end){
 assert.deepEqual(R.cue(route,t,end,stage.cue),stage.cue(route,t,end));
}
const chord=[{t:3,hold:4},{t:3},{t:3.5},{t:5.5},{t:9}];
for(const note of chord)for(const offset of [-5,-.18,-.06,0,.18,.65,1.5,4.18])compare(chord,note.t+offset,12);
compare(chord,6,6);
let seed=713,count=0;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let k=0;k<70;k++){
 let t=0,route=Array.from({length:k*13},()=>{t+=Math.floor(rnd()*7)/10;return {t,hold:rnd()<.2?rnd()*9:0}});
 if(k%9===0)route.reverse();
 const times=[-3,0,t,t+10,...Array.from({length:80},()=>rnd()*(t+4)-2),...route.slice(0,20).map(n=>n.t)];
 for(const time of times){
  compare(route,time,t+15);
  const r=R.around(route,time);
  assert.equal(r.next,route.find(n=>n.t+(n.hold||0)>=time-.15));
  assert.equal(r.prev,route.reduce((last,n)=>n.t<=time?n:last,null));
  assert.equal(R.near(route,time),route.some(n=>n.t-time<=1&&n.t+(n.hold||0)>=time-.7));count++;
 }
}
R.clear();
console.log("PASS animation route lookup",count,"queries");
