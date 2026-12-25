'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {timeline,progress}=require('./finale.js'),teams=require('../../alpha035-team33.js');
const weights={perfect:1,great:.8,good:.5,miss:0};
const base=Array.from({length:1300},(_,i)=>({t:Math.floor(i/2)/4,d:i%4}));
for(let size=2;size<=5;size++){
 const routes=Array.from({length:size},(_,i)=>teams.assignedRoute(base,size,i));
 const sizes=routes.map(r=>r.length);
 assert.ok(Math.max(...sizes)-Math.min(...sizes)<=26,sizes);
 for(const route of routes){
  assert.ok(route.length);
  for(let i=0;i<route.length;i+=2)assert.equal(route[i].t,route[i+1].t);
 }
 const members=[0,1].flatMap(side=>routes.map((notes,idx)=>{
  const events=notes.map(({t},i)=>({t,g:Object.keys(weights)[(i+side)%4]})).reverse();
  return {side,idx,notes,stats:{events}};
 }));
 const replay=timeline(members,weights,base.at(-1).t);
 for(const side of [0,1]){
  assert.equal(replay.graph[side].reduce((n,c)=>n+c.n,0),sizes.reduce((a,b)=>a+b));
 }
 for(const m of members){
  assert.equal(m.stats.events[0].t,m.notes.at(-1).t);
  const ordered=m.stats.events.slice().sort((a,b)=>a.t-b.t);
  for(const t of [0,1,5,9,20,73,80,110,163]){
   const events=ordered.filter(e=>e.t<=t),recent=events.filter(e=>e.t>t-9);
   const value=a=>a.reduce((s,e)=>s+weights[e.g],0);
   const view=replay.players.get(m)(t);
   let combo=0,max=0;
   for(const e of events){combo=e.g==='miss'?0:combo+1;max=Math.max(combo,max);}
   assert.equal(view.max,max);assert.equal(view.count,events.length);
   assert.equal(view.value,value(events));
   assert.equal(view.counts.miss,events.filter(e=>e.g==='miss').length);
   assert.ok(Math.abs(view.quality-value(recent)/Math.max(recent.length,1))<1e-9);
  }
 }
 console.log('PASS '+size+'v'+size+' · notes per player',sizes);
}
assert.ok(progress(true,false,false)<progress(false,true,false)&&progress(false,true,false)<5000);

// Exercise the real presenter without a Firebase connection or a second balance mutation.
const src=fs.readFileSync(__dirname+'/tempo.js','utf8');
const body=src.slice(src.indexOf(' const wallet='),src.indexOf(' function celebrate'));
const ids={},frames=[];
class Node {
 constructor(){this.children=[];this.dataset={};this.classList={add(){},remove(){}};}
 setAttribute(){} append(...nodes){this.children.push(...nodes);}
 after(node){ids[node.id]=node;} remove(){delete ids[this.id];}
}
const $=id=>ids[id],app={},profile={coins:90,tickets:3};
for(const id of ['game','rewardText','winnerStage'])ids[id]=new Node();
let time=0;
const build=new Function('window','CBGame','document','$','performance','requestAnimationFrame','cancelAnimationFrame','matchMedia','Image',body);
build(app,{profile:()=>profile},{createElement:()=>new Node()},$,{now:()=>time},fn=>frames.push(fn),()=>{},()=>({matches:false}),Node);
const ui=app.RPBWallet;
ui.award([40,2,0],'loss');
assert.ok(!$('rpbPayout'));
ui.reveal();ui.reveal();
assert.equal(frames.length,1);
const [,coin,ticket]=$('rpbPayout').children;
assert.equal(coin.children[2].textContent,'40');
frames.pop()(time=950);
assert.equal(coin.children[2].textContent,'90');assert.equal(ticket.children[2].textContent,'3');
assert.deepEqual(profile,{coins:90,tickets:3});
ui.clearReceipt();ui.award([90,3,0],'tie');ui.reveal();assert.ok(!$('rpbPayout'));
ui.award([0,0,0],'win');ui.reset();ui.reveal();assert.ok(!$('rpbPayout'));
console.log('PASS payout once, two currencies, no reward, reset');
