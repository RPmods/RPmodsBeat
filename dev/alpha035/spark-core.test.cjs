const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Core=require("./spark-core.js"),Team=require("../../alpha035-team33.js");
const levels=JSON.parse(fs.readFileSync(path.join(__dirname,"../../levels.js"),"utf8").replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;\s*$/,""));
let cases=0;
for(const level of levels.filter(l=>["aiscream","nakano"].includes(l.id)))for(const difficulty of ["easy","normal","hard"])for(let size=1;size<=5;size++){
 const model=Core.buildRoom(level.chart,{difficulty,size},"ROOMTEST",Team),traces={};
 for(let slot=0;slot<size;slot++){
  const route=model.routes[slot];assert.deepEqual(route,Team.assignedRoute(difficulty==="hard"?Core.roomLanes(level.chart.charts[difficulty],"ROOMTEST"):level.chart.charts[difficulty],size,slot,level.chart.teamSections?.[difficulty]||[],"ROOMTEST"));
  const ledger=Core.createLedger(route);for(let i=0;i<route.length;i++){assert.ok(ledger.record(i,"perfect"));assert.equal(ledger.record(i,"miss"),false);}
  const trace=ledger.snapshot();assert.equal(trace.length,route.length);assert.ok(Core.checkPlausible(trace,route,level.chart.duration*1000));assert.equal(Core.checkPlausible(trace,route,0),false);
  traces[slot]=trace;ledger.ack(trace);assert.equal(ledger.dirty,false);
 }
 const s=Core.calculate(model,traces,1000);assert.equal(s.teamScores.cherry.total,Team.baseMax+(model.plan?.sharedWeight>0?Team.bonusMax:0));assert.equal(s.teamScores.nova.total,0);
 const readScores=Core.scoreReader(model);
 const first=readScores(traces,1000);
 assert.deepEqual(first,s);
 assert.equal(first,readScores({...traces},1000));
 traces[0]="m"+traces[0].slice(1);
 assert.deepEqual(readScores(traces,1000),Core.calculate(model,traces,1000));
 assert.deepEqual(readScores(traces,2000),Core.calculate(model,traces,2000));
 cases++;
}
{
 const nested=[{t:1,hold:2},{t:1,hold:1},{t:2.5},{t:3.1},{t:5,hold:1}];
 const timeline=Core.botTimeline(nested,"ROOM",2);
 const takeover=Core.botTimeline(nested,"ROOM",2,2750,"-g");
 for(const ms of [0,1000,2400,2999,3000,3100,6000,3050,0]){
  assert.equal(timeline(ms),Core.botTrace(nested,"ROOM",2,ms));
  assert.equal(takeover(ms),Core.takeoverTrace(nested,"ROOM",2,ms,2750,"-g"));
 }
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

{
 const Env=require("./spark-environment.js");
 const projectId="rpb-alpha035-test-abc123",allowedOrigin="https://alpha.example.org",config={projectId,allowedOrigin,apiKey:"test-public-key",databaseURL:"https://"+projectId+"-default-rtdb.firebaseio.com"};
 const local=Env.resolve(new URL("http://127.0.0.1:8000/dev/alpha035/spark-lab.html?rpb-emulator=1"),null);
 assert.equal(local.namespace,"demo-rpb-alpha035-default-rtdb");
 assert.equal(Env.resolve(new URL("http://192.168.1.5:8000/?rpb-emulator=1"),config),null);
 const url=new URL(allowedOrigin+"/dev/alpha035/spark-lab.html?rpb-staging=1");
 assert.equal(Env.resolve(url,config).kind,"staging");
 assert.equal(Env.resolve(url,{...config,databaseURL:"https://"+projectId+"-default-rtdb.europe-west1.firebasedatabase.app"}).kind,"staging");
 for(const invalid of [null,{...config,projectId:"rpmodsbeat"},{...config,databaseURL:"https://rpmodsbeat-default-rtdb.firebaseio.com"},{...config,databaseURL:"https://example.org"},{...config,allowedOrigin:"https://other.example.org"}])assert.equal(Env.resolve(url,invalid),null);
 assert.equal(Env.resolve(new URL(allowedOrigin+"/"),config),null);
 assert.equal(Env.resolve(new URL("http://alpha.example.org/?rpb-staging=1"),config),null);
}
console.log("PASS Spark staging opt-in, production rejection and correct emulator namespace");

{
 const Env=require("./spark-environment.js"),cfg={projectId:"rpmodsbeat",databaseURL:"https://rpmodsbeat-default-rtdb.firebaseio.com",apiKey:"public-test-key"},url="https://rpmods.github.io/RPmodsBeat/dev/alpha035/spark-lab.html?rpb-online=1";
 assert.equal(Env.resolve(new URL(url),null,cfg).kind,"production");
 for(const invalid of [null,{...cfg,projectId:"other"},{...cfg,databaseURL:"https://evil.example"}])assert.equal(Env.resolve(new URL(url),null,invalid),null);
 for(const invalid of [url.replace("https:","http:"),url.replace("rpmods.github.io","other.github.io"),url.replace("/RPmodsBeat/","/other/"),url+"&rpb-staging=1",url+"&rpb-emulator=1",url.replace("?rpb-online=1","")])assert.equal(Env.resolve(new URL(invalid),null,cfg),null);
 assert.equal(Env.resolve(new URL(url),cfg),null);
 console.log("PASS explicit production route, fixed project, origin and path, no staging fallback");
}

{
 const Env=require("./spark-environment.js"),cfg={projectId:"rpmodsbeat",databaseURL:"https://rpmodsbeat-default-rtdb.firebaseio.com",apiKey:"test-public-key"};
 for(const route of ["/RPmodsBeat/","/RPmodsBeat/index.html","/RPmodsBeat/alpha035.html"])assert.equal(Env.resolveAccount(new URL("https://rpmods.github.io"+route),cfg).kind,"production");
 for(const route of ["/","/other/index.html","/RPmodsBeat/alpha035.html?rpb-gameplay-frame=1"])assert.equal(Env.resolveAccount(new URL("https://rpmods.github.io"+route),cfg),null);
 assert.equal(Env.resolveAccount(new URL("https://other.github.io/RPmodsBeat/index.html"),cfg),null);
 assert.equal(Env.resolveAccount(new URL("https://rpmods.github.io/RPmodsBeat/index.html"),{...cfg,databaseURL:"https://other.example"}),null);
 console.log("PASS account transport is restricted to official public entry points");
}

{
 const slots={0:{uid:"a",ready:false},5:{uid:"b",ready:false}};
 assert.deepEqual(Core.filledSlots(slots,5,3499),[]);
 assert.deepEqual(Core.filledSlots(slots,5,3500),[1]);
 assert.equal(Core.filledSlots(slots,5,27999).length,7);
 assert.deepEqual(Core.filledSlots(slots,5,28000),[1,2,3,4,6,7,8,9]);
 assert.deepEqual(Core.filledSlots({...slots,1:{uid:"c"}},5,28000),[2,3,4,6,7,8,9]);
 assert.equal(Core.filledSlots(slots,5,0,true).length,8);
 const notes=Array.from({length:24},(_,i)=>({t:i+1,d:"left"}));
 const a=Core.botTrace(notes,"ROOMTEST",2,7000),b=Core.botTrace(notes,"ROOMTEST",2,24000);
 assert.equal(a.length,7);assert.equal(b.length,24);assert.ok(Core.extendsTrace(a,b));assert.equal(b,Core.botTrace(notes,"ROOMTEST",2,24000));assert.ok(Core.checkPlausible(b,notes,24000));assert.notEqual(b,Core.botTrace(notes,"ROOMTEST",3,24000));
 console.log("PASS mixed public roster prioritizes humans; deterministic virtual score traces");
}

for(const level of levels){const route=level.chart.charts.hard,before=JSON.stringify(route),a=Core.roomLanes(route,"AB12CD34EF56"),b=Core.roomLanes(route,"AB12CD34EF56");assert.deepEqual(a,b);assert.deepEqual(a.map(({d,...n})=>n),route.map(({d,...n})=>n));assert.equal(JSON.stringify(route),before);assert.ok(a.some((n,i)=>n.d!==route[i].d));}
console.log("PASS room lane identity, same timestamps and holds, deterministic remap");

{const route=[{t:1,d:"left"},{t:2,d:"up"},{t:3,d:"right"},{t:4,d:"down"}];const result=Core.takeoverTrace(route,"room",1,4000,2500,"p");assert.equal(result.slice(0,2),"pm");assert.equal(result.slice(2),Core.botTrace(route,"room",1,4000).slice(2));assert.equal(Core.takeoverTrace(route,"room",1,3000,2500,"p"),result.slice(0,3));console.log("PASS bot takeover preserves published grades and does not retroactively award hits");}

(async()=>{
 const vm=require("node:vm"),expertRoutes=require("./expert-routes.js");
 const source=fs.readFileSync(path.join(__dirname,"spark-transport.js"),"utf8");
 for(const scenario of [
  {status:200,expanded:true},
  {status:200,expanded:true,oldCatalog:true},
  {status:403,expanded:false},
  {status:200,expanded:false,rollback:true},
  {status:200,expanded:false,accountOnly:true}
 ]){
  const requests=[];
  const sandbox={
   URL,URLSearchParams,AbortSignal,performance,
   location:new URL("https://fixture.invalid/"),
   localStorage:{setItem(){}},sessionStorage:{removeItem(){}},
   CB_FIREBASE:{expertRoutes:scenario.rollback?false:undefined},
   RPBSparkEnvironment:{resolve:()=>({kind:"production",auth:"https://fixture.invalid/accounts:signInWithPassword",database:"https://fixture.invalid"})},
   RPBExpertRoutes:expertRoutes,
   async fetch(url,options){
    const {pathname}=new URL(url);requests.push(pathname);
    if(pathname==="/accounts:signInWithPassword"){
     assert.equal(options.method,"POST");
     return {ok:true,json:async()=>({idToken:"fixture",localId:"player",refreshToken:"fixture"})};
    }
    assert.equal(options.method,"GET");
    const status=pathname.endsWith(expertRoutes.catalogProbe+".json")?scenario.status:scenario.oldCatalog&&pathname.endsWith("1_unity_hard_expert036.json")?403:200;
    return {ok:status===200,status,json:async()=>null};
   }
  };
  sandbox.window=sandbox;
  vm.runInNewContext(source,sandbox);
  const transport=sandbox.RPBSparkTransport.create({allowGuest:!scenario.accountOnly});
  assert.equal(await transport.signIn("fixture@example.invalid","test"),"ready");
  assert.equal(transport.expertCatalog,scenario.expanded);
  assert.equal(transport.trioCatalog,scenario.expanded&&!scenario.oldCatalog);
  assert.equal(requests.some(p=>p.endsWith(expertRoutes.catalogProbe+".json")),!scenario.accountOnly&&!scenario.rollback);
 }
 console.log("PASS Beta catalog activation, legacy rule fallback, rollback and account-only access");
})().catch(error=>{console.error(error);process.exitCode=1;});
