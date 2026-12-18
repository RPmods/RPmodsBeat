import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{create}=require('./media-cache.js');
const a='assets/x/song.mp3',v='assets/x/background.mp4',lite='assets/x/background-lite.mp4';
const manifest={[a]:{version:'a1',bytes:3},[v]:{version:'v1',bytes:5},[lite]:{version:'l1',bytes:4}};
const maps=new Map();
const storage={async open(name){if(!maps.has(name))maps.set(name,new Map());const m=maps.get(name);return {async match(k){return m.get(k)?.clone();},async put(k,r){m.set(k,r.clone());},async keys(){return [...m.keys()].map(url=>({url}));},async delete(k){return m.delete(typeof k==='string'?k:k.url);}};},async delete(name){return maps.delete(name);}};
let calls=[],failVideo=false;
const fetcher=async(url,{signal})=>{if(signal?.aborted)throw signal.reason;calls.push(url);const name=new URL(url).pathname.replace('/RPmodsBeat/','');if(failVideo&&name===v)return new Response('',{status:503});return new Response(new Uint8Array(manifest[name]?.bytes||(name==='assets/x/cover.jpg'?7:name==='assets/tutorial/wizz/happy.png'?9:2)),{status:200});};
const base='https://example.test/RPmodsBeat/index.html',make=(m=manifest,s=storage)=>create({manifest:m,base,storage:s,fetcher,retryDelay:()=>0});
let c=make(),progress=[];
let result=await c.load([a,v],{onProgress:p=>progress.push(p.fraction)});
assert.deepEqual(result.map(x=>x.cached),[false,false]);assert.equal(calls.length,2);assert.equal(progress.at(-1),1);
assert.ok(progress.every((x,i)=>!i||x>=progress[i-1]));
assert.deepEqual((await c.status()).files.map(f=>f.path).sort(),[a,v].sort());
c=make();calls=[];result=await c.load([a,v]);assert.deepEqual(result.map(x=>x.cached),[true,true]);assert.equal(calls.length,0);
result=await c.load([a,lite]);assert.deepEqual(result.map(x=>x.cached),[true,false]);assert.equal(calls.length,1);assert.match(calls[0],/background-lite.mp4/);
assert.equal((await c.status()).bytes,12);
const changed={...manifest,[v]:{version:'v2',bytes:5}};c=make(changed);calls=[];result=await c.load([a,v]);assert.deepEqual(result.map(x=>x.cached),[true,false]);assert.match(calls[0],/rpbMedia=v2/);assert.equal((await c.status()).bytes,12);
assert.ok(await c.remove([lite]));assert.equal((await c.status()).bytes,8);assert.ok((await c.status()).files.some(f=>f.path===a));
assert.ok(await c.clear());assert.equal((await c.status()).count,0);
c=make();calls=[];failVideo=true;await assert.rejects(c.load([a,v]),/503/);failVideo=false;calls=[];result=await c.load([a,v]);assert.deepEqual(result.map(x=>x.cached),[true,false]);assert.equal(calls.length,1);
const noStore=make(manifest,{async open(){throw Error('blocked');}});result=await noStore.load([a]);assert.equal(result[0].cached,false);
const quotaStore={async open(){return {async match(){},async keys(){return [];},async put(){throw Error('quota');}};}};
result=await make(manifest,quotaStore).load([a]);assert.equal(result[0].blob.size,3);assert.equal(result[0].stored,false);
const controller=new AbortController();controller.abort(Error('cancelled'));await assert.rejects(c.load([a,v],{signal:controller.signal}),/cancelled/);
const wrong=create({manifest,base,storage:null,retries:0,fetcher:async()=>new Response(new Uint8Array(1))});await assert.rejects(wrong.load([a]),/incompleto/);
assert.equal(c.readyDuration(true),180);assert.equal(c.readyDuration(false),700);
assert.equal((await create({manifest,base,storage,fetcher,namespace:'dev'}).status()).count,0);
// Required video must finish; audio remains cached when the video fails.
c=make();await c.clear();calls=[];failVideo=true;
await assert.rejects(c.loadForPlayback([a,v]),/503/);
assert.equal(calls.filter(x=>x.includes('song.mp3')).length,1);
assert.equal(calls.filter(x=>x.includes('background.mp4')).length,4);
assert.deepEqual((await c.status()).files.map(f=>f.path),[a]);
failVideo=false;calls=[];
let playback=await c.loadForPlayback([a,v]);assert.equal(playback[1].blob.size,5);
assert.equal(playback[0].cached,true);assert.equal(playback[1].stored,true);assert.equal(calls.length,1);
calls=[];playback=await c.loadForPlayback([a,v]);assert.equal(playback[1].cached,true);assert.equal(calls.length,0);
await assert.rejects(c.loadForPlayback([a,v],{signal:controller.signal}),/cancelled/);
// Cover assets share the same versioned cache, preserve image MIME and survive reload.
const cover='assets/x/cover.jpg',coverManifest={...manifest,[cover]:{version:'cover1',bytes:7}};
c=make(coverManifest);await c.clear();calls=[];
const coverCold=(await c.load([cover]))[0];assert.equal(coverCold.blob.type,'image/jpeg');assert.equal(coverCold.cached,false);
assert.equal(calls.length,1);
c=make(coverManifest);calls=[];
const coverWarm=(await c.load([cover]))[0];assert.equal(coverWarm.cached,true);assert.equal(coverWarm.blob.type,'image/jpeg');assert.equal(calls.length,0);
c=make({...coverManifest,[cover]:{version:'cover2',bytes:7}});calls=[];
assert.equal((await c.load([cover]))[0].cached,false);assert.match(calls[0],/rpbMedia=cover2/);
await c.clear();
const art='assets/tutorial/wizz/happy.png',artManifest={...manifest,[art]:{version:'art1',bytes:9}};
c=make(artManifest);calls=[];
const artCold=(await c.load([art]))[0];assert.equal(artCold.blob.type,'image/png');assert.equal(calls.length,1);
c=make(artManifest);calls=[];
const artWarm=await c.playbackSource(art);assert.equal(artWarm.cached,true);assert.equal(artWarm.blob.type,'image/png');assert.equal(calls.length,0);
const streamed=await c.playbackSource(v);assert.equal(streamed.streaming,true);assert.match(streamed.url,/rpbMedia=v1$/);assert.equal(calls.length,0);
await assert.rejects(c.playbackSource(art,{signal:controller.signal}),/cancelled/);
await c.clear();
console.log('PASS media cache: reload, partial resources, quality switch, version invalidation, quota fallback, abort and isolation');

// Real manifest hash, abrupt interruption, persisted range, ignored range, corruption and permanent failures.
const payload=Uint8Array.of(1,2,3,4,5),hash=createHash('sha1').update('blob 5\0').update(payload).digest('hex');
const real={[v]:{bytes:5,version:hash}},tag='"revision-1"';
const interrupted=()=>{let sent=false;return new Response(new ReadableStream({pull(ctrl){if(!sent){sent=true;ctrl.enqueue(payload.slice(0,2));}else ctrl.error(Error('connection lost'));}}),{headers:{etag:tag}});};
const ranged=()=>new Response(payload.slice(2),{status:206,headers:{etag:tag,'Content-Range':'bytes 2-4/5'}});
const engine=(fetcher,opts={})=>create({manifest:real,base,storage,fetcher,retryDelay:()=>0,...opts});
let attempts=0,resumedProgress=[];
c=engine(async(_url,o)=>{attempts++;if(attempts===1)return interrupted();assert.equal(o.headers.Range,'bytes=2-');assert.equal(o.headers['If-Range'],tag);return ranged();});
await c.clear();result=await c.load([v],{onProgress:p=>resumedProgress.push(p.states[0])});
assert.deepEqual(new Uint8Array(await result[0].blob.arrayBuffer()),payload);assert.equal(attempts,2);assert.equal(result[0].stored,true);assert.ok(resumedProgress.some(s=>s.resumed===2));assert.equal(resumedProgress.at(-1).transferred,5);
await c.clear();c=engine(async()=>interrupted(),{retries:0});await assert.rejects(c.load([v]),/connection lost/);assert.equal((await c.status()).count,0);
c=engine(async(_url,o)=>{assert.equal(o.headers.Range,'bytes=2-');return ranged();});assert.equal((await c.load([v]))[0].stored,true);
await c.clear();attempts=0;c=engine(async(_url,o)=>{if(++attempts===1)return interrupted();assert.equal(o.headers.Range,'bytes=2-');return new Response(payload,{headers:{etag:'"changed"'}});});result=await c.load([v]);assert.equal(result[0].blob.size,5);
await c.clear();attempts=0;c=engine(async(_url,o)=>{if(++attempts===1)return interrupted();if(attempts===2)return new Response(payload.slice(2),{status:206,headers:{'Content-Range':'bytes 1-3/5',etag:tag}});assert.equal(o.headers,undefined);return new Response(payload);});assert.equal((await c.load([v]))[0].stored,true);assert.equal(attempts,3);
await c.clear();attempts=0;c=engine(async()=>++attempts===1?new Response(new Uint8Array(5)):new Response(payload));assert.equal((await c.load([v]))[0].stored,true);assert.equal(attempts,2);
await c.clear();attempts=0;c=engine(async()=>{attempts++;return new Response('',{status:404});});await assert.rejects(c.load([v]),/404/);assert.equal(attempts,1);
await c.clear();attempts=0;c=engine(async()=>{attempts++;return new Response(payload);});await Promise.all([c.load([v]),c.load([v])]);assert.equal(attempts,1);
await c.clear();attempts=0;c=engine(async()=>++attempts===1?new Response('',{status:503}):new Response(payload));assert.equal((await c.load([v]))[0].stored,true);assert.equal(attempts,2);
await c.clear();const aborter=new AbortController();c=engine(async(_url,{signal})=>new Response(new ReadableStream({start(ctrl){ctrl.enqueue(payload.slice(0,2));signal.addEventListener('abort',()=>ctrl.error(signal.reason),{once:true});}}),{headers:{etag:tag}}));await assert.rejects(c.load([v],{signal:aborter.signal,onProgress:p=>{if(p.states[0].bytes===2)aborter.abort(Error('user cancel'));}}),/user cancel/);
c=engine(async(_url,o)=>{assert.equal(o.headers.Range,'bytes=2-');return ranged();});assert.equal((await c.load([v]))[0].stored,true);
await c.clear();
console.log('PASS reliable downloads: retry, range, reload resume, full response fallback, invalid range, Git digest, permanent HTTP, concurrency and cancel');

// Checkpoint is visible while a transfer is still running, not only after failure.
let finishStream,openStream,streamReady=new Promise(r=>openStream=r);
c=engine(async()=>new Response(new ReadableStream({start(ctrl){ctrl.enqueue(payload.slice(0,2));finishStream=()=>{ctrl.enqueue(payload.slice(2));ctrl.close();};openStream();}}),{headers:{etag:tag}}),{checkpointBytes:2});
const live=c.load([v]);await streamReady;
let liveStatus;
for(let i=0;i<100;i++){liveStatus=await c.status();if(liveStatus.partialBytes===2)break;await new Promise(r=>setTimeout(r,5));}
assert.deepEqual(liveStatus.partials,[{path:v,bytes:2,total:5}]);assert.equal(liveStatus.count,0);
const reload=engine(async(_url,o)=>{assert.equal(o.headers.Range,'bytes=2-');return ranged();});
assert.equal((await reload.status()).partialBytes,2);
finishStream();assert.equal((await live)[0].stored,true);assert.equal((await c.status()).partialBytes,0);

// A queued cancellation must return promptly without unlocking the active job.
await c.clear();attempts=0;let unblock,started;
const startedPromise=new Promise(r=>started=r),gate=new Promise(r=>unblock=r);
c=engine(async()=>{attempts++;started();await gate;return new Response(payload);});
const first=c.load([v]);await startedPromise;
const queuedAbort=new AbortController(),second=c.load([v],{signal:queuedAbort.signal});
await new Promise(r=>setTimeout(r,0));queuedAbort.abort(Error('queued cancelled'));
await Promise.race([assert.rejects(second,/queued cancelled/),new Promise((_,reject)=>setTimeout(()=>reject(Error('queued cancellation blocked')),500))]);
const third=c.load([v]);await new Promise(r=>setTimeout(r,10));assert.equal(attempts,1);
unblock();await Promise.all([first,third]);assert.equal(attempts,1);
await c.clear();

// Compressed transfer bytes cannot be safely resumed at the decoded offset.
attempts=0;c=engine(async(_url,o)=>{if(++attempts===1){const broken=interrupted();return new Response(broken.body,{headers:{etag:tag,'content-encoding':'gzip'}});}assert.equal(o.headers,undefined);return new Response(payload);});
assert.equal((await c.load([v]))[0].stored,true);
await c.clear();
console.log('PASS live checkpoints, partial status, cancelled waiters and compressed transfer safety');

// A same-length corrupt file with a stale verification header must be detected.
{
 const bytes=new Uint8Array([1,2,3]);
 const version=createHash('sha1').update('blob 3\0').update(bytes).digest('hex');
 const media=create({manifest:{[a]:{version,bytes:3}},base,storage,namespace:'audit',fetcher:async()=>new Response(bytes)});
 await media.load([a]);
 const bucket=await storage.open(media.cacheName),[key]=await bucket.keys();
 await bucket.put(key.url,new Response(new Uint8Array([3,2,1]),{headers:{'X-RPB-Verified':version}}));
 assert.deepEqual((await media.audit()).bad,[a]);
 await media.load([a]);
 assert.deepEqual(await media.audit(),{checked:1,hashed:1,bad:[]});
 const ac=new AbortController();ac.abort();
 await assert.rejects(media.audit({signal:ac.signal}));
 assert.equal((await media.audit()).checked,1);
 console.log('PASS manual audit, stale headers, verified repair and cancellation');
}
