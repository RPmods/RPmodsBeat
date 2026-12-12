/* Isolated Firebase rules regression for real anonymous identities and parties. */
const assert=require("node:assert/strict");
const {initializeApp}=require("firebase-admin/app");
const {getDatabase}=require("firebase-admin/database");
const {onlineTracks,catalogProbe}=require("../expert-routes.js");
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=="127.0.0.1:9099"||process.env.FIREBASE_DATABASE_EMULATOR_HOST!=="127.0.0.1:9000"||process.env.GCLOUD_PROJECT!=="demo-rpb-alpha035")throw Error("Local emulator only");
const namespace="demo-rpb-alpha035-default-rtdb",app=initializeApp({projectId:"demo-rpb-alpha035",databaseURL:"http://127.0.0.1:9000?ns="+namespace}),db=getDatabase(app),party="FACE1234ABCD",room="FACE1234ABCE",root="rpbSparkPartyV1",TS={".sv":"timestamp"};
async function guest(i){const r=await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({returnSecureToken:true})});assert.ok(r.ok);const p=await r.json(),m={uid:p.localId,name:"Guest "+i,char:"ruby"};await db.ref("users/"+m.uid).set({profile:{name:m.name,char:m.char},updatedAt:Date.now()});return {token:p.idToken,m};}
async function call(who,path,method="GET",value,ok=true){const r=await fetch("http://127.0.0.1:9000/"+path+".json?ns="+namespace+(who?"&auth="+encodeURIComponent(who.token):""),{method,headers:{"content-type":"application/json"},...(method==="GET"?{}:{body:JSON.stringify(value)})});const data=await r.text();assert.equal(r.ok,ok,method+" "+path+" "+r.status+" "+data);return data?JSON.parse(data):null;}
(async()=>{const users=await Promise.all(Array.from({length:6},(_,i)=>guest(i))),[host,peer,third,fourth,fifth,extra]=users,path=root+"/"+party;
 try{
  await call(null,path,"GET",undefined,false);
  await call(host,root,"GET",undefined,false);
  await call(host,path+"/meta","PUT",{host:host.m.uid,createdAt:TS});
  await call(peer,path+"/members/0","PUT",peer.m,false);
  await call(host,path+"/members/0","PUT",host.m);
  await call(peer,path,"GET",undefined,false);
  await call(peer,path+"/members/1","PUT",peer.m,false);
  await call(peer,path+"/open","PUT",true,false);
  await db.ref("friendLinks/"+host.m.uid+"/"+peer.m.uid).set({status:"accepted"});
  await db.ref("friendLinks/"+peer.m.uid+"/"+host.m.uid).set({status:"accepted"});
  const invitePath="rpbPartyInvitesV1/"+peer.m.uid+"/"+party;
  await call(extra,invitePath,"PUT",extra.m.uid,false);
  await call(host,invitePath,"PUT",host.m.uid);
  await call(extra,"rpbPartyInvitesV1/"+peer.m.uid,"GET",undefined,false);
  await call(peer,invitePath);
  await call(peer,path,"GET");
  await call(peer,path+"/members/1","PUT",peer.m);
  await call(peer,invitePath,"DELETE",null);
  await call(peer,path+"/members/1","DELETE",null);
  await call(host,path+"/open","PUT",true);
  await call(peer,path+"/members/1","PUT",{...peer.m,name:"Fake"},false);
  await call(peer,path+"/members/1","PUT",peer.m);
  const look={cloth:"winter-ruby",hair:"peach",eyes:"aqua",accessory:"moon"};
  await db.ref("users/"+peer.m.uid+"/profile/looks/ruby").set({...look,cosmeticVersion:2});
  await call(peer,path+"/members/1","PUT",{...peer.m,look:{...look,inventory:"secret"}},false);
  await call(peer,path+"/members/1","PUT",{...peer.m,look:{cloth:"winter-neko"}},false);
  await call(host,path+"/members/1/look","PUT",look,false);
  await call(peer,path+"/members/1","PUT",{...peer.m,look});
  assert.deepEqual((await call(host,path)).members[1].look,look);
  await call(peer,path+"/members/1","PUT",peer.m);
  assert.equal((await call(host,path)).members[1].look,undefined);
  await call(peer,path+"/members/2","PUT",peer.m,false);
  await call(third,path+"/members/2","PUT",third.m);
  await call(fourth,path+"/members/3","PUT",fourth.m);
  await call(fifth,path+"/members/4","PUT",fifth.m);
  await call(extra,path+"/members/5","PUT",extra.m,false);
  await call(extra,path+"/members/1","PUT",extra.m,false);
  await db.ref("rpbSparkV1/"+room+"/meta").set({host:host.m.uid,size:5});
  const launch={room,size:5,mode:"public",at:TS};
  await call(peer,path+"/launch","PUT",launch,false);
  await call(host,path+"/launch","PUT",launch);
  await call(peer,path+"/members/1","DELETE",null,false);
  await call(extra,path+"/done/"+extra.m.uid,"PUT",room,false);
  await call(peer,path+"/done/"+host.m.uid,"PUT",room,false);
  await call(peer,path+"/done/"+peer.m.uid,"PUT",room);
  await call(host,path+"/launch","DELETE",null);
  const duel="FACE0000ABCE",duelPath="rpbSparkV1/"+duel,track=onlineTracks.aiscream;
  const meta={host:host.m.uid,createdAt:TS,size:1,song:"aiscream",hash:track.expertHash,difficulty:"hard",durationMs:track.durationMs,revision:"team-sync-v2",duelParty:party,duelOpponent:peer.m.uid};
  try{
   await call(host,duelPath+"/meta","PUT",{...meta,duelOpponent:extra.m.uid},false);
   await call(host,duelPath+"/meta","PUT",{...meta,publicMatch:true},false);
   await call(host,duelPath+"/meta","PUT",meta);
   await call(host,duelPath+"/slots/0","PUT",{uid:host.m.uid,ready:false,at:TS});
   const duelLaunch={room:duel,size:1,mode:"private",opponent:peer.m.uid,at:TS};
   await call(host,path+"/launch","PUT",{...duelLaunch,opponent:third.m.uid},false);
   await call(host,path+"/launch","PUT",{...duelLaunch,mode:"public"},false);
   await call(host,path+"/launch","PUT",duelLaunch);
   await call(third,duelPath+"/slots/1","PUT",{uid:third.m.uid,ready:false,at:TS},false);
   await call(extra,duelPath+"/slots/1","PUT",{uid:extra.m.uid,ready:false,at:TS},false);
   await call(peer,duelPath+"/slots/1","PUT",{uid:peer.m.uid,ready:false,at:TS});
   await call(third,path+"/done/"+third.m.uid,"PUT",duel,false);
   await call(peer,path+"/done/"+peer.m.uid,"PUT",duel);
   await call(host,path+"/done/"+host.m.uid,"PUT",duel);
   await call(host,path+"/launch","DELETE",null);
  }finally{await db.ref(duelPath).remove();}
  const gamePath="rpbSparkV1/"+room;
  await db.ref(gamePath+"/meta").update({createdAt:Date.now()-8000,durationMs:260000});
  await db.ref(gamePath+"/slots/0").set({uid:host.m.uid,ready:true,at:Date.now()});
  await db.ref(gamePath+"/slots/1").set({uid:peer.m.uid,ready:true,at:Date.now()});
  await db.ref(gamePath+"/start").set(Date.now()-8000);
  await call(peer,gamePath+"/departures/0","PUT",TS,false);
  await call(host,gamePath+"/departures/0","PUT",TS);
  await call(host,gamePath+"/departures/0","PUT",TS,false);
  await call(host,gamePath+"/departures/0","DELETE",null,false);
  await call(host,gamePath+"/scores/0","PUT",{seq:1,trace:"",final:false,at:TS},false);
  await call(peer,gamePath+"/scores/1","PUT",{seq:1,trace:"",final:false,at:TS});
  assert.equal((await call(peer,gamePath)).slots[1].uid,peer.m.uid);
  await call(host,path+"/blocked/"+peer.m.uid,"PUT",true);
  await call(host,path+"/members/1","DELETE",null);
  await call(peer,path+"/members/1","PUT",peer.m,false);
  await call(host,path,"DELETE",null);
  await call(null,"rpbSparkQueueV1/"+catalogProbe,"GET",undefined,false);
  await call(peer,"rpbSparkQueueV1/"+catalogProbe);
  for(const [index,[song,track]] of Object.entries(onlineTracks).entries())for(let size=1;size<=5;size++){
   const code="E036FACE00"+index+size,roomPath="rpbSparkV1/"+code;
   const legacyBucket="rpbSparkQueueV1/"+size+"_public_hard",expertBucket=legacyBucket+"_expert036";
   const meta={host:host.m.uid,createdAt:TS,size,song,durationMs:track.durationMs,hash:track.expertHash,revision:"team-sync-v2",difficulty:"hard",publicMatch:true};
   try{
    await call(host,roomPath+"/meta","PUT",{...meta,difficulty:"normal"},false);
    await call(host,roomPath+"/meta","PUT",{...meta,durationMs:meta.durationMs+1},false);
    if(!track.legacy)await call(host,roomPath+"/meta","PUT",{...meta,hash:track.hash},false);
    await call(host,roomPath+"/meta","PUT",meta);
    await call(host,roomPath+"/slots/0","PUT",{uid:host.m.uid,ready:false,at:TS});
    await call(host,legacyBucket,"PUT",code,false);
    await call(host,expertBucket,"PUT",code);
    assert.equal(await call(peer,expertBucket),code);
   }finally{await db.ref(expertBucket).remove();await db.ref(roomPath).remove();}
  }
  console.log("PASS five Expert songs across 25 public formats and legacy queue separation");
  console.log("PASS anonymous identities, party ownership, equipped looks, membership, max 5, launch and completion rules");
 }finally{await db.ref(path).remove();await db.ref("rpbSparkV1/"+room).remove();for(const u of users){await db.ref("users/"+u.m.uid).remove();await db.ref("friendLinks/"+u.m.uid).remove();await db.ref("rpbPartyInvitesV1/"+u.m.uid).remove();}}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
