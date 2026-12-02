import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const ctx=vm.createContext({Blob,TextEncoder,Uint8Array,DataView});ctx.window=ctx;
for(const path of ['../../chart-schema.js','model.js','zip.js'])vm.runInContext(read(path),ctx,{filename:path});
const {RPBStudio:S,CBChart:C,RPBZip:Z}=ctx,plain=x=>JSON.stringify(x);
let p=S.importChart(S.blank('Prueba','Artista',30,120),'test');
const note=S.upsert(p,{type:'note',t:1,d:'left',hold:0,diffs:S.D});
S.upsert(p,{type:'rest',start:10,end:18,diffs:S.D});
const hud=S.upsert(p,{type:'hud',start:10,end:18,diffs:['normal','hard']});
S.upsert(p,{type:'team',start:20,end:24,mode:'duo',diffs:['hard']});
assert.equal(S.validate(p).errors.length,0);
let c=S.exportChart(p);assert.equal(c.timing.easy.cinematicRests.length,0);assert.equal(c.timing.normal.cinematicRests.length,1);assert.equal(c.teamSections.easy.length,0);
const own=S.split(p,note,'hard');S.upsert(p,{...p.items.find(i=>i.id===own),t:2});
c=S.exportChart(p);assert.equal(c.charts.easy[0].t,1);assert.equal(c.charts.hard[0].t,2);
S.cloneDifficulty(p,'hard','easy',['hud']);c=S.exportChart(p);assert.equal(c.timing.easy.cinematicRests.length,1);assert.equal(c.charts.easy[0].t,1);
S.upsert(p,{type:'note',t:12,d:'up',hold:0,diffs:['easy']});assert.ok(S.validate(p).errors.some(x=>x.d==='easy'));assert.throws(()=>S.exportChart(p));S.remove(p,p.items.at(-1).id);
S.upsert(p,{...p.items.find(i=>i.id===hud),start:11});assert.ok(S.validate(p).errors.some(x=>x.msg.includes('cinematográfica')));
for(const l of C.parse(read('../../levels.js'))){const original=l.chart,project=S.importChart(original,l.id,l.path),v=S.validate(project);assert.equal(v.errors.length,0,l.id);for(const d of S.D){assert.equal(plain(v.chart.charts[d]),plain(original.charts[d]),l.id+" "+d+" legacy notes");assert.equal(plain(C.cinematicFor(v.chart,d)),plain(C.cinematicFor(original,d)));assert.equal(plain(C.teamSectionsFor(v.chart,d)),plain(C.teamSectionsFor(original,d)));}console.log('PASS import',l.id);}
// Editor can roundtrip an Alpha-only chord route without collapsing lanes.
const canonical=ns=>[...ns].sort((a,b)=>a.t-b.t||C.dirs.indexOf(a.d)-C.dirs.indexOf(b.d));
for(const local of C.parse(read('../../levels.js')).filter(l=>l.alpha035Chords)){
 const expected=C.withAlphaChords(local);
 const chordProject=S.openJSON(local),chordExport=S.exportChart(chordProject);
 const again=S.exportChart(S.openJSON(chordExport,local.id,local.path));
 for(const d of S.D){
  assert.equal(plain(chordExport.charts[d]),plain(canonical(expected.charts[d])),local.id+" "+d+" chord import");
  assert.equal(plain(again.charts[d]),plain(chordExport.charts[d]),local.id+" "+d+" chord roundtrip");
  assert.equal(plain(C.teamSectionsFor(again,d)),plain(C.teamSectionsFor(chordExport,d)));
  assert.equal(plain(C.cinematicFor(again,d)),plain(C.cinematicFor(chordExport,d)));
 }
 assert.ok(chordExport.charts.hard.some((n,i,a)=>i&&n.t===a[i-1].t&&n.d!==a[i-1].d));
 assert.equal(C.validate(chordExport,true).errors.length,0);
 assert.ok(C.validate(chordExport).errors.length>0);
 console.log('PASS chord roundtrip',local.id);
}
assert.equal(Z.crc(new TextEncoder().encode('123456789')),0xcbf43926);
const zipped=await Z.pack([['manifest.json','{"format":"rpb-level-package-2"}'],['assets/levels/test/song.mp3',new Uint8Array([1,2,3])]]);
const bytes=new Uint8Array(await zipped.arrayBuffer()),view=new DataView(bytes.buffer);assert.equal(view.getUint32(0,true),0x04034b50);assert.equal(view.getUint32(bytes.length-22,true),0x06054b50);assert.equal(view.getUint16(bytes.length-12,true),2);await assert.rejects(()=>Z.pack([['../bad','x']]));
fs.writeFileSync(new URL('sample.test.zip',import.meta.url),bytes);
console.log('PASS scope, independent edits, copy, validation, existing levels and ZIP structure');
