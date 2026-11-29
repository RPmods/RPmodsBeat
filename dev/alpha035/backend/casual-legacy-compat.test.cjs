/* Compatibility smoke against merged rule candidate, disposable emulator only. */
"use strict";
const assert=require("node:assert/strict");
const {initializeApp}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
const {getDatabase}=require("firebase-admin/database");
const {randomBytes}=require("node:crypto");
const project="demo-rpb-alpha035",ns=project+"-default-rtdb";
if(process.env.GCLOUD_PROJECT!==project||process.env.FIREBASE_AUTH_EMULATOR_HOST!=="127.0.0.1:9099"||process.env.FIREBASE_DATABASE_EMULATOR_HOST!=="127.0.0.1:9000")throw Error("Disposable emulators only");
initializeApp({projectId:project,databaseURL:"http://127.0.0.1:9000?ns="+ns});
const auth=getAuth(),db=getDatabase();
async function account(name,verified){
 const email=name+"@example.invalid",password="LocalOnly-123456";
 const u=await auth.createUser({email,password,emailVerified:verified});
 const res=await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password,returnSecureToken:true})});
 const p=await res.json();assert.ok(res.ok&&p.idToken,p.error?.message);return {uid:u.uid,token:p.idToken};
}
async function req(path,token,method="GET",value){
 const url="http://127.0.0.1:9000/"+path+".json?ns="+ns+(token?"&auth="+encodeURIComponent(token):"");
 const res=await fetch(url,{method,headers:{"Content-Type":"application/json"},...(method==="GET"?{}:{body:JSON.stringify(value)})});return {status:res.status,data:await res.json()};
}
function allowed(r){assert.ok(r.status>=200&&r.status<300,JSON.stringify(r));return r.data}
function denied(r){assert.ok([401,403].includes(r.status),"Expected denial, got "+r.status)}
(async()=>{
 const a=await account("existing-player",true),b=await account("other-player",true),u=await account("unverified-player",false);
 const original={profile:{name:"Legacy Player",char:"ruby",coins:7500,tickets:23,matches:12,wins:8,owned:["exotic-galaxy"],looks:{ruby:{cloth:"original"}}},updatedAt:Date.now(),redemptions:{cherry343:1}};
 await db.ref("users/"+a.uid).set(original);await db.ref("codes/cherry343").set({enabled:true,coins:500,tickets:5,repeatable:false});
 assert.deepEqual(allowed(await req("users/"+a.uid,a.token)),original);
 denied(await req("users/"+a.uid,b.token));denied(await req("users/"+a.uid,null));denied(await req("users",a.token));denied(await req("",a.token));
 const updated={...original,profile:{...original.profile,matches:13},updatedAt:Date.now()};
 allowed(await req("users/"+a.uid,a.token,"PUT",updated));
 assert.deepEqual(allowed(await req("users/"+a.uid,a.token)),updated);
 denied(await req("users/"+a.uid,b.token,"PUT",updated));
 allowed(await req("publicProfiles/"+a.uid,a.token,"PUT",{name:"Legacy Player",char:"ruby"}));
 assert.equal(allowed(await req("publicProfiles/"+a.uid,b.token)).name,"Legacy Player");
 assert.equal(allowed(await req("codes/cherry343",a.token)).tickets,5);
 denied(await req("codes/cherry343",a.token,"PUT",{enabled:true,tickets:10000}));
 const code=randomBytes(6).toString("hex").toUpperCase(),room="rpbSparkV1/"+code;
 const meta={host:a.uid,size:1,song:"aiscream",difficulty:"easy",hash:"4b09400d",durationMs:261991,revision:"team-sync-v2",createdAt:{".sv":"timestamp"}};
 allowed(await req(room+"/meta",a.token,"PUT",meta));
 denied(await req(room,null));allowed(await req(room,u.token));denied(await req("rpbSparkV1",b.token));
 allowed(await req(room+"/slots/0",a.token,"PUT",{uid:a.uid,ready:false,at:{".sv":"timestamp"}}));
 denied(await req(room+"/prepareAt",a.token,"PUT",{".sv":"timestamp"}));
 allowed(await req(room+"/slots/1",u.token,"PUT",{uid:u.uid,ready:false,at:{".sv":"timestamp"}}));
 denied(await req(room+"/prepareAt",u.token,"PUT",{".sv":"timestamp"}));
 allowed(await req(room+"/prepareAt",a.token,"PUT",{".sv":"timestamp"}));
 denied(await req(room+"/start",a.token,"PUT",{".sv":"timestamp"}));
 denied(await req(room+"/slots/0",b.token,"PUT",{uid:b.uid,ready:true,at:{".sv":"timestamp"}}));
 assert.equal(allowed(await req(room,b.token)).slots[0].uid,a.uid);
 assert.deepEqual(allowed(await req("users/"+a.uid,a.token)),updated);
 denied(await req("rpbSecure/users/"+a.uid,a.token,"PUT",{wallet:{coins:999999}}));
 // A mixed room has two real users and six virtual places. Bots never write authenticated slots.
 const hybridCode=randomBytes(6).toString("hex").toUpperCase(),hybrid="rpbSparkV1/"+hybridCode,bucket="rpbSparkQueueV1/4_public_hard",ts={".sv":"timestamp"};
 allowed(await req(hybrid+"/meta",a.token,"PUT",{...meta,size:4,difficulty:"hard",publicMatch:true}));
 allowed(await req(hybrid+"/slots/0",a.token,"PUT",{uid:a.uid,ready:false,at:ts}));
 allowed(await req(bucket,a.token,"PUT",hybridCode));
 denied(await req("rpbSparkQueueV1/4_aiscream_hard",a.token,"PUT",hybridCode));
 allowed(await req(hybrid+"/slots/4",b.token,"PUT",{uid:b.uid,ready:false,at:ts}));
 denied(await req(hybrid+"/prepareAt",a.token,"PUT",ts));
 await new Promise(resolve=>setTimeout(resolve,3600));
 denied(await req(hybrid+"/prepareAt",b.token,"PUT",ts));
 allowed(await req(hybrid+"/prepareAt",a.token,"PUT",ts));
 denied(await req(hybrid+"/slots/1",u.token,"PUT",{uid:u.uid,ready:false,at:ts}));
 allowed(await req(hybrid+"/slots/0",a.token,"PUT",{uid:a.uid,ready:true,at:ts}));
 denied(await req(hybrid+"/start",a.token,"PUT",ts));
 allowed(await req(hybrid+"/slots/4",b.token,"PUT",{uid:b.uid,ready:true,at:ts}));
 allowed(await req(hybrid+"/start",a.token,"PUT",ts));
 denied(await req(hybrid+"/scores/1",a.token,"PUT",{seq:1,trace:"p",at:ts,final:false}));
 assert.deepEqual(allowed(await req("users/"+a.uid,a.token)),updated);
 console.log("PASS mixed room: shared expert queue, lock new seats during load, readiness of real users, bot seats never write, account untouched");
 console.log("PASS merged rules: existing account, inventory, balance, redemption, public profile, private reads, authenticated Casual room, optional email verification, host-only preparation and slot ownership; legacy data unchanged by match");
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
