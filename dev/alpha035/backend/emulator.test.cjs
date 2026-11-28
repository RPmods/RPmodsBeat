/* Full callable + Auth + RTDB integration; refuses to run outside the local demo. */
const assert=require("node:assert/strict");
const {initializeApp}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
const {getDatabase}=require("firebase-admin/database");
const project="demo-rpb-alpha035",ns=project+"-default-rtdb";
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=="127.0.0.1:9099"||process.env.FIREBASE_DATABASE_EMULATOR_HOST!=="127.0.0.1:9000")throw Error("Local emulator only");
initializeApp({projectId:project,databaseURL:"https://"+ns+".firebaseio.com"});
const authUrl="http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",callUrl="http://127.0.0.1:5001/"+project+"/us-central1/claimAccountRewards";
async function signup(name){const r=await fetch(authUrl,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:name+"-"+Date.now()+"@example.invalid",password:"TestOnly-12345",returnSecureToken:true})});const v=await r.json();assert.equal(r.status,200,JSON.stringify(v));return v}
async function call(token,data={},endpoint="claimAccountRewards"){const r=await fetch(callUrl.replace("claimAccountRewards",endpoint),{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:JSON.stringify({data})});return {status:r.status,body:await r.json()}}
async function run(){
 const a=await signup("alpha"),b=await signup("beta");const reject=await call(null);assert.equal(reject.status,401,JSON.stringify(reject.body));
 const concurrent=await Promise.all(Array.from({length:5},()=>call(a.idToken,{coins:999999,uid:b.localId,emailVerified:true})));
 for(const x of concurrent){assert.equal(x.status,200,JSON.stringify(x.body));assert.deepEqual(x.body.result.wallet,{coins:500,crystals:5});assert.equal(x.body.result.verificationClaimed,false)}
 const ref=getDatabase().ref("rpbSecure/users/"+a.localId);let record=(await ref.get()).val();assert.deepEqual(record.wallet,{coins:500,crystals:5});assert.equal(Object.keys(record.claims).length,1);
 await getAuth().updateUser(a.localId,{emailVerified:true});
 const verified=await Promise.all(Array.from({length:4},()=>call(a.idToken)));
 for(const x of verified){assert.equal(x.status,200,JSON.stringify(x.body));assert.deepEqual(x.body.result.wallet,{coins:1500,crystals:15});assert.equal(x.body.result.verificationClaimed,true)}
 record=(await ref.get()).val();assert.equal(Object.keys(record.claims).length,2);assert.deepEqual(record.wallet,{coins:1500,crystals:15});
 const dburl=(uid,token)=>"http://127.0.0.1:9000/rpbSecure/users/"+uid+".json?ns="+ns+"&auth="+encodeURIComponent(token);
 const own=await fetch(dburl(a.localId,a.idToken));assert.equal(own.status,200,await own.clone().text());
 const denied=await fetch(dburl(a.localId,a.idToken),{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({wallet:{coins:999999}})});assert.ok([401,403].includes(denied.status),await denied.text());
 const foreign=await fetch(dburl(a.localId,b.idToken));assert.ok([401,403].includes(foreign.status),await foreign.text());
 assert.equal((await getDatabase().ref("rpbSecure/users/"+b.localId).get()).exists(),false);
 assert.deepEqual((await ref.get()).val().wallet,{coins:1500,crystals:15});
 const draw={banner:"classic",count:10,requestId:"emulator-draw-0001"};
 const unverified=await call(b.idToken,draw,"drawBanner");assert.equal(unverified.status,400,JSON.stringify(unverified.body));
 const pulls=await Promise.all(Array.from({length:4},()=>call(a.idToken,draw,"drawBanner")));
 for(const x of pulls){assert.equal(x.status,200,JSON.stringify(x.body));assert.equal(x.body.result.wallet.crystals,5);assert.deepEqual(x.body.result.receipt,pulls[0].body.result.receipt)}
 const tooMuch=await call(a.idToken,{...draw,requestId:"emulator-draw-0002"},"drawBanner");assert.equal(tooMuch.status,400,JSON.stringify(tooMuch.body));
 const mismatch=await call(a.idToken,{...draw,count:1},"drawBanner");assert.equal(mismatch.status,409,JSON.stringify(mismatch.body));
 const final=(await ref.get()).val();assert.equal(final.wallet.crystals,5);assert.equal(Object.keys(final.draws).length,1);assert.equal(final.draws[draw.requestId].results.length,10);
 // Real authenticated emulator clients; no trusted fields are taken from the caller.
 const mm=(token,data)=>call(token,data,"matchmakingDemo");
 const noAuth=await mm(null,{action:"join",size:1,difficulty:"any"});assert.equal(noAuth.status,401);
 const noVerify=await mm(b.idToken,{action:"join",size:1,difficulty:"any"});assert.equal(noVerify.status,400);
 await getAuth().updateUser(b.localId,{emailVerified:true});
 const c=await signup("outsider");await getAuth().updateUser(c.localId,{emailVerified:true});
 const join={action:"join",size:1,difficulty:"any",mmr:9999,uid:c.localId,mode:"ranked"};
 const joined=await Promise.all([mm(a.idToken,join),mm(b.idToken,join)]);
 for(const x of joined)assert.equal(x.status,200,JSON.stringify(x.body));
 const states=await Promise.all([mm(a.idToken,{action:"status"}),mm(b.idToken,{action:"status"})]);
 for(const x of states){assert.equal(x.status,200,JSON.stringify(x.body));assert.equal(x.body.result.status,"pending")}
 const offer=states[0].body.result.reservation.id;assert.equal(states[1].body.result.reservation.id,offer);
 const mmRef=getDatabase().ref("rpbSecure/matchmakingDemo"),data=(await mmRef.get()).val();
 assert.equal(Object.keys(data.reservations).length,1);
 assert.equal(data.groups[a.localId].players[0].mmr,1000);assert.equal(data.groups[a.localId].mode,"casual");
 assert.equal(data.groups[c.localId],undefined);
 const forbidden=await mm(c.idToken,{action:"respond",id:offer,accept:true});assert.equal(forbidden.status,403,JSON.stringify(forbidden.body));
 const responses=await Promise.all([mm(a.idToken,{action:"respond",id:offer,accept:true}),mm(b.idToken,{action:"respond",id:offer,accept:true})]);
 for(const x of responses)assert.equal(x.status,200,JSON.stringify(x.body));
 const ready=await mm(a.idToken,{action:"status"});assert.equal(ready.body.result.status,"ready");assert.equal(ready.body.result.reservation.accepted,2);
 const again=await mm(a.idToken,{action:"join",size:5,difficulty:"hard"});assert.equal(again.body.result.reservation.id,offer);
 const queueRead=await fetch("http://127.0.0.1:9000/rpbSecure/matchmakingDemo.json?ns="+ns+"&auth="+encodeURIComponent(a.idToken));
 assert.ok([401,403].includes(queueRead.status),await queueRead.text());
 const readyRoom=ready.body.result.room;assert.equal(readyRoom.status,"loading");assert.equal(readyRoom.id,offer);assert.equal(readyRoom.required,2);
 const bRoom=await mm(b.idToken,{action:"status"});assert.equal(bRoom.body.result.room.id,offer);assert.notEqual(bRoom.body.result.room.team,readyRoom.team);
 assert.deepEqual(bRoom.body.result.room.config,readyRoom.config);
 const config=readyRoom.config;assert.ok(["aiscream","nakano"].includes(config.song));assert.equal(config.size,1);assert.equal(config.revision,"team-sync-v2");
 const loadedRequest={action:"loaded",id:offer,song:config.song,hash:config.hash,revision:config.revision};
 const mismatchChart=await mm(a.idToken,{...loadedRequest,hash:"wrong"});assert.equal(mismatchChart.status,400,JSON.stringify(mismatchChart.body));
 const stillLoading=await mm(a.idToken,{action:"status"});assert.equal(stillLoading.body.result.room.loaded,0);
 const foreignLoad=await mm(c.idToken,loadedRequest);assert.equal(foreignLoad.status,403,JSON.stringify(foreignLoad.body));
 const loads=await Promise.all([mm(a.idToken,loadedRequest),mm(b.idToken,loadedRequest)]);
 for(const x of loads)assert.equal(x.status,200,JSON.stringify(x.body));
 const roomViews=await Promise.all([mm(a.idToken,{action:"status"}),mm(b.idToken,{action:"status"})]);
 for(const x of roomViews){assert.equal(x.body.result.room.status,"scheduled");assert.equal(x.body.result.room.loaded,2);assert.ok(x.body.result.room.startAt>0)}
 assert.equal(roomViews[0].body.result.room.startAt,roomViews[1].body.result.room.startAt);
 const repeatedLoad=await mm(a.idToken,loadedRequest);assert.equal(repeatedLoad.body.result.room.startAt,roomViews[0].body.result.room.startAt);
 const Gameplay=require("./gameplay-demo.cjs");
 const roomRef=mmRef.child("rooms").child(offer),raw=(await roomRef.get()).val();
 const route=Gameplay.routeFor(raw,a.localId),noteIndex=route.findIndex(n=>!n.hold&&n.t>0.25),note=route[noteIndex];
 const input={action:"input",id:offer,note:noteIndex,direction:note.d,edge:"press",points:999999};
 const early=await mm(a.idToken,input);assert.equal(early.status,400);
 const foreignInput=await mm(c.idToken,input);assert.equal(foreignInput.status,403);
 // Test-only Admin fixture moves the room clock near an original note.
 let acceptedInput;
 for(let attempt=0;attempt<3;attempt++){
  const target=Date.now()+250;
  await roomRef.child("startAt").set(target-Math.round(note.t*1000));
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,target-Date.now())));
  acceptedInput=await mm(a.idToken,input);
  if(acceptedInput.status===200)break;
 }
 assert.equal(acceptedInput.status,200,JSON.stringify(acceptedInput.body));
 assert.equal(acceptedInput.body.result.room.performance.hits,1);
 assert.ok(acceptedInput.body.result.room.performance.points<999999);
 const retryInput=await mm(a.idToken,input);assert.equal(retryInput.status,200);
 assert.deepEqual(retryInput.body.result.receipt,acceptedInput.body.result.receipt);
 const peerInput=await mm(b.idToken,{action:"status"});assert.equal(peerInput.body.result.room.performance.hits,0);
 assert.equal(Object.values(peerInput.body.result.room.teamPerformance).flat().reduce((n,p)=>n+p.hits,0),1);
 const forbiddenWrite=await fetch("http://127.0.0.1:9000/rpbSecure/matchmakingDemo/rooms/"+offer+"/inputs.json?ns="+ns+"&auth="+encodeURIComponent(a.idToken),{method:"PUT",headers:{"content-type":"application/json"},body:"{}"});
 assert.ok([401,403].includes(forbiddenWrite.status));
 console.log("PASS Firebase emulator: authenticated note input, server clock, idempotent receipt, peer totals and denied direct writes");
 const preResult=await mm(a.idToken,{action:"status"});assert.equal(preResult.body.result.room.result,null);
 assert.deepEqual(preResult.body.result.room.ownReceipts,[noteIndex]);
 assert.deepEqual(peerInput.body.result.room.ownReceipts,[]);
 assert.ok(preResult.body.result.serverSentAt>=preResult.body.result.serverNow);
 console.log("PASS private receipt recovery and separate server clock timestamps");
 await roomRef.child("startAt").set(Date.now()-Math.ceil(raw.config.duration*1000)-1000);
 const finals=await Promise.all([mm(a.idToken,{action:"status"}),mm(b.idToken,{action:"status"})]);
 for(const x of finals)assert.equal(x.status,200,JSON.stringify(x.body));
 assert.deepEqual(finals[0].body.result.room.result,finals[1].body.result.room.result);
 const result=finals[0].body.result.room.result;
 assert.equal(result.winner,finals[0].body.result.room.team);
 assert.equal(result.teams[result.winner].players[0].hits,1);
 assert.equal(result.experimental,true);
 console.log("PASS Firebase emulator: identical final results for both clients");
 const leaveRoom=await mm(a.idToken,{action:"leave"});assert.equal(leaveRoom.body.result.status,"idle");assert.equal(leaveRoom.body.result.room,null);
 const peerAfterLeave=await mm(b.idToken,{action:"status"});assert.equal(peerAfterLeave.body.result.status,"ready");assert.deepEqual(peerAfterLeave.body.result.room.result,result);
 const requeue=await mm(a.idToken,{action:"join",size:5,difficulty:"hard"});assert.equal(requeue.body.result.status,"queued");
 const peerLeave=await mm(b.idToken,{action:"leave"});assert.equal(peerLeave.body.result.status,"idle");
 assert.equal((await mmRef.child("groups").child(a.localId).get()).exists(),true);
 await mm(a.idToken,{action:"leave"});
 const closed=(await mmRef.child("rooms").child(offer).get()).val();assert.equal(closed.status,"closed");assert.equal(closed.reason,"completed");
 console.log("PASS Firebase emulator: one room, immutable teams, synchronized load barrier and start clock, outsider denial, idempotency and release");
 const d=await signup("queueleave");await getAuth().updateUser(d.localId,{emailVerified:true});
 const queued=await mm(d.idToken,{action:"join",size:5,difficulty:"hard"});assert.equal(queued.body.result.status,"queued");
 const left=await mm(d.idToken,{action:"leave"});assert.equal(left.body.result.status,"idle");
 assert.equal((await mmRef.child("groups").child(d.localId).get()).exists(),false);
 console.log("PASS Firebase emulator: authenticated real queue, concurrent reservation, unanimous acceptance, outsider denial, private state and cancellation");
 console.log("PASS Firebase emulator: actual gacha transaction, concurrent retry, insufficient funds, request conflict");
 console.log("PASS Firebase emulator: concurrent claims, verified identity, tampered payload ignored, own read, denied writes/cross-account read");
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
