const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx={};vm.runInNewContext(fs.readFileSync('assets/levels/synth-wars/data.js','utf8').replace('window.CHERRY_LEVELS.push(level);','Object.assign(this,{routes,spans,level});').replace('window.RPBSynthArt','this.art'),ctx);
for(const [i,s] of ['David','Gary'].entries()){
 const chart=JSON.parse(fs.readFileSync('assets/levels/synth-wars/'+s+'.json'));
 assert.deepEqual(Object.keys(chart.charts),['hard']);
 const z=ctx.routes[s],ready=[0,0,0,0],bins=new Set();
 assert.deepEqual(z,chart.charts.hard.map(q=>[Math.round(q.t*1000),['left','up','down','right'].indexOf(q.d),Math.round(1000*q.hold)]));
 for(const [t,n,d] of z){
  const [start,end,bits]=ctx.spans.find(x=>x[0]*1000<=t&&x[1]*1000>t);
  assert((bits&(1<<i))&&t+d<end*1000);
  assert(n>=0&&n<4&&t>=ready[n]);ready[n]=t+d+215;
  assert(z.filter(y=>y[0]===t).length<=2);
  if(d)assert(!z.some(y=>y[0]>t&&y[0]<t+d&&y[1]===n));
  bins.add(t)
 }
 const times=Array.from(bins);assert(times.slice(1).every((x,k)=>x-times[k]>=120));
 console.log(s,z.length,'changes',ctx.spans.map(([a,b])=>z.find(x=>x[0]>=a*1000&&x[0]<b*1000)?.[0]))
}
for(let player=0;player<2;player++){
 const arr=ctx.routes[['David','Gary'][player]];
 const start=arr.filter(n=>n[0]<21183);
 if(!player){
  const reprise=arr.filter(([t])=>t>=113026&&t<138079);
  assert.equal(reprise.length,178);
  const solo=arr.filter(([t])=>t>=21183&&t<53500);
  assert(solo.slice(1).every(([t],i)=>t-solo[i][0]<=260));
 }
 assert(start.length===24&&start.every((v,i)=>!v[2]&&(!i||Math.abs(v[0]-start[i-1][0]-522)<20)));
 for(let [i,[a,b,bits]] of ctx.spans.entries()){
  if(i&&bits&(1<<player)&&!(ctx.spans[i-1][2]&(1<<player))){
    const n=arr.find(q=>q[0]>=a*1000);
    assert.equal(n[0],Math.round(a*1000))
  }
 }
}
for(const [i,route] of [ctx.routes.David,ctx.routes.Gary].entries()){
 let ends=i?[71268,113026,154772]:[54575,96309,138079];
 for(const finish of ends){
   let [t,n,d]=route.filter(x=>x[0]<finish).at(-1);
   assert(d>650&&finish-t-d<=60);
 }
 assert(route.at(-1)[0]===196240&&route.slice(-2).every(x=>x[2]===2560))
 assert(route.filter(x=>x[0]>154772&&x[2]>0).length>=15)
}
for(const n of ['David','Gary']){
 const c=JSON.parse(fs.readFileSync('assets/levels/synth-wars/'+n+'.json'));
 assert.equal(c.outroStart,c.excluded.at(-1)[0]);
 assert(c.charts.hard.every(x=>x.t+x.hold<=c.outroStart));
 assert(c.charts.hard.length>=800);
}

const schema=require('../../chart-schema.js');
for(const [name,chart] of Object.entries(ctx.level.variants)){
 assert.deepEqual(chart.charts,require('../../assets/levels/synth-wars/'+name+'.json').charts);
 assert.deepEqual(schema.validate(chart,true,{soloExpert:true}).errors,[]);
}

// Feed the actual engine's input handlers a deterministic audio clock.
const source=fs.readFileSync('alpha035-game.js','utf8');
const block=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const engine=block('function independentLanes','function selectChart')+block('function beginLaneHold','function botAdvance')+block('function press(d)','function setFrame');
for(const chart of Object.values(ctx.level.variants)){
 const notes=chart.charts.hard.map(n=>({...n})),grades=[];
 const game={window:{},songId:'synth-wars',notes,held:new Set(),laneHolds:new Map(),p:{},cursor:0,activeHold:null,state:'playing',
  music:{paused:false},settings:{offset:0},skill:{start:-1,end:-1},resumeGrace:0,
  soloOnly:()=>true,hudStart:()=>4.4,diff:'hard',windows:{hard:[.03,.06,.09,.12]},
  skillActive:()=>false,skillHUD(){},skillTick(){},boardBurst(){},buttonBurst(){},
  $:()=>({classList:{contains:()=>false,add(){},remove(){}}}),grade:d=>d===0?'perfect':'miss',
  mark(n,g){assert(!n.done);n.done=true;grades.push(g)}};
 vm.runInNewContext(engine,game);
 const events=notes.flatMap(n=>[[n.t,true,n.d],[n.t+(n.hold||.04),false,n.d]]).sort((a,b)=>a[0]-b[0]);
 for(const [t,down,d] of events){
  game.music.currentTime=t;
  game.advance(t,t);
  if(down)game.press(d);else game.release(d);
 }
 game.advance(203,203);
 assert.equal(game.laneHolds.size,0);
 assert.equal(grades.length,notes.length);
 assert(grades.every(g=>g==='perfect'));
}

// The actual result helper must not issue regular farming rewards, assistance rewards,
// duplicate tickets for one match. New matches pay independently.
const duelCode=fs.readFileSync('dev/alpha035/synth-duel.js','utf8');
const prize=vm.runInNewContext(duelCode.slice(duelCode.indexOf('function reward('),duelCode.indexOf('let last=-1'))+'\nreward',{performance:{now:()=>204000}});
const profile={coins:10,tickets:2};
const stats=(p,g,o,m)=>({judged:p+g+o+m,counts:{perfect:p,great:g,good:o,miss:m}});
const match=(hits,score=10140)=>({kind:'quick',score,variation:true,firstFrame:0,hits,sections:7,mine:{total:100,units:hits*10,points:hits*120,blocks:0}});
for(const changes of [{kind:'host'},{kind:'join'},{invalid:true},{sections:1},{firstFrame:200000},{online:true,settled:true,peerUid:'X',uid:'X'},{hits:2}]){
 const account={coins:0,tickets:0};
 const r=prize(account,stats(85,0,0,15),100,false,{...match(85),...changes});
 assert.equal(r.coins,0);assert.equal(account.tickets,0);
}
const pairAccount={coins:0,tickets:0};
for(const [hits,score,expected] of [[85,1300,100],[12,11000,50],[85,1300,0]]){
 const r=prize(pairAccount,stats(hits,0,0,100-hits),100,false,{...match(hits,score),online:true,uid:'A',peerUid:'B',settled:true});
 assert.equal(r.coins,expected);
}
assert.equal(prize({},stats(100,0,0,0),100,false,{...match(100),variation:false}).coins,0);
const pay=(result,total,assisted=false)=>{
 const out=prize(profile,result,total,assisted,match(result.counts.perfect));
 profile.coins+=out.coins;return [out.tier,out.coins,out.tickets];
};
assert.deepEqual(pay(stats(0,0,0,100),100),[0,0,0]);
assert.deepEqual(pay(stats(100,0,0,0),100,true),[0,0,0]);
assert.deepEqual(pay(stats(84,0,0,15),100),[0,0,0]);
assert.deepEqual(pay(stats(84,0,0,16),100),[50,50,0]);
assert.deepEqual(pay(stats(84,0,0,16),100),[50,50,0]);
assert.deepEqual(pay(stats(85,0,0,15),100),[100,100,10]);
assert.deepEqual(pay(stats(100,0,0,0),100),[100,100,10]);
assert.deepEqual(pay(stats(40,0,0,60),100),[50,50,0]);
assert.deepEqual(profile,{coins:360,tickets:22});
const firstWin={coins:0,tickets:0};
const once=match(85,9800);
const won=prize(firstWin,stats(85,0,0,15),100,false,once);
assert.equal(prize(firstWin,stats(85,0,0,15),100,false,once).coins,0);
assert.equal(won.coins,100);assert.equal(won.tickets,10);
for(const opponent of [null,match(85,10200),{score:8000,failed:true},{score:8000,consumed:true}]){
 const p={coins:0,tickets:0};
 assert.equal(prize(p,stats(85,0,0,15),100,false,opponent).coins,0);
 assert.equal(p.tickets,0);
}
console.log('PASS Synth Wars result tiers, no duplicate reward, no assisted/incomplete/idle payout');
