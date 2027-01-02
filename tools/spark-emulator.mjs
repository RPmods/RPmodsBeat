// Local emulators only. Synthetic identities. Never accept an endpoint or project from argv.
import assert from 'node:assert/strict';
import save from '../dev/alpha035/personal-save.js';
const project='demo-beat-private';
const auth='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key';
async function signup(email){
 const res=await fetch(auth,{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({email,password:'testing-only-123',returnSecureToken:true})});
 assert.equal(res.status,200);
 return res.json();
}
async function db(who,path,method='GET',value,ok=true){
 const url=new URL('http://127.0.0.1:9000/'+path+'.json');
 url.searchParams.set('ns',project+'-default-rtdb');
 if(who)url.searchParams.set('auth',who.idToken);
 const res=await fetch(url,{method,redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
 if(ok)assert.equal(res.status,200,method+' '+path.split('/')[0]+' should succeed');
 else assert.ok(res.status===401||res.status===403,method+' '+path.split('/')[0]+' should be denied');
 return res.json();
}
const a=await signup('one@example.org'),b=await signup('two@example.org');
async function account(action,body,status=200){
 const res=await fetch(auth.replace('signUp',action),{method:'POST',redirect:'error',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal(res.status,status,action);
 return res.json();
}
const email='one@example.org',password='testing-only-123';
await account('signInWithPassword',{email,password:'wrong-password',returnSecureToken:true},400);
assert.equal((await account('signInWithPassword',{email,password,returnSecureToken:true})).localId,a.localId);
const path='users/'+a.localId,ts={'.sv':'timestamp'};
const profile={name:'Player',char:'ruby',chartVersion:5,coins:150,tickets:0,matches:0,wins:0};
for(const change of [{tickets:100000000},{wins:2},{coins:-1},{unknown:'x'.repeat(50000)},{owned:['set-a']}]){
 await db(a,path,'PUT',{profile:{...profile,...change},updatedAt:ts},false);
}
await db(a,path,'PUT',{profile,updatedAt:ts});
for(const who of [b,null])await db(who,path,'GET',undefined,false);
await db(a,path,'DELETE',undefined,false);
await db(a,path+'/profile/coins','PUT',9999,false);
await db(a,'leaderboards/aiscream/easy/123/'+a.localId,'PUT',{accuracy:10000,notes:205,updatedAt:ts},false);
const first=save.read({value:await db(a,path)});
const next={...first.value,profile:{...profile,char:'neko',matches:1,coins:201,history:[{mode:'Solo',song:'virtual-love-privet-privet-2009-tanin-jazz',score:10000,acc:83,diff:'hard'}],best:{easy:10000}}};
const patch=async (id,method,fields)=>db(a,'users/'+id,method,fields);
const result=await save.write(patch,a.localId,next,first.etag);
assert.equal(result.value.revision,1);
const row=await db(a,path);
assert.equal(row.profile.coins,150);
assert.equal(save.read({value:row}).value.profile.history[0].song,next.profile.history[0].song);
assert.equal(row.profile.char,'neko');
assert.equal(save.read({value:row}).value.profile.best.easy,10000);
const updated={...row.personal,rev:2,at:ts};
for(const edit of [{coins:100000000},{wins:5},{tickets:5000},{extra:'unexpected'},{history:{30:{score:1}}}]){
 await db(a,path+'/personal','PUT',{...updated,profile:{...updated.profile,...edit}},false);
}
await db(b,path+'/personal','GET',undefined,false);
await db(b,path+'/personal','PUT',updated,false);
await db(a,path+'/personal','DELETE',undefined,false);
await db(a,path+'/personal','PUT',{...updated,rev:1},false);
await db(a,path+'/personal','PUT',updated);
await db(a,path+'/grants/absent','PUT',{coins:50,tickets:0,at:ts},false);
// Seed one promotion only in the local demo database.
const seed=await fetch('http://127.0.0.1:9000/codes/test.json?ns='+project+'-default-rtdb',{
 method:'PUT',redirect:'error',headers:{Authorization:'Bearer owner'},
 body:JSON.stringify({enabled:true,repeatable:false,coins:100,tickets:1})});
assert.equal(seed.status,200);
const grant={coins:100,tickets:1,at:ts};
const credited={...updated,rev:3,profile:{...updated.profile,coins:301,tickets:1}};
await db(a,path,'PATCH',{personal:updated,'grants/test':grant},false);
await db(a,path,'PATCH',{personal:{...credited,profile:{...credited.profile,coins:302}},'grants/test':grant},false);
await db(a,path,'PATCH',{personal:credited,'grants/test':grant});
await db(a,path,'PATCH',{personal:{...credited,rev:4,profile:{...credited.profile,coins:401,tickets:2}},'grants/test':grant},false);
await account('sendOobCode',{email,requestType:'PASSWORD_RESET'});
const response=await fetch('http://127.0.0.1:9099/emulator/v1/projects/'+project+'/oobCodes');
const {oobCode}=(await response.json()).oobCodes.find(x=>x.email===email);
const newPassword='recovered-demo-only';
await account('resetPassword',{oobCode,newPassword});
await account('signInWithPassword',{email,password,returnSecureToken:true},400);
const restored=await account('signInWithPassword',{email,password:newPassword,returnSecureToken:true});
assert.equal(restored.localId,a.localId);
const recovered=await db(restored,path);
assert.equal(recovered.profile.coins,150);
assert.equal(recovered.personal.profile.coins,301);
assert.equal(recovered.personal.profile.tickets,1);
assert.equal(recovered.personal.rev,3);
console.log('PASS Auth recovery, second login and atomic single-use grants.');
console.log('PASS Spark emulator. Protected base, proper ownership, concurrent writes, bounded private stats and read-only scores.');
