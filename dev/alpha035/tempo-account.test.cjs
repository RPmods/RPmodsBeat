/* Run the production profile adapter and real exchange against a conditional memory store. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map(),handlers={};
function $(id){
 if(!elements.has(id))elements.set(id,{id,open:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false}});
 return elements.get(id);
}
const uid='tempo',profile={name:'Test',char:'meli',coins:141,tickets:0,matches:3,wins:1,rpbGacha:{shards:423}};
let local,record={profile,redemptions:{keep:1}},version=1,fault='',writes=0;
const transport={uid,restore:async()=>{},syncSession:async()=>{},
 readProfile:async()=>({value:structuredClone(record),etag:version}),
 async writeProfile(next,tag){
  assert.equal(tag,version);
  if(fault==='before'){fault='';throw Error('offline')}
  record=structuredClone(next);version++;writes++;
  if(fault==='after'){fault='';throw Error('lost acknowledgment')}
 }
};
const ctx={location:new URL('https://rpmods.github.io/RPmodsBeat/'),URLSearchParams,
 document:{readyState:'complete',head:{append:s=>s.onload()},createElement:()=>({}),querySelectorAll:()=>[],getElementById:$,dispatchEvent(){}},
 CustomEvent:class{},RPBArtists:{isStored:c=>c==='meli'},RPBSparkTransport:{create:()=>transport},
 CBGame:{canSwitch:()=>true,useProfile:p=>local=p,profile:()=>structuredClone(local)},
 localStorage:{getItem:()=>JSON.stringify({uid})},addEventListener:(name,fn)=>handlers[name]=fn,
 setTimeout:fn=>setTimeout(fn,0),clearTimeout,queueMicrotask};
ctx.window=ctx;
vm.runInNewContext(fs.readFileSync(__dirname+'/profile-account.js','utf8'),ctx);
const src=fs.readFileSync(__dirname+'/../../alpha035-game.js','utf8');
const exchange=new Function('profile','CBOnline','window','store','$','syncProfile','renderGacha','spinBusy',
 src.slice(src.indexOf('function exchangeShards()'),src.indexOf('window.RPBCollection='))+';exchangeShards();');
(async()=>{
 await new Promise(setImmediate);
 const account=ctx.RPBAccountProfile;
 const spend=()=>exchange(local,{},ctx,{set:(k,v)=>account.save(v)},$,()=>{},()=>{},false);
 assert.equal(account.writable,true);
 for(const failure of ['before','after']){
  fault=failure;spend();assert.equal(await account.settled(),true);
 }
 for(let i=0;i<42;i++)spend();
 assert.equal(await account.settled(),true);
 assert.equal(record.profile.tickets,42);assert.equal(record.profile.rpbGacha.shards,3);
 assert.equal(record.redemptions.keep,1);assert.equal(writes,42);
 assert.equal(account.guard(),true);assert.equal($('accountDialog').open,false);
 record.profile.coins+=20;version++;
 await handlers.focus();
 assert.equal(local.coins,161);
 record.profile.coins+=10;local.coins++;
 account.save(local);
 assert.equal(await account.settled(),false);assert.equal(account.guard(),false);
 assert.equal(record.profile.coins,171);assert.equal($('accountDialog').open,false);
 console.log('PASS 42 exchanges, timeout before/after PUT, automatic refresh, conflicting second device');
})().catch(e=>{console.error(e);process.exitCode=1});
