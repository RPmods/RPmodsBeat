const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx={};vm.runInNewContext(fs.readFileSync('assets/levels/synth-wars/data.js','utf8')+';Object.assign(this,{routes,spans});',ctx);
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
