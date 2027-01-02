/* Run from the repository root with node dev/alpha035/studio-check.cjs. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const schema=require('../../chart-schema.js');
const team=require('../../alpha035-team33.js');
const studio=require('./studio-routes.js');
const expert=require('./expert-routes.js');
const rhythm=require('./rhythm-tools.js');
const summon=require('./resonance-summon.js');
const source=fs.readFileSync(path.join(__dirname,'../../alpha035-game.js'),'utf8').replaceAll('\r','');
function section(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert(a>=0&&b>a,start);
 return source.slice(a,b);
}
const noop=()=>{};
const element=()=>({classList:{contains:()=>false,add:noop,remove:noop},querySelector:()=>form,
 get valueAsNumber(){return Number(this.value)},close(){this.open=false},showModal(){this.open=true}});
const form={},elements=new Map(),$=id=>{
 if(!elements.has(id))elements.set(id,element());
 return elements.get(id);
};
const counts={unity:929,dreamers:497,'hana-ni-natte':793};
const inputs=[
 section('function grade(delta)','function retrigger('),
 section('function mark(n,','function botAdvance('),
 section('function press(d)','function setFrame(')
].join('\n');
// Exercise the shipped input functions, replacing only media, UI and the score sink.
function replay(route,early=-1){
 const events=[],notes=route.map((n,id)=>({...n,id})),music={currentTime:0};
 const game={state:'playing',held:new Set(),settings:{offset:0},notes,music,cursor:0,activeHold:null,
  laneHolds:new Map(),p:{},skill:{start:-1,end:-1},windows:{hard:[.03,.06,.105,.15]},diff:'hard',
  hudStart:()=>0,skillActive:()=>false,skillHUD:noop,skillTick:noop,resumeGrace:0,independentLanes:()=>true,
  demoMatch:null,onlineMatch:null,boardBurst:noop,$,judge:(p,side,n,g)=>events.push([n.id,g])};
 vm.runInNewContext(inputs,game);
 const actions=notes.flatMap(n=>[[n.t,'press',n.d],[n.t+(early===n.id ? .01 : n.hold||.01),'release',n.d]]);
 for(const [t,fn,d] of actions.sort((a,b)=>a[0]-b[0])){
  music.currentTime=t;game[fn](d);
 }
 game.advance(1000,1000);
 assert.equal(events.length,notes.length);
 assert.equal(new Set(events.map(e=>e[0])).size,notes.length);
 for(const [id,g] of events)assert.equal(g,id===early?'miss':'perfect','Note '+id);
 assert.equal(game.laneHolds.size,0);
}
const hash=vm.runInNewContext('('+section('function chartHash(c)','\n')+')',{CBTeam33:team});
for(const {id,chart} of require('./trio.js')){
 const before=JSON.stringify(chart),local=studio.build(id,chart),route=local.charts.hard;
 const releases=new Map();
 for(const n of route)if(n.hold){
  if(releases.has(n.t))assert.equal(n.hold,releases.get(n.t),id+' split release at '+n.t);
  releases.set(n.t,n.hold);
 }
 assert.equal(route.length,counts[id]);assert.equal(local.charts.normal,chart.charts.normal);
 assert.equal(local.charts.easy,chart.charts.easy);
 assert.deepEqual(schema.validate(local,true,{soloExpert:true}).errors,[]);
 assert.equal(JSON.stringify(chart),before);
 assert.equal(hash(chart),expert.onlineTracks[id].hash);
 assert.equal(expert.hash(hash(chart),expert.expand(id,chart)),expert.onlineHashes[id]);
 assert.notEqual(hash(local),expert.onlineHashes[id]);
 assert(route.every(n=>local.teamSections.hard.some(s=>s.start<=n.t&&n.t<s.end)));
 replay(route);
 replay(rhythm.randomRoute(route,()=>.41));
 for(let size=2;size<=5;size++){
  for(let i=0;i<size;i++)replay(team.assignedRoute(route,size,i,local.teamSections.hard,'studio'));
 }
 console.log(id,route.length,'notes, local',hash(local),'online',expert.onlineHashes[id]);
}
// Replay the shipped Level Studio export with the same input paths as a real Solo run.
{
 const ctx={window:{}};
 const dir='assets/levels/virtual-love-privet-privet-2009-tanin-jazz/';
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../',dir,'data.js'),'utf8'),ctx);
 const [single]=ctx.window.RPBSoloSingles;
 const chart=JSON.parse(JSON.stringify(single.chart)),route=chart.charts.hard;
 assert.equal(single.path,dir);
 assert.equal(single.cover,dir+'cover.webp');
 assert.deepEqual(schema.validate(chart,true,{soloExpert:true}).errors,[]);
 assert.equal(chart.bpm,120);
 assert.equal(route.length,578);
 assert.equal(route.filter(n=>n.hold).length,37);
 assert(route.every(n=>n.t+n.hold<=chart.duration));
 assert.equal(require('./media-manifest.js')[dir+'song.mp3'].bytes,fs.statSync(path.join(__dirname,'../../',dir,'song.mp3')).size);
 for(const name of ['wallpaper.webp','cover.webp']){
  const data=fs.readFileSync(path.join(__dirname,'../../',dir,name));
  assert.equal(data.toString('ascii',8,12),'WEBP');
 }
 replay(route);
 replay(route,route.findIndex(n=>n.hold>.25));
 console.log('PASS Virtual Love, 578 inputs, 37 holds and early release');
}
const chord=['up','left','right','down'].map((d,i)=>({d,t:1,hold:i*.3}));
replay([...chord,{d:'up',t:1.2,hold:0}],2);
const buyer={coins:405,tickets:1};
let writes=0;
const shop={profile:buyer,CBOnline:{busy:false},window:{},spinBusy:false,num:String,$,
 store:{set:()=>writes++},refreshBannerStatus:noop};
vm.runInNewContext(section('const crystalPrice=',"let summonPool="),shop);
const submit=()=>form.onsubmit({preventDefault:noop});
$('buyTicket').onclick();assert.equal($('crystalQty').valueAsNumber,1);
$('crystalMax').onclick();assert.equal($('crystalQty').valueAsNumber,10);
$('crystalCancel').onclick();submit();assert.equal(writes,0);
$('buyTicket').onclick();submit();submit();
assert.deepEqual(buyer,{coins:365,tickets:2});assert.equal(writes,1);
$('buyTicket').onclick();
for(const value of [10,0,1.2,-1,NaN]){
 $('crystalQty').value=value;$('crystalQty').oninput();submit();assert.equal(writes,1);
}
$('crystalMax').onclick();submit();assert.deepEqual(buyer,{coins:5,tickets:11});assert.equal(writes,2);
buyer.coins=400;buyer.tickets=99999999;
assert.equal(shop.availableCrystals(),1);
$('buyTicket').onclick();shop.profile={coins:600,tickets:2};submit();assert.equal(writes,2);
assert.deepEqual(summon.spotlightIndices(['rare','epic','rare','exotic'].map(rarity=>({rarity}))),[1,3]);
for(const lite of [false,true]){
 const common=summon.plan('rare',false,lite),exotic=summon.plan('exotic',false,lite);
 assert(common.release>=1000&&common.reveal<2300);
 assert(exotic.release>common.reveal&&exotic.reveal<4500);
}
console.log('Independent lanes, early release, shop and prize timing OK');

// A dense input burst should allocate a single canvas and schedule one frame.
{
 let created=0,pending=null,rings=0;
 const ctx={clearRect:noop,setTransform:noop,beginPath:noop,moveTo:noop,lineTo:noop,
  stroke:noop,fill:noop,arc:()=>rings++};
 const board={append(el){el.parentNode=this}};
 const api={document:{createElement(){created++;return {style:{},getContext:()=>ctx}}},
  window:{},devicePixelRatio:2,settings:{deviceProfile:'pc'},$:()=>board,
  particleCount:n=>n,effectsAllowed:()=>true,CB31:{directions:['left','up','right','down']},
  requestAnimationFrame:fn=>{assert(!pending);pending=fn;return 1},
  cancelAnimationFrame:()=>pending=null,performance:{now:()=>0}};
 const fx=vm.runInNewContext(section('const hitFX=', 'const buttonTargets=')+'hitFX',api);
 function frame(t){const fn=pending;pending=null;fn(t)}
 fx.reset();fx.emit('up','tap');fx.emit('up','perfect');frame(8);assert.equal(rings,1);
 rings=0;
 for(let j=0;j<1000;j++)fx.emit(api.CB31.directions[j%4],'perfect','combo');
 frame(60);assert.equal(rings,12);frame(500);assert.equal(pending,null);assert.equal(created,1);
 console.log('1000 hits, 1 canvas, 12 bursts, no idle frames');
}
// Verify the actual reveal chain using a deterministic clock and stand-in DOM.
function reveal(kinds,skip=false,handsFree=false){
 let time=0,finished=0,scene;
 const timers=new Set(),actors=[],selectors=new Map();
 function node(tag){
  const el={tag,children:[],style:{setProperty:noop},dataset:{},setAttribute:noop,removeAttribute:noop,
   addEventListener:noop,prepend:noop,append(...args){this.children.push(...args)},replaceChildren:noop,
   focus:noop,close:noop,remove:noop,showModal:noop,getContext:()=>null,
   querySelector(name){if(!selectors.has(name))selectors.set(name,node('div'));return selectors.get(name)}};
  actors.push(el);if(tag==='dialog')scene=el;return el;
 }
 const api={document:{documentElement:node('html'),body:node('body'),getElementById:()=>null,createElement:node},
  requestAnimationFrame:()=>1,cancelAnimationFrame:noop,performance:{now:()=>time},
  setTimeout(fn,ms){const t={fn,at:time+ms};timers.add(t);return t},clearTimeout:t=>timers.delete(t)};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'resonance-summon.js'),'utf8'),api);
 const pulls=kinds.map(kind=>({rarity:kind==='coins'?'rare':kind,item:{currency:kind==='coins'?'coins':null,name:kind}}));
 const onSkip=()=>{finished++;api.RPBSummon.end()};
 const rarity=kinds.find(k=>k==='exotic')||'rare';
 assert.equal(api.RPBSummon.begin({pulls,count:pulls.length,rarity,skip:node('button'),onSkip}),-1);
 if(skip)onSkip();
 while(timers.size){
  const next=[...timers].sort((a,b)=>a.at-b.at)[0];timers.delete(next);time=next.at;next.fn();
  if(!handsFree&&scene.dataset.phase==='prize')actors.find(x=>x.className?.includes('rpb-prize-next')).onclick();
 }
 assert.equal(finished,1);
 if(!skip)assert.equal(selectors.get('.rpb-pull-signals').children.filter(x=>x.dataset.revealed==='yes').length,kinds.length);
 return time;
}
for(const kind of ['rare','coins']){
 const clicked=reveal([kind]),automatic=reveal([kind],false,true);
 assert.equal(clicked,summon.plan('rare').reveal+225);
 assert.equal(automatic,clicked+1250);
}
assert(reveal(['rare','coins','exotic','rare','rare','coins','epic','coins','rare','coins'])<9300);
assert.equal(reveal(['exotic'],true),0);
console.log('Currency, individual cards, mixed ten-pull and skip OK');
