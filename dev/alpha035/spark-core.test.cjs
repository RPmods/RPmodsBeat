const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Core=require("./spark-core.js"),Team=require("../../team33.js");
const levels=JSON.parse(fs.readFileSync(path.join(__dirname,"../../levels.js"),"utf8").replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;\s*$/,""));
let cases=0;
for(const level of levels.filter(l=>["aiscream","nakano"].includes(l.id)))for(const difficulty of ["easy","normal","hard"])for(let size=1;size<=5;size++){
 const model=Core.buildRoom(level.chart,{difficulty,size},"ROOMTEST",Team),traces={};
 for(let slot=0;slot<size;slot++){
  const route=model.routes[slot];assert.deepEqual(route,Team.assignedRoute(level.chart.charts[difficulty],size,slot,level.chart.teamSections?.[difficulty]||[],"ROOMTEST"));
  const ledger=Core.createLedger(route);for(let i=0;i<route.length;i++){assert.ok(ledger.record(i,"perfect"));assert.equal(ledger.record(i,"miss"),false);}
  const trace=ledger.snapshot();assert.equal(trace.length,route.length);assert.ok(Core.checkPlausible(trace,route,level.chart.duration*1000));assert.equal(Core.checkPlausible(trace,route,0),false);
  traces[slot]=trace;ledger.ack(trace);assert.equal(ledger.dirty,false);
 }
 const s=Core.calculate(model,traces,1000);assert.equal(s.teamScores.cherry.total,Team.baseMax+(model.plan?.sharedWeight>0?Team.bonusMax:0));assert.equal(s.teamScores.nova.total,0);
 cases++;
}
const route=[{t:1,d:"left"},{t:2,d:"right"},{t:3,d:"up"}],l=Core.createLedger(route);
assert.ok(l.record(0,"perfect"));const sent=l.snapshot();assert.ok(l.record(2,"miss"));l.ack(sent);assert.ok(l.dirty);assert.equal(l.snapshot(),"p-m");assert.ok(Core.extendsTrace(sent,l.snapshot()));assert.ok(Core.extendsTrace("p-m","pgm"));assert.equal(Core.extendsTrace("p-m","ggm"),false);assert.equal(Core.validTrace("123",route),false);assert.equal(Core.validTrace("pppp",route),false);
assert.equal(Core.checkPlausible("p-m",route,2000),false);assert.equal(Core.checkPlausible("p-m",route,3000),true);
console.log("PASS Spark local ledger, retry acknowledgement, route parity and canonical scoring: "+cases+" cases");

assert.equal(Core.recoverTrace("p-m","ggp",route,3000),"pgm");
assert.equal(Core.recoverTrace("p","p-p",route,1000),"p");
assert.equal(Core.recoverTrace("p","p-p",route,3000),"p-p");
assert.equal(Core.recoverTrace("p","invalid",route,3000),"p");
console.log("PASS local checkpoint recovery preserves published grades and rejects future notes");
