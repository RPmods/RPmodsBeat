import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),G=require('./gera-po-level.js'),S=require('../../chart-schema.js');
assert.equal(G.ready({}),false);
const manifest=Object.fromEntries(G.required.map(p=>[p,{bytes:1}]));
assert.equal(G.ready(manifest),true);
for(const p of G.required)assert.equal(G.ready({...manifest,[p]:null}),false);
for(const lang of ['ja','en','es','invalid']){
 const expected={ja:'song.mp3',en:'song-en.mp3',es:'song-es.mp3'}[lang]||'song.mp3';
 assert.equal(G.audioFile(G.level.id,{audioTrack:lang},true),expected);
 assert.equal(G.audioFile(G.level.id,{audioTrack:lang},false),'song.mp3');
 assert.equal(G.audioFile('aiscream',{audioTrack:lang},true),'song.mp3');
}
assert.equal(G.audioFile(G.level.id,null,true),'song.mp3');
assert.equal(G.audioFile(G.level.id,{audioTrack:'__proto__'},true),'song.mp3');
const playable=S.withAlphaChords(G.level);
assert.equal(S.validate(G.level.chart).errors.length,0);
assert.equal(S.validate(playable,true).errors.length,0);
assert.equal(S.validate(playable,true).warnings.length,0);
for(const [d,count] of Object.entries({easy:129,normal:199,hard:310})){
 assert.equal(S.startFor(playable,d),11);
 assert.equal(S.endFor(playable,d),84);
 assert.equal(playable.charts[d].length,count);
 assert.ok(playable.charts[d].every(n=>n.t>=11&&n.t+n.hold<84));
 assert.equal(playable.charts[d][0].t,11.065);
 assert.equal(playable.charts[d].at(-1).t,83.49);
}
assert.equal(G.level.serverMatchmaking,false);
console.log('PASS GERA GERA PO chart bounds, note counts, language isolation and media activation');

for(const [d,holds] of Object.entries({easy:11,normal:12,hard:4}))assert.equal(playable.charts[d].filter(n=>n.hold>0).length,holds);
console.log("PASS sustained notes in all three difficulties");
