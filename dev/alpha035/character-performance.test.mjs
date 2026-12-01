import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const source=read('alpha035-game.js');
const catalogSource=source.slice(source.indexOf('const catalog='),source.indexOf('function migrateCosmetics'));
const catalog=new Function('charNames',catalogSource+';return catalog;')({ruby:'WizzSv',neko:'Keeylongas',guizz:'GuizzMurdock',meli:'Meli Meli',zomby:'Zombyexx'});
const ids=new Set(catalog.map(i=>i.id));
assert.equal(ids.size,catalog.length,'duplicate catalog IDs');
for(const item of catalog)for(const id of item.parts||[])assert.ok(ids.has(id),item.id+' contains missing piece '+id);
for(const c of ['ruby','neko','guizz','meli','zomby'])assert.ok(catalog.find(i=>i.id==='set-encore-'+c&&i.character===c));
console.log('PASS every bundle has registered pieces, including legacy Encore grants and five new artist sets');
const choreography=createRequire(import.meta.url)('./choreography.js');
for(const clip of ['victory-idle','defeat-idle']){
 const duration=choreography.duration(clip);
 assert.ok(duration>2);
 assert.deepEqual(choreography.sample(clip,0),choreography.sample(clip,duration));
 assert.notDeepEqual(choreography.sample(clip,.8),choreography.sample(clip,1.8));
}
const w={};vm.runInNewContext(read('character-regions.js'),{window:w});
for(const [c,points] of Object.entries(w.RPBCharacterRegions)){
 assert.ok(points.length>=10,c);
 assert.ok(new Set(points.slice(2).map(p=>p[1])).size>=4,c+' must follow hair contour');
 assert.ok(points.flat().every(Number.isFinite));
}
for(const p of ['assets/ui/costume/encore-bolero.webp','assets/ui/motion/royal-halo.svg','assets/ui/motion/prism-halo.svg'])assert.ok(existsSync(new URL(p,root)));
console.log('PASS closed result loops, contour attachments and installed costume/rarity assets');
