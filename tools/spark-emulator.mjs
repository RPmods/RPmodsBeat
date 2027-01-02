// Local emulators only. Synthetic identities. Never accept an endpoint or project from argv.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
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
const path='users/'+a.localId,ts={'.sv':'timestamp'};
const profile={name:'Player',char:'ruby',chartVersion:5,coins:150,tickets:0,matches:0,wins:0};
// Exercise the same transport used by the account dialog, with a local mailbox.
const window={RPBSparkEnvironment:{resolve:()=>({kind:'emulator',auth})}};
runInNewContext(readFileSync(new URL('../dev/alpha035/spark-transport.js',import.meta.url),'utf8'),
 {window,location:{},performance,URL,AbortSignal,fetch});
const transport=window.RPBSparkTransport.create();
await assert.rejects(transport.emailVerified());
await transport.signIn('two@example.org','testing-only-123');
assert.equal(transport.uid,b.localId);
assert.equal(await transport.emailVerified(),false);
await transport.resendVerification();
const inbox=await fetch('http://127.0.0.1:9099/emulator/v1/projects/'+project+'/oobCodes');
const verification=(await inbox.json()).oobCodes.find(x=>x.email==='two@example.org');
assert.ok(verification?.oobCode);
const apply=await fetch(auth.replace('signUp','update'),{method:'POST',redirect:'error',
 headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:verification.oobCode})});
assert.equal(apply.status,200);
assert.equal(await transport.emailVerified(),true);
assert.equal(transport.uid,b.localId);
console.log('PASS requested email verification and Auth lookup for the same UID.');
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
console.log('PASS Spark emulator. Protected base, proper ownership, concurrent writes, bounded private stats and read-only scores.');
