import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as G from "./gacha-local.mjs";
const src=readFileSync(new URL("../../alpha035-game.js",import.meta.url),"utf8");
// Exercise the real banner selector and every addition to the live reward pools.
const start=src.indexOf("const pools=");
const end=src.indexOf("function gachaCard(",start);
assert.ok(start>=0 && end>start);
const catalog=src.slice(start,end);
const capacity=src.slice(src.indexOf("const crystalPrice="),src.indexOf("function syncWallet()"));
const spin=capacity+src.slice(src.indexOf("function spin(count)"),src.indexOf("$('spinGacha').onclick"));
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

for(const [roll,coins,tickets] of [[.05,155,0],[.12,150,1]]){
 const seq=[.8,roll],r=mockRun(1,[],{},true,"classic",()=>seq.shift());
 r.call(1);r.finish();r.finish();
 assert.equal(r.profile.tickets,tickets);assert.equal(r.profile.coins,coins);
 assert.equal(r.profile.gachaHistory.length,1);assert.equal(r.profile.owned.length,0);
 assert.equal(r.profile.rpbGacha.shards,0);assert.equal(r.saved(),1);
}
console.log("PASS wallet-only rewards and repeated reveal");
