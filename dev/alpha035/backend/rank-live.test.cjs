/* Real candidate rules, disposable emulator accounts only. */
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const {initializeApp}=require("firebase-admin/app"),{getAuth}=require("firebase-admin/auth"),{getDatabase}=require("firebase-admin/database");
const project="demo-rpb-alpha035";
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=="127.0.0.1:9099"||process.env.FIREBASE_DATABASE_EMULATOR_HOST!=="127.0.0.1:9000"||process.env.GCLOUD_PROJECT!==project)throw Error("Local emulator only");
const app=initializeApp({projectId:project,databaseURL:"https://"+project+"-default-rtdb.firebaseio.com"});
const db=getDatabase(app),auth=getAuth(app);
const env={kind:"emulator",database:"http://127.0.0.1:9000",namespace:project+"-default-rtdb",auth:"http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key"};
const window={RPBSparkEnvironment:{resolve:()=>env}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../spark-transport.js"),"utf8"),{window,location:{},URL,URLSearchParams,fetch,performance,AbortSignal,setTimeout,clearTimeout,console});
(async()=>{
 const players=[];
 for(let i=0;i<12;i++){
  const email="rank-"+i+"@example.invalid",password="TestOnly-12345";
  const user=await auth.createUser({email,password});
  await db.ref("users/"+user.uid+"/profile").set({name:"Artist "+i,char:"ruby",coins:0,tickets:0,matches:0,wins:0});
  const t=window.RPBSparkTransport.create();await t.signIn(email,password);
  await t.request(user.uid,"PUT",{name:"Artist "+i,char:"ruby"},"publicProfiles");
  await t.rankSubmit("aiscream","hard","abc",7000+i*100,200);
  players.push(t);
 }
 const first=players[0],last=players[11];
 const rows=await last.rankList("aiscream","hard","abc");
 assert.equal(rows.length,10);assert.equal(rows[0].accuracy,8100);assert.equal(rows[0].mine,true);assert.equal(rows[0].name,"Artist 11");assert.equal(rows.at(-1).accuracy,7200);
 assert.equal(await first.rankSubmit("aiscream","hard","abc",6500,200),false);
 await first.rankSubmit("aiscream","hard","abc",9900,200);
 assert.equal((await first.rankList("aiscream","hard","abc"))[0].accuracy,9900);
 assert.equal((await first.rankList("aiscream","easy","abc")).length,0);
 assert.equal((await first.rankList("nakano","hard","abc")).length,0);
 assert.equal((await first.rankList("aiscream","hard","def")).length,0);
 await assert.rejects(first.request("aiscream/hard/abc","GET",undefined,"leaderboards"),/rechazó/);
 await assert.rejects(first.request("aiscream/hard/abc/"+last.uid,"PUT",{accuracy:10000,notes:200,updatedAt:Date.now()},"leaderboards"),/rechazó/);
 await assert.rejects(first.request("aiscream/hard/abc/"+first.uid,"PUT",{accuracy:100,notes:200,updatedAt:Date.now()},"leaderboards"),/rechazó/);
 await first.socialDirectory();await last.socialDirectory();
 await first.socialFriend(last.uid,"add");
 assert.equal((await last.socialLinks())[first.uid].status,"pending-in");
 await last.socialFriend(first.uid,"accept");
 assert.equal((await first.socialLinks())[last.uid].status,"accepted");
 await last.socialFriend(first.uid,"remove");
 assert.equal((await first.socialLinks()||{})[last.uid],undefined);
 first.signOut();await assert.rejects(first.rankList("aiscream","hard","abc"),/Inicia sesión/);
 console.log("PASS real Firebase candidate: 12 players, top 10, best-only, song/difficulty/hash isolation, write restrictions, reciprocal friends and logout");
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
