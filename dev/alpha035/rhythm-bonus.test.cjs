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
 const current={n:{t:5,d,hold:2}};
 fx.drawHold(current,5,400,100,40,dirs,()=>d);
 assert.notEqual(seen.dir,d);
 const key=seen.dir,initial=skill.charge;
 fx.tap(current,key,5,skill);assert.equal(skill.charge,initial);
 fx.tap(current,key,6.2,skill);fx.tap(current,key,6.2,skill);
 assert.equal(skill.charge,initial+5);assert.equal(seen,null);
}
skill.charge=99;play(10);assert.equal(skill.charge,100);
fx.drawHold({n:{t:1,d:'up',hold:2},assisted:true},1,400,100,40,dirs,()=>0);
assert.equal(seen,null);
console.log('PASS local streak, assist exclusion, cap, four lanes, timing and single award');
