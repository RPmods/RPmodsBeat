import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const choreography=createRequire(import.meta.url)('./choreography.js');
const window={RPBChoreography:choreography};
for(const path of ['dev/alpha035/artists.js','rig-data.js','character-regions.js','alpha035-motion.js'])vm.runInNewContext(read(path),{window});
const activeCast=['ruby','neko','guizz','zomby','meli'];
assert.deepEqual([...window.RPBArtists.ids],activeCast);
assert.deepEqual(Object.keys(window.CBRigData).sort(),[...activeCast].sort());
assert.deepEqual(Object.keys(window.RPBCharacterRegions).sort(),[...activeCast].sort());
for(const char of activeCast){
 const file=readFileSync(new URL(char==='meli'?'assets/rig/meli/base-hd.webp':'assets/poses/'+char+'.webp',root));
 assert.equal(file.toString('ascii',8,12),'WEBP');
 // Boot preloads this filename for every active artist, and the renderer uses it.
 const galaxy='assets/ui/galaxy-'+char+'.svg';
 assert.match(read(galaxy),/<svg\b[^>]*viewBox="0 0 480 480"/);
 assert.equal(window.CherryMotion.appearance(char,{accessory:'fx-exotic-galaxy'}).fx,galaxy);
}
const previous={
 name:'Perfil guardado',char:'meli',coins:920,tickets:7,best:{test:5600},history:[{score:5600}],
 looks:{meli:{cloth:'winter-meli'},ruby:{hair:'rose'}},
 owned:['winter-set-meli','set-encore-meli','winter-cloth-meli','hair-rose','winter-item-candy'],
 gachaHistory:[{id:'winter-set-meli'},{id:'hair-rose'}]
};
const preserved=structuredClone(previous);
window.RPBArtists.migrate(previous);
assert.deepEqual(previous,preserved);
assert.equal(window.RPBArtists.names[previous.char],'Ladyfuyu');
const migrated=JSON.stringify(previous);
window.RPBArtists.migrate(previous);
assert.equal(JSON.stringify(previous),migrated);
console.log('PASS five artist textures and idempotent legacy profile migration');
// Refreshed 2D textures must load the new release rather than stale cached art.
for(const hd of [false,true]){
 const base=window.CherryMotion.assets('meli',{},hd)[0];
 const winter=window.CherryMotion.assets('meli',{cloth:'winter-meli'},hd)[0];
 const shark=window.CherryMotion.assets('ruby',{cloth:'shark'},hd)[0];
 assert.equal(base,'assets/rig/meli/'+(hd?'base-hd.webp':'base.png')+'?v=fuyu2');
 assert.equal(winter,'assets/skins/winter/'+(hd?'hd/':'')+'meli.webp?v=fuyu2');
 assert.equal(shark,'assets/rig/ruby/shark.webp?v=afterglow3');
 for(const asset of [base,winter,shark])assert.ok(existsSync(new URL(asset.split('?')[0],root)),asset);
}
assert.ok(existsSync(new URL('assets/ui/live/boutique.webp',root)));

// Clothing is part of the artist texture. Hair, eyes and equipped FX may
// add their own resources but a dye must never request a second silhouette.
for(const c of activeCast)for(const hd of [false,true]){
 const base=window.CherryMotion.assets(c,{},hd);
 const custom={hair:'ocean',eyes:'aqua',accessory:'moon'};
 const expected=window.CherryMotion.staticLayers(c,custom,'idle',true,hd);
 for(const cloth of ['mint','legend-rose','lunar-brocade','solar-velvet','stage-regalia','zomby-night']){
  assert.deepEqual(window.CherryMotion.assets(c,{cloth},hd),base,c+' '+cloth);
  const next=window.CherryMotion.staticLayers(c,{...custom,cloth},'idle',true,hd);
  assert.deepEqual(next.imgs,expected.imgs,c+' '+cloth+' must not cover hair or eyes');
  assert.equal(next.cloth,cloth);
  assert.equal(next.icon,'moon');
 }
}
console.log('PASS clothing dyes reuse base art on all five artists, both resolutions');

const motion=window.CherryMotion,{uv,indices}=motion.surfaceTopology();
const clips=['idle-lobby','greet','strike-left','strike-right','strike-up','strike-down','victory','defeat','wardrobe-bow','wardrobe-spin','wardrobe-dance','wardrobe-pose','wardrobe-cheer','reward-elite','victory-idle','defeat-idle'];
let poses=0;
for(const c of Object.keys(window.CBRigData))for(const clip of clips)for(let frame=0;frame<=60;frame++){
 const time=frame/15,base=choreography.sample(clip,time)||motion.sample(clip,time),pose=choreography.artist(clip,c,time,time,base),v=motion.surfaceVertices(c,pose);
 assert.ok(v.every(Number.isFinite),c+' '+clip+' invalid vertex');
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k]*2,b=indices[k+1]*2,d=indices[k+2]*2;
  const area=(v[b]-v[a])*(v[d+1]-v[a+1])-(v[b+1]-v[a+1])*(v[d]-v[a]);
  assert.ok(area>0,c+' '+clip+' '+time+' folded triangle '+k);
 }
 poses++;
}
// Each internal edge belongs to exactly two faces. No torso/limb boundary is cut.
const edges=new Map();
for(let k=0;k<indices.length;k+=3){const tri=Array.from(indices.slice(k,k+3));for(let i=0;i<3;i++){const pair=[tri[i],tri[(i+1)%3]].sort((a,b)=>a-b).join(':');edges.set(pair,(edges.get(pair)||0)+1);}}
for(const [edge,count] of edges){assert.ok(count===1||count===2);if(count===1){const [a,b]=edge.split(':').map(Number);assert.ok(uv[a*2]===uv[b*2]&&(uv[a*2]===0||uv[a*2]===1)||uv[a*2+1]===uv[b*2+1]&&(uv[a*2+1]===0||uv[a*2+1]===1),'internal open edge '+edge);}}
console.log('PASS connected avatar topology and',poses,'non-folding poses across all five artists');

// Wizz's rendered pose is rigid within each of its two image layers.
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const pairs=[[[210,170],[270,170]],[[205,300],[275,300]],[[240,280],[240,400]]];
for(const clip of clips)for(let frame=0;frame<=60;frame++){
 const t=frame/15,base=choreography.sample(clip,t)||motion.sample(clip,t);
 const pose=motion.wizzPose(choreography.artist(clip,'ruby',t,t,base));
 for(const key of ['blink','hair','la','ra','le','re','legs'])assert.equal(pose[key],0);
 assert.ok(Math.abs(motion.wizzAngle(pose))<=2.2);
 for(const [a,b] of pairs)assert.ok(Math.abs(distance(motion.wizzPoint(pose,...a),motion.wizzPoint(pose,...b))-distance(a,b))<1e-6,'Wizz image stretched');
}
const game=read('alpha035-game.js');
const catalog=new Function('charNames',game.slice(game.indexOf('const catalog='),game.indexOf('function migrateCosmetics'))+';return catalog;')({ruby:'WizzSv',neko:'Keeylongas',guizz:'GuizzMurdock',zomby:'Zombyexx'});
const available=catalog.filter(i=>!i.character||i.character==='ruby');
const byId=new Map(catalog.map(i=>[i.id,i]));
for(const item of available){
 const look={};for(const part of item.parts?item.parts.map(id=>byId.get(id)):[item])if(part?.value)look[part.slot]=part.value;
 for(const hd of [false,true])for(const url of motion.assets('ruby',look,hd))assert.ok(existsSync(new URL(url.split('?')[0],root)),item.id+' missing '+url);
 const v=motion.appearance('ruby',look);
 if(v.fx)assert.ok(existsSync(new URL(v.fx,root)),item.id+' missing effect '+v.fx);
}
console.log('PASS Wizz rigid head/body geometry, no legacy blink, and '+available.length+' catalog entries at both texture tiers');

for(const c of Object.keys(window.CBRigData)){
 for(const d of ['left','right','up','down']){
  assert.equal(motion.strikeFrames[d].length,5);
  for(const [t] of motion.strikeFrames[d]){
   const pose=motion.spritePose(motion.strikePose('strike-'+d,t));
   const a=[210,150],b=[270,150];
   assert.ok(Math.abs(distance(motion.spritePoint(c,pose,...a),motion.spritePoint(c,pose,...b))-60)<1e-6);
   assert.equal(pose.blink,0);
  }
 }
 assert.equal(motion.eyeState(c,10,'greet',.6,true),'open');
 assert.notEqual(motion.eyeState(c,10,'greet',.6),motion.eyeState(c,11,'greet',.6));
 const states=new Set(Array.from({length:600},(_,i)=>motion.eyeState(c,i/100,'idle-lobby',0)));
 for(const state of ['open','half','closed'])assert.ok(states.has(state));
}
console.log('PASS all five artists: four five-keyframe strikes, fixed scale, discrete blink and wink states');
