// Build only from the reviewed game sources for offline migration. No live credentials or player data.
import {readFileSync as read} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const source=read('alpha035-game.js','utf8');
const chunk=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);if(i<0||j<=i)throw Error(a);return source.slice(i,j)};
const ctx={};ctx.window=ctx;
for(const file of ['dev/alpha035/artists.js','levels.js','dev/alpha035/media-manifest.js','dev/alpha035/gera-po-level.js','dev/alpha035/trio.js','assets/levels/synth-wars/data.js','assets/levels/virtual-love-privet-privet-2009-tanin-jazz/data.js'])
 runInNewContext(read(file,'utf8'),ctx,{filename:file});
const library=runInNewContext('const {names:charNames,ids:characters}=RPBArtists;\n'+
 chunk('const catalog=[','let winterPreviewChar=')+
 chunk('const pools={','function currencyItem')+
 chunk("pools.legendary.push('legend-rose-celestial'",";")+';\n'+
 chunk("pools.exotic.push('exotic-polar-eclipse'",";")+
 ';({catalog,pools,winterPools,characters})',ctx);
library.duration=Object.fromEntries(ctx.CHERRY_LEVELS.concat(ctx.RPBSoloSingles).filter(s=>!s.eventOnly).map(s=>[s.id,Math.floor(s.chart.duration)]));
if(Object.keys(library.duration).length!==10||Object.values(library.duration).some(n=>!(n>15))||library.catalog.length<50)throw Error('Check level and item catalog');
process.stdout.write(JSON.stringify(library));
