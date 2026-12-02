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

const T=require("./rhythm-tools.js");
for(const mode of ["wave","random"]){
 const curve=T.scrollCurve(mode,180,()=>.8),note={d:"left",t:90,hold:1.2};
 const projectAt=t=>P.project(note,t,100,30,400,40,false,order,when=>(curve.position(when)-curve.position(t))*30);
 assert.equal(projectAt(90).y,100);
 assert.ok(projectAt(89.9).y<100&&projectAt(90.1).y>100);
 assert.ok(projectAt(90).tailH>0);
 const held=P.project(note,90.5,100,30,400,40,true,order,when=>(curve.position(when)-curve.position(90.5))*30);
 assert.equal(held.y,100);assert.ok(held.tailH>0);
 assert.ok(projectAt(89.5).y<projectAt(89.6).y);
}
console.log("PASS variable speed GPU hit and hold geometry");

const rush={d:"left",t:3,hold:0,rush:1.65},regular={...rush,rush:1};
assert.equal(P.project(rush,3,100,30,400,40,false,order).y,100);
assert.ok(P.project(rush,2.5,100,30,400,40,false,order).y<P.project(regular,2.5,100,30,400,40,false,order).y);
console.log("PASS rush geometry reaches receptor at original timestamp");
