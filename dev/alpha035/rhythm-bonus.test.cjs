const assert=require('node:assert/strict');
const {create}=require('./rhythm-bonus.js');
let seen;
const fx=create({note:b=>seen=b,hide:()=>seen=null,message(){},reset(){},hit(){}});
const skill={charge:0},dirs=['left','up','down','right'];
const play=(n,local=true)=>{for(let i=0;i<n;i++)fx.grade('perfect',false,skill,local)};
play(10,false);assert.equal(skill.charge,0);
fx.reset(); play(9);fx.grade('great',false,skill,true);play(9);
fx.grade('perfect',true,skill,true);play(9);assert.equal(skill.charge,0);
play(1);assert.equal(skill.charge,15);
for(const d of dirs){
 const current={n:{t:5,d,hold:1.3}};
 fx.drawHold(current,5,400,100,40,dirs,()=>d);
 assert.notEqual(seen.dir,d);
 const key=seen.dir,initial=skill.charge;
 fx.tap(current,key,5,skill);assert.equal(skill.charge,initial);
 fx.tap(current,key,5.819,skill);fx.tap(current,key,5.819,skill);
 assert.equal(skill.charge,initial+5);assert.equal(seen,null);
}
skill.charge=99;play(10);assert.equal(skill.charge,100);
fx.drawHold({n:{t:1,d:'up',hold:2},assisted:true},1,400,100,40,dirs,()=>0);
assert.equal(seen,null);
console.log('PASS local streak, assist exclusion, cap, four lanes, timing and single award');
const visible=new Map(), messages=[];
const echo=create({note:(b,y)=>visible.set(b.id,{...b,y}),hide:id=>id===undefined?visible.clear():visible.delete(id),message:t=>messages.push(t),reset(){},hit(){}});
for(const length of [.84,.9,1.5,2.6]){
 const hold={n:{d:'up',t:0,hold:length}};
 echo.drawHold(hold,0,300,50,45,dirs,d=>d,t=>t*100);
 const beats=[...visible.values()];
 assert.equal(beats.length,length<.85?0:length<1.48?1:length<2.35?2:3);
 assert.equal(new Set(beats.map(b=>b.dir)).size,beats.length);
 skill.charge=0;
 for(const b of beats){
  assert.notEqual(b.dir,'up');
  assert.equal(b.y,300-b.time*100);
  assert.ok(b.time<=length-.20);
  assert.equal(echo.tap(hold,'up',b.time,skill,true),false);
  assert.equal(echo.tap(hold,b.dir,b.time,skill,true),true);
  assert.equal(echo.tap(hold,b.dir,b.time,skill,true),false);
 }
 assert.equal(skill.charge,0);
 echo.drawHold(hold,length,300,50,45,dirs,d=>d);
 assert.equal(visible.size,0);
 echo.reset();
}
assert.equal(messages.length,6);
console.log('PASS simultaneous notes, separate lanes, practice scroll and unaltered online charge');
