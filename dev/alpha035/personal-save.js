/* Spark: one private, unverified save under the protected migration snapshot.
   No opaque JSON blobs. Finite arrays also bound dictionaries in RTDB rules. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RPBPersonalSave=api;
})(globalThis,()=>{
 'use strict';
 const clone=v=>JSON.parse(JSON.stringify(v));
 const timestamp={'.sv':'timestamp'};
 const keys={progress:200,claimed:512,processed:100};
 function array(v){
  if(Array.isArray(v))return v.filter(x=>x!=null);
  if(!v||typeof v!=='object')return [];
  return Object.keys(v).sort((a,b)=>Number(a)-Number(b)).map(k=>v[k]);
 }
 function pack(obj,limit){
  return Object.entries(obj||{}).slice(-limit).map(([id,value])=>({id,value}));
 }
 function unpack(rows){
  const out={};
  for(const {id,value} of array(rows)){
   if(Object.hasOwn(Object.prototype,id)||Object.hasOwn(out,id))throw Error('Entrada de progreso inválida.');
   out[id]=value;
  }
  return out;
 }
 function encode(profile){
  const p=clone(profile);
  p.best=pack(p.best,150);
  if(p.rpbProgress)for(const [k,limit] of Object.entries(keys))p.rpbProgress[k]=pack(p.rpbProgress[k],limit);
  return p;
 }
 function decode(profile){
  const p=clone(profile);
  p.best=unpack(p.best);
  if(p.rpbProgress)for(const k of Object.keys(keys))p.rpbProgress[k]=unpack(p.rpbProgress[k]);
  for(const k of ['owned','history','gachaHistory','swRecent'])if(p[k])p[k]=array(p[k]);
  return p;
 }
 function read(response){
  const row=response.value;if(!row)return response;
  const {personal,redemptions={},grants={}}=row;
  const profile=personal?decode(personal.profile):clone(row.profile);
  profile.name=row.profile.name;profile.char=row.profile.char;
  return {value:{profile,updatedAt:row.updatedAt,revision:personal?.rev||0,
   lastPlay:personal?.lastPlay||0,previousMatches:profile.matches,previousChar:profile.char,
   redemptions:{...redemptions,...Object.fromEntries(Object.keys(grants).map(k=>[k,1]))}},
   etag:'private-'+(personal?.rev||0)};
 }
 async function write(request,uid,next,etag,grant){
  const p=next.profile;
  if(next.revision===undefined){
   if(!etag||String(etag).startsWith('private-'))throw Error('Falta la versión inicial.');
   const profile={name:p.name,char:'ruby',chartVersion:5,coins:150,tickets:0,matches:0,wins:0};
   return request(uid,'PUT',{profile,updatedAt:timestamp},'users',{etag,versioned:true});
  }
  if(etag!=='private-'+next.revision)throw Error('Recarga tu partida privada.');
  const rev=next.revision+1;
  const personal={profile:encode(p),rev,at:timestamp,lastPlay:p.matches===next.previousMatches?next.lastPlay:timestamp};
  const patch={personal};
  if(next.previousChar!==p.char)patch['profile/char']=p.char;
  if(grant){
   if(!/^[a-z0-9_-]{3,40}$/.test(grant.code)||Object.hasOwn(Object.prototype,grant.code))throw Error('Código inválido.');
   patch['grants/'+grant.code]={at:timestamp,coins:grant.coins,tickets:grant.tickets};
  }
  const saved=await request(uid,'PATCH',patch,'users');
  if(saved?.personal?.rev!==rev||!Number.isSafeInteger(saved.personal.lastPlay))throw Error('Guardado sin confirmar.');
  return {value:{...next,revision:rev,lastPlay:saved.personal.lastPlay,previousMatches:p.matches,previousChar:p.char},etag:'private-'+rev};
 }
 return {read,write,encode,decode};
});
