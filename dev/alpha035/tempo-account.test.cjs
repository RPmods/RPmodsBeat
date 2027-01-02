/* Run the production profile adapter and real exchange against a conditional memory store. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map(),handlers={};
function $(id){
 if(!elements.has(id))elements.set(id,{id,open:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false}});
 return elements.get(id);
}
const uid='tempo',profile={name:'Test',char:'meli',coins:141,tickets:0,matches:3,wins:1,rpbGacha:{shards:423}};
let local,record={profile,redemptions:{keep:1}},version=1,fault='',writes=0,reads=0;
const transport={uid,restore:async()=>{},syncSession:async()=>{},
 readProfile:async()=>{reads++;return {value:structuredClone(record),etag:version};},
 async writeProfile(next,tag){
  if(tag!==version)throw Object.assign(Error('etag mismatch'),{status:412,current:{value:structuredClone(record),etag:version}});
  if(fault==='before'){fault='';throw Error('offline')}
  record=structuredClone(next);version++;writes++;
  if(fault==='after'){fault='';throw Error('lost acknowledgment')}
  return {value:structuredClone(record),etag:version};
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
const exchange=new Function('profile','CBOnline','window','store','$','syncWallet','refreshBannerStatus','spinBusy',
 src.slice(src.indexOf('function exchangeShards()'),src.indexOf('window.RPBCollection='))+';exchangeShards();');
(async()=>{
 await new Promise(setImmediate);
 const account=ctx.RPBAccountProfile;
 const spend=()=>exchange(local,{},ctx,{set:(k,v)=>account.save(v)},$,()=>{},()=>{},false);
 assert.equal(account.writable,true);
 assert.equal($('accountVerifySend').hidden,true);
 let sent=0,verified=false;
 transport.email='test@example.invalid';
 transport.emailVerified=async()=>verified;
 transport.resendVerification=async()=>{sent++;};
 $('accountOpen').onclick();
 assert.equal($('accountVerifySend').hidden,false);
 await $('accountVerifyRefresh').onclick();
 assert.equal(sent,0);
 await Promise.all([$('accountVerifySend').onclick(),$('accountVerifySend').onclick()]);
 await $('accountVerifySend').onclick();
 assert.equal(sent,1);
 verified=true;
 await $('accountVerifyRefresh').onclick();
 assert.match($('accountStatus').textContent,/Correo verificado/);
 await $('accountVerifySend').onclick();
 assert.equal(sent,1);
 assert.equal(writes,0);
 $('accountDialog').close();
 for(const failure of ['before','after']){
  fault=failure;spend();assert.equal(await account.settled(),true);
 }
 const beforeBurstWrites=writes,beforeBurstReads=reads;
 for(let i=0;i<42;i++)spend();
 assert.equal(await account.settled(),true);
 assert.equal(record.profile.tickets,42);assert.equal(record.profile.rpbGacha.shards,3);
 assert.equal(record.redemptions.keep,1);
 assert.equal(writes,beforeBurstWrites+1,'42 synchronous balance changes should collapse into one conditional profile write');
 assert.equal(reads,beforeBurstReads,'cached ETag should avoid a profile GET for a normal save burst');
 assert.equal(account.guard(),true);assert.equal($('accountDialog').open,false);
 record.profile.coins+=20;version++;
 await handlers.focus();
 assert.equal(local.coins,161);
 const beforeConflict=reads;
 record.profile.coins+=10;version++;local.coins++;
 account.save(local);
 assert.equal(await account.settled(),false);assert.equal(account.guard(),false);
 assert.equal(reads,beforeConflict,'versioned conflict already includes the latest record');
 assert.equal(record.profile.coins,171);assert.equal($('accountDialog').open,false);
 console.log('PASS ETag-cached writes, 42-save coalescing, lost acknowledgments, automatic refresh, conflicting second device');
})().catch(e=>{console.error(e);process.exitCode=1});
