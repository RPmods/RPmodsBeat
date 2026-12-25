import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as G from "./gacha-local.mjs";
import Atelier from "./atelier.js";
const src=readFileSync(new URL("../../alpha035-game.js",import.meta.url),"utf8");
// Exercise the real banner selector and every addition to the live reward pools.
const start=src.indexOf("const pools=");
const end=src.indexOf("function gachaCard(",start);
assert.ok(start>=0 && end>start);
const catalog=src.slice(start,end);
const capacity=src.slice(src.indexOf("const crystalPrice="),src.indexOf("function syncWallet()"));
const cleanup=src.slice(src.indexOf("const pendingPrizes="),src.indexOf("let historyKey="));
const spin=capacity+cleanup+src.slice(src.indexOf("function spin(count)"),src.indexOf("$('spinGacha').onclick"));
function mockRun(balance,known=[],startPity={},mode=true,banner="classic",rng=()=>.999){
 const profile={tickets:balance,coins:150,owned:[...known],gachaHistory:[],rpbGacha:{pity:startPity,shards:0}},nodes=new Map();let timer,cleared=0,saved=0;
 function el(){return {dataset:{},style:{setProperty(){}},classList:{add(){},remove(){}},children:[],hidden:false,append(...c){this.children.push(...c)},replaceChildren(){this.children=[]}}}
 const $=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
 const module={...G,rollBatch:(d,b,n,v)=>G.rollBatch(d,b,n,v,rng)};
 const f=new Function("profile","summonPool","RPBGacha","window","$","document","store","syncWallet","localBannerMode","lookup","own","grantItem","gachaCard","rarityLabel","renderGachaHistory","renderInventory","renderShop","refreshBannerStatus","setTimeout","clearTimeout","pullOne","let spinBusy=false;"+catalog+spin+";return spin;");
 const call=f(profile,banner,module,{RPBGacha:module},$,{createElement:el},{set(){saved++}},()=>{},()=>mode,id=>({id,name:id,exclusive:true}),id=>profile.owned.includes(id),item=>profile.owned.push(item.id),el,{rare:"Raro",epic:"Épico",legendary:"Legendario",exotic:"Exótico"},()=>{},()=>{},()=>{},()=>{},fn=>{timer=fn;return 1},()=>{cleared++},()=>{throw Error("Legacy draw must not run")});
 return {profile,$,call,finish:()=>timer?.(),saved:()=>saved,cleared:()=>cleared}
}
let r=mockRun(10);r.call(10);assert.equal(r.profile.tickets,0);assert.equal(r.profile.gachaHistory.length,10);assert.equal(r.saved(),1);assert.equal(r.profile.rpbGacha.pity["exotic-galaxy"].epic,0);assert.equal(r.profile.rpbGacha.shards,8);assert.equal(r.$("rpbGachaSkip").hidden,false);r.call(1);assert.equal(r.saved(),1);r.$("rpbGachaSkip").onclick();assert.equal(r.$("rpbGachaSkip").hidden,true);const cleared=r.cleared();r.finish();assert.equal(r.cleared(),cleared);assert.equal(r.$("gachaReveal").children[0].children.length,10);assert.equal(r.$("gachaReveal").children[0].children[1].dataset.duplicate,"true");console.log("PASS actual spin function: debit, history, duplicate shards, skip idempotency");
r=mockRun(1,[],{limited:{exotic:59,epic:0,guaranteed:true}},true,"shark");
r.call(1);
assert.equal(r.profile.tickets,0);
assert.deepEqual(r.profile.owned,["exotic-shark"]);
assert.equal(r.profile.gachaHistory[0].rarity,"exotic");
assert.equal(r.profile.rpbGacha.pity["exotic-shark"].exotic,0);
assert.equal(r.saved(),1);
console.log("PASS Pink Tide uses the limited guarantee and debits exactly once");
r=mockRun(0);r.call(1);assert.equal(r.saved(),0);assert.equal(r.profile.gachaHistory.length,0);console.log("PASS actual spin function: insufficient funds");

// Exercise the actual exchange handler so retries cannot drive shards below zero.
{
 const code=src.slice(src.indexOf('function exchangeShards()'),src.indexOf('window.RPBCollection='));
 let saves=0,profile={tickets:0,coins:150,rpbGacha:{shards:36,pity:{standard:{exotic:12}}}};
 const node={textContent:''},online={busy:false},window={};
 const build=new Function('profile','CBOnline','window','store','$','syncWallet','refreshBannerStatus','spinBusy',code+';return exchangeShards;');
 const handler=busy=>build(profile,online,window,{set(){saves++;}},()=>node,()=>{},()=>{},busy);
 const exchange=handler(false);
 for(let i=0;i<4;i++)exchange();
 assert.equal(profile.rpbGacha.shards,6);assert.equal(profile.tickets,3);assert.equal(saves,3);
 assert.equal(profile.coins,150);assert.equal(profile.rpbGacha.pity.standard.exotic,12);
 profile.rpbGacha.shards=10;handler(true)();assert.equal(profile.rpbGacha.shards,10);
 window.RPBAccountProfile={guard:()=>false};exchange();assert.equal(profile.rpbGacha.shards,10);
 console.log('PASS shard exchange: exact cost, insufficient funds, busy state and account guard');
}

for(const [roll,coins,tickets,shards] of [[.05,155,0,0],[.12,150,1,0],[.18,160,0,0],[.30,150,0,2],[.36,150,0,5]]){
 const seq=[.8,roll],r=mockRun(1,[],{},true,"classic",()=>seq.shift());
 r.call(1);r.finish();r.finish();
 assert.equal(r.profile.tickets,tickets);assert.equal(r.profile.coins,coins);
 assert.equal(r.profile.gachaHistory.length,1);assert.equal(r.profile.owned.length,0);
 assert.equal(r.profile.rpbGacha.shards,shards);assert.equal(r.saved(),1);
 assert.equal(r.profile.shards,undefined);assert.equal(r.profile.gachaHistory[0].duplicate,false);
}
console.log("PASS wallet-only rewards and repeated reveal");

// Run the same lookup, bundle and trial functions used by both fitting-room views.
{
 const slice=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
 const costumes=slice("const catalog=","function migrateCosmetics");
 const styles=slice("const lookup=id=>","function paint(");
 const trial=slice("function previewLook(","function tryStyle(");
 const profile={char:'ruby',owned:[],looks:{ruby:{cloth:'blue',hair:'rose',eyes:'amber',accessory:'moon'}}};
 const motion={appearance:()=>({outfit:'original'})};
 const {catalog,trialLook,lookFor}=new Function('RPBAtelier','profile','CherryMotion','charNames',
   costumes+styles.split('\n')[0]+'\n'+trial+';return {catalog,trialLook,lookFor};'
 )(Atelier,profile,motion,{});
 const snapshot=JSON.stringify(profile);
 for(const item of catalog){
  const who=item.character||'ruby',original=lookFor(who),look=trialLook(item,who);
  assert.ok(Atelier.labels[item.slot],item.id);
  if(item.slot==='set'){
   for(const part of item.parts){
    const piece=catalog.find(i=>i.id===part);
    assert.ok(piece,part);assert.equal(look[piece.slot],piece.value,item.id);
   }
  }else{
   for(const key of ['cloth','hair','eyes','accessory']){
    assert.equal(look[key],item.slot===key?item.value:original[key],item.id);
   }
  }
 }
 assert.equal(JSON.stringify(profile),snapshot);
 assert.equal(Atelier.normalize('  ÍNDIGO  '),'indigo');
 profile.looks.ruby.cloth='shark';
 assert.equal(trialLook({slot:'eyes',value:'rose'},'ruby').cloth,'original');
 assert.equal(trialLook({slot:'accessory',value:'bow'},'ruby').cloth,'shark');
 assert.equal(profile.looks.ruby.cloth,'shark');
 console.log("PASS fitting without mutation across",catalog.length,"catalog items, search and fixed outfits");
}

// The collection reported by a player had 78 pieces. Only the mounted page
// should request portraits, even if search and navigation run in the same frame.
{
 const list=Array.from({length:78},(_,i)=>({id:i,name:'Índigo '+i,slot:i%2?'hair':'cloth',desc:'',price:45}));
 const first=Atelier.pageOf(list,'',0,8),last=Atelier.pageOf(list,'',9,8);
 assert.equal(first.pages,10);
 assert.equal(first.visible.length,8);
 assert.equal(last.visible.length,6);
 assert.deepEqual(Atelier.pageOf(list,'  indigo 57 ',9,8).visible,[list[57]]);
 assert.equal(Atelier.pageOf(list,'cabello',0,4).total,39);
 assert.deepEqual(Atelier.pageOf(list,'no matches',0,4).visible,[]);
 for(const cap of [3,4,6,8,10]){
  const all=[];
  for(let i=0;i<Math.ceil(list.length/cap);i++)all.push(...Atelier.pageOf(list,'',i,cap).visible);
  assert.deepEqual(all,list);
 }
 const frames=[],painted=[],queue=Atelier.portraitQueue(fn=>frames.push(fn));
 const host={isConnected:true,closest:()=>null};
 const show=page=>queue(host,page.visible.map(item=>()=>painted.push(item.id)));
 show(first);show(last);
 assert.equal(painted.length,0);
 assert.equal(frames.length,1);
 frames.shift()();assert.deepEqual(painted,[72,73]);
 while(frames.length)frames.shift()();
 assert.deepEqual(painted,[72,73,74,75,76,77]);
 show(first);host.isConnected=false;frames.shift()();
 assert.equal(painted.length,6);
 host.isConnected=true;host.closest=()=>({});show(first);frames.shift()();
 assert.equal(painted.length,6);
 assert.equal(frames.length,0);
 console.log('PASS 78-item wardrobe, page sizes, accents, frame budget and cancelled thumbnails');
}
{
 const hidden={open:false,dataset:{}},requested=[];
 const history=src.slice(src.indexOf('function renderGachaHistory()'),src.indexOf('let featurePage='));
 const renderHistory=new Function('$',history+';return renderGachaHistory;')(id=>{requested.push(id);return hidden});
 renderHistory();hidden.open=true;hidden.dataset.panel='rates';renderHistory();
 assert.deepEqual(requested,['rpbGachaDetails','rpbGachaDetails']);
 const render=src.slice(src.indexOf('function renderGacha(){'),src.indexOf('function exchangeShards()'));
 const nodes={gachaTrack:{dataset:{}}},profile={tickets:5,char:'ruby'};
 const renderBanner=new Function('$','profile','gachaDetails','localBannerMode','availableCrystals','refreshBannerStatus','queuePortraits',
   "const pageId='gacha',spinBusy=false,summonPool='all';"+render+";return renderGacha;"
 );
 const jobs=[];
 for(const local of [true,false]){
  hidden.open=false;
  renderBanner(id=>nodes[id]??={},profile,hidden,()=>local,()=>1,()=>{},(el,tasks)=>jobs.push(...tasks))();
  assert.equal(nodes.spinGacha.disabled,false);
  assert.equal(nodes.spinTen.disabled,true);
  assert.equal(jobs.length,local?0:1);
 }
 assert.equal(nodes.featuredRewards,undefined);assert.equal(nodes.gachaHistory,undefined);
 console.log('PASS gacha entry updates balances without constructing hidden rewards or history');
}
