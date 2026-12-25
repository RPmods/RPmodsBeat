import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import * as C from "./core.mjs";
import * as P from "./progression.mjs";
import * as G from "./gacha-local.mjs";
const check=(v,label)=>{if(!v)throw Error(label);console.log("PASS "+label)};
const now=Date.UTC(2026,10,28,12);
const profile={coins:150,tickets:10,owned:["legacy"],looks:{ruby:{cloth:"original"}},gachaHistory:[]};
const result={id:"real-1",completed:true,noteCount:100,judged:100,perfect:100,combo:100,accuracy:95,versus:true,win:true,expert:true};
check(P.record(profile,result,now),"record completed actual-result shape");
check(!P.record(profile,result,now),"ignore duplicate result ID");
check(!P.record(profile,{...result,id:"partial",judged:80},now),"reject incomplete route");
check(!P.record(profile,{...result,id:"afk",accuracy:0},now),"reject AFK route");
check(!P.record(profile,{...result,id:"forfeit",forfeit:true},now),"reject forfeits");
check(P.claim(profile,{type:"mission",id:"daily-perfect"},now)&&profile.coins===300,"claim adds to existing game coins");
check(!P.claim(profile,{type:"mission",id:"daily-perfect"},now)&&profile.coins===300,"same claim cannot pay twice");
check(P.claim(profile,{type:"mission",id:"daily-versus"},now)&&profile.tickets===11,"claim preserves legacy tickets field");
check(!P.claim(profile,{type:"mission",id:"daily-perfect"},now+86400000),"new day no stale rewards");
check(P.view(profile,"day",now).season.length===0&&P.view(profile,"season",now).season.length===50,"season track only in season view");
check(P.claim(profile,{type:"season",level:1},now)&&profile.coins===800,"season rewards credited");
check(profile.owned.length===1&&profile.owned[0]==="legacy"&&profile.looks.ruby.cloth==="original","legacy cosmetics and looks untouched");
const pools={exotic:["exotic-galaxy","zomby-nexus"],legendary:["legend-nebula","legend-rose","zomby-astral","zomby-night"],epic:["set-ocean","set-plum","zomby-starmap","zomby-void"],rare:["accessory-moon","accessory-notes","accessory-bow","eyes-aqua","eyes-violet","cloth-gold","hair-peach","hair-silver","hair-rose","cloth-blue","cloth-crimson","eyes-emerald","eyes-rose"]};
const classic=G.bannerFor("classic",pools),zomby=G.bannerFor("zomby",pools),standard=G.bannerFor("all",pools);
let data={},draw;
for(let i=0;i<79;i++){draw=G.rollBatch(data,classic,1,120-i,()=>.999);data={pity:draw.pity}}
check(G.bannerStatus(data,classic).exotic===79,"80th draw is due");
draw=G.rollBatch(data,classic,1,41,()=>.999);data={pity:draw.pity};
check(draw.result[0].id==="zomby-nexus"&&G.bannerStatus(data,classic).guaranteed,"50/50 loss");
check(G.bannerStatus(data,zomby).since===0,"different featured banner independent");
for(let i=0;i<39;i++){draw=G.rollBatch(data,classic,1,40-i,()=>.999);data={pity:draw.pity}}
check(G.bannerStatus(data,classic).rate===1,"120 hard guarantee");
draw=G.rollBatch(data,classic,1,1,()=>.999);
check(draw.result[0].id===classic.featured&&G.bannerStatus(draw,classic).since===0,"featured resets");
check(G.rollBatch({},classic,1,1,()=>.5).result[0].rarity==="rare","normal rare pool");
for(const [v,id] of [[.05,"bc-five"],[.12,"bcr-one"],[.18,"bc-ten"],[.3,"es-two"],[.36,"es-five"]]){
 const seq=[.7,v];check(G.rollBatch({},classic,1,1,()=>seq.shift()).result[0].id===id,"currency "+id);
}
const permanent=G.rollBatch({pity:{standard:{exotic:79,epic:0,guaranteed:true}}},standard,1,1,()=>.999);
check(permanent.result[0].id==="zomby-nexus"&&!permanent.pity.standard.guaranteed,"permanent has no featured 50/50");
const ten=G.rollBatch({},classic,10,10,()=>.999);
check(ten.result.length===10&&ten.result[9].rarity==="epic","epic minimum every ten with real catalog");
check(ten.result.every(r=>pools[r.rarity].includes(r.id)),"only real catalog IDs drawn");
check(ten.result[9].duplicateShards===3,"duplicate shard reward by rarity");
let blocked=false;try{G.rollBatch({},classic,10,9)}catch{blocked=true}check(blocked,"insufficient balance rejected before debit");
blocked=false;try{G.rollBatch({},classic,1,1,()=>1)}catch{blocked=true}check(blocked,"invalid random value rejected");

const winterPools={exotic:["winter-set-ruby"],legendary:["winter-set-guizz"],epic:["winter-set-neko","winter-set-zomby"],rare:["winter-item-snowflake","winter-item-bell","winter-item-candy"]};
const winter=G.bannerFor("winter",pools,winterPools);
check(winter.group==="limited"&&winter.featured==="winter-set-ruby","winter has a featured exotic");
const guaranteed=G.rollBatch({pity:{limited:{exotic:59,epic:0,guaranteed:true}}},winter,1,1,()=>0);
check(guaranteed.result[0].id==="winter-set-ruby","winter featured guaranteed");
check(JSON.stringify(G.bannerFor("all",pools,winterPools))===JSON.stringify(standard),"permanent pool unchanged");
check(JSON.stringify(G.bannerFor("classic",pools,winterPools))===JSON.stringify(classic),"astral pool unchanged");
check(JSON.stringify(G.bannerFor("zomby",pools,winterPools))===JSON.stringify(zomby),"Zomby pool unchanged");

 // The HTML loads the compiled browser bundle, not the ESM source.
 const browser={window:{RPB_DEV_MODE:true},document:{readyState:"loading",addEventListener(){}}};
 runInNewContext(readFileSync(new URL("./progression-loader.js",import.meta.url),"utf8"),browser);
 const browserGacha=browser.window.RPBGacha;
 check(!!browserGacha,"browser gacha bundle initialized");
 const totals={};
 for(let i=0;i<885;i++){
   const drawAt=api=>{
     const rng=[.7,(i+.5)/885,.42];
     return api.rollBatch({},classic,1,1,()=>rng.shift()).result[0].id;
   };
   const id=drawAt(G);
   if(id!==drawAt(browserGacha)||JSON.stringify(G.walletReward(id))!==JSON.stringify(browserGacha.walletReward(id)))throw Error("bundle drift at "+i);
   const bucket=G.walletReward(id)?id:"cosmetics";
   totals[bucket]=(totals[bucket]||0)+1;
 }
 check(JSON.stringify(totals)===JSON.stringify({"bc-five":90,"bcr-one":30,"bc-ten":80,"es-two":100,"es-five":30,cosmetics:555}),"all 885 ordinary bins match in both builds");
 for(const selection of ["all","classic","zomby","winter"]){
   const expected=G.bannerFor(selection,pools,winterPools);
   const actual=browserGacha.bannerFor(selection,pools,winterPools);
   check(JSON.stringify(actual)===JSON.stringify(expected),"browser banner parity: "+selection);
   const pity={pity:{limited:{exotic:59,epic:0,guaranteed:true},standard:{exotic:59,epic:0}}};
   for(const roll of [0,.5,.999]){
     check(JSON.stringify(browserGacha.rollBatch(pity,actual,10,10,()=>roll))===JSON.stringify(G.rollBatch(pity,expected,10,10,()=>roll)),"browser roll parity: "+selection+" "+roll);
   }
 }

for(const b of [winter,classic,{...classic,featured:"exotic-shark",offBanner:pools.exotic}]){
 let state={};
 for(let i=0;i<11;i++)state=G.rollBatch(state,b,10,10,()=>.999);
 const final=G.rollBatch(state,b,10,10,()=>.999);
 check(final.result[9].id===b.featured&&G.bannerStatus(final,b).since===0,"ten-pull hard cap "+b.featured);
 const won=G.rollBatch({pity:{[b.featured]:{exotic:79,since:79}}},b,1,1,()=>.1);
 check(won.result[0].id===b.featured&&!G.bannerStatus(won,b).guaranteed,"80th featured "+b.featured);
}

for(const banner of [standard,classic,winter]){
 const totals={rare:0,epic:0,legendary:0,exotic:0};
 for(let i=0;i<1000;i++){
  const roll=G.rollBatch({},banner,1,1,()=>(i+.5)/1000);
  totals[roll.result[0].rarity]++;
 }
 check(totals.exotic===5&&totals.legendary===10&&totals.epic===100&&totals.rare===885,"base distribution "+(banner.featured||"standard"));
 const seq=[.01,.5,.01,.5];
 const batch=G.rollBatch({},banner,10,10,()=>seq.shift()??.5);
 check(batch.result.filter(r=>r.rarity==="legendary").length===2,"double legendary remains possible");
}
