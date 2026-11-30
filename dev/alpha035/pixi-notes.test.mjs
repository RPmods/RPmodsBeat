import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),P=require("./pixi-notes.js");
const order=["left","up","down","right"];
let count=0;
for(const dir of order)for(const held of [false,true])for(const t of [1,2,3,5]){
 const note={d:dir,t:2,hold:2},hit=100,speed=30,width=400,size=40;
 const r=P.project(note,t,hit,speed,width,size,held,order);
 assert.equal(r.x,(order.indexOf(dir)+.5)*100);
 assert.equal(r.y,held?hit:hit+(t-2)*speed);
 assert.equal(r.tailY,hit+(t-4)*speed);
 assert.equal(r.tailH,held?Math.max(0,(4-t)*speed):60);
 assert.equal(r.tailW,size*.45);
 count++;
}
console.log("PASS Pixi note geometry",count,"cases");
