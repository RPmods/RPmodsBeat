import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const src=readFileSync(new URL("./spark-transport.js",import.meta.url),"utf8");
const calls=[];let best={accuracy:7500,notes:200},conflict=false;
const env={kind:"emulator",database:"http://localhost:9000",auth:"http://localhost:9099/accounts:signInWithPassword",namespace:"demo-rpb"};
const response=(data,status=200)=>({ok:status<400,status,headers:{get:key=>key==="etag"?'"v1"':null},json:async()=>data});
const fetch=async(input,opts)=>{
 const u=new URL(input),path=u.pathname;calls.push({u,opts});
 if(path.includes("accounts:"))return response({idToken:"fake-test-token",localId:"self",expiresIn:3600});
 if(path==="/leaderboards/aiscream/hard/abc.json"){assert.equal(u.searchParams.get("orderBy"),'"accuracy"');assert.equal(u.searchParams.get("limitToLast"),"10");return response({self:best,other:{accuracy:9000,notes:200},invalid:{accuracy:10001}});}
 if(path==="/publicProfiles/self.json")return response({name:"Self"});
 if(path==="/publicProfiles/other.json")return response({name:"Other"});
 if(path==="/leaderboards/aiscream/hard/abc/self.json"){
  if(opts.method==="GET"){assert.equal(opts.headers["X-Firebase-ETag"],"true");return response(best);}
  if(opts.method==="PUT"){assert.equal(opts.headers["If-Match"],'"v1"');if(conflict){conflict=false;best={accuracy:9500,notes:200};return response({},412);}best=JSON.parse(opts.body);return response(best);}
 }
 throw Error("Unexpected request "+path);
};
const window={RPBSparkEnvironment:{resolve:()=>env}};
vm.runInNewContext(src,{window,location:{},URL,URLSearchParams,fetch,performance,AbortSignal,setTimeout,clearTimeout,console});
const t=window.RPBSparkTransport.create();
await assert.rejects(t.rankList("aiscream","hard","abc"),/Inicia sesión/);
await t.signIn("test@example.invalid","dummy");
const rows=await t.rankList("aiscream","hard","abc");
assert.equal(rows.length,2);assert.equal(rows[0].name,"Other");assert.equal(rows[1].mine,true);
assert.equal(await t.rankSubmit("aiscream","hard","abc",7000,200),false);
assert.equal(calls.filter(c=>c.opts.method==="PUT").length,0);
assert.equal(await t.rankSubmit("aiscream","hard","abc",8000,200),true);
assert.equal(best.accuracy,8000);
conflict=true;assert.equal(await t.rankSubmit("aiscream","hard","abc",9000,200),false);assert.equal(best.accuracy,9500);
await assert.rejects(t.rankList("../bad","hard","abc"),/Clasificación inválida/);
await assert.rejects(t.rankSubmit("aiscream","hard","abc",10001,200),/Récord inválido/);
console.log("PASS shared account ranking: filtered query, order, names, own row, monotonic score, concurrent better score, validation");
