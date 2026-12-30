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

// Empty spans are rests; ties use the denser section, then the earlier one.
const {highlight,traces,bufferedStart}=require('./finale.js');
assert.equal(highlight([],weights,80),null);
assert.equal(highlight([{t:5,g:'perfect'}],weights,0),null);
const notes=[{t:80,g:'perfect'},{t:9,g:'perfect'},{t:74,g:'perfect'},{t:32,g:'miss'}];
assert.deepEqual(highlight(notes,weights,80),{from:70,to:80,accuracy:100,count:2});
assert.deepEqual(highlight([{t:43,g:'miss'}],weights,80),{from:40,to:50,accuracy:0,count:1});
const paths=traces([{sum:1,n:1},{sum:0,n:0},{sum:0,n:1}]);
assert.equal(paths.length,2);
assert.equal(paths[0].stroke,'M0 10 L160 10 H320');
assert.equal(paths[1].stroke,'M640 106 L800 106 H960');
assert.deepEqual(traces([{sum:0,n:0}]),[]);
assert.equal(bufferedStart(null),null);
const video=Object.assign(new EventTarget(),{
 videoWidth:1280,readyState:4,duration:80,currentTime:80,muted:false,loop:true,playbackRate:1.1,
 buffered:{length:2,start:i=>[20,77][i],end:i=>[64,80][i]},
 getAttribute:key=>key==='src'?'song.webm':null,
 play(){this.paused=false;this.dispatchEvent(new Event('waiting'));return Promise.resolve()},
 pause(){this.paused=true}
});
assert.deepEqual(bufferedStart(video),{start:50,end:64});
assert.equal(bufferedStart({...video,buffered:{length:0}}),null);
assert.equal(bufferedStart({...video,readyState:1}),null);
assert.equal(bufferedStart({...video,error:{}}),null);
{
 const elements={},modal={},make=()=>({
  dataset:{},attrs:{},style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this.attrs[k]=v},
  children:[],append(...items){this.children.push(...items);for(const n of items)n.parentNode=this},
  replaceChildren(...items){this.children=[];this.append(...items)},
  before(item){item.parentNode=this.parentNode},querySelector(){return modal},focus(){this.focused=true}
 });
 const document={createElement:make,createElementNS:make,getElementById:id=>elements[id]??=make()};
 let reduce=false;
 const window={document,matchMedia:()=>({matches:reduce})};
 require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/finale.js','utf8'),{window});
 const api=window.RPBFinale,params={kind:'solo',video,film:true,events:notes,weights,end:80,combo:2,format:String};
 const best=api.mount(params);
 const host=make(),replay=api.timeline([{stats:{events:notes},side:0}],weights,80);
 const update=api.plot(host,replay,true,['A','B'],best);
 update(.5);
 const wave=host.children[1],svg=wave.children[0];
 assert.equal(wave.style['--scan'],'50%');
 assert.equal(svg.children[0].attrs.x,840);
 assert.equal(svg.children.filter(x=>x.attrs.stroke).length,1);
 api.plot(host,replay,false,['A','B'])(1);
 assert.equal(host.children[1].children[0].children.filter(x=>x.attrs.stroke).length,2);
 const {game,resultDetail,rpbResultAnalysis,recitalStats}=elements;
 assert.equal(resultDetail.parentNode,rpbResultAnalysis);
 assert.equal(recitalStats.children.length,3);
 assert.equal(recitalStats.children[0].children[1].textContent,'75,0 %');
 assert.equal(video.currentTime,50);assert.equal(video.muted,true);assert.equal(video.loop,false);
 assert.equal(game.dataset.recitalFilm,undefined);
 video.dispatchEvent(new Event('playing'));assert.equal(game.dataset.recitalFilm,'on');
 video.currentTime=64;video.dispatchEvent(new Event('timeupdate'));assert.equal(video.currentTime,50);
 api.reveal();assert.equal(game.dataset.recitalPhase,'score');assert.ok(elements.resultTitle.focused);
 video.dispatchEvent(new Event('waiting'));
 assert.equal(game.dataset.recitalFilm,undefined);assert.ok(video.paused);
 assert.equal(video.loop,true);assert.equal(video.muted,false);assert.equal(video.playbackRate,1.1);
 api.clear();assert.notEqual(resultDetail.parentNode,rpbResultAnalysis);
 api.mount(params);video.dispatchEvent(new Event('playing'));api.clear();api.clear();
 video.dispatchEvent(new Event('playing'));assert.deepEqual(game.dataset,{});
 reduce=true;video.currentTime=80;api.mount(params);assert.ok(video.paused);assert.equal(video.currentTime,80);
 reduce=false;api.mount({...params,film:false});assert.ok(video.paused);api.clear();
}
console.log('PASS recital accuracy, rests, film seek, fallback, replay cleanup, reduced motion');

{
 const levels=require('./trio.js'),chart=levels.find(level=>level.id==='unity').chart;
 const music=Object.assign(new EventTarget(),{currentTime:0,duration:NaN,ended:false});
 const intro={dataset:{song:'unity'}},lights=[];
 const nodes={music,intro,game:{classList:{toggle(){}}},unitySky:{style:{
  setProperty(name,value){assert.equal(name,'--sky-light');lights.push(value)}
 }}};
 const scenery=src.slice(src.indexOf('// Let the media clock drive scenery'));
 require('node:vm').runInNewContext(scenery,{
  window:{CHERRY_LEVELS:levels},document:{getElementById:id=>nodes[id]},
  MutationObserver:class{observe(){}}
 });
 const at=(time,event='timeupdate')=>{
  music.currentTime=time;music.dispatchEvent(new Event(event));return lights.at(-1);
 };
 assert.equal(lights[0],0);
 assert.equal(at(3),.5);
 assert.equal(at(chart.outroStart),1);
 assert.ok(at(214)>.95,'Unity used to go black at 3:34');
 let previous=1;
 for(let t=chart.outroStart+.25;t<chart.duration;t+=.25){
  const light=at(t);
  assert.ok(light>0&&light<previous,'Unity must fade gradually at '+t);
  previous=light;
 }
 assert.equal(at(chart.duration),0);
 assert.equal(at((chart.outroStart+chart.duration)/2,'seeked'),.5);
 music.duration=235;
 assert.equal(at(235,'durationchange'),0);
 music.duration=237;
 assert.equal(at(chart.duration),0);
 music.ended=true;assert.equal(at(235,'ended'),0);
 music.ended=false;assert.equal(at(0,'emptied'),0);assert.equal(at(6,'playing'),1);
 intro.dataset.song='dreamers';const writes=lights.length;
 at(215);assert.equal(lights.length,writes);
 console.log('PASS Unity scenery fades across the entire outro, including seeks and replays');
}
