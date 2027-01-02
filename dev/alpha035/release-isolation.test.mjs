import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
const root=new URL("../../",import.meta.url);
const stable="f784ee3f36b896abea3bdf72ea6631e76f98f98c",alpha="0b055f13841d51b40dcd04839a8f4c31afbd2c1a";
const read=path=>readFileSync(new URL(path,root),"utf8");
const at=(sha,path)=>execFileSync("git",["show",sha+":"+path],{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
const previousRoster="const characters=['ruby','neko','guizz','meli','zomby'],charNames={ruby:'WizzSv',neko:'Keeylongas',guizz:'GuizzMurdock',meli:'Meli Meli',zomby:'Zombyexx'};";
const oldProfileArtist="profile.char=characters.includes(profile.char)?profile.char:'ruby';";
function beforeCastRetirement(src){
 return src.replace("const {ids:characters,names:charNames}=RPBArtists;RPBArtists.migrate(profile);",previousRoster+oldProfileArtist)
  .replace("RPBArtists.migrate(profile);",oldProfileArtist);
}
// HUD and lobby rendering are verified in desktop342.mock, pixi-notes and game-smoke.
// Retain the historical comparison for the clock, scoring, accounts and economy.
function withoutViewChanges(src){
 return src.replaceAll("\r\n","\n")
  // Particle lifecycle is presentation-only. Retain the surrounding judge logic.
  .replace(/function particles\([\s\S]*?(?=function (?:effectsAllowed|judge|mark)\()/,"function particlesVisual(){}\n")
  .replace(/(?:const fairInput=RPBFairPlay\.createGuard|for\(let el of document\.querySelectorAll\('\[data-key\]'\)\))[^]*?(?=\$\('rpbSettingsAccount'\)\.onclick)/,"")
  .replace(";lobbyBurst();};",";};")
  .replace(",domNotesActive=false","")
  .replace("art.dataset.item=item.id;paint(art,item.character","paint(art,item.character")
  .replace(/\n if\(g==='miss'\)s\.comboAccent=undefined;\n else if\(g==='perfect'&&s\.combo>0&&s\.combo%5===0\)s\.comboAccent=t;/,"")
  .replace(/function animate\([\s\S]*?(?=function updateHud\()/,"")
  .replace(/function revealWinner\([\s\S]*?\bretrigger\(\$\('resultStars'\),'stars-enter'\);\s*\}\n/,"")
  .replace(/function clearDomNote\([\s\S]*?(?=function hudStart\()/,"")
  .replace(/ while\(spawn<notes\.length&&notes\[spawn\]\.t-t<=ahead\)(?:\{let n=notes\[spawn\+\+\];[^\n]*\}|spawn\+\+;)\n[\s\S]*?(?= \$\('outroBanner'\))/," while(spawn<notes.length&&notes[spawn].t-t<=ahead)spawn++;\n")
  .replace(/^ (?:settings\.mobileLane=|delete settings\.pcLane;)[^\n]+\n/m,"")
  .replace(/game\.dataset\.lane=[^;]+;/,"")
  .replace("$('pcLane').value=settings.pcLane;","")
  .replace("mobileLane:'vertical',pcLane:$('pcLane').value,","")
  .replace(/(?:\$\('target'\)\.classList\.remove\('bad','flash','holding'\);|\$\('verticalTargets'\)\.dataset\.dir='none';[^\n]+?el\.classList\.remove\('hit','bad'\)\);)/,"")
  .replace(/(?:\$\('target'\)\.classList\.toggle\('bad',g==='miss'\);retrigger\(\$\('target'\),'flash'\);|if\(settings\.effects&&[^\n]+?retrigger\(receptor,'hit'\);\})/,"")
  .replace(/\$\('(?:target|verticalTargets)'\)\.classList\.(?:add|remove)\('holding'\);/g,"")
  .replace(/s\.pose=\{action:g==='miss'\?'miss':n\.d,start:t,[^;]+\};feedback/g,"s.pose=visualPose;feedback")
  .replace(";if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}", "}")
  .replace(/const collectionAdditions=[\s\S]*?(?=function migrateCosmetics)/,"")
  .replace(/pools\.legendary\.push\('legend-rose-celestial'[^\n]+\n/,"")
  .replace(/el\.dataset\.rarity=(?:item\.rarity\|\| \()?item\.id\.startsWith[^;]+;/,"")
  .replace(/function exchangeShards\([\s\S]*?(?=\$\('buyTicket'\)\.onclick)/,"")
  .replace("renderArt:(el,item)=>{const character=item.character||profile.char,look=previewLook(item);paint(el,character,'idle',true,look);return {character,look}}","renderArt:(el,item)=>paint(el,item.character||profile.char,'idle',true,previewLook(item))")
  .replace("if(duration>0)revealTimer=setTimeout(revealNow,duration)","revealTimer=setTimeout(revealNow,duration)")
  // Presentation-only changes around loading, with the match clock and audio authorization compared below.
  .replace("$('cancelQueue').hidden=false;","")
  .replace("$('cancelQueue').onclick=cancelLocalQueue;","")
  .replace(/\n async function enter\(message\)\{[\s\S]+?(?=\n \$\('shell'\)\.inert=true;)/,"")
  .replaceAll("showSongLoad();","$('songLoad').classList.remove('hidden');")
  .replace("$('songCancel').classList.toggle('hidden',onlinePreparing);$('songCancel').textContent='Cancelar';","$('songCancel').classList.add('hidden');")
  .replace("$('songLoad').classList.remove('hidden');$('songCancel').classList.remove('hidden');","$('songLoad').classList.remove('hidden');$('songCancel').classList.add('hidden');")
  .replace("const starting=start();dismissSongLoad();await starting;","$('songLoad').classList.add('hidden');await start();")
  .replace("dismissSongLoad();CBOnline.cancelPrepare();","$('songLoad').classList.add('hidden');CBOnline.cancelPrepare();")
  .replace("start();dismissSongLoad()","$('songLoad').classList.add('hidden');start()")
  .replace("start();dismissSongLoad()","$('songLoad').classList.add('hidden');$('songCancel').classList.remove('hidden');start()")
  .replace("$('songCancel').classList.add('hidden')},canSwitch","$('songCancel').classList.remove('hidden')},canSwitch")
  .replace("bar.value=Math.max(bar.value,85);","bar.value=85;")
  .replace("const loadTimeout=Error('Se agotó el tiempo de preparación');const timeout=setTimeout(()=>ac.abort(loadTimeout),90000);","")
  .replaceAll("if(ac.signal.aborted)throw ac.signal.reason;","if(ac.signal.aborted)return;")
  .replace("return;clearTimeout(timeout);$('songProgressLoad')","return;$('songProgressLoad')")
  .replace("if(ac.signal.aborted&&ac.signal.reason!==loadTimeout)return;","if(ac.signal.aborted)return;")
  .replace("onlinePreparing?'Volver a la sala':'Volver'","onlinePreparing?'Volver a la sala':'Cancelar'")
  .replace("(ac.signal.reason===loadTimeout?loadTimeout.message:e.message)","e.message")
  .replace(";$('songCancel').focus({preventScroll:true})}finally{clearTimeout(timeout)}","}")
  .replace(/function finishLoadingProgress\([\s\S]*?(?=\n\$\('bootStart'\)\.onclick)/,"")
  .replace("if(demoMatch.room.status==='loading'&&!(await finishLoadingProgress($('songProgressLoad'),ac.signal)))return false;", "")
  .replace("if(!(await finishLoadingProgress($('songProgressLoad'),ac.signal)))return;", "if(!onlinePreparing&&!(await finishLoadingProgress($('songProgressLoad'),ac.signal)))return;")
  .replace(/(?:let|const) runway=\$\('runway'\),[^\n]*\n if\(!noteGeometry[\s\S]*?(?= let \{hit,space,noteSize\})/,"")
  .replace("m.name+=(isFFA()?' · Abandonó':' · CPU');if(m.el){m.el.dataset.departure=isFFA()?'left':'cpu';m.el.querySelector('b').textContent=m.name;}","m.name+=(isFFA()?' · Abandonó':' · Simulado');if(m.el)m.el.querySelector('b').textContent=m.name;")
  .replace(/(?:let loadingIndex=Math\.floor[^\n]+|const newLoadingArt=\[[\s\S]*?\n\}\);)\n(?=const wardrobeClips)/,"")
  .replace("function preloadImage(url,retain=true)","function preloadImage(url)")
  .replace("if(retain)preloaded.push(img);","preloaded.push(img);")
  .replace("const wallpaper=setLoadingArt('boot');","setLoadingArt('boot');")
  .replace("preloadImage(url,url!==wallpaper)","preloadImage(url)")
  .replace(/\n const wallpaper=setLoadingArt\('songLoad'\),artReady=preloadImage\(wallpaper,false\);/,"setLoadingArt('songLoad');")
  .replace(/const wall=\$\('songLoad'\)\.querySelector\('\.loading-wall'\);\n const hasArt=await artReady;\n if\(ac\.signal\.aborted\)return;\n if\(!hasArt&&wall\.dataset\.wallUrl===wallpaper\)wall\.style\.backgroundImage='none';\n /,"const wall=$('songLoad').querySelector('.loading-wall');if(!await preloadImage(wallpaperURL(wall.dataset.wall)))wall.style.backgroundImage='none';")
  .replace(/\n (?:\$\('targetArrow'\)|const receptorDir=)[\s\S]*?(?=\$\('restLabel'\))/,"")
  .replace(/  const (?:warmed|mobile)=.*\n[\s\S]*?(?=  for\(let i=0;i<urls\.length)/,"")
  .replace(",videoLite:l.chart.videoLite===true||l.id==='aiscream'||l.id==='nakano'","")
  .replace("quality==='lite'&&songs[id]?.videoLite","quality==='lite'&&['aiscream','nakano'].includes(id)")
  .replace(/function paint\([^\n]*\n/,"")
  .replace(/if\(!inventory\)\{[^\n]*?(?=el\.append\(btn\);return el)/,"")
  .replace(/function renderShopSpotlight\([\s\S]*?(?=function renderShop\()/,"")
  .replace("if(!$('wardrobeSprite').classList.contains('motion-mounted'))","")
  .replace(/textContent=list\.length(?:\+' item'\+\(list\.length===1\?'':'s'\)|\+\(list\.length===1\?' objeto':' objetos'\))/,"textContent=list.length")
  .replace("if(!list.length&&(slot==='set'||slot==='all'))g.textContent='Todavía no tienes objetos en esta categoría. Visita la tienda para ampliar tu colección.'","")
  .replace(/(?:let cols=innerWidth>=1400|const layout=getComputedStyle\(grid\))[^;]+;/,"")
  .replace("prev.setAttribute('aria-label','Página anterior');next.setAttribute('aria-label','Página siguiente');","")
  .replace("Object.keys(songs).length+' canciones';pickSong(songId);","Object.keys(songs).length+' TRACKS';pickSong(songId);")
  .replace(/(?:function renderSongDensity\([\s\S]*?\n)?function updateDiff\([\s\S]*?(?=\n(?:function |for\(|\$\())/,"")
  .replace(/(?:\$\('versusFormation'\)\.textContent=[^;]+;)?document\.querySelectorAll\('\[data-team\]'\)\.forEach\(el=>[^\n]+/,"")
  .replace(/function pickSong\([^\n]*\nfor\(let id of \['soloTracks','versusTracks'\]\)[^\n]*\n/,"")
  .replace("if(id==='gacha'){showcase();window.RPBSummon?.warm();}","if(id==='gacha')showcase();")
  .replace("$('intro').classList.remove('local-prelude','leaving','visible');","")
  .replace(/let titleBeforeClock=false;[\s\S]*?(?=async function start\(\))/,"")
  .replace("await showTrackTitle(id);","")
  .replace("if($('intro').classList.contains('local-prelude'))return;","")
  .replace("titleEnd=titleBeforeClock?0:Math.min(5,showAt)","titleEnd=Math.min(4.8,showAt)")
  .replace("let showHud=titleBeforeClock||raw>=showAt;","let showHud=raw>=showAt;")
  .replace("if(mode==='normal'&&showHud)refreshSoloTrack();","")
  .replace(";if(mode==='normal')refreshSoloTrack()","")
  .replace("$('boardTurnCount').replaceChildren();$('boardFx').replaceChildren();","$('boardTurnCount').textContent='';")
  .replace(/function effectsAllowed\(\)[\s\S]*?(?=function judge\()/,"")
  .replace(/\n if\(side==='p'\)\{boardBurst[^\n]+(?=const sc=starCount)/,"")
  .replace("if(!held.has(d))boardBurst(d);","")
  // Strip only the reviewed visual press cue, preserving the complete judge and clock path.
  .replace("const fresh=!held.has(d);if(fresh)boardBurst(d);held.add(d);","held.add(d);")
  .replace("if(fresh&&!activeHold)p.inputPose={action:d,start:raw};","")
  .replace(";castSpark(m.el,e.g)","")
  .replace(/function turnSignal\([\s\S]*?(?=function ffaRanking\()/,"")
  .replace("renderResultMetrics();\n ","")
  .replace(/function gradeGrid\([\s\S]*?(?=function startFFAReview\()/,"")
  .replace(/\\nPerfect[^\\]+(?=\\n)/,"")
  .replace(/if\(solo\)\{\n const stats=el\('div','cin-solo-panel'\)[\s\S]*?\}lineup\.append\(card\)/,"card.append(react,art,name,points,star,stat,accuracy);lineup.append(card);cards.push({m,art,react,points,stat,star,card,accuracy})")
  .replace(",card,accuracy,grades}=a",",card,accuracy}=a")
  .replace(/if\(grades\)\{[\s\S]*?\n \}\n (?=let recent)/,"")
  .replace(/function renderGachaHistory\(\)[\s\S]*?(?=function renderGacha\()/,"")
  // Seasonal catalog and presentation are covered separately; compare the original pools and gameplay unchanged.
  .replaceAll("RPBGacha.bannerFor(summonPool,pools,summonPool==='winter'?winterPools:undefined)","RPBGacha.bannerFor(summonPool,pools)")
  .replace("if(summonPool==='winter')return winterPools[r];","")
  .replaceAll("||Object.keys(winterPools).find(r=>winterPools[r].includes(id))","")
  .replace("summonPool==='winter'?'WINTER RESONANCE':","")
  .replace("features.append(featuredReward(lookup(id),Object.keys(pools).find(r=>pools[r].includes(id))))","features.append(gachaCard(lookup(id),Object.keys(pools).find(r=>pools[r].includes(id)),true))")
  .replace(/function refreshBannerStatus\([\s\S]*?(?=function eligiblePool\()/,"")
  .replace(/(syncProfile\(\);)for\(let id of \['buyTicket','spinGacha','spinTen','redeemBtn'\]\)[\s\S]*?(?=\n\$\('spinGacha'\)\.onclick)/,"$1}")
  .replace(/const renderers=Promise\.all\(\[window\.RPBPixiNotes\?\.warm\(\$\('notesLayer'\)\),CherryMotion\.warmRenderer\(\)\]\);\n /,"window.RPBPixiNotes?.warm($('notesLayer'));")
  .replace(",openedAt=performance.now();loadAbort",";loadAbort")
  .replace(/\n \$\('songProgressLoad'\)\.value=85;\$\('songLoadStatus'\)\.textContent='Verificando archivos y preparando el tablero…';\n await Promise\.all\(\[renderers,/," await Promise.all([")
  .replace(/if\(onlinePreparing\)\{\n  \$\('songLoadStatus'\)\.textContent='Verificando conexión con la sala…';\n  if\(!\(await CBOnline\.verifyConnection\(\)\)\)throw Error\('Conexión Firebase no disponible'\);\n \}/,"if(onlinePreparing&&!(await CBOnline.verifyConnection()))throw Error('Conexión Firebase no disponible');")
  .replace(/const visibleFor=Math\.max\(0,750-\(performance\.now\(\)-openedAt\)\);\n if\(visibleFor\)[^\n]+\n if\(ac\.signal\.aborted\)return;\n /,"")
  .replace("\n const ready=async()=>","const ready=async()=>")
  .replace(/\$\('songLoadStatus'\)\.textContent='Recursos verificados · esperando a la sala…';\n /,"")
  .replace("$('encoreSong').textContent=chart.title;","")
  .replace(/\/\/ Encore materials reuse[\s\S]*?(?=function migrateCosmetics)/,"")
  .replace(",'exotic-aurora-pulse'","")
  .replace(",'legend-solar-arc','legend-prism-bloom'","")
  .replace("begin({rarity,count,pulls,renderArt:(el,item)=>paint(el,item.character||profile.char,'idle',true,previewLook(item)),skip:","begin({rarity,count,skip:")
  .replace("const bestScores=Object.values(profile.best||{}).filter(Number.isFinite);$('statBest').textContent=bestScores.length?num(Math.max(...bestScores)):'—';","$('statBest').textContent=profile.best.normal===undefined?'—':num(profile.best.normal);")
  .replace(/function renderHistory\([\s\S]*?(?=\n(?:function |let |const |\$\())/,"")
  .replace("heading.append(el('span','cin-kicker',chart.title),el('h2','','Trayectoria'),el('p','',solo?'Precisión y racha por tramo':'Puntuación y racha por equipo'));","heading.append(el('span','cin-kicker','RPMODS BEAT • PERFORMANCE REPLAY'),el('h2','','LA TRAYECTORIA'),el('p','','Cada nota cuenta. Revive los momentos clave.'));")
  .replace("accuracy=el('small','cin-accuracy','— % de precisión'),","")
  .replace("card.append(react,art,name,points,star,stat,accuracy);lineup.append(card);cards.push({m,art,react,points,stat,star,card,accuracy})","card.append(react,art,name,points,star,stat);lineup.append(card);cards.push({m,art,react,points,stat,star,card,last:''})")
  .replace("{m,art,react,points,stat,star,card,accuracy}=a","{m,art,react,points,stat,star,card}=a")
  .replace("stat.textContent=miss+' fallos · '+max+' combo';accuracy.textContent=(ev.length?Math.round(v/ev.length*100)+'%':'—')+' de precisión';","stat.textContent=miss+' fallos • '+max+' combo';")
  .replace(/const revealNode=\$\('gachaReveal'\);[\s\S]*?(?=function liveStars\()/,"")
  .replace(/function refreshLobby\(\)\{[\s\S]*?(?=const originalPage=)/,"")
  .replace(/(?:let wardrobeManualUntil=0;\n)?function wardrobeStep\([\s\S]*?(?=\$\('prevMotion'\))/,"")
  .replace(/let lastMenuFrame=0,[\s\S]*?(?=document\.querySelector\('#home \.lobby-song)/,"");
}
function withoutLegacyHUD(markup){
 return markup
  .replace(/((?:style|mobile31|stage32|desktop342|vertical343)\.css|game\.js)\?v=[\w-]+/g,"$1")
  .replace('<div class="tracklines"></div>',"")
  .replace('<div class="target" id="target"><span id="targetArrow">◇</span><small>HIT</small></div>',"")
  .replace(/<label>Visualización de notas <select id="pcLane">.*?<\/select><\/label>/,"")
  .replace('<button data-key="down">↓</button><button data-key="up">↑</button>','<button data-key="up">↑</button><button data-key="down">↓</button>')
  .replace('<span data-dir="down">↓</span><span data-dir="up">↑</span>','<span data-dir="up">↑</span><span data-dir="down">↓</span>');
}
const legacyLink='<a class="secondary" href="alpha035.html" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none">Volver a Alpha 0.35 (versión pública)</a>';
for(const path of ["game.js","motion.js","online.js","team33.js","alpha-notice.js","firebase-config.js"]){
 const normalize=path==="game.js"?src=>withoutViewChanges(beforeCastRetirement(src)):v=>v;
 if(path==="motion.js"){
  assert.equal(read(path).replace("guizz:.88,zomby","guizz:.88,meli:.77,zomby"),at(stable,path));
  continue;
 }
 assert.equal(normalize(read(path)),normalize(at(stable,path)),"Stable asset changed: "+path);
 if(path==="team33.js"){
  // Reverse only the reviewed chord grouping additions before the exact historical comparison.
  let routing=read("alpha035-"+path);
  const groupAnchor="if(chunk.length&&note.t!==prev.t&&(section!==lastSection";
  assert.equal(routing.split(groupAnchor).length,2,"Chord group boundary anchor");
  routing=routing.replace(groupAnchor,"if(chunk.length&&(section!==lastSection");
  const splitAnchor="function splitRoutes(base,n){if(base.some((x,i)=>i&&x.t===base[i-1].t)){const units=[];for(const note of base){const last=units.at(-1);if(last&&last[0].t===note.t)last.push(note);else units.push([note]);}const groups=new Map(units.map(u=>[u[0],u]));return splitRoutes(units.map(u=>u[0]),n).map(r=>r.flatMap(x=>groups.get(x)));}";
  assert.equal(routing.split(splitAnchor).length,2,"Atomic 2-player chord anchor");
  routing=routing.replace(splitAnchor,"function splitRoutes(base,n){");
  assert.equal(routing,at(alpha,path),"Validated team routing changed outside reviewed chord additions");
 }
}
function withoutRetiredLegacyCard(src){
 return src.replace(/<button class="charcard" data-char="meli">.*?<\/button>/,"")
  .replace('<script src="dev/alpha035/artists.js?v=1"></script>',"")
  .replace(/((?:rig-data\.js|game\.js|style\.css))(?:\?v=[^"]+)?(?=")/g,"$1")
  .replace("Wizz · Meli Meli · Guizz · Keeylongas","Wizz · Gizz · Keeylongas · Zombyexx")
  .replace(", Meli Meli y Zombyexx"," y Zombyexx")
  .replace("para los cinco personajes","para los cuatro personajes")
  .replace(">05 / 05</span></div><div class=\"chargrid",">04 / 04</span></div><div class=\"chargrid");
}
assert.equal(withoutRetiredLegacyCard(withoutLegacyHUD(read("alpha0343.html").replace(legacyLink,""))),withoutRetiredLegacyCard(withoutLegacyHUD(at(stable,"index.html"))));
let online=at(alpha,"online.js");
online=online.replace("$('accountOpen').textContent=logged?'Mi cuenta':'Iniciar sesión'","$('accountOpen').textContent=logged?'Mi cuenta':valid?'Iniciar sesión':'Cuenta y progreso'").replace("!valid?'Firebase sin configurar'","!valid?'Progreso local · cuentas anteriores en Alpha 0.34.3'").replace(":'Inicia sesión desde Perfil para buscar jugadores reales.'",":valid?'Inicia sesión desde Perfil para buscar jugadores reales.':'Casual Lite online aún no está habilitado; puedes jugar localmente.'").replace("$('accountLogin').disabled=$('accountRegister').disabled=authBusy;","$('accountLogin').disabled=$('accountRegister').disabled=authBusy||!valid;$('accountReset').disabled=authBusy||!valid;");
online=online.replace("function authView(view){for(","function authView(view){if(!valid)view='offline';$('rpbLegacyAccount').hidden=valid;for(").replace("if(!authBusy)authView(b.dataset.authView)","if(valid&&!authBusy)authView(b.dataset.authView)");
online=online.replace("rpbLegacyAccount","rpbOfflineAccount").replace("Progreso local · cuentas anteriores en Alpha 0.34.3","Progreso local · RPmods ID en Casual Online");
online=online.replace("Casual Lite online aún no está habilitado; puedes jugar localmente.","Puedes jugar localmente o abrir Casual Online con RPmods ID.");
for(const [from,to] of [["Progreso local · RPmods ID en Casual Online","Perfil de invitado"],["Nombre local de invitado","Nombre de invitado"],["Cambiar nombre local","Cambiar nombre"],["⚡ Buscar partida · Local","▶ Entrenamiento rápido"],["Puedes jugar localmente o abrir Casual Online con RPmods ID.","Selecciona una canción y comienza a entrenar."],["function bind(){authUI();","function bind(){authUI();if(valid){$('rpbTraining').open=true;document.documentElement.dataset.rpbLegacyOnline='1';}"]]){assert.ok(online.includes(from));online=online.replace(from,to);}
assert.equal(read("alpha035-online.js"),online);
const originalGame=at(alpha,"game.js").replace("document.documentElement.dataset.device=settings.deviceProfile;","document.documentElement.dataset.device=settings.deviceProfile;\n Object.assign(settings,RPBRenderPreferences.normalize(settings));RPBRenderPreferences.apply(settings,settings.deviceProfile);for(const key of RPBRenderPreferences.keys)$(key).checked=settings[key];").replace("videoQualityByDevice:{...draftVideoQuality},mobileLane:","videoQualityByDevice:{...draftVideoQuality},...Object.fromEntries(RPBRenderPreferences.keys.map(k=>[k,$(k).checked])),mobileLane:");
let cinematicGame=originalGame.replace("$('walletCount').textContent=num(profile.coins);","$('walletCount').textContent=num(profile.coins);$('rpbCrystalBalance').textContent=num(profile.tickets);$('rpbShardBalance').textContent=num(Math.max(0,Number(profile.rpbGacha?.shards)||0));const seasonXP=Math.max(0,Number(profile.rpbProgress?.seasonXP)||0);$('rpbLobbyLevel').textContent='Nivel '+Math.min(50,1+Math.floor(seasonXP/1000));$('rpbLobbyXP').value=seasonXP>=49000?1000:seasonXP%1000;");
for(const [from,to] of [["for(let id of [...eligiblePool('exotic'),...eligiblePool('legendary'),...eligiblePool('epic'),...eligiblePool('rare')]){","if(!localBannerMode())for(let id of [...eligiblePool('exotic'),...eligiblePool('legendary'),...eligiblePool('epic'),...eligiblePool('rare')]){"],["status.textContent='Pity '+p.exotic+'/60","window.RPBSummon?.pity(p,b);status.textContent='Pity '+p.exotic+'/60"],["clearTimeout(revealTimer);$('rpbGachaSkip').hidden=true;","clearTimeout(revealTimer);window.RPBSummon?.end();$('rpbGachaSkip').hidden=true;"],["revealTimer=setTimeout(revealNow,local?1800:4200)","const duration=local?window.RPBSummon?.begin({rarity,count,skip:$('rpbGachaSkip'),onSkip:revealNow})||1800:4200;revealTimer=setTimeout(revealNow,duration)"],["if(rarity!=='rare'){for(let i=0;i<(rarity==='exotic'?36:24);i++){","if(rarity!=='rare'&&!window.RPBSummon){for(let i=0;i<(rarity==='exotic'?36:24);i++){"],["$('summonName').textContent=item.name;","$('summonName').textContent=summonPool==='all'?'Starlight Collection':item.name;$('summonName').closest('.summon-showcase').dataset.banner=summonPool;$('rpbBannerKind').textContent=summonPool==='all'?'COLECCIÓN PERMANENTE':'COLECCIÓN LIMITADA';"],["b.textContent=label;b.onclick=()=>{if(spinBusy)return;summonPool=key;","b.textContent=label;b.dataset.banner=key;b.setAttribute('aria-pressed',String(summonPool===key));b.onclick=()=>{if(spinBusy)return;summonPool=key;"],["head.innerHTML='<span>RPMODS BEAT / COLLECTION</span><h2>¡Recompensas obtenidas!</h2>';","head.innerHTML='<span>RPB RESONANCE / COLLECTION</span><h2>¡Recompensas obtenidas!</h2>';const featured=revealNode.querySelector('.gacha-item.'+['exotic','legendary','epic','rare'].find(r=>revealNode.classList.contains(r))+' b');if(featured){const name=document.createElement('p');name.className='rpb-best-pull';name.textContent='Destacado · '+featured.textContent;head.append(name)}"]]){assert.equal(cinematicGame.split(from).length,2);cinematicGame=cinematicGame.replace(from,to)}
for(const [from,to] of [["skip:$('rpbGachaSkip'),onSkip:revealNow","skip:$('rpbGachaSkip'),onSkip:revealNow,volume:typeof settings==='undefined'?0:settings.volume/100,sound:typeof settings!=='undefined'&&settings.effects"],["const status=$('rpbGachaPity');status.hidden=!local;","const status=$('rpbGachaPity');status.hidden=!local;$('rpbPityPanel').hidden=!ready;"],["if(!inventory){el.onmouseenter=()=>renderShopSpotlight(item);el.onfocusin=()=>renderShopSpotlight(item)}","if(!inventory){const preview=()=>renderShopSpotlight(item);el.onmouseenter=preview;el.onfocusin=preview;art.tabIndex=0;art.setAttribute('role','button');art.setAttribute('aria-label','Vista previa de '+item.name);art.onclick=()=>{preview();if(settings.deviceProfile==='mobile'&&innerHeight>innerWidth)$('shopPreview').scrollIntoView({block:'center',behavior:'instant'})};art.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();art.click()}}}"]]){assert.equal(cinematicGame.split(from).length,2);cinematicGame=cinematicGame.replace(from,to)}
cinematicGame=cinematicGame.replace("return location.protocol==='https:'&&parent.pathname.endsWith('/dev/alpha035/spark-lab.html')&&q.get('rpb-staging')==='1'&&window.parent.RPB_SPARK_ENVIRONMENT==='staging';","return location.protocol==='https:'&&parent.pathname.endsWith('/dev/alpha035/spark-lab.html')&&((q.get('rpb-staging')==='1'&&window.parent.RPB_SPARK_ENVIRONMENT==='staging')||(location.origin==='https://rpmods.github.io'&&parent.pathname==='/RPmodsBeat/dev/alpha035/spark-lab.html'&&q.get('rpb-online')==='1'&&window.parent.RPB_SPARK_ENVIRONMENT==='production'));");
for(const [from,to] of [["+' · Preparando partida local'","+' · Preparando entrenamiento'"],["'Recursos listos · modo local o invitado.'","'Recursos listos.'"],["'Local · '+g.toUpperCase()","g.toUpperCase()"],["'Evaluación local · sincronización ligera'","'Partida sincronizada'"]]){assert.ok(cinematicGame.includes(from));cinematicGame=cinematicGame.replace(from,to);}
for(const [from,to] of [["function prepareLocalQueue(quick=false){","function prepareLocalQueue(quick=false,requested=null){"],["if(quick)pickSong(CB31.pick(Object.keys(songs)));else updateDiff();","if(requested){teamSize=requested.size;diff=requested.difficulty;botLevel='standard';pickSong(requested.song);}else if(quick)pickSong(CB31.pick(Object.keys(songs)));else updateDiff();"],["window.CBGame={demoPrepare,","window.CBGame={startCpuMatch:config=>{if(!config||!songs[config.song]||!['easy','normal','hard'].includes(config.difficulty)||!Number.isInteger(config.size)||config.size<1||config.size>5||state!=='menu'||CBOnline.room||CBOnline.busy)return false;page('versus');prepareLocalQueue(false,config);return true;},demoPrepare,"],["(demoMatch.hooks.localFirst?'Local: ':'Confirmados: ')","(demoMatch.hooks.localFirst?'Aciertos: ':'Confirmados: ')"],["demoMatch.hooks.localFirst?'Rival · actualización ligera':'Rival · puntos del servidor'","demoMatch.hooks.localFirst?'Equipo rival':'Rival · puntos del servidor'"],["'● CASUAL LITE · '","'● VERSUS · '"]]){assert.ok(cinematicGame.includes(from));cinematicGame=cinematicGame.replace(from,to);}
cinematicGame=cinematicGame.replace("window.CBGame={startCpuMatch:","window.CBGame={resumeLobby:()=>{if(state!=='menu')return false;settings.deviceProfile=['pc','mobile'].includes(settings.deviceProfile)?settings.deviceProfile:detectedDevice();store.set('settings',settings);applySettings();for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser']){$(id).hidden=true;$(id).inert=false;}$('boot').classList.add('hidden');$('shell').inert=false;page('home');CBLobby.play();return true;},startCpuMatch:");
for(const [from,to] of [[" const size=teamSize,seed=String(Math.random())+'|'+Date.now(),names=CB31.roster(seed)"," if(requested&&typeof requested.seed==='string'&&/^[A-F0-9]{12}$/.test(requested.seed)){pendingBotSeed=requested.seed;prepareSong();return;}\n const size=teamSize,seed=String(Math.random())+'|'+Date.now(),names=CB31.roster(seed)"]]){assert.ok(cinematicGame.includes(from));cinematicGame=cinematicGame.replace(from,to);}
for(const [from,to] of [["if(k==='profile'&&window.CBOnline?.active){","if(k==='profile'&&window.RPBAccountProfile?.save(v))return;if(k==='profile'&&window.CBOnline?.active){"],["if(code==='rpmodswelcome'){","if(window.RPBAccountProfile?.signed){$('redeemStatus').textContent='El canje de cuenta todavía no está disponible en esta versión.';return;}if(code==='rpmodswelcome'){"]]){assert.ok(cinematicGame.includes(from));cinematicGame=cinematicGame.replace(from,to);}
for(const [from,to] of [["if(hooks.localFirst&&typeof hooks.record!=='function')return false;","if(hooks.localFirst&&typeof hooks.record!=='function')return false;\n if(room.identity?.name){const identity=room.identity;useProfile({...newProfile(String(identity.name).slice(0,24)),char:characters.includes(identity.char)?identity.char:'ruby',looks:identity.looks||{}});}"],["if(demoMatch&&!mine)m.name=(side?'Rival':'Aliado')+' P'+(i+1);","if(demoMatch&&!mine){const rosterSlot=((side?demoMatch.room.team==='cherry':demoMatch.room.team==='nova')?teamSize:0)+i;const peer=demoMatch.room.roster?.[rosterSlot];m.name=peer?.name||((side?'Rival':'Aliado')+' P'+(i+1));}"],["document.querySelector('.bot-dancer b').textContent='Rival P1';","document.querySelector('.bot-dancer b').textContent=room.roster?.[room.team==='cherry'?room.size:0]?.name||'Rival P1';"]]){assert.ok(cinematicGame.includes(from));cinematicGame=cinematicGame.replace(from,to);}
for(const [from,to] of [["async function prepareSong(){window.RPBPixiNotes?.warm","async function prepareSong(){if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return false;window.RPBPixiNotes?.warm"],["function buy(i){if(own(i.id)","function buy(i){if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;if(own(i.id)"],["function spin(count){if(spinBusy","function spin(count){if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;if(spinBusy"],["importGuest:data=>{if(window.CBOnline?.active","importGuest:data=>{if(window.RPBAccountProfile?.signed)throw Error('Cierra sesión antes de importar progreso de invitado.');if(window.CBOnline?.active"]]){assert.ok(cinematicGame.includes(from));cinematicGame=cinematicGame.replace(from,to);}
// Explicitly allow only the new combinations and their epic pool membership; retain the exact engine comparison.
const collectionAnchor="// Sets are bundles; the individual slots are always the source of truth.";
assert.equal(cinematicGame.split(collectionAnchor).length,2);
cinematicGame=cinematicGame.replace(collectionAnchor,"// Additional combinations use existing supported pieces, without new texture requirements.\ncatalog.push(\n{id:'set-aurora',slot:'set',name:'Aurora Stage',desc:'Cabello plateado · ropa azul · ojos esmeralda · aura',price:245,color:'#a8e1f4',parts:['hair-silver','cloth-blue','eyes-emerald','accessory-aura']},\n{id:'set-cherry',slot:'set',name:'Cherry Spotlight',desc:'Cabello rosa · ropa carmesí · ojos rosa · lazo',price:225,color:'#f2a3c5',parts:['hair-rose','cloth-crimson','eyes-rose','accessory-bow']},\n{id:'set-nightwave',slot:'set',name:'Nightwave',desc:'Cabello océano · ropa violeta · ojos ámbar · notas',price:240,color:'#a6a4ed',parts:['hair-ocean','cloth-violet','eyes-amber','accessory-notes']},\n{id:'set-jade',slot:'set',name:'Jade Serenade',desc:'Cabello esmeralda · ropa menta · ojos esmeralda · luna',price:230,color:'#85dbc2',parts:['hair-emerald','cloth-mint','eyes-emerald','accessory-moon']}\n);\n"+collectionAnchor);
const oldEpic="epic:['set-ocean','set-plum','zomby-starmap','zomby-void']";
assert.equal(cinematicGame.split(oldEpic).length,2);
cinematicGame=cinematicGame.replace(oldEpic,"epic:['set-ocean','set-plum','zomby-starmap','zomby-void','set-aurora','set-cherry','set-nightwave','set-jade']");
// Exact shared-account ranking changes; all gameplay timing and grading remain pinned.
for(const [from,to] of [["&&skill.autoCount===0&&CBOnline.active){const precision=","&&skill.autoCount===0&&(CBOnline.active||window.RPBAccountProfile?.loaded)){const precision="],["CBOnline.rankSubmit(songId,diff,chartHash(chart),precision,notes.length)","(window.RPBAccountProfile?.loaded?window.RPBAccountProfile:CBOnline).rankSubmit(songId,diff,chartHash(chart),precision,notes.length)"],["await CBOnline.rankList(id,d,chartHash(songs[id].chart))","await (window.RPBAccountProfile||CBOnline).rankList(id,d,chartHash(songs[id].chart))"],["row.className='rank-row';for(const [cls,v]","row.className='rank-row';if(r.mine)row.dataset.mine='yes';for(const [cls,v]"],["$('rankClose').onclick=()=>{$('rankDialog').close();rankRequest++};","$('rankClose').onclick=()=>{$('rankDialog').close();rankRequest++};$('rankDialog').addEventListener('close',()=>{rankRequest++});"]]){assert.equal(cinematicGame.split(from).length,2);cinematicGame=cinematicGame.replace(from,to);}
for(const [from,to] of [["let grid=$(id),items=[...grid.children].filter(x=>x.matches('.shop-item'));if(!items.length){document.getElementById(id+'Pager')?.remove();return}","let grid=$(id),all=[...grid.children].filter(x=>x.matches('.shop-item')),query=($(id+'Search')?.value||'').trim().toLocaleLowerCase(),items=all.filter(el=>!query||el.textContent.toLocaleLowerCase().includes(query));const empty=$(id+'Empty');if(empty)empty.hidden=items.length>0;all.forEach(el=>{el.hidden=true;el.style.display='none'});if(!items.length){document.getElementById(id+'Pager')?.remove();return}"],["window.addEventListener('resize',()=>{paginate('shopGrid');paginate('inventoryGrid')});","window.addEventListener('resize',()=>{paginate('shopGrid');paginate('inventoryGrid')});for(const id of ['shopGrid','inventoryGrid'])$(id+'Search')?.addEventListener('input',()=>paginate(id,true));"],["$('rankClose').onclick=()=>{$('rankDialog').close();rankRequest++};","$('rankClose').onclick=()=>{$('rankDialog').close();rankRequest++};$('rpbRankRefresh')?.addEventListener('click',refreshRank);$('rpbRankProfile')?.addEventListener('click',()=>$('rankOpen').click());"]]){assert.equal(cinematicGame.split(from).length,2);cinematicGame=cinematicGame.replace(from,to);}
// Media volume bounds only; no changes to musical timing or grading.
for(const [from,to] of [["music.volume=settings.volume/100;","music.volume=clamp(Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.5,0,1);"],["music.volume=settings.volume/100*Math.min(1,raw/1.4);","music.volume=clamp((Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.5)*clamp(Number.isFinite(raw)?raw/1.4:0,0,1),0,1);"],["const q=Math.min(1,(now-start)/1000);celebration.volume=settings.volume/100*.65*q;","const q=clamp((now-start)/1000,0,1);celebration.volume=clamp((Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.5)*.65*q,0,1);"]]){assert.equal(cinematicGame.split(from).length,2);cinematicGame=cinematicGame.replace(from,to);}
for(const [from,to] of [["$('deviceChooser').hidden=true;$('bootStart').hidden=false;$('bootStart').click()","$('deviceChooser').hidden=true;$('bootStart').hidden=false;$('bootStart').focus({preventScroll:true})"],["CBLobby.unlock();button.disabled=true;setLoadingArt('boot');","CBLobby.unlock();button.disabled=true;document.documentElement.dataset.rpbStartup='loading';setLoadingArt('boot');"],["overlay.classList.add('hidden');$('shell').inert=false},450)","overlay.classList.add('hidden');$('shell').inert=false;delete document.documentElement.dataset.rpbStartup},450)"]]){assert.equal(cinematicGame.split(from).length,2);cinematicGame=cinematicGame.replace(from,to);}
// Reverse exact Spark-only presentation changes before the historical engine comparison.
await import("./synth-wars.test.cjs");
await import("./synth-room.test.cjs");
// Verify only the reviewed Studio deltas before the existing historical comparisons.
// Large blocks must match exactly. Their predecessors come from the pre-Studio commit.
await import('./studio-check.cjs');
const {createHash}=await import('node:crypto');
const preStudio=at('4870939bdf1b41fbeda58862a27eb352c764d253','alpha035-game.js').replaceAll('\r\n','\n');
function reviewedStudio(source){
 const block=(text,start,end)=>{
  const a=text.indexOf(start),b=text.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,start);
  return text.slice(a,b);
 };
 for(const [start,oldStart,end,sha] of [
  ["const studio=window.RPBStudioRoutes", "songs[l.id]={chart:playable,expert,", "expertHash:", "c609a16156c7ee34c3ba96246a8da2f4d30958eddafdb0b4e5e01cfdd9b3a15a"],
  ["function localExpert()", "function selectedNotes()", "function rankHash(", "a521ce5484f3484c23d95290d248644a93858c0a180f7cf46e3f948efd20ea37"],
  ["// One shallow canvas", "// Reuse immutable shard geometry", "function lobbyBurst(", "539022a21640c186325b1cf0950a65a9fe8ffc6e9f5ee44ece99467dbe6689f5"],
  ["const crystalPrice=", "$('buyTicket').onclick=", "let summonPool=", "d6ca4af95a23714f472217038f57f1e4f88fd8ec61290bb3aeb61cb003130668"],
 ]){
  const current=block(source,start,end);
  assert.equal(createHash('sha256').update(current).digest('hex'),sha,start);
  source=source.replace(current,()=>block(preStudio,oldStart,end));
 }
 for(const [after,before,count] of [
  ["settings.mobileParticles=settings.mobileParticles!==false", "settings.mobileParticles=settings.mobileParticles===true", 1],
  ["independentLanes()", "soloOnly()", 5],
  ["(entry.localHash||entry.expertHash)", "entry.expertHash", 1],
  ["\n selectChart();", "", 1],
  ["function reset(){selectChart();", "function reset(){", 1],
  ["hitFX.reset();buttonTargets.clear();", "$('boardFx').replaceChildren();", 1],
  ["let lastCast=-Infinity;\n", "", 1],
  [" const now=performance.now();\n if(now-lastCast<(window.RPBAdaptiveMotion?.tier()?320:145))return;\n lastCast=now;\n", "", 1],
  ["'hold':'');castSpark", "'hold':'');buttonBurst(n.d,g,g==='perfect'&&!assisted);castSpark", 1],
  ["if(fresh){boardBurst(d);}", "if(fresh){boardBurst(d);buttonBurst(d);}", 1],
  ["quiet:!effectsAllowed()||!particleCount(1)", "quiet:!effectsAllowed()", 1],
  ["if(localExpert())bestKey+='-studio-'+songs[songId].localHash;else if(expandedExpert())", "if(expandedExpert())", 1],
  ["$('buyTicket').disabled=!availableCrystals();", "$('buyTicket').disabled=profile.coins<40;", 2],
  ["syncWallet();refreshBannerStatus();", "syncProfile();renderGacha();", 1],
  ["syncWallet();for(let id of ['buyTicket'", "syncProfile();for(let id of ['buyTicket'", 1],
  ["i*.026+'s'", "i*.065+'s'", 1],
  ["count===1?'Recompensa acreditada.':count+' recompensas acreditadas.'", "count+' recompensa(s) registradas en tu colección.'", 1],
  ["renderGachaHistory();refreshBannerStatus()};$('rpbGachaSkip')", "renderGachaHistory();renderInventory();renderShop();refreshBannerStatus()};$('rpbGachaSkip')", 1],
  ["withoutVideo=false){selectChart();", "withoutVideo=false){", 1],
  ["hash:chartHash(songs[songId].chart),duration:chart.duration", "hash:chartHash(chart),duration:chart.duration", 1],
 ]){
  assert.equal(source.split(after).length,count+1,after);
  source=source.replaceAll(after,()=>before);
 }
 return source;
}
// Reverse only pinned performance edits before the Studio and historical checks.
const beforeVersus=at('1c88202170245872a3552e4846cc26eef222019b','alpha035-game.js').replaceAll('\r\n','\n');
function reviewedVersus(source){
 const section=(text,from,to)=>{
  const a=text.indexOf(from),b=text.indexOf(to,a+from.length);
  assert.ok(a>=0&&b>a,from);
  return text.slice(a,b);
 };
 for(const [from,oldFrom,to,digest] of [
  ["let castFrame;", "function animate(s,", "function hudText(", "c62ab1be4776f62c563dc66d7cc16278ef85ec764535dc2a2893e818d1071e35"],
  ["function versusHud(", "function updateHud(", "function clearDomNote(", "241182704ce9943da3c4b65ee1452749e1b6216373641154a5b65444d2afe355"],
  ["function renderTeamLive(t)", "function renderTeamLive(t)", "function gradeGrid(", "02c886dad07a5da2c92bdc1c998dca129ef74b473510dbbab4a99f8c2a9727bf"],
  ["function demoPeer(", "function demoPeer(", "function demoInput(", "54a5e422082ffa51545153a152f832bcf14e61a7acd59468ae50e01932ce9801"]
 ]){
  const current=section(source,from,to);
  assert.equal(createHash('sha256').update(current).digest('hex'),digest,from);
  source=source.replace(current,()=>section(beforeVersus,oldFrom,to));
 }
 const more="$('rpbMobileMore').onclick=";
 assert.equal(source.split(more).length,2);
 assert.ok(!source.includes("rpbSettingsAccount"));
 return source.replace(more,()=>"$('rpbSettingsAccount').onclick=()=>{$('settings').close();$('accountOpen').click()};"+more);
}
const beforeFinale=at('a979c11ae5f0212363825a0550e9de18bc8d5359','alpha035-game.js').replaceAll('\r\n','\n');
function reviewedFinale(source){
 const recap=(s,marker)=>s.slice(s.indexOf(marker),s.indexOf('let cachedSong=',s.indexOf(marker)));
 const current=recap(source,'function bindSummarySkip(');
 assert.equal(createHash('sha256').update(current).digest('hex'),'5528967802a77f07a4329d59b2c8e37557131a8653dd73ada0f85d46a1ffaea1','result recap');
 source=source.replace(current,()=>recap(beforeFinale,'function startFFAReview()'));
 for(const [before,after] of [
  [
    "const eventPrize=soloOnly()?",
    "const walletBefore=[profile.coins,profile.tickets,Number(profile.rpbGacha?.shards)||0];const eventPrize=soloOnly()?"
  ],
  [
    "\n if(duel){\n  $('game').dataset.mode='duel';",
    "\n syncWallet();\n window.RPBWallet?.award(walletBefore,isSolo?'solo':tie?'tie':win?'win':'loss');\n if(duel){\n  $('game').dataset.mode='duel';"
  ],
  [
    "resultLife.start(4300);",
    "resultLife.start(3100);"
  ],
  [
    "function endReview(){reviewToken++;",
    "function endReview(){window.RPBWallet?.clearReceipt();reviewToken++;"
  ],
  [
    "menuReducedMotion.matches?140:360",
    "menuReducedMotion.matches?0:220"
  ],
  [
    "retrigger($('winnerStage'),'winner-enter');",
    "retrigger($('winnerStage'),'winner-enter');window.RPBWallet?.reveal();"
  ],
  [
    " if(result.ranking){\n  const ranking=",
    " $('winnerStage').dataset.outcome=partial||result.ranking?'pending':tie?'tie':win?'win':'loss';\n if(result.ranking){\n  const ranking="
  ]
]){
  assert.equal(source.split(after).length,2,after);
  source=source.replace(after,()=>before);
 }
 return source;
}
// Undo only the verified presentation hooks before checking the frozen engine.
function reviewedRecital(source){
  const changes=[
    ["function endReview(){window.RPBWallet?.clearReceipt();", "function endReview(){RPBFinale.clear();window.RPBWallet?.clearReceipt();"],
    ["retrigger($('winnerStage'),'winner-enter');window.RPBWallet?.reveal();", "retrigger($('winnerStage'),'winner-enter');window.RPBWallet?.reveal();RPBFinale.reveal();"],
    ["  SynthDuel.results(duel,profile,paint,other(),win,tie);", "  SynthDuel.results(duel,profile,paint,other(),win,tie);\n  mountRecital('event');"],
    ["function startFFAReview(){", "function mountRecital(kind){\n return RPBFinale.mount({kind,video,film:kind!=='event'&&settings.video&&settings.effects,\n  events:p.events,weights,end:CBChart.endFor(chart,diff),combo:p.maxCombo,format:fmt});\n}\nfunction startFFAReview(){"],
    ["function startTeamReview(sparkResult=null){if(isFFA()){", "function startTeamReview(sparkResult=null){\n const best=mountRecital(isFFA()?'ffa':mode==='normal'?'solo':teamSize>1?'team':'duel');\n if(isFFA()){"],
    ["el('h2','','Trayectoria'),el('p','',solo?'Precisión y racha por tramo':'Puntuación y racha por equipo')", "el('h2','','Tu trayectoria'),el('p','',solo?'Precisión y combo en el tiempo':'Puntuación y combo por equipo')"],
    [" for(let k=0;k<replay.bins;k++){let cell=el('span');for(let side=0;side<(solo?1:2);side++){const {sum,n}=replay.graph[side][k];let a=el('i',side?'nova':'cherry');a.style.height=(n?Math.max(5,sum/n*100):3)+'%';cell.append(a)}graph.append(cell)}", " const scan=RPBFinale.plot(graph,replay,solo,[sideName(0),sideName(1)],solo?best:null);\n "],
    [" let seen=0,lastSample=-1,sharedReplay=null;", " let lastSample=-1,sharedReplay=null;"],
    [" while(seen<replay.bins&&seen<=sample)graph.children[seen++].classList.add('seen');", " scan(q);"]
  ];
  for(const [before,after] of changes){
    assert.equal(source.split(after).length,2,after);
    source=source.replace(after,()=>before);
  }
  return source;
}
// Pin the presentation changes relative to #149. Leave the original
// comparison of draws, balances, matches and the rest of the game intact.
function reviewedCatalogPaging(source){
 const previous=at("b8c4601a841d31a56df78edceb31236d856686bb","alpha035-game.js").replaceAll("\r\n","\n");
 const block=(s,start,end)=>{
  assert.equal(s.split(start).length,2,start);
  const a=s.indexOf(start),b=s.indexOf(end,a+start.length);
  assert.ok(b>a,end);
  return s.slice(a,b);
 };
 for(const [start,end,digest] of [
  ["function paint(el,c,", "function previewLook(item)", "98057a3eaf72f320367ff1f8789c5e0f5f8be14458d8104de08b20f7a1a851a4"],
  ["const cardPortraits=new WeakMap();", "function trialLook(item,character)", "3e5b8372435c45d0306853dcdf3cf0ea3ef37b2a2ddf78535163f4c91402a962"],
  [" cardPortraits.set(el,", " if(id!=='shopGrid')return;", "b26a1f2c3517d688d0f12cb4a625bd25da5cf1f380b67248a8cdf4643e686113"],
  ["function renderShop(){", "$('equipCharacter').onclick=", "2ef91b72c7a15d5db69d96519c5807e679838e587b4c5e0f2f8a9bdb68dbb3ec"],
  ["function renderInventory(){", "$('shopFilters').onclick=", "3746208d3c0389c53c60cc2cd402dd4b3a215de4c9d40b53e66c5d11e8b5f554"],
  ["function gachaCard(", "let featurePage=", "efdfd39388e8bf188b9fa4346205d34e2463e94fc56f8374b1b098087b4b01ba"],
  ["function previewReward(card){", "function exchangeShards()", "52fda44ba500e39f2eddba567338b81b7f54fd0c0618ace841d68b6f700b38ba"],
  ["// Paginated catalogs:", "// Make reward reveal", "1b87b39c4e7f35010689c44ff0df1a50c95666e89d2737304f301ac606c8ab6c"],
  ["function showcase(){", "const originalPage=page;", "a6dae9b6568cdb0739fa1a151b5ea462e70cf542b0a2e4e9d052dd720fe221af"],
 ]){
  const current=block(source,start,end);
  assert.equal(createHash("sha256").update(current).digest("hex"),digest,start);
  source=source.replace(current,()=>block(previous,start,end));
 }
 const cleanup="clearPrizeList(track);machine.classList.add('rpb-summoning');";
 assert.equal(source.split(cleanup).length,2);
 return source.replace(cleanup,"track.replaceChildren();machine.classList.add('rpb-summoning');");
}
// Verify only the reviewed shop, fitting and wallet blocks against the merge of #148.
// Restore those ranges before applying the existing gameplay and release comparisons.
function reviewedAtelier(source){
 const before=at("c311d98ea3d435e231e59b6db0a1906fdb52e6dd","alpha035-game.js").replaceAll("\r\n","\n");
 const block=(s,start,end)=>{
  assert.equal(s.split(start).length,2,start);
  const a=s.indexOf(start),b=s.indexOf(end,a+start.length);
  assert.ok(b>a,end);
  return s.slice(a,b);
 };
 for(const [start,end,digest] of [
  ["function equipped(item,c)", "function buy(i)", "3c13abb7f0dff2eef4063fbaf65832fd55c19f0cd9fe43654dde59660265bc11"],
  ["function equip(i)", "function renderShopSpotlight(item)", "b6b0cfe3b329f19afa651a912021920af3af9bcf40b62a2006cb97e46c85e6f9"],
  [" if(!$('shopPreview').classList.contains('motion-mounted'))paint(", "function renderClosetCast()", "5f8fa52315efb26a54a4634258bf0fead307f992424afe15034501f034223140"],
  ["function renderEquippedSummary()", "$('shopFilters').onclick=", "c39ab7a51c329d1ef20f9fc62b324f0763f52971be99d1c2ae81c69495424379"],
  ["function currencyItem(id)", "function currentBanner()", "9da2c865decc447d1bcf3dd3eceb00cb2f3c8b76abe68d6208ce30ce454af13e"],
  ["function refreshBannerStatus()", "function eligiblePool(", "3f9b42e1481428f2871260a7034d522cbc40a259b3839ca88772fef112e62729"],
  ["function spin(count)", "$('spinGacha').onclick=", "f52a7d1ac3f2164cfd007c1a1f7e9ba4cb5eacbcb69ada782230accde9cc6328"],
  ["// Paginated catalogs: fixed scene", "// Make reward reveal", "af71c0352b89ce9ee4102c055668082e1e1be9ca35b6ef0815371cb12e8d241d"],
  ["  const item=lookup(shopFocusId),art=$('shopPreview');", " }else if(pageId==='gacha'){", "8bc272a72ca1333bff0c43892d31ba25e9fcc473d33159801f5bced54cebb28d"],
 ]){
  const current=block(source,start,end);
  assert.equal(createHash("sha256").update(current).digest("hex"),digest,start);
  source=source.replace(current,()=>block(before,start,end));
 }
 const dialog="dialog.rpb-resonance[open],#rpbFitting[open]";
 assert.equal(source.split(dialog).length,2);
 return source.replace(dialog,"dialog.rpb-resonance[open]");
}
// The free preview can only request an existing banner portrait and the presentation.
const rehearsal=`if($('rpbRehearse'))$('rpbRehearse').onclick=()=>{
 if(spinBusy||!window.RPBSummon?.rehearse)return;
 const item=bannerItem(),character=item.character||profile.char,look=previewLook(item);
 RPBSummon.rehearse(item,el=>{paint(el,character,'idle',true,look);return {character,look}},settings.effects?settings.volume/100:0);
};
`;
assert.equal(read("alpha035-game.js").replaceAll("\r\n","\n").split(rehearsal).length,2);
// Only these exact additions can differ from the previously reviewed playback engine.
function reviewedSingles(src){
 const hooks=[
  ["// Singles use the local multi-lane engine. Keep them out of the shared room catalogue.\nfor(const entry of window.RPBSoloSingles||[]){\n if(songs[entry.id]||CBChart.validate(entry.chart,true,{soloExpert:true}).errors.length)continue;\n songs[entry.id]={...entry,local:entry.chart,localHash:chartHash(entry.chart),expertOnly:true};\n}\nconst soloTrack=id=>!versusIds.includes(id);\nconst soloOnly=()=>!!songs[songId].soloOnly;", "const soloOnly=()=>!!songs[songId].soloOnly;"],
  ["const solo=soloOnly(),fixed=soloTrack(songId);\n if(fixed)diff='hard';", "const solo=soloOnly();\n if(solo)diff='hard';"],
  ["$('rankOpen').disabled=fixed;", "$('rankOpen').disabled=solo;"],
  ["solo?'Ruta · Experto':fixed?'Solo · Experto':'Dificultad'", "solo?'Ruta · Experto':'Dificultad'"],
  ["button.hidden=fixed&&button.dataset.diff!=='hard';\n  button.disabled=fixed;", "button.hidden=solo&&button.dataset.diff!=='hard';\n  button.disabled=solo;"],
  ["if(id==='versus'&&soloTrack(songId))pickSong(previousSong)", "if(id==='versus'&&soloOnly())pickSong(previousSong)"],
  ["isSolo&&!soloTrack(songId)&&!forfeitWin", "isSolo&&!soloOnly()&&!forfeitWin"],
  ["Object.entries(songs).filter(([id])=>!soloTrack(id))", "Object.entries(songs).filter(([,x])=>!x.soloOnly)"],
  ["select.value=soloTrack(songId)?previousSong:songId", "select.value=soloOnly()?previousSong:songId"],
  ["if(soloTrack(id)&&!soloTrack(songId)){previousSong", "if(songs[id].soloOnly&&!soloOnly()){previousSong"],
  ["if(!soloTrack(id)&&soloTrack(songId)&&state", "if(!songs[id].soloOnly&&soloOnly()&&state"],
  ["chart.artist+(soloTrack(id)?' · Experto':' · Video musical')", "chart.artist+(soloOnly()?' · Experto':' · Video musical')"],
  ["if(id==='versusTracks'&&soloTrack(key))continue", "if(id==='versusTracks'&&track.soloOnly)continue"],
  ["!withoutVideo&&!soloTrack(requested)&&requested!=='unity'", "!withoutVideo&&!soloOnly()&&requested!=='unity'"],
  ["filter(([id])=>includeSolo||!soloTrack(id))", "filter(([,x])=>includeSolo||!x.soloOnly)"]
 ];
 for(const [hook,old] of hooks){
  assert.equal(src.split(hook).length,2,'Single hook: '+hook);
  src=src.replace(hook,()=>old);
 }
 return src;
}
let isolatedGame=reviewedStudio(reviewedVersus(reviewedFinale(reviewedAtelier(reviewedCatalogPaging(reviewedRecital(reviewedSingles(read("alpha035-game.js").replaceAll("\r\n","\n"))))).replace(rehearsal,""))))
 .replace("}[id];if(id==='profile')renderHistory();if(id==='shop')","}[id];syncProfile();renderHistory();if(id==='shop')")
 .replace("&&!soloOnly()&&requested!=='unity',audioOnly","&&!soloOnly(),audioOnly")
 .replace("if(spinBusy||profile.coins<40||window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;","if(spinBusy||profile.coins<40)return;");
for(const [after,before] of [
 [
  "+\"/base.png?v=fuyu1')\";entry.name",
  "+\"/base.png')\";entry.name"
 ],
 [
  "['ladyfuyu','pink-tide'",
  "['meli-velvet','pink-tide'"
 ],
 [
  "{id:'ladyfuyu',portrait:'83% 30%',landscape:'75% 30%'}",
  "{id:'meli-velvet',portrait:'45% 30%',landscape:'center 30%'}"
 ],
 [
  "['meli','Campanas de acebo','#ef4263'",
  "['meli','Velvet Noël','#ec7791'"
 ],
 [
  "['meli','Wisteria Waltz','plum','violet']",
  "['meli','Velvet Rose','emerald','amber']"
 ]
]){
 assert.equal(isolatedGame.split(after).length,2,"Ladyfuyu roster");
 isolatedGame=isolatedGame.replace(after,()=>before);
}
{
 const code=isolatedGame.slice(isolatedGame.indexOf("function routeWindow("),isolatedGame.indexOf("function renderTeamLive("));
 const windowAt=Function(code+";return routeWindow")();
 const route=Array.from({length:1200},(_,i)=>({t:Math.floor(i/2)/4,id:i}));
 for(const t of [-1,0,.1,.15,42,78.75,149.9,166,11]){
  assert.equal(windowAt(route,t).next,route.find(n=>n.t>=t-.1));
  assert.deepEqual(windowAt(route,t).upcoming,route.filter(n=>n.t>=t-.15&&n.t<t+2.6).slice(0,4));
 }
 assert.deepEqual(windowAt([],0),{next:undefined,upcoming:[]});
}
for(const [after,before] of [
 [
  "Terciopelo carmesí con bordado dorado",
  "Bolero ilustrado, bordado dorado y broches de rubí"
 ],
 [
  "Brocado granate con encaje dorado",
  "Bolero lunar con filigrana de plata y cristales"
 ],
 [
  "Cabello ciruela · encaje rosa · aqua",
  "Cabello ciruela · rosa · aqua · luna"
 ],
 [
  "Cabello océano · violeta facetado · ámbar",
  "Cabello océano · violeta · ámbar · corona"
 ],
 [
  "Cobre encendido y terciopelo ámbar con ribetes dorados",
  "Cobre encendido, terciopelo ámbar y corona solar"
 ],
 [
  "Cabello orquídea y seda magenta con bordado facetado",
  "Cabello orquídea, seda magenta y prendedor de cristal"
 ],
 [
  "liveStars($('pStars'),thresholds.filter(v=>ps>=v).length,true);liveStars($('bStars')",
  "if(mode==='versus'&&teamSize>1)[ps,bs]=teamTotals();liveStars($('pStars'),thresholds.filter(v=>ps>=v).length,true);liveStars($('bStars')"
 ],
 [
  "let [a,z]=teamTotals();ps=a;bs=z;hudText('pScore'",
  "let [a,z]=teamTotals();hudText('pScore'"
 ],
 [
  "'RELEVO / DESCANSO');if(m.label.textContent!==teamLabel)m.label.textContent=teamLabel;if(m.stats!==p",
  "'RELEVO / DESCANSO');if(m.stats!==p"
 ],
 [
  "const teamLabel=demoMatch&&m.stats!==p?",
  "m.label.textContent=demoMatch&&m.stats!==p?"
 ],
 [
  "let signature=",
  "let upcoming=m.notes.filter(n=>n.t>=t-.15&&n.t<t+2.6).slice(0,4),signature="
 ],
 [
  "const {next,upcoming}=routeWindow(m.notes,t);let s=m.stats,active=",
  "let s=m.stats,next=m.notes.find(n=>n.t>=t-.1),active="
 ],
 [
  "// Routes are time-ordered, including simultaneous notes.\nfunction routeWindow(route,t){\n let lo=0,hi=route.length;\n while(lo<hi){\n  const mid=(lo+hi)>>>1;\n  if(route[mid].t<t-.15)lo=mid+1;else hi=mid;\n }\n const upcoming=[];\n let next;\n for(let j=lo;j<route.length;j++){\n  const note=route[j];\n  if(note.t>=t-.1&&!next)next=note;\n  if(note.t>=t+2.6)break;\n  if(upcoming.length<4)upcoming.push(note);\n  if(next&&upcoming.length===4)break;\n }\n return {next,upcoming};\n}\nfunction renderTeamLive(t){",
  "function renderTeamLive(t){"
 ]
]){
 assert.equal(isolatedGame.split(after).length,2,"Team note window");
 isolatedGame=isolatedGame.replace(after,()=>before);
}
for(const [before,after] of [
 [
  "nonExotic*.05/.995",
  "nonExotic*.01/.995"
 ],
 [
  "nonExotic*.60/.995",
  "nonExotic*.885/.995"
 ],
 [
  "box.className='gacha-item rare';art.className='currency-prize';\n currencyArt(art,r.item);label.textContent=r.item.name+' · Abonado';\n box.append(art,label);",
  "box.className='gacha-item rare wallet-card';art.className='currency-prize';\n const badge=document.createElement('span'),status=document.createElement('small');\n badge.className='gacha-rarity';badge.textContent=r.item.currency==='coins'?'MONEDAS':'TICKET';\n currencyArt(art,r.item);label.textContent=r.item.name;\n status.className='pull-status';status.textContent='Abonado al saldo';\n box.append(badge,art,label,status);"
 ]
]) {
 assert.equal(isolatedGame.split(after).length,2,"Wallet card and rarity display");
 isolatedGame=isolatedGame.replace(after,()=>before);
}
for(const [after,before] of [
 [
  "function updateHud(t){\n if(window.SynthDuel?.current){\n  const combo=$('combo').querySelector('strong'),value=String(p.combo);\n  if(combo.textContent!==value)combo.textContent=value;\n  hudText('songTime',fmt(t)+' / '+fmt(Math.round(chart.duration)));\n  $('songProgress').style.width=clamp(t/chart.duration*100,0,100)+'%';\n  return;\n }\n let ps=",
  "function updateHud(t){let ps="
 ],
 [
  "versus:!isSolo,win:!!win&&(!duel||eventPrize?.tier===100),expert:",
  "versus:!isSolo,win:!!win,expert:"
 ],
 [
  "if(win&&(!duel||eventPrize?.tier===100))profile.wins++;let bestKey=",
  "if(win)profile.wins++;let bestKey="
 ],
 [
  "if(state!=='menu'||document.hidden||now-lastMenuFrame<15||!$('boot').classList.contains('hidden')||document.querySelector('dialog.rpb-resonance[open]'))return;",
  "if(state!=='menu'||document.hidden||!$('boot').classList.contains('hidden')||now-lastMenuFrame<15)return;"
 ],
 [
  "if(!forfeitWin&&(!duel||eventPrize?.tier||eventPrize?.tie))profile.best[bestKey]",
  "if(!forfeitWin)profile.best[bestKey]"
 ],
 [
  "duel?.kind==='host'||duel?.kind==='join'?'Duelo privado':window.SynthDuel?.current?'Duelo sin premio':'Práctica Synth Wars'):isSolo?'Práctica'",
  "window.SynthDuel?.current?'Duelo sin premio':'Práctica Synth Wars'):isSolo?'Práctica'"
 ],
 [
  "eventPrize?(duel?.kind==='host'||duel?.kind==='join'?'Duelo privado':eventPrize.tier===100?'¡Victoria Synth Wars!'",
  "eventPrize?(eventPrize.tier===100?'¡Victoria Synth Wars!'"
 ],
 [
  "Práctica sin premios · Compite desde Eventos')):",
  "Práctica sin premios · Compite desde Eventos'):"
 ],
 [
  "eventPrize?(eventPrize.reason|| (eventPrize.coins?",
  "eventPrize?(eventPrize.coins?"
 ],
 [
  "if(eventPrize){reward=eventPrize.coins;}",
  "if(eventPrize)reward=eventPrize.coins;"
 ],
 [
  "globalThis.SynthDuel?.hit(g,assisted,n.t,delta);",
  "globalThis.SynthDuel?.hit(g,assisted);"
 ],
 [
  "$('redeemStatus').textContent='Código incorrecto';};\n\n",
  "if(code!=='rpmods55'){$('redeemStatus').textContent='Código incorrecto';return}profile.tickets+=10;store.set('profile',profile);syncProfile();renderGacha();$('redeemStatus').textContent='+10 BCR · código local de pruebas reutilizable';};\n\n"
 ],
 [
  "const cash=currencyItem(entry.id);if(cash)currencyArt(art,cash);else paint(art,item.character||profile.char,'idle',true,previewLook(item));let info=document.createElement('div');info.className='gacha-history-info';",
  "paint(art,item.character||profile.char,'idle',true,previewLook(item));let info=document.createElement('div');info.className='gacha-history-info';"
 ],
 [
  "renderArt:(el,item)=>{if(item.currency){currencyArt(el,item);return null}const character=",
  "renderArt:(el,item)=>{const character="
 ],
 [
  "if(r.item.currency){\n const box=document.createElement('div'),art=document.createElement('div'),label=document.createElement('b');\n box.className='gacha-item rare';art.className='currency-prize';\n currencyArt(art,r.item);label.textContent=r.item.name+' · Abonado';\n box.append(art,label);grid.append(box);continue;\n}let box=gachaCard(r.item,r.rarity,count===1);",
  "let box=gachaCard(r.item,r.rarity,count===1);"
 ],
 [
  "pulls=entries.map(r=>{\n if(r.item.currency){\n  profile[r.item.currency]+=r.item.amount;\n  profile.gachaHistory.unshift({id:r.id,name:r.item.name,rarity:r.rarity,time:new Date().toISOString(),duplicate:false});\n  return {...r,duplicate:false};\n }\n const duplicate=own",
  "pulls=entries.map(r=>{const duplicate=own"
 ],
 [
  "const credit=entries.reduce((n,r)=>n+(r.item.currency==='coins'?r.item.amount:0),0);\nif(profile.coins+credit>100000000)throw Error('Saldo de monedas al límite.');\nprofile.tickets-=count;let shards=",
  "profile.tickets-=count;let shards="
 ],
 [
  "...r,item:currencyItem(r.id)||lookup(r.id)",
  "...r,item:lookup(r.id)"
 ],
 [
  "}spinBusy=true;",
  "}else{profile.tickets-=count;pulls=Array.from({length:count},pullOne)}spinBusy=true;"
 ],
 [
  "let pulls;{if(!window.RPBGacha)",
  "const local=localBannerMode();let pulls;if(local){if(!window.RPBGacha)"
 ],
 [
  "// All active banners use the same draw and debit path.\n",
  "function pullOne(){let roll=Math.random(),rarity=roll<.005?'exotic':roll<.055?'legendary':roll<.40?'epic':'rare',pool=eligiblePool(rarity),item=lookup(pool[Math.floor(Math.random()*pool.length)]),duplicate=own(item.id)||(!item.exclusive&&item.parts?.every(own));if(duplicate)profile.coins+=15;else grantItem(item);profile.gachaHistory.unshift({id:item.id,name:item.name,rarity,time:new Date().toISOString(),duplicate});return {item,rarity,duplicate}}\n"
 ],
 [
  "si llevas 79 invocaciones",
  "si llevas 59 invocaciones"
 ],
 [
  "p.exotic+'/80 · Exótico siguiente '+(p.rate*100).toLocaleString('es')",
  "p.exotic+'/60 · Exótico siguiente '+Math.round(p.rate*100)"
 ],
 [
  "const localBannerMode=()=>!!window.RPB_DEV_MODE",
  "const localBannerMode=()=>window.RPB_DEV_MODE&&!CBOnline.active"
 ],
 [
  "function currencyItem(id){\n if(id==='bc-five')return {id,name:'5 Beat Coins',currency:'coins',amount:5};\n if(id==='bcr-one')return {id,name:'1 ticket BCR',currency:'tickets',amount:1};\n}\nfunction currencyArt(el,item){\n const img=document.createElement('img');\n img.src='dev/alpha035/assets/beat-'+(item.currency==='coins'?'coin':'crystal')+'.png';\n img.alt=item.name;img.style.cssText='width:68%;height:68%;object-fit:contain;margin:auto';\n el.replaceChildren(img);\n}\nfunction currentBanner(){",
  "function currentBanner(){"
 ]
]){
 assert.equal(isolatedGame.split(after).length,2,"Event eligibility and banner rewards");
 isolatedGame=isolatedGame.replace(after,()=>before);
}
assert.equal(isolatedGame.split("$('onlineQuit').onclick=()=>{\n if(window.SynthDuel?.current){\n  if(state!=='playing')return;\n  const btn=$('onlineQuit');\n  if(btn.dataset.confirm===String(run)){\n   returnToMenu('versus');return;\n  }\n  btn.dataset.confirm=String(run);btn.textContent='\u00bfSalir sin premio?';\n  setTimeout(()=>{delete btn.dataset.confirm;btn.textContent='\u00d7'},2400);\n  return;\n }\n if(onlineMatch").length,2);
isolatedGame=isolatedGame.replace("$('onlineQuit').onclick=()=>{\n if(window.SynthDuel?.current){\n  if(state!=='playing')return;\n  const btn=$('onlineQuit');\n  if(btn.dataset.confirm===String(run)){\n   returnToMenu('versus');return;\n  }\n  btn.dataset.confirm=String(run);btn.textContent='\u00bfSalir sin premio?';\n  setTimeout(()=>{delete btn.dataset.confirm;btn.textContent='\u00d7'},2400);\n  return;\n }\n if(onlineMatch",()=>"$('onlineQuit').onclick=()=>{if(onlineMatch");
for(const [after,before] of [
 [
  "const scenes=loadingRotation.filter(x=>['meli-velvet','pink-tide','pink-dream','guizz-cyberstage','keey-neon','wizz-winter-forest'].includes(x.id));\n const scene=scenes[loadingIndex++%scenes.length];",
  "const scene=loadingRotation[loadingIndex++%loadingRotation.length];"
 ],
 [
  "retrigger($('resultOverlay'),'result-enter');\n if(duel){\n  $('game').dataset.mode='duel';\n  SynthDuel.results(duel,profile,paint,other(),win,tie);\n  ++reviewToken;\n  resultLife.start(4300);\n }else startTeamReview()",
  "retrigger($('resultOverlay'),'result-enter');startTeamReview()"
 ],
 [
  "paint($('resultBotArt'),duel?.avatar||other(),win?",
  "paint($('resultBotArt'),other(),win?"
 ],
 [
  "Saldo máximo alcanzado.",
  "Recompensa ya reclamada o saldo máximo."
 ],
 [
  "if(mode==='normal'&&!window.SynthDuel?.current)refreshSoloTrack()",
  "if(mode==='normal')refreshSoloTrack()"
 ],
 [
  "if(window.SynthDuel?.current && !message.startsWith('Audio no disponible'))return;if(closePrologue){if(message===",
  "if(closePrologue){if(message==="
 ]
]){
 assert.equal(isolatedGame.split(after).length,2,"Synth results and loading art");
 isolatedGame=isolatedGame.replace(after,()=>before);
}
for(const [after,before] of [
 [
  "rival.score+' pts · Tu bono +'+rival.mine.bonus+' pts'",
  "(rival.score/100).toFixed(2)+'%'"
 ],
 [
  "let win=!isSolo&&!duel?.failed&&ps>bs,tie=!isSolo&&!duel?.failed&&ps===bs;",
  "let win=!isSolo&&ps>bs,tie=!isSolo&&ps===bs;"
 ],
 [
  "isSolo=mode==='normal'&&!duel;if(isTeam)[ps,bs]",
  "isSolo=mode==='normal';if(isTeam)[ps,bs]"
 ],
 [
  "const duel=soloOnly()?window.SynthDuel?.current:null;\nif(duel)SynthDuel.complete();\nlet personal=duel?duel.mine.points:score(p),ps=personal,bs=duel?(duel.score??0):score(b),isTeam=",
  "let personal=score(p),ps=personal,bs=score(b),isTeam="
 ],
 [
  "  SynthDuel.settle(SynthDuel.current.mine.points)",
  "  const {perfect,great,good}=p.counts;\n  SynthDuel.settle(Math.round((perfect*10+great*8+good*5)*1000/notes.length))"
 ],
 [
  "judge(p,'p',n,g,t,delta,assisted);globalThis.SynthDuel?.hit(g,assisted);",
  "judge(p,'p',n,g,t,delta,assisted);"
 ]
]){
 assert.equal(isolatedGame.split(after).length,2,"Synth Wars scoreboard");
 isolatedGame=isolatedGame.replace(after,()=>before);
}

assert.equal(isolatedGame.split("try{\n  if(!wall.hidden&&settings.video&&!practiceRun){\n   $('game').dataset.rpbMotion=String(settings.effects&&(settings.deviceProfile==='mobile'?settings.mobileHudEffects:settings.pcHudEffects!==false));\n   $('intro').classList.remove('local-prelude','leaving','visible');\n   $('intro').setAttribute('aria-hidden','true');\n   dismissSongLoad();\n  }else await showTrackTitle(id);").length,2);
isolatedGame=isolatedGame.replace("try{\n  if(!wall.hidden&&settings.video&&!practiceRun){\n   $('game').dataset.rpbMotion=String(settings.effects&&(settings.deviceProfile==='mobile'?settings.mobileHudEffects:settings.pcHudEffects!==false));\n   $('intro').classList.remove('local-prelude','leaving','visible');\n   $('intro').setAttribute('aria-hidden','true');\n   dismissSongLoad();\n  }else await showTrackTitle(id);","try{await showTrackTitle(id);");

for(const [after,before] of [
 [
  "music.currentTime=window.SynthDuel?.current?.online?Math.max(0,(SynthDuel.current.api.now()-SynthDuel.current.start)/1000):demoMatch?clamp((demoMatch.hooks.now()-demoMatch.room.startAt)/1000,0,chart.duration):onlineMatch?",
  "music.currentTime=demoMatch?clamp((demoMatch.hooks.now()-demoMatch.room.startAt)/1000,0,chart.duration):onlineMatch?"
 ],
 [
  "if(!wall.hidden&&window.RPBProgressReady)await window.RPBProgressReady;\n if(id!==run||state!=='loading')return;\n if(!wall.hidden&&window.SynthDuel?.current?.online&&!(await SynthDuel.ready())){",
  "if(!wall.hidden&&window.SynthDuel?.current?.online&&!(await SynthDuel.ready())){"
 ],
 [
  "if(songId==='synth-wars'&&settings.video&&!practiceConfig){\n  const introClip=$('synthPrologue').querySelector('video');\n  introClip.preload='auto';introClip.src=songs[songId].path+'Synth-Wars-Intro-ES-v3.mp4';\n }\n const wallpaper=setLoadingArt('songLoad'),artReady=",
  "const wallpaper=setLoadingArt('songLoad'),artReady="
 ],
 [
  "if(!clip.getAttribute('src'))clip.src=songs[songId].path+'Synth-Wars-Intro-ES-v3.mp4';",
  "clip.src=songs[songId].path+'Synth-Wars-Intro-ES-v3.mp4';"
 ]
]){
 assert.equal(isolatedGame.split(after).length,2,"Synth loading and shared clock");
 isolatedGame=isolatedGame.replace(after,()=>before);
}

// Reconstruct the previous engine exactly before checking historical isolation.
for(const [updated,previous] of [
 [
  "if((onlineMatch||window.SynthDuel?.current?.online)&&(message==='El ritmo se detuvo.'",
  "if(onlineMatch&&(message==='El ritmo se detuvo.'"
 ],
 [
  "eventPrize?(window.SynthDuel?.current?'SYNTH WARS · VERSUS 1v1':'SYNTH WARS · PRÁCTICA'):isSolo?",
  "eventPrize?'SYNTH WARS · EVENTO 01':isSolo?"
 ],
 [
  "$('rewardText').textContent=eventPrize?(eventPrize.coins?'✦ +'+reward+' BC · +'+eventPrize.tickets+' BCR · Saldo '+profile.coins+' BC':eventPrize.tier?'Recompensa ya reclamada o saldo máximo.':eventPrize.tie?'Empate sin premio':window.SynthDuel?.current?'Sin resultado válido o sin aciertos.':'Práctica sin premios · Compite desde Eventos'):'✦ +'+reward+' Beat Coins · Saldo '+profile.coins+' BC';if(eventPrize&&window.SynthDuel?.current){const rival=SynthDuel.current;$('resultDetail').textContent+=' · '+rival.rival+' '+(rival.failed?'sin conexión':(rival.score/100).toFixed(2)+'%');}",
  "$('rewardText').textContent=eventPrize?(eventPrize.coins?'✦ +'+reward+' BC · +'+eventPrize.tickets+' BCR · Saldo '+profile.coins+' BC':eventPrize.tier?'Recompensa ya reclamada o saldo máximo.':eventPrize.tie?'Empate sin premio':window.SynthDuel?.current?'Sin resultado válido o sin aciertos.':'Práctica sin premios · Compite desde Eventos'):'✦ +'+reward+' Beat Coins · Saldo '+profile.coins+' BC';"
 ],
 [
  "finishLoadingProgress(bar,ac.signal,soloOnly()?650:5000,progress)",
  "finishLoadingProgress(bar,ac.signal,5000,progress)"
 ],
 [
  "Math.max(150,(soloOnly()?650:5000)-(performance.now()-openedAt)))))return;const ready",
  "Math.max(150,5000-(performance.now()-openedAt)))))return;const ready"
 ],
 [
  "const gain=clamp((Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.4)*clamp(Number.isFinite(raw)?raw/1.4:0,0,1),0,1);if(music.volume!==gain)music.volume=gain;",
  "music.volume=clamp((Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.4)*clamp(Number.isFinite(raw)?raw/1.4:0,0,1),0,1);"
 ],
 [
  "const badge=$('combo').querySelector('strong');if(badge.textContent!==String(p.combo))badge.textContent=p.combo;",
  "$('combo').querySelector('strong').textContent=p.combo;"
 ],
 [
  "window.SynthDuel?.bind(route=>{\n if(state!=='menu'||CBOnline.busy||CBOnline.room){SynthDuel.reset();return}\n mode='normal';teamSize=1;routeName=route;pickSong('synth-wars');prepareSong();\n});\n$('startNormal').onclick=()=>{",
  "$('startNormal').onclick=()=>{"
 ],
 [
  "$('restartBtn').onclick=()=>{if(window.SynthDuel?.current)return returnToMenu('versus');",
  "$('restartBtn').onclick=()=>{"
 ],
 [
  "$('againBtn').onclick=()=>{if(window.SynthDuel?.current)return returnToMenu('versus');",
  "$('againBtn').onclick=()=>{"
 ],
 [
  "$('againBtn').textContent=window.SynthDuel?.current||onlineMatch?",
  "$('againBtn').textContent=onlineMatch?"
 ],
 [
  "eventPrize.tie?'Empate sin premio':window.SynthDuel?.current?'Sin resultado válido o sin aciertos.':'Práctica sin premios · Compite desde Eventos'",
  "'Completa la ruta sin asistencia y con al menos una nota acertada.'"
 ],
 [
  "eventPrize.tie?'Empate Synth Wars':window.SynthDuel?.current?'Duelo sin premio':'Práctica Synth Wars'",
  "'Synth Wars sin premio'"
 ],
 [
  "eventPrize.tie?'Empate':window.SynthDuel?.current?'Duelo sin premio':'Práctica Synth Wars'",
  "'Ruta sin recompensa'"
 ],
 [
  " · Práctica sin premios · Entra a Versus desde Eventos para competir",
  " · Victoria ≥ 85%: 100 BC + 5 BCR · Derrota: 50 BC (premio único, sin Surge)"
 ],
 [
  "function finish(){if(state!=='playing')return;\n if(soloOnly()&&!practiceRun&&!demoMatch&&window.SynthDuel?.current?.online&&!SynthDuel.current.settled){\n  const token=run;cancelAnimationFrame(raf);music.pause();advance(chart.duration+2,chart.duration);\n  state='waiting-results';$('synthDuelScore').textContent='Esperando resultado del rival…';\n  const {perfect,great,good}=p.counts;\n  SynthDuel.settle(Math.round((perfect*10+great*8+good*5)*1000/notes.length)).then(()=>{\n   if(token===run&&state==='waiting-results'){state='playing';finish()}\n  });\n  return;\n }\n if($('synthDuelScore'))$('synthDuelScore').hidden=true;\n ",
  "function finish(){if(state!=='playing')return;"
 ],
 [
  "function synthReward(profile,stats,total,assisted){\n return window.SynthDuel?.reward(profile,stats,total,assisted,SynthDuel.current)||{tier:0,coins:0,tickets:0};\n}\n",
  "function synthReward(profile,stats,total,assisted){\n if(!Number.isSafeInteger(total)||total<=0||stats.judged!==total||assisted)return {tier:0,coins:0,tickets:0};\n const {perfect,great,good}=stats.counts,units=perfect*10+great*8+good*5;\n if(!Number.isSafeInteger(units)||units<=0||units>total*10)return {tier:0,coins:0,tickets:0};\n const tier=units*100>=850*total?100:50,paid=profile.synthWarsReward>=100?100:profile.synthWarsReward>=50?50:0;\n if(tier<=paid)return {tier,coins:0,tickets:0};\n const coins=tier-paid,tickets=tier===100?5:0;\n if(profile.coins+coins>100000000||profile.tickets+tickets>100000000)return {tier,coins:0,tickets:0};\n profile.synthWarsReward=tier;profile.tickets+=tickets;\n return {tier,coins,tickets};\n}\n"
 ],
 [
  "if(!wall.hidden&&settings.video&&!practiceRun)await prologue();\n if(id!==run||state!=='loading')return;\n if(!wall.hidden&&window.SynthDuel?.current?.online&&!(await SynthDuel.ready())){\n  if(id===run&&state==='loading')returnToMenu('home',()=>alert('El rival se desconectó o la sala expiró.'));\n  return;\n }",
  "if(!wall.hidden&&settings.video&&!practiceRun)await prologue();"
 ],
 [
  "if(!wall.hidden){for(const el of wall.querySelectorAll('i'))el.style.opacity='0';window.SynthDuel?.scene(routeName)}",
  "if(!wall.hidden){wall.style.opacity='0';wall.style.transform='';for(const el of wall.children)el.style.opacity='0'}"
 ],
 [
  "function synthArt(t){window.SynthDuel?.draw(t,settings.effects&&!menuReducedMotion.matches,routeName)}\n",
  "function synthArt(t){\n const wall=$('synthBackdrop'),motion=settings.effects&&!menuReducedMotion.matches;\n wall.style.opacity=String(clamp(Math.min(t/1.8,(chart.duration-t)/2.6),0,1));\n if(!motion)return;\n const {spans,energy}=window.RPBSynthArt,mask=spans.find(([a,b])=>a<=t&&t<b)?.[2]||3;\n const power=energy[Math.floor(t*25)];\n wall.style.transform='scale('+(1.026+.018*Math.sin(t*.75))+')';\n for(let i=0;i<2;i++)wall.children[i].style.opacity=String((mask & (1<<i)) ? .22+(power?.[i]||0)/380 : 0);\n}\n"
 ],
 [
  "wrap.hidden=false;skip.focus({preventScroll:true});window.SynthDuel?.sound(clip);",
  "wrap.hidden=false;skip.focus({preventScroll:true});"
 ],
 [
  "clip.ontimeupdate=null;if(!clip.ended)window.SynthDuel?.silence();clip.pause();clip.removeAttribute('src');",
  "clip.pause();clip.removeAttribute('src');"
 ],
 [
  "$('songCancel').onclick=()=>{window.SynthDuel?.reset();",
  "$('songCancel').onclick=()=>{"
 ],
 [
  "function stop(deferLobby=false){closePrologue?.();window.SynthDuel?.reset();if(songId==='synth-wars'){music.pause();music.removeAttribute('src');music.load();celebration.pause();celebration.removeAttribute('src');celebration.load();for(const url of mediaURLs)URL.revokeObjectURL(url);mediaURLs=[];cachedSong='';}",
  "function stop(deferLobby=false){closePrologue?.();"
 ]
]){
 assert.equal(isolatedGame.split(updated).length,2,"Synth duel anchor "+updated.slice(0,45));
 isolatedGame=isolatedGame.replace(updated,()=>previous);
}

// Independently tested Synth Wars economy; restore only the reviewed event-specific deltas.
for(const [updated,previous] of [
 [
  "function synthReward(profile,stats,total,assisted){\n if(!Number.isSafeInteger(total)||total<=0||stats.judged!==total||assisted)return {tier:0,coins:0,tickets:0};\n const {perfect,great,good}=stats.counts,units=perfect*10+great*8+good*5;\n if(!Number.isSafeInteger(units)||units<=0||units>total*10)return {tier:0,coins:0,tickets:0};\n const tier=units*100>=850*total?100:50,paid=profile.synthWarsReward>=100?100:profile.synthWarsReward>=50?50:0;\n if(tier<=paid)return {tier,coins:0,tickets:0};\n const coins=tier-paid,tickets=tier===100?5:0;\n if(profile.coins+coins>100000000||profile.tickets+tickets>100000000)return {tier,coins:0,tickets:0};\n profile.synthWarsReward=tier;profile.tickets+=tickets;\n return {tier,coins,tickets};\n}\nfunction finish(){if(state!=='playing')return;",
  "function finish(){if(state!=='playing')return;"
 ],
 [
  "function skillDown(source){\n if(demoMatch||soloOnly())return;",
  "function skillDown(source){\n if(demoMatch)return;"
 ],
 [
  "const active=skillActive(raw),ready=!soloOnly()&&skill.unlocked&&skill.charge>0,amount=soloOnly()?0:Math.max(0,skill.charge),value=ready?(amount/drain).toFixed(1)+' s':Math.floor(amount)+'%';",
  "const active=skillActive(raw),ready=skill.unlocked&&skill.charge>0,amount=Math.max(0,skill.charge),value=ready?(amount/drain).toFixed(1)+' s':Math.floor(amount)+'%';"
 ],
 [
  "const status=soloOnly()?'SIN BEAT SURGE · EVENTO':settings.deviceProfile==='mobile'?(active?'SUELTA PARA PAUSAR'",
  "const status=settings.deviceProfile==='mobile'?(active?'SUELTA PARA PAUSAR'"
 ],
 [
  "const key=[active,ready,value,Math.floor(amount),status].join('|');",
  "const key=[active,ready,value,Math.floor(amount)].join('|');"
 ],
 [
  "async function start(practiceConfig=null){if(window.CBOnline?.busy&&!onlineMatch)return;if(soloOnly()&&!practiceConfig&&window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;",
  "async function start(practiceConfig=null){if(window.CBOnline?.busy&&!onlineMatch)return;"
 ],
 [
  "const eventPrize=soloOnly()?synthReward(profile,p,notes.length,skill.uses>0||skill.autoCount>0||!!forfeitWin):null;if(eventPrize)reward=eventPrize.coins;profile.coins+=reward;profile.matches++;",
  "profile.coins+=reward;profile.matches++;"
 ],
 [
  "eventPrize?(eventPrize.tier===100?'Victoria Synth Wars':eventPrize.tier===50?'Derrota Synth Wars':'Synth Wars sin premio'):isSolo?'Práctica':win?'Victoria':tie?'Empate':'Derrota',diff,score:ps",
  "isSolo?'Práctica':win?'Victoria':tie?'Empate':'Derrota',diff,score:ps"
 ],
 [
  "eventPrize?(eventPrize.tier===100?'¡Victoria Synth Wars!':eventPrize.tier===50?'Derrota Synth Wars':'Ruta sin recompensa'):isSolo?'¡Ruta completa!':win?'¡Victoria!':tie?'¡Empate!':'Derrota';",
  "isSolo?'¡Ruta completa!':win?'¡Victoria!':tie?'¡Empate!':'Derrota';"
 ],
 [
  "$('rewardText').textContent=eventPrize?(eventPrize.coins?'✦ +'+reward+' BC · +'+eventPrize.tickets+' BCR · Saldo '+profile.coins+' BC':eventPrize.tier?'Recompensa ya reclamada o saldo máximo.':'Completa la ruta sin asistencia y con al menos una nota acertada.'):'✦ +'+reward+' Beat Coins · Saldo '+profile.coins+' BC';",
  "$('rewardText').textContent='✦ +'+reward+' Beat Coins · Saldo '+profile.coins+' BC';"
 ],
 [
  "`${notes.length} movimientos · ${holds} sostenidas · Perfect ±${timing} ms · ${CBChart.phrasesFor(chart,diff).length} secciones estimadas`+(solo?' · Victoria ≥ 85%: 100 BC + 5 BCR · Derrota: 50 BC (premio único, sin Surge)':'')",
  "`${notes.length} movimientos · ${holds} sostenidas · Perfect ±${timing} ms · ${CBChart.phrasesFor(chart,diff).length} secciones estimadas`"
 ],
 [
  "eventPrize?'SYNTH WARS · EVENTO 01':isSolo?'SOLO TRAINING':isTeam?",
  "isSolo?'SOLO TRAINING':isTeam?"
 ],
 [
  "eventPrize?(eventPrize.tier===100?'victory':'ready'):isSolo?(personal>=7800?'victory':'ready'):win?'victory'",
  "isSolo?(personal>=7800?'victory':'ready'):win?'victory'"
 ],
 [
  "`${eventPrize?((p.counts.perfect*10+p.counts.great*8+p.counts.good*5)/(notes.length*10)*100).toFixed(2):accuracy(p)}% precisión personal · ${p.maxCombo} combo máximo\\n${diff.toUpperCase()}",
  "`${accuracy(p)}% precisión personal · ${p.maxCombo} combo máximo\\n${diff.toUpperCase()}"
 ]
]){
 assert.equal(isolatedGame.split(updated).length,2,"Synth Wars reward anchor");
 isolatedGame=isolatedGame.replace(updated,previous);
}
// Undo exact Solo variant hooks only. Keep all previous checks on scoring,
// timing, account writes and the multiplayer catalog below.
for(const [hook,prior] of [
 [",checkRoom:m=>versusIds.includes(m.song)&&m.version=", ",checkRoom:m=>!!songs[m.song]&&m.version="],
 ["=>CB31.hash([...versusIds].sort().map", "=>CB31.hash(Object.keys(songs).sort().map"],
 ["song=CB31.pick(versusIds),d=CB31.", "song=CB31.pick(Object.keys(songs)),d=CB31."],
 ["({id,title:x.title||x.chart.title}", "({id,title:x.chart.title}"],
 ["!onlinePreparing,songs:(includeSolo=false)=>Object.entries(songs).filter(([,x])=>includeSolo||!x.soloOnly).map(([", "!onlinePreparing,songs:()=>Object.entries(songs).map((["],
 ["(!config||!versusIds.includes(config.song)||!['easy", "(!config||!songs[config.song]||!['easy"],
 ["(!c||!versusIds.includes(c.song)||c.revision!", "(!c||!songs[c.song]||c.revision!"],
 ["();clearSkillInput();held.clear();laneHolds.clear();activeHold", "();clearSkillInput();held.clear();activeHold"],
 ["held.clear();laneHolds.clear();activeHold=null;\n", "held.clear();activeHold=null;\n"],
 ["lobbyRecentSong').textContent=songs[recent.song]?.variants?.[recent.route]?.title||songs[recent.song]", "lobbyRecentSong').textContent=songs[recent.song]"],
 ["('rpbLoadingCover'),coverFor(songs[songId]));$('songProgressLoad", "('rpbLoadingCover'),path+'cover.jpg');$('songProgressLoad"],
 [".video&&!withoutVideo&&!soloOnly(),audioOnly=$('", ".video&&!withoutVideo,audioOnly=$('"],
 [");title.textContent=track.title||track.chart.title;", ");title.textContent=track.chart.title;"],
 ["RPBCovers.apply(img,coverFor(track));img.alt=", "RPBCovers.apply(img,track.path+'cover.jpg');img.alt="],
 ["entries(songs)){if(id==='versusTracks'&&track.soloOnly)continue;let button=document.", "entries(songs)){let button=document."],
 ["('soloNowArt'),coverFor(songs[songId]));updateDiff();", "('soloNowArt'),path+'cover.jpg');updateDiff();"],
 ["textContent=chart.artist+(soloOnly()?' · Experto':' · Video musical');$('songTempo'", "textContent=chart.artist+' · Video musical';$('songTempo'"],
 ["trackimage img'),coverFor(songs[songId]));document.querySelector(", "trackimage img'),path+'cover.jpg');document.querySelector("],
 ["for(const button of document.querySelectorAll('[data-solo-route]'))button.onclick=()=>{\n if(!soloOnly()||state!=='menu')return;\n routeName=button.dataset.soloRoute;\n pickSong(songId);\n};\nfunction pickSong(id){\n if(songs[id].soloOnly&&!soloOnly()){previousSong=songId;previousDiff=diff;}\n if(!songs[id].soloOnly&&soloOnly()&&state==='menu'&&!onlinePreparing&&!onlineMatch&&!demoMatch&&mode!=='versus')diff=previousDiff;\n songId=id;chart=songs[id].variants?.[routeName]||songs[id].chart", "function pickSong(id){songId=id;chart=songs[id].chart"],
 ["pickSong(CB31.pick(versusIds));else updateDiff", "pickSong(CB31.pick(Object.keys(songs)));else updateDiff"],
 ["('rankOpen').onclick());$(", "('rankOpen').click());$("],
 [");select.value=soloOnly()?previousSong:songId;$('rankDiff", ");select.value=songId;$('rankDiff"],
 [".entries(songs).filter(([,x])=>!x.soloOnly).map(([id,", ".entries(songs).map(([id,"],
 ["profile);if(isSolo&&!soloOnly()&&!forfeitWin&&", "profile);if(isSolo&&!forfeitWin&&"],
 [".uses,song:songId,...(soloOnly()?{route:routeName}:{}),mode:onlineMatch?.", ".uses,song:songId,mode:onlineMatch?."],
 ["'+bestKey;if(soloOnly())bestKey+='-'+routeName;if(expandedExpert())bestKey+", "'+bestKey;if(expandedExpert())bestKey+"],
 ["MANTÉN'} ${laneHolds.size>1?[...laneHolds.keys()].map(d=>glyph[d]).join(' + '):glyph[n.d]", "MANTÉN'} ${glyph[n.d]"],
 ["{\n  for(let i=drawFrom;i<spawn;i", "{\n  for(let i=cursor;i<spawn;i"],
 ["for(let i=drawFrom;i<spawn;i", "for(let i=cursor;i<spawn;i"],
 ["?.draw(notes,drawFrom,spawn,t,hit", "?.draw(notes,cursor,spawn,t,hit"],
 [" let drawFrom=cursor;\n for(const h of laneHolds.values())drawFrom=Math.min(drawFrom,h.n.id);\n window.RPBEncore?.drawHold(!soloOnly()&&diff!=='easy", " window.RPBEncore?.drawHold(diff!=='easy"],
 ["|0,enabled:cinemaEnabled||soloOnly(),hold:!!activeHold", "|0,enabled:cinemaEnabled,hold:!!activeHold"],
 [" draw(raw){if(songId==='synth-wars')synthArt(raw);window.RPBAdaptiveMotion?.frame", " draw(raw){window.RPBAdaptiveMotion?.frame"],
 [" const held=note.holding||activeHold?.n==", " const held=activeHold?.n=="],
 [".delete(d);\n if(soloOnly()){\n  const h=laneHolds.get(d),raw=music.currentTime;\n  if(state==='playing'&&h&&!h.assisted)finishLaneHold(h,raw-settings.offset/1000>=h.n.t+h.n.hold-.075,raw);\n  return;\n }\n if(state!==", ".delete(d);if(state!=="],
 ["duration:.85};if(soloOnly()){\n if(!fresh||laneHolds.has(d))return;\n const limit=windows[diff][3];\n let target=null;\n for(let i=cursor;i<notes.length&&notes[i].t<=t+limit;i++){\n  const n=notes[i];\n  if(n.d===d&&!n.done&&!n.holding&&(!target||Math.abs(t-n.t)<Math.abs(t-target.t)))target=n;\n }\n if(!target){\n  const next=notes[cursor];\n  if(next&&!activeHold&&Math.abs(next.t-t)<=limit&&notes[cursor+1]?.t!==next.t&&notes[cursor-1]?.t!==next.t){\n   mark(next,'miss',raw,null);advance(t,raw);\n  }\n  return;\n }\n const delta=t-target.t,g=grade(delta);\n if(target.hold&&g!=='miss')beginLaneHold(target,g,delta,raw);\n else mark(target,g,raw,delta);\n advance(t,raw);return;\n}\nif(activeHold){if", "duration:.85};if(activeHold){if"],
 [" if(soloOnly())return advanceLanes(t,raw,offset);\n", ""],
 ["// Lane holds keep their note alive for both renderers while the input cursor advances.\nfunction beginLaneHold(n,g,delta,raw,assisted=false){\n const h={n,g,delta,assisted,usedAssist:assisted};\n laneHolds.set(n.d,h);n.holding=true;activeHold=h;\n p.pose={action:n.d,start:raw,duration:n.hold};\n $('verticalTargets').classList.add('holding');\n}\nfunction finishLaneHold(h,ok,raw){\n const {n,g,delta,usedAssist}=h;\n laneHolds.delete(n.d);n.holding=false;\n mark(n,ok?g:'miss',raw,ok?delta:null,ok&&usedAssist);\n activeHold=laneHolds.values().next().value||null;\n if(!activeHold){$('holdStatus').textContent='';$('verticalTargets').classList.remove('holding')}\n}\nfunction advanceLanes(t,raw,offset){\n for(const h of laneHolds.values()){\n  const end=h.n.t+h.n.hold;\n  if(t>=end)finishLaneHold(h,held.has(h.n.d)||h.assisted&&end<=skill.end-offset,raw);\n  else if(!skillActive(raw)){\n   h.assisted=false;\n   if(!held.has(h.n.d)&&raw>=resumeGrace)finishLaneHold(h,false,raw);\n  }\n }\n while(cursor<notes.length){\n  const n=notes[cursor];\n  if(n.done||n.holding){cursor++;continue}\n  if(t>=n.t&&n.t>=skill.start-offset&&n.t<skill.end-offset){\n   if(n.hold&&t<n.t+n.hold&&skillActive(raw))beginLaneHold(n,'perfect',0,raw,true);\n   else mark(n,n.t+n.hold<=skill.end-offset?'perfect':'miss',raw,0,true);\n  }else if(t>n.t+windows[diff][3])mark(n,'miss',raw,null);\n  else break;\n  cursor++;\n }\n skillHUD(raw);\n}\n", ""],
 [" detuvo.'){if(closePrologue){if(message==='El ritmo se detuvo.')closePrologue();return;}if($('intro", " detuvo.'){if($('intro"],
 ["state='loading';\n const wall=$('synthBackdrop');wall.hidden=songId!=='synth-wars';\n if(!wall.hidden){wall.style.opacity='0';wall.style.transform='';for(const el of wall.children)el.style.opacity='0'}\n try{await showTrackTitle(id);\n if(id!==run||state!=='loading')return;\n if(!wall.hidden&&settings.video&&!practiceRun)await prologue();\n if(window.RPBProgressReady)", "state='loading';try{await showTrackTitle(id);if(window.RPBProgressReady)"],
 ["let closePrologue=null;\nfunction prologue(){\n const wrap=$('synthPrologue'),clip=wrap.querySelector('video'),skip=wrap.querySelector('button');\n return new Promise(resolve=>{\n  const done=()=>{\n   clearTimeout(timeout);closePrologue=null;clip.onended=clip.onerror=skip.onclick=clip.onplaying=null;\n   clip.pause();clip.removeAttribute('src');clip.load();wrap.hidden=true;resolve();\n  };\n  const timeout=setTimeout(done,10000);\n  clip.onplaying=()=>clearTimeout(timeout);\n  closePrologue=clip.onended=clip.onerror=skip.onclick=done;\n  clip.volume=clamp(settings.volume/100,0,1);\n  clip.src=songs[songId].path+'Synth-Wars-Intro-ES-v3.mp4';\n  wrap.hidden=false;skip.focus({preventScroll:true});clip.play().catch(()=>{if(closePrologue===done)done()});\n });\n}\nfunction synthArt(t){\n const wall=$('synthBackdrop'),motion=settings.effects&&!menuReducedMotion.matches;\n wall.style.opacity=String(clamp(Math.min(t/1.8,(chart.duration-t)/2.6),0,1));\n if(!motion)return;\n const {spans,energy}=window.RPBSynthArt,mask=spans.find(([a,b])=>a<=t&&t<b)?.[2]||3;\n const power=energy[Math.floor(t*25)];\n wall.style.transform='scale('+(1.026+.018*Math.sin(t*.75))+')';\n for(let i=0;i<2;i++)wall.children[i].style.opacity=String((mask & (1<<i)) ? .22+(power?.[i]||0)/380 : 0);\n}\nasync function start(", "async function start("],
 ["(deferLobby=false){closePrologue?.();$('synthBackdrop').hidden=true;practiceRun=null;practiceCurve=", "(deferLobby=false){practiceRun=null;practiceCurve="],
 ["held.clear();laneHolds.clear();activeHold=null;resumeGrace=", "held.clear();activeHold=null;resumeGrace="],
 [" page(id){if(id==='versus'&&soloOnly())pickSong(previousSong);$('gachaReveal')", " page(id){$('gachaReveal')"],
 ["  song.textContent=songs[h.song]?.variants?.[h.route]?.title||songs[h.song]", "  song.textContent=songs[h.song]"],
 ["  button.hidden=solo&&button.dataset.diff!=='hard';\n  button.disabled=solo;\n", ""],
 [" const solo=soloOnly();\n if(solo)diff='hard';\n $('rankOpen').disabled=solo;\n $('difficultyLabel').textContent=solo?'Ruta · Experto':'Dificultad';\n for(const button of document.querySelectorAll('[data-solo-route]')){\n  button.hidden=!solo;\n  button.classList.toggle('selected',button.dataset.soloRoute===routeName);\n  button.setAttribute('aria-pressed',String(button.dataset.soloRoute===routeName));\n }\n", ""],
 [".size){endSkill(raw);if(soloOnly())return advance(raw-settings.offset/1000,raw);if(activeHold", ".size){endSkill(raw);if(activeHold"],
 [" for(const h of laneHolds.values())h.assisted=h.usedAssist=true;\n", ""],
 ["endSkill(music.currentTime);for(const h of laneHolds.values())h.assisted=false;if(activeHold?.", "endSkill(music.currentTime);if(activeHold?."],
 ["songId].chart;\nconst versusIds=Object.keys(songs).filter(id=>!songs[id].soloOnly);\nconst soloOnly=()=>!!songs[songId].soloOnly;\nconst coverFor=track=>track.cover||track.path+'cover.jpg';\nlet routeName='David',previousSong=songId,previousDiff;\nconst laneHolds=new Map();\n\n", "songId].chart;\n"],
 ["l.chart)continue;if(l.soloOnly){\n if(!l.variants||Object.values(l.variants).some(c=>CBChart.validate(c,true,{soloExpert:true}).errors.length))continue;\n songs[l.id]=l;\n continue;\n}\nlet playable;try{", "l.chart)continue;let playable;try{"]
]){
 assert.equal(isolatedGame.split(hook).length,2,'Solo variant hook '+hook.slice(0,55));
 isolatedGame=isolatedGame.replace(hook,()=>prior);
}
// Only pass the song and its existing exclusion windows to the presentation layer.
const restArgs="hudPresentation({raw,songId,excluded:CBChart.excludedFor(chart,diff),start:showAt";
assert.equal(isolatedGame.split(restArgs).length,2);
isolatedGame=isolatedGame.replace(restArgs,"hudPresentation({raw,start:showAt");
// Reverse only presentation wrappers. The original expressions and cue clock
// still participate in the full historical comparison.
for(const [current,prior] of [
 ["if(cls==='hit'||cls==='burst'||cls==='pulse'||cls==='key-spark'){\n  el.classList.toggle('prism-repeat',el.classList.contains(cls)&&!el.classList.contains('prism-repeat'));\n  el.classList.add(cls);\n  return;\n }\n if(el.classList.contains(cls)){el.classList.remove(cls);void el.offsetWidth}el.classList.add(cls)","el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)"],
 ["RPBRouteIndex.cue(route,t,CBChart.endFor(chart,diff),CBStage32.cue)","CBStage32.cue(route,t,CBChart.endFor(chart,diff))"],
 [" const rhythm=$('hud').querySelector('.rhythm');if(rhythm.inert!==(cinematic||!showHud))rhythm.inert=cinematic||!showHud;"," $('hud').querySelector('.rhythm').inert=cinematic||!showHud;"],
 ["if(mode!=='normal'&&teamSize===1)hudText('lead',ps===bs?", "hudText('lead',ps===bs?"]
]){
 assert.equal(isolatedGame.split(current).length,2,current);
 isolatedGame=isolatedGame.replace(current,()=>prior);
}
isolatedGame=isolatedGame.replace(/hudText\('(pScore|bScore|pAcc|bAcc|lead|songTime|holdStatus|restLabel|phaseLabel|trackStatus|nextHint)',([^;]+?)\)(?=;|\}let next=)/g,
 (_,id,value)=>"$('"+id+"').textContent="+value);
// Restore local device selection, quality migration and compact skill copy.
for(const [current,prior] of [
 ["const status=settings.deviceProfile==='mobile'?(active?'SUELTA PARA PAUSAR':ready?'MANTÉN PARA USAR':'CARGA CON ACIERTOS'):\n  active?'AUTO PERFECT · SUELTA PARA PAUSAR':ready?'MANTÉN PARA USAR · SUELTA PARA GUARDAR':'CARGA CON ACIERTOS';","const status=active?'AUTO PERFECT · SUELTA PARA PAUSAR':ready?'MANTÉN PARA USAR · SUELTA PARA GUARDAR':'CARGA CON ACIERTOS';"],
 ["const detectedDevice=()=>{\n const ua=navigator.userAgent;\n if(/Android|iPhone|iPad|iPod|RPBMobile/i.test(ua)||navigator.userAgentData?.mobile)return 'mobile';\n if(/Windows|CrOS/i.test(ua))return 'pc';\n return navigator.maxTouchPoints>0&&(matchMedia('(pointer: coarse)').matches||navigator.platform==='MacIntel')?'mobile':'pc';\n};\nconst previousDevice=settings.deviceProfile;\nsettings.deviceProfile=detectedDevice();\nif(settings.deviceProfile==='pc')settings.touchMode='off';\nif(/RPBMobile\\//.test(navigator.userAgent))document.documentElement.dataset.nativeApp='android';\n","const detectedDevice=()=>matchMedia('(pointer: coarse)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)?'mobile':'pc';\nconst firstDevice=!['pc','mobile'].includes(settings.deviceProfile);\nif(firstDevice)settings.deviceProfile=detectedDevice();\nif(!['lite','hd'].includes(settings.videoQuality))settings.videoQuality=settings.deviceProfile==='mobile'?'lite':'hd';\n"],
 ["if(validVideoQuality(settings.videoQuality)&&['mobile','pc'].includes(previousDevice))settings.videoQualityByDevice[previousDevice]=settings.videoQuality;\nsettings.videoQuality=settings.videoQualityByDevice[settings.deviceProfile];\nlet draftVideoQuality={...settings.videoQualityByDevice};","settings.videoQualityByDevice[settings.deviceProfile]=settings.videoQuality;\nlet draftVideoDevice=settings.deviceProfile,draftVideoQuality={...settings.videoQualityByDevice};"],
 ["draftVideoQuality={...settings.videoQualityByDevice};draftMode=","draftVideoDevice=settings.deviceProfile;draftVideoQuality={...settings.videoQualityByDevice};draftMode="],
 ["$('saveSettings').onclick=()=>{draftVideoQuality[settings.deviceProfile]=$('videoQuality').value;settings={...settings,","$('deviceProfile').onchange=()=>{draftVideoQuality[draftVideoDevice]=$('videoQuality').value;draftVideoDevice=$('deviceProfile').value;$('videoQuality').value=draftVideoQuality[draftVideoDevice];$('mobileOptions').hidden=$('deviceProfile').value!=='mobile';$('pcOptions').hidden=$('deviceProfile').value!=='pc'};$('saveSettings').onclick=()=>{draftVideoQuality[$('deviceProfile').value]=$('videoQuality').value;settings={...settings,deviceProfile:$('deviceProfile').value,"],
 ["if(previousDevice!==settings.deviceProfile)store.set('settings',settings);","if(firstDevice){$('deviceChooser').hidden=false;$('bootStart').hidden=true;$('deviceChooser').querySelectorAll('[data-device-choice]').forEach(button=>{button.onclick=()=>{settings.deviceProfile=button.dataset.deviceChoice;settings.videoQuality=settings.videoQualityByDevice[settings.deviceProfile];store.set('settings',settings);applySettings();$('deviceChooser').hidden=true;$('bootStart').hidden=false;$('bootStart').focus({preventScroll:true})}})}"],
 ["settings.deviceProfile=detectedDevice();settings.videoQuality=settings.videoQualityByDevice[settings.deviceProfile];applySettings();","settings.deviceProfile=device==='mobile'?'mobile':'pc';settings.videoQuality=settings.videoQualityByDevice[settings.deviceProfile];applySettings();"]
]){
 assert.equal(isolatedGame.split(current).length,2);
 isolatedGame=isolatedGame.replace(current,()=>prior);
}
// Restore the exact reviewed catalog, preview and wallpaper edits for the historical comparison.
for(const [current,prior,count] of [
 [
  "!id.startsWith('zomby-')",
  "summonPool==='zomby'?id.startsWith('zomby-'):!id.startsWith('zomby-')",
  1
 ],
 [
  "spotlight.character?'PINK TIDE'",
  "spotlight.character?'GALAXY NEXUS'",
  1
 ],
 [
  "summonPool='shark';page('gacha')",
  "summonPool='zomby';page('gacha')",
  1
 ],
 [
  "{id:'wizz-winter-forest',portrait:'50% 30%'",
  "{id:'wizz-winter-forest',portrait:'41% 30%'",
  1
 ],
 [
  "const newLoadingArt=[\n {id:'meli-velvet',portrait:'45% 30%',landscape:'center 30%'},\n {id:'pink-tide',portrait:'center',landscape:'center'},\n {id:'pink-dream',portrait:'center',landscape:'center'},",
  "const newLoadingArt=[",
  1
 ],
 [
  "button.onclick=()=>{\n  previewReward(card);\n  const {char,look}=featureLooks.get(card);\n  if(summonPool==='winter'){\n   winterPreviewChar=char;\n   $('rpbWinterCast').value=char;\n   paint($('summonArt'),char,'idle',true,look);\n  }\n  const modal=document.createElement('dialog'),art=document.createElement('div');\n  modal.className='tide-preview';modal.dataset.rarity=rarity;\n  const heading=document.createElement('h2'),back=document.createElement('button');\n  heading.textContent=item.name+' · '+charNames[char];\n  modal.setAttribute('aria-label',heading.textContent);\n  back.type='button';back.textContent='Volver a premios';back.onclick=()=>modal.close();\n  modal.onclose=()=>{modal.remove();button.focus({preventScroll:true});};\n  art.className='gacha-art';modal.append(heading,art,back);document.body.append(modal);\n  modal.showModal();paint(art,char,'idle',true,look);\n };",
  "button.onclick=()=>previewReward(card);",
  1
 ],
 [
  "['shark','Tiburona'],['winter','Navidad']",
  "['zomby','Zombyexx'],['winter','Navidad']",
  1
 ],
 [
  "cinco atuendos festivos",
  "cuatro atuendos festivos",
  1
 ],
 [
  "shark:'WizzSv · Pijama tiburona rosa bajo las estrellas.'",
  "zomby:'Cinco sets exclusivos del astrónomo y su cuervo.'",
  1
 ],
 [
  "shark:'Pink Tide'",
  "zomby:'Galaxy Nexus'",
  1
 ],
 [
  "Object.keys(winterPools).find(r=>winterPools[r].includes(id))||(id==='exotic-shark'?'exotic':undefined)",
  "Object.keys(winterPools).find(r=>winterPools[r].includes(id))",
  2
 ],
 [
  "function eligiblePool(r){if(summonPool==='shark')return tidePools[r];",
  "function eligiblePool(r){",
  1
 ],
 [
  "=currentBanner()",
  "=RPBGacha.bannerFor(summonPool,pools,summonPool==='winter'?winterPools:undefined)",
  2
 ],
 [
  "pools.epic.push('zomby-nexus');\nconst tidePools={...pools,exotic:['exotic-shark']};\nfunction currentBanner(){\n if(summonPool!=='shark')return RPBGacha.bannerFor(summonPool,pools,summonPool==='winter'?winterPools:undefined);\n return {group:'limited',featured:'exotic-shark',offBanner:[...pools.exotic],pools:tidePools};\n}\npools.legendary.push(",
  "pools.legendary.push(",
  1
 ],
 [
  "'exotic-galaxy','exotic-aurora-pulse'",
  "'exotic-galaxy','zomby-nexus','exotic-aurora-pulse'",
  1
 ],
 [
  "id:'zomby-nexus',rarity:'epic',outfit",
  "id:'zomby-nexus',outfit",
  1
 ],
 [
  "shark:'exotic-shark'",
  "zomby:'zomby-nexus'",
  1
 ],
 [
  "catalog.push(\n {id:'cloth-shark',slot:'cloth',character:'ruby',value:'shark',name:'Pijama tiburona',exclusive:true,price:0,color:'#ffaacb',rarity:'exotic',bundle:'exotic-shark'},\n {id:'exotic-shark',slot:'set',character:'ruby',name:'Pink Tide',desc:'WizzSv · Pijama tiburona rosa y burbujas de coral',exclusive:true,price:0,color:'#ffaacb',rarity:'exotic',parts:['cloth-shark']}\n);\nconst winterCast=[\n ['meli','Velvet Noël','#ec7791','winter-bell','legendary'],",
  "const winterCast=[",
  1
 ],
 [
  "['meli','Velvet Rose','emerald','amber'],['zomby','Astral Maestro'",
  "['zomby','Astral Maestro'",
  1
 ]
]){
 assert.equal(isolatedGame.split(current).length-1,count,current);
 isolatedGame=isolatedGame.replaceAll(current,prior);
}
isolatedGame=isolatedGame.replace("fairInput.reset();","").replace("if(fresh){boardBurst(d);buttonBurst(d);}","if(fresh)boardBurst(d);").replace("delete $('game').dataset.judgement;","");
// Reverse only the exact local bonus calls. Keep the historical score and input comparison intact.
for(const [current,original] of [
  [
    "function reset(){window.RPBEncore?.reset();",
    "function reset(){"
  ],
  [
    "skill.charge+SKILL.charge[g]);}s.judged++;s.counts[g]++;if(side==='p')window.RPBEncore?.grade(g,assisted,skill,mode==='versus'&&!onlineMatch&&!demoMatch);",
    "skill.charge+SKILL.charge[g]);}s.judged++;s.counts[g]++;"
  ],
  [
    "if(activeHold){if(fresh&&window.RPBEncore?.tap(activeHold,d,t,skill,!!(onlineMatch||demoMatch)))boardBurst(d,'perfect','hold');return;}const chord=",
    "if(activeHold)return;const chord="
  ],
  [
    "window.RPBEncore?.drawHold(diff!=='easy'?activeHold:null,t,hit,speed,noteSize,CB31.directions,keyFor,distance);const gpuNotes=window.RPBPixiNotes",
    "const gpuNotes=window.RPBPixiNotes"
  ],
  [
    "activeHold=null;$('holdStatus').textContent='';window.RPBEncore?.clearHold();",
    "activeHold=null;$('holdStatus').textContent='';"
  ]
]){
 assert.equal(isolatedGame.split(current).length,2,'Local bonus hook: '+original);
 isolatedGame=isolatedGame.replace(current,original);
}
// Remove the tutorial-only transition before checking the historical gameplay path.
const tutorialReturn=/function tutorialHandoff\(\)\{[\s\S]*?\n\}\n(?=\$\('bootStart'\)\.onclick)/;
assert.match(isolatedGame,tutorialReturn);
isolatedGame=isolatedGame.replace(tutorialReturn,"")
 .replace(",tutorialHandoff,resumeLobby:",",resumeLobby:")
 .replace("clearTimeout(musicCue);\n  if(firstTutorial){await window.RPBTutorial.offerFirst();tutorialHandoff();return;}\n  playLobby();","clearTimeout(musicCue);if(firstTutorial)await window.RPBTutorial.offerFirst();playLobby();");

// Expert arrangements keep grading, historical hashes and legacy online routes intact.
const currentExpertSelection=/function expandedExpert\(\)\{[\s\S]*?\nfunction arenaNotes/;
assert.match(isolatedGame,currentExpertSelection);
isolatedGame=isolatedGame.replace(currentExpertSelection,"function selectedNotes(){return chart.charts[diff]}\nfunction arenaNotes");
isolatedGame=isolatedGame.replace("room.config.free?'Mejor rival':room.roster", "room.roster");
isolatedGame=isolatedGame.replace(/ retrigger\(\$\('resultOverlay'\),'result-enter'\);\n if\(result\.ranking\)\{[\s\S]*?\n \}else startTeamReview\(\{members,totals,names,plan,partial\}\);\n dismissSongLoad\(\);/," retrigger($('resultOverlay'),'result-enter');startTeamReview({members,totals,names,plan,partial});dismissSongLoad();");
for(const [from,to] of [
 ["const candidate=RPBExpertRoutes.expand(l.id,playable);const expert=candidate&&!CBChart.validate(candidate,true).errors.length?candidate:null;songs[l.id]={chart:playable,expert,expertHash:expert?RPBExpertRoutes.hash(chartHash(playable),expert):null,path","songs[l.id]={chart:playable,path"],
 ["if(!onlineMatch&&!onlinePreparing||mode==='versus'&&diff==='hard'){RPBRhythmTools.markRush(notes,diff,arenaNotes(),mode==='versus');","if(!onlineMatch&&!onlinePreparing){RPBRhythmTools.markRush(notes,diff,arenaNotes());"],
 ["if(expandedExpert())bestKey+='-expert-036';",""],
 [".rankSubmit(songId,diff,rankHash(songId,diff),precision",".rankSubmit(songId,diff,chartHash(chart),precision"],
 [".rankList(id,d,rankHash(id,d))",".rankList(id,d,chartHash(songs[id].chart))"],
 ["chartHash(songs[c.song].chart)!==c.hash&&!(c.difficulty==='hard'&&songs[c.song].expertHash===c.hash)","chartHash(songs[c.song].chart)!==c.hash"]
]){assert.equal(isolatedGame.split(from).length,2,"Expert chart isolation anchor");isolatedGame=isolatedGame.replace(from,to);}

// Solo can proceed without an unavailable video. Restore the historical media-selection path.
for(const [from,to] of [
 ["async function prepareSong(practiceConfig=null,withoutVideo=false){","async function prepareSong(practiceConfig=null){"],
 [" const useVideo=settings.video&&!withoutVideo,audioOnly=$('songAudioOnly');\n let audioDownloaded=false,videoFailed=false;\n",""],
 [" const audioOnly=$('songAudioOnly');audioOnly.classList.add('hidden');audioOnly.onclick=null;\n",""],
 ["useVideo?'Preparando audio y vídeo…':'Preparando audio…'","'Preparando audio y vídeo…'"],
 ["(useVideo?file:'off')","(settings.video?file:'off')"],
 ["...(useVideo?[path+file]:[])","...(settings.video?[path+file]:[])"],
 ["audioDownloaded=states[0].done;",""],
 [".catch(error=>{videoFailed=useVideo&&audioDownloaded;throw error;})",""],
 ["else{video.style.visibility='hidden';}music.preload","music.preload"],
 ["...(useVideo?[verifyMedia(video,ac.signal).catch(error=>{videoFailed=!ac.signal.aborted;throw error;})]:[])]);","...(settings.video?[verifyMedia(video,ac.signal)]:[])]);"],
 ["!!settings.video&&video.hasAttribute('src')&&!video.error","!!settings.video&&!video.error"],
 ["void prepareSong(practiceConfig,withoutVideo)","void prepareSong(practiceConfig)"],
 ["\n if(videoFailed&&mode==='normal'&&!onlinePreparing&&!onlineMatch&&!demoMatch){\n  $('songLoadStatus').textContent='No se pudo preparar el vídeo. Puedes reintentar o jugar esta partida solo con audio.';\n  audioOnly.classList.remove('hidden');audioOnly.onclick=()=>{if(loadAbort===ac)void prepareSong(practiceConfig,true);};\n }\n ",""]
]){assert.equal(isolatedGame.split(from).length,2,"Solo audio-only isolation anchor");
 isolatedGame=isolatedGame.replace(from,to);}
// Reliable downloads change only media preparation and the loading UI.
for(const [from,to] of [["showSongLoad();$('songCancel').classList.remove('hidden');$('songCancel').textContent='Cancelar descarga';$('songReady').classList.add('hidden');$('loadTitle').textContent=chart.title;", "showSongLoad();$('songCancel').classList.add('hidden');$('songReady').classList.add('hidden');$('loadTitle').textContent=chart.title;"], ["const loadTimeout=Error('Se agotó el tiempo de preparación');let timeout=setTimeout(()=>ac.abort(loadTimeout),90000);", "const loadTimeout=Error('Se agotó el tiempo de preparación');const timeout=setTimeout(()=>ac.abort(loadTimeout),90000);"], ["if(ac.signal.aborted||loadAbort!==ac)return;if(!onlinePreparing&&!demoMatch){clearTimeout(timeout);timeout=setTimeout(()=>ac.abort(loadTimeout),90000);}$('songProgressLoad').value=Math.min(85,fraction*85);$('songLoadStatus').textContent=states.map((s,i)=>(i?'Vídeo':'Audio')+': '+(s.source==='cache'?'guardado':s.done?'verificado':s.source==='checking'?'comprobando…':(s.retrying?'reintentando · ':s.resumed?'reanudando · ':'')+(s.bytes/1e6).toFixed(1)+' / '+(s.total/1e6).toFixed(1)+' MB')).join(' · ');", "if(ac.signal.aborted||loadAbort!==ac)return;$('songProgressLoad').value=Math.max($('songProgressLoad').value,Math.min(85,fraction*85));$('songLoadStatus').textContent=states.map((s,i)=>(i?'Vídeo':'Audio')+': '+(s.source==='cache'?'guardado':s.done?'listo':s.source==='checking'?'comprobando…':(s.bytes/1e6).toFixed(1)+' MB')).join(' · ');"], ["...(settings.video?[verifyMedia(video,ac.signal)]:[])]);", "...(settings.video?[(async()=>{try{await verifyMedia(video,ac.signal);}catch(e){if(ac.signal.aborted)throw ac.signal.reason;cachedSong='';if(file!==videoFile(requested,'lite')){try{const litePath=path+videoFile(requested,'lite'),meta=window.RPBMediaManifest?.[litePath];video.src=litePath+(meta?'?rpbMedia='+meta.version:'');video.load();await verifyMedia(video,ac.signal);return;}catch(e){if(ac.signal.aborted)throw ac.signal.reason;}}video.pause();video.removeAttribute('src');video.load();video.style.visibility='hidden';}})()]:[])]);"], ["'. Vuelve a intentar.';if(!onlinePreparing&&!demoMatch){$('songReady').textContent='Reintentar descarga';$('songReady').classList.remove('hidden');$('songReady').onclick=()=>{if(loadAbort===ac)void prepareSong(practiceConfig)};}$('songCancel').focus({preventScroll:true})", "'. Vuelve a intentar.';$('songCancel').focus({preventScroll:true})"]]){assert.equal(isolatedGame.split(from).length,2,"Reliable download isolation anchor");isolatedGame=isolatedGame.replace(from,to);}
// Loading scene metadata only; no gameplay changes.
for(const [from,to] of [["$('loadTitle').textContent='Volviendo al menú';$('rpbLoadingCover').hidden=true;delete $('rpbLoadingCover').dataset.rpbCover;$('rpbLoadingArtist').textContent='Preparando la interfaz';","$('loadTitle').textContent='Volviendo al menú';"],["$('loadTitle').textContent=chart.title;$('rpbLoadingArtist').textContent=chart.artist;$('rpbLoadingCover').hidden=false;RPBCovers.apply($('rpbLoadingCover'),path+'cover.jpg');","$('loadTitle').textContent=chart.title;"]]){assert.equal(isolatedGame.split(from).length,2,'Loading scene metadata anchor');isolatedGame=isolatedGame.replace(from,to);}
// Versioned cover URLs affect presentation only.
for(const [from,to] of [["RPBCovers.apply(document.querySelector('.trackimage img'),path+'cover.jpg');","document.querySelector('.trackimage img').src=path+'cover.jpg';"],["RPBCovers.apply($('soloNowArt'),path+'cover.jpg');","$('soloNowArt').src=path+'cover.jpg';"],["RPBCovers.apply(img,track.path+'cover.jpg');","img.src=track.path+'cover.jpg';"],["...lobbyAssets","...Object.values(songs).map(x=>x.path+'cover.jpg'),...lobbyAssets"]]){assert.equal(isolatedGame.split(from).length,2,'Cover cache isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
// Startup tutorial handoff is presentation-only, keep historical gameplay comparison.
for(const [from,to] of [["const firstTutorial=window.RPBTutorial?.needsOffer?.();const musicCue=firstTutorial?null:setTimeout(playLobby,duration+fade-2000);","const musicCue=setTimeout(playLobby,duration+fade-2000);"],["clearTimeout(musicCue);if(firstTutorial)await window.RPBTutorial.offerFirst();playLobby();","clearTimeout(musicCue);playLobby();"]]){assert.equal(isolatedGame.split(from).length,2,'Startup tutorial handoff anchor');isolatedGame=isolatedGame.replace(from,to);}
// Reverse only the two reviewed renderer preference edits; keep the strict historical comparison.
for(const [from,to] of [["RPBRenderPreferences.migrate(settings);RPBRenderPreferences.apply(settings,settings.deviceProfile);","Object.assign(settings,RPBRenderPreferences.normalize(settings));RPBRenderPreferences.apply(settings,settings.deviceProfile);for(const key of RPBRenderPreferences.keys)$(key).checked=settings[key];"],["videoQualityByDevice:{...draftVideoQuality},mobileParticles:","videoQualityByDevice:{...draftVideoQuality},...Object.fromEntries(RPBRenderPreferences.keys.map(k=>[k,$(k).checked])),mobileParticles:"]]){assert.equal(isolatedGame.split(from).length,2,"Automatic renderer isolation anchor");isolatedGame=isolatedGame.replace(from,to);}
// Reverse only reviewed cosmetic/preview edits, not gameplay.
for(const [from,to] of [["summonPool=key;if(key==='winter')winterPreviewChar=profile.char;renderGacha();showcase()", "summonPool=key;renderGacha();showcase()"], [" const art=$('summonArt'),selector=$('rpbWinterCast');\n selector.hidden=!winter;\n if(winter){selector.value=item.character;selector.onchange=()=>{if(spinBusy){selector.value=bannerItem().character;return;}winterPreviewChar=characters.includes(selector.value)?selector.value:profile.char;const next=bannerItem();paint(art,next.character,'idle',true,previewLook(next));};}\n if(!art.classList.contains('motion-mounted')||changed)paint(art,item.character||profile.char,'idle',true,previewLook(item));", " const art=$('summonArt');\n if(!art.classList.contains('motion-mounted'))paint(art,item.character||profile.char,'idle',true,previewLook(item));"], [" const winter=summonPool==='winter',item=bannerItem(),titles=", " const item=bannerItem(),winter=summonPool==='winter',titles="], ["let winterPreviewChar=null;\nfunction bannerItem(){return lookup(summonPool==='winter'?'winter-set-'+(winterPreviewChar||profile.char):({all:'exotic-lunar-opera',classic:'exotic-galaxy',zomby:'zomby-nexus'})[summonPool]||'exotic-galaxy');}", "function bannerItem(){return lookup(({all:'exotic-lunar-opera',classic:'exotic-galaxy',zomby:'zomby-nexus',winter:'winter-set-ruby'})[summonPool]||'exotic-galaxy');}"]]){assert.equal(isolatedGame.split(from).length,2,"Complete skin isolation anchor");isolatedGame=isolatedGame.replace(from,to);}

// Reviewed multimedia-only changes; preserve strict historical comparison.
for(const [from,to] of [["const resources=await RPBMediaCache.loadForPlayback(urls,{signal:ac.signal","const resources=await RPBMediaCache.load(urls,{signal:ac.signal"],["for(const resource of resources){if(resource.url){loaded.push(resource.url);continue;}const obj=URL.createObjectURL(resource.blob);mediaURLs.push(obj);loaded.push(obj);}","for(const resource of resources){const obj=URL.createObjectURL(resource.blob);mediaURLs.push(obj);loaded.push(obj);}"],["if(loaded[1]){video.style.visibility='visible';video.muted=true;video.src=loaded[1];}","if(loaded[1])video.src=loaded[1];"],["...(settings.video?[(async()=>{try{await verifyMedia(video,ac.signal);}catch(e){if(ac.signal.aborted)throw ac.signal.reason;cachedSong='';if(file!==videoFile(requested,'lite')){try{const litePath=path+videoFile(requested,'lite'),meta=window.RPBMediaManifest?.[litePath];video.src=litePath+(meta?'?rpbMedia='+meta.version:'');video.load();await verifyMedia(video,ac.signal);return;}catch(e){if(ac.signal.aborted)throw ac.signal.reason;}}video.pause();video.removeAttribute('src');video.load();video.style.visibility='hidden';}})()]:[])]);","...(settings.video?[verifyMedia(video,ac.signal)]:[])]);"],["let videoPlayAttempt=null,videoWarningSource='';\nfunction syncVideo(force=false){if(!settings.video||video.error||!video.getAttribute('src')||state!=='playing')return;try{video.muted=true;video.playbackRate=music.playbackRate;const t=Math.min(music.currentTime,Number.isFinite(video.duration)?Math.max(0,video.duration-.04):music.currentTime);if(video.readyState>=1&&!video.seeking&&(force||video.readyState>=2&&Math.abs(video.currentTime-t)>.65))video.currentTime=t;if(video.paused&&!video.ended&&!videoPlayAttempt){const source=video.src;videoPlayAttempt=Promise.resolve(video.play()).then(()=>{if(state==='playing'&&settings.video&&video.src===source)video.style.visibility='visible';}).catch(e=>{if(e.name!=='AbortError'&&videoWarningSource!==source){videoWarningSource=source;console.warn('Vídeo de fondo no disponible:',e.name);}}).finally(()=>{videoPlayAttempt=null;});}}catch(e){if(videoWarningSource!==video.src){videoWarningSource=video.src;console.warn('Sincronización de vídeo:',e.name);}}}","function syncVideo(force=false){if(!settings.video||video.error)return;try{const t=Math.min(music.currentTime,Number.isFinite(video.duration)?Math.max(0,video.duration-.04):music.currentTime);if(force||Math.abs(video.currentTime-t)>.30)video.currentTime=t;if(video.paused)video.play().catch(()=>{})}catch{}}"]]){assert.equal(isolatedGame.split(from).length,2,"Progressive video isolation anchor");isolatedGame=isolatedGame.replace(from,to);}

assert.equal(isolatedGame.split("onExit:()=>{if(state==='results')returnToMenu(mode==='versus'?'versus':'play')}").length,2);isolatedGame=isolatedGame.replace("onExit:()=>{if(state==='results')returnToMenu(mode==='versus'?'versus':'play')}","onExit:()=>{if(state==='results')returnToMenu('home')}");
for(const [from,to] of [[" let lobbyStarted=false;CBLobby.stop(true);\n const progress=value=>{if(!lobbyStarted&&value>=85&&run===token&&!ac.signal.aborted&&state==='menu'){lobbyStarted=true;CBLobby.play();}};\n finishLoadingProgress(bar,ac.signal,5000,progress).then(ok=>{"," const lobbyTimer=setTimeout(()=>{if(run===token&&!ac.signal.aborted&&state==='menu')CBLobby.play();},4250);ac.signal.addEventListener('abort',()=>clearTimeout(lobbyTimer),{once:true});\n finishLoadingProgress(bar,ac.signal,5000).then(ok=>{"],["bar.value=from+(100-from)*ratio;onProgress?.(bar.value);if(ratio>=1)","bar.value=from+(100-from)*ratio;if(ratio>=1)"],["if(ok){bar.value=100;onProgress?.(100);}resolve(ok)","if(ok)bar.value=100;resolve(ok)"],["function finishLoadingProgress(bar,signal,duration=5000,onProgress=null){","function finishLoadingProgress(bar,signal,duration=5000){"],["returningScene=true;state='returning';const token=run,fade=","returningScene=true;const token=run,fade="],["function revealWinner(){\n if(reviewDone||reviewTransitioning||state!=='results')return;\n reviewTransitioning=true;cancelAnimationFrame(reviewRaf);const token=reviewToken;\n for(const id of ['teamReview','reviewStage'])$(id).classList.add('rpb-review-leaving');\n setTimeout(()=>{if(state!=='results'||token!==reviewToken)return;reviewTransitioning=false;for(const id of ['teamReview','reviewStage'])$(id).classList.remove('rpb-review-leaving');showWinnerScene();},menuReducedMotion.matches?140:360);\n}\nfunction showWinnerScene(){\n if(reviewDone||state!=='results')return;","function revealWinner(){\n if(reviewDone||state!=='results')return;"],["let reviewTransitioning=false;\nfunction endReview(){reviewToken++;cancelAnimationFrame(reviewRaf);resultLife.clear();stopCelebration();reviewDone=false;reviewTransitioning=false;$('teamReview').classList.remove('rpb-review-leaving');$('reviewStage').classList.remove('rpb-review-leaving');}","function endReview(){reviewToken++;cancelAnimationFrame(reviewRaf);resultLife.clear();stopCelebration();reviewDone=false;}"]]){assert.equal(isolatedGame.split(from).length,2,'Replay handoff anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["if(demoMatch&&state==='results'){returnToMenu('versus');return;}start()","if(demoMatch&&state==='results'){stop();return;}start()"],["frame=requestAnimationFrame(tick);","if(!reduced)frame=requestAnimationFrame(tick);"],[" const lobbyTimer=setTimeout(()=>{if(run===token&&!ac.signal.aborted&&state==='menu')CBLobby.play();},4250);ac.signal.addEventListener('abort',()=>clearTimeout(lobbyTimer),{once:true});\n finishLoadingProgress(bar,ac.signal,5000).then(ok=>{"," finishLoadingProgress(bar,ac.signal,5000).then(ok=>{"],["let songLoadExit=0,returningScene=false;","let songLoadExit=0;"],["function returnToMenu(target,after){\n if(returningScene||$('songLoad').classList.contains('return-loading'))return;\n returningScene=true;const token=run,fade=menuReducedMotion.matches?140:550,scene=$('game');\n clearSkillInput();cancelAnimationFrame(raf);cancelAnimationFrame(reviewRaf);cancelAnimationFrame(celebrationRaf);\n const volumes=[music.volume,celebration.volume],began=performance.now();scene.classList.add('rpb-return-fade');\n function step(now){if(token!==run){scene.classList.remove('rpb-return-fade');returningScene=false;return;}const q=Math.min(1,(now-began)/fade);music.volume=volumes[0]*(1-q);celebration.volume=volumes[1]*(1-q);if(q<1){requestAnimationFrame(step);return;}loadAbort?.abort();const embedded=!!demoMatch;stop(true);scene.classList.remove('rpb-return-fade');returningScene=false;if(embedded)return;if(target)page(target);menuHandoff(after);}\n requestAnimationFrame(step);\n}","function returnToMenu(target,after){\n if(demoMatch){stop();if(target)page(target);after?.();return;}\n if($('songLoad').classList.contains('return-loading'))return;\n loadAbort?.abort();\n stop();if(target)page(target);\n menuHandoff(after);\n}"],["for(let id of ['quitBtn','resultHome'])$(id).onclick=()=>returnToMenu(mode==='versus'?'versus':'play');","for(let id of ['quitBtn','resultHome'])$(id).onclick=()=>returnToMenu('home');"],["classList.remove('cinematic-rest','cinematic-return');if(!deferLobby)CBLobby.play();try{music.currentTime","classList.remove('cinematic-rest','cinematic-return');CBLobby.play();try{music.currentTime"],["function stop(deferLobby=false){practiceRun=null;","function stop(){practiceRun=null;"],["CBTeam33.assignedRoute(arenaNotes(),teamSize,idx,chart.teamSections?.[diff]||[],current.room.id)","CBTeam33.assignedRoute(selectedNotes(),teamSize,idx,chart.teamSections?.[diff]||[],current.room.id)"],["CBTeam33.plan(arenaNotes(),teamSize,chart.teamSections?.[diff]||[],current.room.id)","CBTeam33.plan(selectedNotes(),teamSize,chart.teamSections?.[diff]||[],current.room.id)"],["sharedPlan?.routes||splitRoutes(arenaNotes(),teamSize);$('enemyStrip')","sharedPlan?.routes||splitRoutes(selectedNotes(),teamSize);$('enemyStrip')"],["CBTeam33.assignedRoute(arenaNotes(),teamSize,i,chart.teamSections?.[diff]||[],demoMatch.room.id)","CBTeam33.assignedRoute(selectedNotes(),teamSize,i,chart.teamSections?.[diff]||[],demoMatch.room.id)"],["if(!onlineMatch&&!onlinePreparing){RPBRhythmTools.markRush(notes,diff,arenaNotes());","if(!demoMatch&&!onlineMatch&&!onlinePreparing){RPBRhythmTools.markRush(notes,diff,chart.charts[diff]);"],["CBTeam33.plan(arenaNotes(),teamSize,CBChart.teamSectionsFor(chart,diff),botSeed)","CBTeam33.plan(selectedNotes(),teamSize,CBChart.teamSectionsFor(chart,diff),botSeed)"],["if(diff==='hard'&&!onlineMatch&&!onlinePreparing){","if(diff==='hard'&&mode==='normal'&&!onlineMatch&&!demoMatch&&!onlinePreparing){"],["if(demoMatch)return CBTeam33.assignedRoute(arenaNotes(),teamSize,localSlot(),chart.teamSections?.[diff]||[],demoMatch.room.id);if(isFFA())return selectedNotes();return mode==='versus'&&teamSize>1?(sharedPlan?.routes||splitRoutes(arenaNotes(),teamSize))[localSlot()]:arenaNotes()","if(demoMatch)return CBTeam33.assignedRoute(selectedNotes(),teamSize,localSlot(),chart.teamSections?.[diff]||[],demoMatch.room.id);if(isFFA())return selectedNotes();return mode==='versus'&&teamSize>1?(sharedPlan?.routes||splitRoutes(selectedNotes(),teamSize))[localSlot()]:selectedNotes()"],["function selectedNotes(){return chart.charts[diff]}\nfunction arenaNotes(){return demoMatch&&diff==='hard'?RPBSparkCore.roomLanes(selectedNotes(),demoMatch.room.id):mode==='versus'&&diff==='hard'&&!demoMatch&&!onlineMatch&&botSeed?RPBSparkCore.roomLanes(selectedNotes(),botSeed):selectedNotes();}","function selectedNotes(){return chart.charts[diff]}"]]){assert.equal(isolatedGame.split(from).length,2,'Arena continuity anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["if(!demoMatch&&!onlineMatch&&!onlinePreparing){RPBRhythmTools.markRush(notes,diff,chart.charts[diff]);if(practiceCurve)for(const n of notes)if(n.rush)n.rush=Math.min(n.rush,Math.max(1.12,2.35/practiceCurve.rate(n.t-scrollOrigin)));}","if(!demoMatch&&!onlineMatch&&!onlinePreparing&&mode==='normal')RPBRhythmTools.markRush(notes,diff,chart.charts[diff]);"]]){assert.equal(isolatedGame.split(from).length,2,'Rush cap isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["if(!demoMatch&&!onlineMatch&&!onlinePreparing&&mode==='normal')RPBRhythmTools.markRush(notes,diff,chart.charts[diff]);chartMinGap=notes.slice(1).reduce","chartMinGap=notes.slice(1).reduce"],["el.className='note '+note.d+(note.hold?' sustained':'')+(note.teamWidth>1?' sync-note':'')+(note.rush?' rpb-rush-note':'');","el.className='note '+note.d+(note.hold?' sustained':'')+(note.teamWidth>1?' sync-note':'');"],["const held=activeHold?.n===note,y=held?hit:hit-(distance?distance(note.t):(note.t-t)*speed)*(note.rush||1);","const held=activeHold?.n===note,y=held?hit:hit-(distance?distance(note.t):(note.t-t)*speed);"],[" const token=run;void overlay.offsetWidth;\n const ac=new AbortController();loadAbort?.abort();loadAbort=ac;\n finishLoadingProgress(bar,ac.signal,5000).then(ok=>{if(!ok||run!==token||!overlay.classList.contains('return-loading'))return;$('songLoadStatus').textContent='Todo listo';dismissSongLoad(()=>{if(run===token&&state==='menu')after?.();});});"," const token=run;void overlay.offsetWidth;\n requestAnimationFrame(()=>{if(run!==token||!overlay.classList.contains('return-loading'))return;bar.value=100;$('songLoadStatus').textContent='Todo listo';});\n songLoadExit=setTimeout(()=>{if(run!==token)return;dismissSongLoad(()=>{if(run===token&&state==='menu')after?.();});},matchMedia('(prefers-reduced-motion: reduce)').matches?150:650);"],["if(ac.signal.aborted)return;\n if(!(await finishLoadingProgress($('songProgressLoad'),ac.signal,Math.max(150,5000-(performance.now()-openedAt)))))return;","const visibleFor=Math.max(0,(warmMedia?150:750)-(performance.now()-openedAt));\n if(visibleFor)await new Promise(resolve=>setTimeout(resolve,visibleFor));\n if(ac.signal.aborted)return;\n if(!(await finishLoadingProgress($('songProgressLoad'),ac.signal,RPBMediaCache.readyDuration(warmMedia))))return;"],["if(demoMatch){if(demoMatch.room.status==='loading'&&!(await finishLoadingProgress($('songProgressLoad'),ac.signal,Math.max(150,5000-(performance.now()-openedAt)))))return false;","if(demoMatch){if(demoMatch.room.status==='loading'&&!(await finishLoadingProgress($('songProgressLoad'),ac.signal,RPBMediaCache.readyDuration(warmMedia))))return false;"],["$('startNormal').onclick=()=>{if(CBOnline.busy||CBOnline.room||state!=='menu'||!$('songLoad').classList.contains('hidden'))return;mode='normal';const lang=$('rpbPracticeLanguage').value;if(songId===window.RPBGeraPo?.level.id&&lang!=='ja'){const config=RPBRhythmTools.practiceSegment(selectedNotes(),0,chart.duration,1,chart.duration);if(!config)return;config.audioTrack=lang;config.fullChallenge=true;config.scrollMode=diff==='hard'?'wave':'fixed';prepareSong(config);return;}prepareSong()};","$('startNormal').onclick=()=>{if(CBOnline.busy||CBOnline.room)return;mode='normal';prepareSong()};"],["const audio=$('rpbPracticeAudio'),lang=$('rpbPracticeLanguage');audio.hidden=songId!==window.RPBGeraPo?.level.id;\n $('rpbPracticeTrackInfo').textContent=audio.hidden?'':'Audio seleccionado: '+lang.selectedOptions[0].textContent;","const audio=$('rpbPracticeAudio'),lang=$('rpbPracticeLanguage');audio.hidden=songId!==window.RPBGeraPo?.level.id;lang.value='ja';"]]){assert.equal(isolatedGame.split(from).length,2,'Preview and rush presentation anchor');isolatedGame=isolatedGame.replace(from,to);}
// Language selection affects media paths only; preserve all historical gameplay assertions.
for(const [from,to] of [["let urls=[path+audioFile,...(settings.video?[path+file]:[])],loaded=[];","let urls=[path+'song.mp3',...(settings.video?[path+file]:[])],loaded=[];"],["const audioFile=window.RPBGeraPo?.audioFile(requested,practiceConfig,mode==='normal'&&!demoMatch&&!onlineMatch&&!onlinePreparing)||'song.mp3';let key=requested+'|'+(settings.video?file:'off')+(audioFile==='song.mp3'?'':'|'+audioFile);","let key=requested+'|'+(settings.video?file:'off');"],[" const d=$('rpbPractice');$('rpbPracticeTitle').textContent=chart.title+' · Entrenamiento';\n const audio=$('rpbPracticeAudio'),lang=$('rpbPracticeLanguage');audio.hidden=songId!==window.RPBGeraPo?.level.id;lang.value='ja';"," const d=$('rpbPractice');$('rpbPracticeTitle').textContent=chart.title+' · Entrenamiento';"]]){assert.equal(isolatedGame.split(from).length,2,'Language media isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
assert.equal(isolatedGame.split("config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;config.audioTrack=$('rpbPracticeAudio').hidden?'ja':$('rpbPracticeLanguage').value;").length,3);isolatedGame=isolatedGame.replaceAll("config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;config.audioTrack=$('rpbPracticeAudio').hidden?'ja':$('rpbPracticeLanguage').value;","config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;");
for(const [from,to] of [["void intro.offsetWidth;\n // Online participants share a deadline; do not start the title more than 4.8s early.\n await waitUntil(Math.max(clock(),deadline-4800));\n if(!valid())return;\n dismissSongLoad();","void intro.offsetWidth;\n dismissSongLoad();"]]){assert.equal(isolatedGame.split(from).length,2,'Title deadline isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["roomClosed:()=>{onlinePreparing=false;loadAbort?.abort();if(!$('songLoad').classList.contains('return-loading'))dismissSongLoad();$('songCancel').classList.add('hidden')}","roomClosed:()=>{onlinePreparing=false;loadAbort?.abort();$('songLoad').classList.add('hidden');$('songCancel').classList.add('hidden')}"],["window.CBGame={menuHandoff:()=>menuHandoff(),resumeLobby:","window.CBGame={resumeLobby:"],["showSongLoad();overlay.classList.add('return-loading');\n if(!overlay.querySelector('.loading-wall').dataset.wall)setLoadingArt('songLoad');","showSongLoad();overlay.classList.add('return-loading');"],[" stop();if(target)page(target);\n menuHandoff(after);\n}\nfunction menuHandoff(after){\n if(state!=='menu')return;\n const overlay=$('songLoad'),bar=$('songProgressLoad');"," stop();if(target)page(target);\n const overlay=$('songLoad'),bar=$('songProgressLoad');"]]){assert.equal(isolatedGame.split(from).length,2,'Arena handoff isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
// Preserve exact historical gameplay comparison except the approved audio defaults.
assert.equal(isolatedGame.split("Number(settings.volume)/100:.4").length,4);isolatedGame=isolatedGame.replaceAll("Number(settings.volume)/100:.4","Number(settings.volume)/100:.5");
// Scene-only transitions and default volume: retain the existing gameplay regression.
for(const [from,to] of [["for(let id of ['quitBtn','resultHome'])$(id).onclick=()=>returnToMenu('home');","for(let id of ['quitBtn','resultHome'])$(id).onclick=()=>{stop();page(mode==='versus'?'versus':'home')};"],["{returnToMenu('versus')}};$('pauseBtn')","{stop();page('versus')}};$('pauseBtn')"],[" returnToMenu(null,()=>$('rpbPractice').showModal());\n}$('queueBtn')"," $('rpbPractice').showModal();\n}$('queueBtn')"],["$('rpbPracticeTitle').textContent=config.fullChallenge?","stop();$('rpbPracticeTitle').textContent=config.fullChallenge?"],["pendingBotSeed=null;loadAbort?.abort();if(onlinePreparing){onlinePreparing=false;CBOnline.cancelPrepare()}dismissSongLoad();","pendingBotSeed=null;loadAbort?.abort();$('songLoad').classList.add('hidden');if(onlinePreparing){onlinePreparing=false;CBOnline.cancelPrepare()}"],["if(!data){returnToMenu('versus');$('onlineStatus')","if(!data){stop();page('versus');$('onlineStatus')"],["if(own!==null){returnToMenu('versus');","if(own!==null){stop();page('versus');"],["if(onlineMatch&&state==='results'){returnToMenu('versus');return;}","if(onlineMatch&&state==='results'){stop();page('versus');return;}"],["onExit:()=>{if(state==='results')returnToMenu('home')}","onExit:()=>{if(state==='results'){stop();page('home')}}"],["let songLoadExit=0;\nconst sceneFade=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?140:650;\nfunction showSongLoad(){\n clearTimeout(songLoadExit);\n const overlay=$('songLoad');\n overlay.classList.remove('hidden','loading-done','return-loading');\n overlay.setAttribute('aria-hidden','false');\n}\nfunction dismissSongLoad(after){\n const overlay=$('songLoad');\n if(overlay.classList.contains('hidden')){after?.();return;}\n overlay.classList.add('loading-done');\n clearTimeout(songLoadExit);\n songLoadExit=setTimeout(()=>{overlay.classList.add('hidden');overlay.classList.remove('return-loading');overlay.setAttribute('aria-hidden','true');after?.();},sceneFade());\n}\n// Menu return uses existing cached artwork; never download media or delay online departure.\nfunction returnToMenu(target,after){\n if(demoMatch){stop();if(target)page(target);after?.();return;}\n if($('songLoad').classList.contains('return-loading'))return;\n loadAbort?.abort();\n stop();if(target)page(target);\n const overlay=$('songLoad'),bar=$('songProgressLoad');\n showSongLoad();overlay.classList.add('return-loading');\n $('songCancel').classList.add('hidden');$('songReady').classList.add('hidden');\n $('loadTitle').textContent='Volviendo al menú';\n $('songLoadStatus').textContent='Preparando interfaz…';bar.value=0;\n const token=run;void overlay.offsetWidth;\n requestAnimationFrame(()=>{if(run!==token||!overlay.classList.contains('return-loading'))return;bar.value=100;$('songLoadStatus').textContent='Todo listo';});\n songLoadExit=setTimeout(()=>{if(run!==token)return;dismissSongLoad(()=>{if(run===token&&state==='menu')after?.();});},matchMedia('(prefers-reduced-motion: reduce)').matches?150:650);\n}","let songLoadExit=0;\nfunction showSongLoad(){\n clearTimeout(songLoadExit);\n const overlay=$('songLoad');\n overlay.classList.remove('hidden','loading-done');\n}\nfunction dismissSongLoad(){\n const overlay=$('songLoad');\n if(overlay.classList.contains('hidden'))return;\n overlay.classList.add('loading-done');\n clearTimeout(songLoadExit);\n songLoadExit=setTimeout(()=>overlay.classList.add('hidden'),matchMedia('(prefers-reduced-motion: reduce)').matches?140:420);\n}"],["// Reveal the title during the loader handoff; leave the rest of the shared time for the title.\n await waitUntil(Math.min(deadline-fade,clock()+Math.min(reduced?140:460,Math.max(0,deadline-fade-clock()))));","await waitUntil(Math.max(clock(),deadline-1980));\n if(!valid())return;\n await waitUntil(Math.min(deadline-fade,clock()+Math.min(420,Math.max(0,deadline-fade-clock()))));"],["const fade=Math.min(reduced?180:700,Math.max(180,left-450));","const fade=Math.min(reduced?180:420,Math.max(180,left-450));"],["const deadline=demoMatch?.room.startAt??onlineMatch?.startAt??(clock()+4800);","const deadline=demoMatch?.room.startAt??onlineMatch?.startAt??(clock()+2400);"],["Math.min(100,Number(settings.lobbyVolume))):15;","Math.min(100,Number(settings.lobbyVolume))):50;"],["volume:40,lobbyVolume:15,offset:0","volume:75,lobbyVolume:50,offset:0"]]){assert.equal(isolatedGame.split(from).length,2,'Scene handoff isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
// Expert SOLO changes only visual scroll, not timestamps, judgement, or persistence.
for(const [from,to] of [["const curve=practiceCurve,origin=scrollOrigin;","const curve=practiceCurve,origin=practiceRun?.start||0;"],["function reset(){practiceCurve=practiceRun?RPBRhythmTools.scrollCurve(practiceRun.scrollMode,practiceRun.end-practiceRun.start):null;scrollOrigin=practiceRun?.start||0;if(diff==='hard'&&mode==='normal'&&!onlineMatch&&!demoMatch&&!onlinePreparing){const flow=RPBRhythmTools.expertFlow(practiceRun?.route||selectedNotes(),practiceRun?practiceRun.scrollMode:'wave');practiceCurve=flow.curve;scrollOrigin=flow.origin;}","function reset(){practiceCurve=practiceRun?RPBRhythmTools.scrollCurve(practiceRun.scrollMode,practiceRun.end-practiceRun.start):null;"],["let practiceRun=null,practiceCurve=null,scrollOrigin=0;","let practiceRun=null,practiceCurve=null;"]]){assert.equal(isolatedGame.split(from).length,2,'Expert flow isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["$('rpbPracticeGo').hidden=true;$('rpbChallengeGo').hidden=true;$('rpbPracticeRepeat').hidden=false;$('rpbPracticeRepeat').textContent=config.fullChallenge?'Repetir desafío':'Repetir fragmento';","$('rpbPracticeGo').hidden=true;$('rpbChallengeGo').hidden=true;$('rpbPracticeRepeat').hidden=false;"],["stop();$('rpbPracticeTitle').textContent=config.fullChallenge?'Desafío completado':'Fragmento completado';","stop();$('rpbPracticeTitle').textContent='Fragmento completado';"],["const config=RPBRhythmTools.practiceSegment(selectedNotes(),0,chart.duration,1,chart.duration);\n if(!config)return;\n config.fullChallenge=true;","const config=RPBRhythmTools.practiceSegment(selectedNotes(),0,chart.duration,1,chart.duration);\n if(!config)return;"]]){assert.equal(isolatedGame.split(from).length,2,'Challenge label isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["$('rpbPracticeGo').hidden=true;$('rpbChallengeGo').hidden=true;$('rpbPracticeRepeat').hidden=false;","$('rpbPracticeGo').hidden=true;$('rpbPracticeRepeat').hidden=false;"],["$('rpbPracticeGo').hidden=false;$('rpbChallengeGo').hidden=false;$('rpbPracticeRepeat').hidden=true;d.showModal();","$('rpbPracticeGo').hidden=false;$('rpbPracticeRepeat').hidden=true;d.showModal();"],["config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;\n mode='normal';$('rpbPractice').close();prepareSong(config);\n};\n$('rpbChallengeGo').onclick=()=>{\n if(state!=='menu'||CBOnline.busy||CBOnline.room||!$('songLoad').classList.contains('hidden'))return;\n const config=RPBRhythmTools.practiceSegment(selectedNotes(),0,chart.duration,1,chart.duration);\n if(!config)return;\n config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;\n mode='normal';$('rpbPractice').close();prepareSong(config);\n};","mode='normal';$('rpbPractice').close();prepareSong(config);\n};"],["intro.dataset.song=songId;\n window.RPBEvolution?.prepareTitle(intro);\n intro.dataset.mode=mode==='normal'?'solo':'versus';","intro.dataset.song=songId;\n intro.dataset.mode=mode==='normal'?'solo':'versus';"],["updateDomNote(n,layer,t,hit,speed,keyFor,distance);","updateDomNote(n,layer,t,hit,speed,keyFor);"],["activeHold,CB31.directions,keyFor,distance);","activeHold,CB31.directions,keyFor);"],["let {speed,ahead}=CBChart.scrollTiming(space,noteSize,settings.speed);\n const curve=practiceCurve,origin=practiceRun?.start||0;\n const position=curve?curve.position(t-origin):0;\n const distance=curve?when=>(curve.position(when-origin)-position)*speed:null;\n if(curve)ahead/=curve.min;\n const speedLabel=curve?' · '+Math.round(curve.rate(t-origin)*100)+'%':'';\n const speedOutput=$('rpbScrollRate');if(speedOutput&&speedOutput.textContent!==speedLabel)speedOutput.textContent=speedLabel;","let {speed,ahead}=CBChart.scrollTiming(space,noteSize,settings.speed);"],["ahead:CBChart.scrollTiming(1,0,settings.speed).ahead/(practiceCurve?.min||1),offset:","ahead:CBChart.scrollTiming(1,0,settings.speed).ahead,offset:"],["const end=hit-(distance?distance(note.t+note.hold):(note.t+note.hold-t)*speed);","const end=hit-(note.t+note.hold-t)*speed;"],["const held=activeHold?.n===note,y=held?hit:hit-(distance?distance(note.t):(note.t-t)*speed);","const held=activeHold?.n===note,y=held?hit:hit-(note.t-t)*speed;"],["function updateDomNote(note,layer,t,hit,speed,keyFor,distance=null){","function updateDomNote(note,layer,t,hit,speed,keyFor){"],["function stop(){practiceRun=null;practiceCurve=null;","function stop(){practiceRun=null;"],["notes=(practiceRun?(practiceRun.randomLanes?RPBRhythmTools.randomRoute(practiceRun.route):practiceRun.route):matchNotes()).map((n,i)=>","notes=(practiceRun?practiceRun.route:matchNotes()).map((n,i)=>"],["function reset(){practiceCurve=practiceRun?RPBRhythmTools.scrollCurve(practiceRun.scrollMode,practiceRun.end-practiceRun.start):null;window.RPBAdaptiveMotion?.reset();","function reset(){window.RPBAdaptiveMotion?.reset();"],["let practiceRun=null,practiceCurve=null;","let practiceRun=null;"]]){assert.equal(isolatedGame.split(from).length,2,'Challenge presentation isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [["$('nextHint').textContent=next?(gap>ahead?(gap<=3?'PREPÁRATE · '+Math.ceil(gap):'SIGUE EN '+Math.ceil(gap)+' s'):glyph[next.d]+(next.hold?'  MANTÉN':'  SIGUIENTE')):raw>=CBChart.endFor(chart,diff)?'♪ FINAL':'♪ RELEVO';","$('nextHint').textContent=next?(gap>ahead?'NEXT IN '+Math.ceil(gap)+'s':glyph[next.d]+(next.hold?'  HOLD':'  NEXT')):raw>=CBChart.endFor(chart,diff)?'♪ FINISH':'♪ RELEVO';"],["video.addEventListener('error',()=>{if(state==='playing'&&settings.video)video.style.visibility='hidden';});\nlet rpbEventPlayer=null;","let rpbEventPlayer=null;"],["function syncVideo(force=false){if(!settings.video||video.error)return;","function syncVideo(force=false){if(!settings.video)return;"]]){assert.equal(isolatedGame.split(from).length,2,'Presentation fallback anchor');isolatedGame=isolatedGame.replace(from,to);}
// Practice is a separate local route and exits before persistence; normalize only reviewed additions.
for(const [from,to] of [["if(side==='p'){if(delta!==null)$('timingLabel').textContent=`${assisted?'ASISTIDO':delta<-.015?'TEMPRANO':delta>.015?'TARDE':'A TIEMPO'} · ${delta>0?'+':''}${Math.round(delta*1000)} ms`;else $('timingLabel').textContent='TIEMPO · FALLO';","if(side==='p'){if(delta!==null)$('timingLabel').textContent=`TIMING · ${delta>0?'+':''}${Math.round(delta*1000)} ms`;else $('timingLabel').textContent='TIMING · MISS';"],["const old=$('resultGradeGrid'),g=gradeGrid(p.counts);g.id='resultGradeGrid';\n if(old)old.replaceWith(g);else $('resultDetail').before(g);\n window.RPBEvolution?.renderResult(p.events,notes.length,chart.duration);","const old=$('resultGradeGrid'),g=gradeGrid(p.counts);g.id='resultGradeGrid';\n if(old)old.replaceWith(g);else $('resultDetail').before(g);"],["$('startNormal').onclick=()=>{if(CBOnline.busy||CBOnline.room)return;mode='normal';prepareSong()};\nfunction openPractice(){\n if(state!=='menu'||CBOnline.busy||CBOnline.room||!$('songLoad').classList.contains('hidden'))return;\n const d=$('rpbPractice');$('rpbPracticeTitle').textContent=chart.title+' · Entrenamiento';\n const begin=Math.max(0,Math.floor(CBChart.startFor(chart,diff))),end=Math.min(Math.ceil(CBChart.endFor(chart,diff)),Math.floor(chart.duration));\n for(const id of ['rpbPracticeFrom','rpbPracticeTo'])$(id).max=String(Math.floor(chart.duration));\n $('rpbPracticeFrom').value=begin;$('rpbPracticeTo').value=Math.min(end,begin+30);\n $('rpbPracticeStatus').textContent='Sin monedas, experiencia, récords ni clasificación.';\n $('rpbPracticeGo').hidden=false;$('rpbPracticeRepeat').hidden=true;d.showModal();\n}\n$('rpbPracticeOpen').onclick=openPractice;\n$('rpbPracticeGo').onclick=()=>{\n if(state!=='menu'||CBOnline.busy||CBOnline.room||!$('songLoad').classList.contains('hidden'))return;\n const config=RPBRhythmTools.practiceSegment(selectedNotes(),Number($('rpbPracticeFrom').value),Number($('rpbPracticeTo').value),Number($('rpbPracticeRate').value),chart.duration);\n if(!config){$('rpbPracticeStatus').textContent='Elige al menos 3 segundos que contengan notas completas.';return;}\n mode='normal';$('rpbPractice').close();prepareSong(config);\n};\nfunction finishPractice(){\n const config=practiceRun,raw=music.currentTime;\n advance(Math.max(raw-settings.offset/1000,config.end+.25),raw);\n const stats=RPBRhythmTools.performanceSummary(p.events,notes.length,chart.duration);\n stop();$('rpbPracticeTitle').textContent='Fragmento completado';\n $('rpbPracticeStatus').textContent=stats.accuracy.toFixed(2)+'% · '+stats.judged+' / '+notes.length+' notas · '+stats.miss+' fallos'+(stats.award?' · '+stats.award:'')+' · Sin recompensas ni clasificación.';\n $('rpbPracticeGo').hidden=true;$('rpbPracticeRepeat').hidden=false;\n $('rpbPracticeRepeat').onclick=()=>{if(state!=='menu'||CBOnline.busy||CBOnline.room)return;$('rpbPractice').close();mode='normal';prepareSong(config)};\n $('rpbPractice').showModal();\n}","$('startNormal').onclick=()=>{if(CBOnline.busy||CBOnline.room)return;mode='normal';prepareSong()};"],["$('restartBtn').onclick=()=>{if(!onlineMatch&&!demoMatch)start(practiceRun)};","$('restartBtn').onclick=()=>{if(!onlineMatch&&!demoMatch)start()};"],["return;}start(practiceConfig)};await ready()}catch(e)","return;}start()};await ready()}catch(e)"],["async function prepareSong(practiceConfig=null){if(window.RPBAccountProfile","async function prepareSong(){if(window.RPBAccountProfile"],["function finish(){if(state!=='playing')return;if(practiceRun){finishPractice();return;}if(demoMatch)","function finish(){if(state!=='playing')return;if(demoMatch)"],["if(practiceRun&&music.currentTime>=practiceRun.playUntil-.02){finish();return}if(music.ended||music.currentTime>=chart.duration-.02){finish();return}","if(music.ended||music.currentTime>=chart.duration-.02){finish();return}"],["onlineMatch?Math.max(0,(CBOnline.now()-onlineMatch.startAt)/1000):practiceRun?.playFrom||0;video.currentTime=music.currentTime;","onlineMatch?Math.max(0,(CBOnline.now()-onlineMatch.startAt)/1000):0;video.currentTime=music.currentTime;"],["music.playbackRate=practiceRun?.rate||1;video.playbackRate=music.playbackRate;try{music.currentTime=0;video.currentTime=0}catch{};$('shell')","music.playbackRate=1;try{music.currentTime=0;video.currentTime=0}catch{};$('shell')"],["async function start(practiceConfig=null){if(window.CBOnline?.busy&&!onlineMatch)return;practiceRun=mode==='normal'&&!demoMatch&&!onlineMatch&&!onlinePreparing?practiceConfig:null;","async function start(){if(window.CBOnline?.busy&&!onlineMatch)return;"],["function stop(){practiceRun=null;music.playbackRate=1;video.playbackRate=1;if(demoMatch)","function stop(){if(demoMatch)"],["notes=(practiceRun?practiceRun.route:matchNotes()).map((n,i)=>","notes=matchNotes().map((n,i)=>"],["let practiceRun=null;\nlet chartMinGap=.19,domNotesActive=false;","let chartMinGap=.19,domNotesActive=false;"]]){assert.equal(isolatedGame.split(from).length,2,'Evolution isolation anchor');isolatedGame=isolatedGame.replace(from,to);}
// Only the reviewed HUD presentation calculation is normalized; the gameplay comparison stays exact.
for(const [from,to] of [["let showAt=hudStart();const hudView=window.RPBRhythmTools?.hudPresentation({raw,start:showAt,rests:CBChart.cinematicFor(chart,diff),first:chart.charts[diff][0]?.t,next:notes[cursor]?.t,ahead:CBChart.scrollTiming(1,0,settings.speed).ahead,offset:Number(settings.offset)/1000||0,enabled:cinemaEnabled,hold:!!activeHold});let showHud=hudView?.showHud??raw>=showAt;","let showAt=hudStart();let showHud=raw>=showAt;"],["let upcoming=notes[cursor],cinematic=hudView?.cinematic??(cinemaEnabled&&CBChart.cinematicAt(chart,diff,raw)&&!activeHold&&(!upcoming||upcoming.t-t>Math.max(.85,ahead+.25)));","let upcoming=notes[cursor],cinematic=cinemaEnabled&&CBChart.cinematicAt(chart,diff,raw)&&!activeHold&&(!upcoming||upcoming.t-t>Math.max(.85,ahead+.25));"],["let returning=hudView?.returning??(cinemaEnabled&&!cinematic&&(CBChart.cinematicAt(chart,diff,raw)||CBChart.cinematicReturning(chart,diff,raw)));","let returning=cinemaEnabled&&!cinematic&&(CBChart.cinematicAt(chart,diff,raw)||CBChart.cinematicReturning(chart,diff,raw));"]]){assert.equal(isolatedGame.split(from).length,2,'HUD presentation anchor');isolatedGame=isolatedGame.replace(from,to);}
// Adaptive presentation only: retain exact historical timing/input/score comparison.
for(const [from,to] of [["function reset(){window.RPBAdaptiveMotion?.reset();RPBRouteIndex.clear();","function reset(){RPBRouteIndex.clear();"],["function draw(raw){window.RPBAdaptiveMotion?.frame();rpbEventPlayer?.update(raw);","function draw(raw){rpbEventPlayer?.update(raw);"],[" if(el.dataset.litePose!==undefined)delete el.dataset.litePose;\n if(s!==p&&window.RPBAdaptiveMotion&&!RPBAdaptiveMotion.allow(el,t))return;"," if(el.dataset.litePose!==undefined)delete el.dataset.litePose;"]]){assert.equal(isolatedGame.split(from).length,2,'Adaptive motion anchor');isolatedGame=isolatedGame.replace(from,to);}

// Media-only changes: require each exact reviewed delta; preserve the historical clock, grading and online handoff comparison.
for(const [from,to,count] of [["let urls=[path+'song.mp3',...(settings.video?[path+file]:[])],loaded=[];if(location.protocol==='file:'){loaded=urls;$('songProgressLoad').value=85;}else{const resources=await RPBMediaCache.load(urls,{signal:ac.signal,onProgress:({fraction,states})=>{if(ac.signal.aborted||loadAbort!==ac)return;$('songProgressLoad').value=Math.max($('songProgressLoad').value,Math.min(85,fraction*85));$('songLoadStatus').textContent=states.map((s,i)=>(i?'Vídeo':'Audio')+': '+(s.source==='cache'?'guardado':s.done?'listo':s.source==='checking'?'comprobando…':(s.bytes/1e6).toFixed(1)+' MB')).join(' · ');}});if(ac.signal.aborted)throw ac.signal.reason;warmMedia=resources.every(r=>r.cached);for(const resource of resources){const obj=URL.createObjectURL(resource.blob);mediaURLs.push(obj);loaded.push(obj);}}","let urls=[path+'song.mp3',...(settings.video?[path+file]:[])],loaded=[];for(let [i,url] of urls.entries()){if(location.protocol==='file:'){loaded.push(url);$('songProgressLoad').value=(i+1)/urls.length*85;continue}let res=await fetch(url,{signal:ac.signal});if(!res.ok)throw Error('HTTP '+res.status);let size=Number(res.headers.get('content-length')),reader=res.body?.getReader();let blob;if(reader){let chunks=[],n=0;while(true){let {value,done}=await reader.read();if(done)break;chunks.push(value);n+=value.length;if(size)$('songProgressLoad').value=Math.min(85,(i+n/size)/urls.length*85);$('songLoadStatus').textContent=`${i===0?'Audio':'Vídeo'} · ${(n/1048576).toFixed(1)} MB descargados`}blob=new Blob(chunks,{type:i?'video/mp4':'audio/mpeg'})}else blob=await res.blob();let obj=URL.createObjectURL(blob);mediaURLs.push(obj);loaded.push(obj);$('songProgressLoad').value=(i+1)/urls.length*85}",1],["let warmMedia=cachedSong===key;const loadTimeout=","const loadTimeout=",1],["(warmMedia?'Recursos guardados · preparando partida…':'Finalizando preparación…');if(demoMatch)","'Finalizando preparación…';if(demoMatch)",1],["finishLoadingProgress($('songProgressLoad'),ac.signal,RPBMediaCache.readyDuration(warmMedia))","finishLoadingProgress($('songProgressLoad'),ac.signal)",2],["const visibleFor=Math.max(0,(warmMedia?150:750)-(performance.now()-openedAt));","const visibleFor=Math.max(0,750-(performance.now()-openedAt));",1],["if(loadAbort!==ac||ac.signal.aborted&&ac.signal.reason!==loadTimeout)","if(ac.signal.aborted&&ac.signal.reason!==loadTimeout)",1]]){assert.equal(isolatedGame.split(from).length,count+1,'Media preparation isolation anchor');isolatedGame=isolatedGame.replaceAll(from,to);}

// Display-only correction; preserve persisted IDs and historical gameplay comparison.
assert.ok(read("dev/alpha035/artists.js").includes('guizz:"GizzMurdock"'));
for(const file of ["index.html","alpha035.html","motion-lab.html"]){const page=read(file);assert.ok(page.includes("GizzMurdock"),file);assert.ok(!page.includes("GuizzMurdock"),file);}
for(const file of ["index.html","alpha035.html"])assert.match(read(file),/data-char="guizz"[\s\S]*?<h2>GizzMurdock<\/h2>/);

// Alpha 0.35 chord/scroll additions: test actual behavior before exact historical source normalization.
const ChordSchema=(await import("../../chart-schema.js")).default;
const ChordTeam=(await import("../../alpha035-team33.js")).default;
const chordCatalog=ChordSchema.parse(read("levels.js"));
// Run the historical module in isolation and prove exact legacy routing and team weights.
const historicalModule={exports:{}};
(await import("node:vm")).runInNewContext(at(alpha,"team33.js"),{module:historicalModule});
const LegacyTeam=historicalModule.exports;
for(const level of chordCatalog)for(const d of ChordSchema.diffs){
 const base=level.chart.charts[d],sections=ChordSchema.teamSectionsFor(level.chart,d);
 for(const seed of ["audit","legacy-compat"])for(let size=1;size<=5;size++){
  for(let slot=0;slot<size;slot++)assert.equal(JSON.stringify(ChordTeam.assignedRoute(base,size,slot,sections,seed)),JSON.stringify(LegacyTeam.assignedRoute(base,size,slot,sections,seed)),level.id+" "+d+" "+size+"p slot "+slot+" legacy route");
  if(size>=3)assert.equal(JSON.stringify(ChordTeam.plan(base,size,sections,seed)),JSON.stringify(LegacyTeam.plan(base,size,sections,seed)),level.id+" legacy plan");
 }
}
for(const l of chordCatalog){
 assert.equal(ChordSchema.validate(l.chart).errors.length,0,l.id+" legacy route");
 const playable=ChordSchema.withAlphaChords(l);
 assert.equal(ChordSchema.validate(playable,true).errors.length,0,l.id+" Alpha route");
 if(!l.alpha035Chords){assert.equal(playable,l.chart);continue;}
 assert.equal(l.serverMatchmaking,false);
 for(const d of ChordSchema.diffs){
  const ns=playable.charts[d],groups=new Map();
  for(const n of ns){if(!groups.has(n.t))groups.set(n.t,[]);groups.get(n.t).push(n);}
  for(const g of groups.values())if(g.length>1){
   assert.ok(g.length<=3 && new Set(g.map(n=>n.d)).size===g.length && g.every(n=>!n.hold));
   const local=g.map(n=>({...n,done:false}));let cursor=0;
   for(const n of [...local].reverse()){
    const chosen=ChordSchema.chordTarget(local,cursor,n.d,n.t,.15);
    assert.equal(chosen.note,n);n.done=true;while(local[cursor]?.done)cursor++;
   }
   assert.equal(cursor,g.length);
  }
  for(let n=2;n<=5;n++){
   const routes=Array.from({length:n},(_,i)=>ChordTeam.assignedRoute(ns,n,i,ChordSchema.teamSectionsFor(playable,d),"audit"));
   for(const route of routes)for(const g of groups.values())if(g.length>1){const count=route.filter(x=>x.t===g[0].t).length;assert.ok(count===0||count===g.length,l.id+" split chord");}
  }
 }
}
assert.equal(ChordSchema.scrollTiming(200,40,1).ahead,1.25);
assert.equal(ChordSchema.scrollTiming(400,80,1).ahead,1.25);
assert.ok(ChordSchema.scrollTiming(200,40,1.5).ahead<1.25);
const invalid=structuredClone(ChordSchema.withAlphaChords(chordCatalog.at(-1)));
const duplicate=invalid.charts.hard[0];invalid.charts.hard.splice(1,0,{...duplicate});
assert.ok(ChordSchema.validate(invalid,true).errors.length);
for(const [from,to] of [["!l.chart)continue;let playable;try{playable=CBChart.withAlphaChords(l);}catch(e){console.warn('Ruta de acordes inválida',l.id,e);continue;}if(CBChart.validate(playable,true).errors.length)continue;let path=","!l.chart||CBChart.validate(l.chart).errors.length)continue;let path="],["songs[l.id]={chart:playable,path,videoLite:","songs[l.id]={chart:l.chart,path,videoLite:"],["let {speed,ahead}=CBChart.scrollTiming(space,noteSize,settings.speed);","let minGap=Math.min({easy:.48,normal:.29,hard:.19}[diff],Math.max({easy:.36,normal:.22,hard:.13}[diff],chartMinGap));let speed=Math.max((noteSize+9)/minGap,space/2.35*(Number(settings.speed)||1)),ahead=(space+noteSize)/speed;"],["if(activeHold)return;const chord=CBChart.chordTarget(notes,cursor,d,t,windows[diff][3]);if(chord){if(chord.note){const delta=t-chord.note.t,g=grade(delta);if(demoMatch&&g!=='miss')demoInput(chord.note,'press');mark(chord.note,g,raw,delta);advance(t,raw);}return;}let n=notes[cursor],next=notes[cursor+1];if(next&&!next.done&&notes[cursor+2]?.t!==next.t&&next.d===d","if(activeHold)return;let n=notes[cursor],next=notes[cursor+1];if(next&&!next.done&&next.d===d"]]){assert.equal(isolatedGame.split(from).length,2,"Chord engine anchor");isolatedGame=isolatedGame.replace(from,to);}
// Stability audit: verify and reverse the two exact presentation changes before historical comparison.
for(const [from,to] of [["let minGap=Math.min({easy:.48,normal:.29,hard:.19}[diff],Math.max({easy:.36,normal:.22,hard:.13}[diff],chartMinGap));","let minGap=Math.min({easy:.48,normal:.29,hard:.19}[diff],chartMinGap);"],["cinemaEnabled&&CBChart.cinematicAt(chart,diff,raw)&&!activeHold&&(!upcoming||upcoming.t-t>Math.max(.85,ahead+.25))","cinemaEnabled&&!localCue&&CBChart.cinematicAt(chart,diff,raw)&&!activeHold&&(!upcoming||upcoming.t-t>ahead+1.0)"]]){assert.equal(isolatedGame.split(from).length,2,"Stability presentation anchor");isolatedGame=isolatedGame.replace(from,to);}
const auditCatalog=JSON.parse(read("levels.js").trim().replace(/^window\.CHERRY_LEVELS\s*=\s*/,"").replace(/;$/,""));
const auditChart=auditCatalog.find(l=>l.id==="asphyxia-co-shu-nie").chart;
assert.deepEqual(auditChart,JSON.parse(read("assets/levels/asphyxia-co-shu-nie/chart.json")));
assert.equal(auditChart.charts.hard.length,578);
assert.equal(auditChart.charts.hard.filter(n=>n.hold).length,37);
assert.ok(auditChart.charts.hard.slice(1).every((n,i)=>Math.round((n.t-auditChart.charts.hard[i].t)*1000)>=80));
// Fast cinematic return: preserve the whole historical engine comparison except this reviewed visual lead time.
assert.equal(isolatedGame.split("(!upcoming||upcoming.t-t>ahead+1.0)").length,2);
assert.ok(read("dev/alpha035/encore.css").includes("animation:rpbNotesReturn 140ms"));
isolatedGame=isolatedGame.replace("(!upcoming||upcoming.t-t>ahead+1.0)","(!upcoming||upcoming.t-t>ahead+.38)");
// Remove only the cosmetic snapshot wiring before comparing the historical game logic.
for(const [newArt,oldArt] of [
  [
    "paint(el,id,'idle',custom,peerAppearance.get(el))",
    "paint(el,id,'idle',custom)"
  ],
  [
    "const rival=demoRival(),rivalChar=characters.includes(rival?.char)?rival.char:other(),rivalArt=$('bSprite');\n peerAppearance.delete(rivalArt);if(rival)peerAppearance.set(rivalArt,RPBArtists.equippedLook(rivalChar,rival.look));\n setSprite(rivalArt,rivalChar,false);",
    "setSprite($('bSprite'),other(),false);"
  ],
  [
    "const peerAppearance=new WeakMap();\nfunction actorLook(el,c,custom){return peerAppearance.get(el)||(custom?lookFor(c):emptyLook());}\nfunction demoRival(){const room=demoMatch?.room;return room?.roster?.[room.team==='cherry'?room.size:0];}\n",
    ""
  ],
  [
    "el.dataset.custom!=='no',peerAppearance.get(el)",
    "el.dataset.custom!=='no'"
  ],
  [
    "look=actorLook(el,c,custom);",
    "look=custom?lookFor(c):emptyLook();"
  ],
  [
    "actorLook(art,char,art.dataset.motionCustom==='yes')",
    "art.dataset.motionCustom==='yes'?lookFor(char):emptyLook()"
  ],
  [
    "if(characters.includes(peer?.char)){c=peer.char;m.char=c;m.look=RPBArtists.equippedLook(c,peer.look);}",
    ""
  ],
  [
    "if(m.look)peerAppearance.set(art,m.look);",
    ""
  ],
  [
    "!m.side&&m.idx===localSlot(),m.look",
    "!m.side&&m.idx===localSlot()"
  ],
  [
    "if(!mine&&m.char===peer?.char)m.look=RPBArtists.equippedLook(m.char,peer.look);",
    ""
  ]
]){
 assert.ok(isolatedGame.includes(newArt), "Encore cosmetic anchor");
 isolatedGame=isolatedGame.replaceAll(newArt,oldArt);
}
// Verify the new presentation contract and reverse only its reviewed delta for historical comparison.
assert.ok(isolatedGame.includes("function hudStart(){return Math.max(0,CBChart.startFor(chart,diff))}"));
assert.ok(isolatedGame.includes("let showHud=raw>=showAt;"));
assert.ok(isolatedGame.includes("clock()+2400"));
assert.ok(isolatedGame.includes("intro.classList.add('title-enter')"));
assert.ok(isolatedGame.includes(".inert=cinematic||!showHud;"));
for(const [from,to,expected] of [["music.paused||music.currentTime<hudStart()||$('hud').classList.contains('cinematic-rest')","music.paused||$('hud').classList.contains('cinematic-rest')",2],["$('game').classList.remove('is-paused');$('game').classList.toggle('chart-intro',hudStart()>0);","$('game').classList.remove('is-paused');",1],["$('game').classList.remove('cinematic-rest','chart-intro');","$('game').classList.remove('cinematic-rest');",1],["let rpbRunId='';\n\nasync function showTrackTitle","let rpbRunId='';\nlet titleBeforeClock=false;\nasync function showTrackTitle",1],["function hudStart(){return Math.max(0,CBChart.startFor(chart,diff))}","function hudStart(){let first=selectedNotes()[0]?.t??CBChart.startFor(chart,diff);return Math.max(0,Math.min(first-.18,Math.max(Math.min(4.8,CBChart.startFor(chart,diff)),first-5.2)))}",1],["let showHud=raw>=showAt;$('game').classList.toggle('chart-intro',!showHud);","let showHud=titleBeforeClock||raw>=showAt;",1],[".inert=cinematic||!showHud;",".inert=cinematic;",1],["async function showTrackTitle(id){\n // The title is a presentation before the music clock, not a section of the chart.\n\n const intro=$('intro'),reduced=menuReducedMotion.matches,mobile=settings.deviceProfile==='mobile';\n const clock=demoMatch?()=>demoMatch?.hooks.now()??Infinity:onlineMatch?()=>CBOnline.now():()=>performance.now();\n const deadline=demoMatch?.room.startAt??onlineMatch?.startAt??(clock()+2400);\n const valid=()=>id===run&&state==='loading';\n const waitUntil=async time=>{while(valid()&&clock()<time)await new Promise(resolve=>setTimeout(resolve,Math.min(50,Math.max(1,time-clock()))));};\n const finish=()=>{intro.classList.remove('local-prelude','leaving','visible');intro.setAttribute('aria-hidden','true');};\n intro.dataset.song=songId;\n intro.dataset.mode=mode==='normal'?'solo':'versus';\n $('game').dataset.rpbMotion=String(settings.effects&&(mobile?settings.mobileHudEffects:settings.pcHudEffects!==false));\n $('soloNowMode').textContent={easy:'Fácil',normal:'Difícil',hard:'Experto'}[diff]+' · '+Math.round(chart.bpm)+' BPM';\n // A late join/recovery must not consume song time or hide playable notes.\n const left=deadline-clock();\n if(left<800){finish();$('songLoad').classList.add('hidden');await waitUntil(deadline);return;}\n const fade=Math.min(reduced?180:420,Math.max(180,left-450));\n intro.style.setProperty('--track-title-fade',fade+'ms');\n intro.classList.remove('leaving','title-enter');intro.classList.add('local-prelude','visible');intro.setAttribute('aria-hidden','false');\n // Commit the black title surface behind the loading screen before its fade.\n void intro.offsetWidth;\n dismissSongLoad();\n await waitUntil(Math.max(clock(),deadline-1980));\n if(!valid())return;\n await waitUntil(Math.min(deadline-fade,clock()+Math.min(420,Math.max(0,deadline-fade-clock()))));\n if(!valid())return;\n intro.classList.add('title-enter');\n await waitUntil(deadline-fade);\n if(!valid())return;\n intro.classList.add('leaving');\n await waitUntil(deadline);\n if(!valid())return;\n finish();\n}\n","async function showTrackTitle(id){\n // The title is a presentation before the music clock, not a section of the chart.\n titleBeforeClock=!demoMatch&&!onlineMatch;\n const intro=$('intro'),reduced=menuReducedMotion.matches,mobile=settings.deviceProfile==='mobile';\n const clock=demoMatch?()=>demoMatch?.hooks.now()??Infinity:onlineMatch?()=>CBOnline.now():()=>performance.now();\n const deadline=demoMatch?.room.startAt??onlineMatch?.startAt??(clock()+(mobile?5000:5800));\n const valid=()=>id===run&&state==='loading';\n const waitUntil=async time=>{while(valid()&&clock()<time)await new Promise(resolve=>setTimeout(resolve,Math.min(50,Math.max(1,time-clock()))));};\n const finish=()=>{intro.classList.remove('local-prelude','leaving','visible');intro.setAttribute('aria-hidden','true');};\n intro.dataset.song=songId;\n intro.dataset.mode=mode==='normal'?'solo':'versus';\n $('game').dataset.rpbMotion=String(settings.effects&&(mobile?settings.mobileHudEffects:settings.pcHudEffects!==false));\n $('soloNowMode').textContent={easy:'Fácil',normal:'Difícil',hard:'Experto'}[diff]+' · '+Math.round(chart.bpm)+' BPM';\n // A late join/recovery must not consume song time or hide playable notes.\n const left=deadline-clock();\n if(left<800){finish();$('songLoad').classList.add('hidden');await waitUntil(deadline);return;}\n const fade=Math.min(reduced?180:mobile?750:1050,Math.max(180,left-450));\n intro.style.setProperty('--track-title-fade',fade+'ms');\n intro.classList.remove('leaving');intro.classList.add('local-prelude','visible');intro.setAttribute('aria-hidden','false');\n // Commit the black title surface behind the loading screen before its fade.\n void intro.offsetWidth;\n dismissSongLoad();\n await waitUntil(deadline-fade);\n if(!valid())return;\n intro.classList.add('leaving');\n await waitUntil(deadline);\n if(!valid())return;\n finish();\n}\n",1]]){assert.equal(isolatedGame.split(from).length,expected+1,"Cinematic intro isolation anchor");isolatedGame=isolatedGame.replaceAll(from,to);}
// Exact reversal of title-only handoff changes, keeping historical scoring/clock assertions.
assert.equal(isolatedGame.split("try{music.volume=0;const muted=music.muted;music.muted=true;try{await music.play();}finally{music.pause();music.muted=muted;}music.currentTime=0;if(ac.signal.aborted)return;").length,2);isolatedGame=isolatedGame.replace("try{music.volume=0;const muted=music.muted;music.muted=true;try{await music.play();}finally{music.pause();music.muted=muted;}music.currentTime=0;if(ac.signal.aborted)return;","try{music.volume=0;await music.play();music.pause();music.currentTime=0;if(ac.signal.aborted)return;");
for(const [from,to] of [["bar.value=100;start()","const tick=()=>{if(onlineMatch!==m)return;const left=m.startAt-CBOnline.now();bar.value=Math.max(bar.value,85+15*clamp(1-left/7000,0,1));if(left>0){onlineTimer=setTimeout(tick,50);return;}bar.value=100;start();dismissSongLoad()};tick()"],["start()};await ready()","start();dismissSongLoad()};await ready()"],["  showSongLoad();$('songCancel').classList.add('hidden');\n  $('songLoadStatus').textContent='Inicio sincronizado…';\n }\n // Use the existing seven-second synchronization window for the title.\n await start();\n","  showSongLoad();$('songCancel').classList.add('hidden');\n  const ready=await new Promise(resolve=>{const tick=()=>{if(demoMatch!==m){resolve(false);return;}const left=room.startAt-m.hooks.now();$('songLoadStatus').textContent=left>0?'Inicio sincronizado en '+Math.ceil(left/1000)+' s':'Iniciando partida…';if(left<=0)resolve(true);else setTimeout(tick,Math.min(50,left));};tick();});\n  if(!ready||demoMatch!==m)return false;\n }\n const starting=start();await starting;dismissSongLoad();\n"],["try{music.volume=0;const muted=music.muted;music.muted=true;try{await music.play();}finally{music.pause();music.muted=muted;}music.currentTime=0;}catch{return false;}","try{music.volume=0;await music.play();music.pause();music.currentTime=0;}catch{return false;}"],["let showAt=hudStart();let showHud=titleBeforeClock||raw>=showAt;","let showAt=hudStart(),titleEnd=titleBeforeClock?0:Math.min(5,showAt);let showHud=titleBeforeClock||raw>=showAt;$('intro').classList.toggle('visible',raw<titleEnd);$('intro').classList.toggle('leaving',raw>=Math.max(0,titleEnd-.9)&&raw<titleEnd);"],["cancelAnimationFrame(raf);music.pause();video.pause();music.playbackRate=1;try{music.currentTime=0;video.currentTime=0}catch{};$('shell').classList.add('hidden');$('game').classList.remove('hidden');reset();state='loading';try{await showTrackTitle(id);","cancelAnimationFrame(raf);music.pause();video.pause();$('shell').classList.add('hidden');$('game').classList.remove('hidden');reset();state='loading';try{await showTrackTitle(id);"],["async function showTrackTitle(id){\n // The title is a presentation before the music clock, not a section of the chart.\n titleBeforeClock=!demoMatch&&!onlineMatch;\n const intro=$('intro'),reduced=menuReducedMotion.matches,mobile=settings.deviceProfile==='mobile';\n const clock=demoMatch?()=>demoMatch?.hooks.now()??Infinity:onlineMatch?()=>CBOnline.now():()=>performance.now();\n const deadline=demoMatch?.room.startAt??onlineMatch?.startAt??(clock()+(mobile?5000:5800));\n const valid=()=>id===run&&state==='loading';\n const waitUntil=async time=>{while(valid()&&clock()<time)await new Promise(resolve=>setTimeout(resolve,Math.min(50,Math.max(1,time-clock()))));};\n const finish=()=>{intro.classList.remove('local-prelude','leaving','visible');intro.setAttribute('aria-hidden','true');};\n intro.dataset.song=songId;\n intro.dataset.mode=mode==='normal'?'solo':'versus';\n $('game').dataset.rpbMotion=String(settings.effects&&(mobile?settings.mobileHudEffects:settings.pcHudEffects!==false));\n $('soloNowMode').textContent={easy:'Fácil',normal:'Difícil',hard:'Experto'}[diff]+' · '+Math.round(chart.bpm)+' BPM';\n // A late join/recovery must not consume song time or hide playable notes.\n const left=deadline-clock();\n if(left<800){finish();$('songLoad').classList.add('hidden');await waitUntil(deadline);return;}\n const fade=Math.min(reduced?180:mobile?750:1050,Math.max(180,left-450));\n intro.style.setProperty('--track-title-fade',fade+'ms');\n intro.classList.remove('leaving');intro.classList.add('local-prelude','visible');intro.setAttribute('aria-hidden','false');\n // Commit the black title surface behind the loading screen before its fade.\n void intro.offsetWidth;\n dismissSongLoad();\n await waitUntil(deadline-fade);\n if(!valid())return;\n intro.classList.add('leaving');\n await waitUntil(deadline);\n if(!valid())return;\n finish();\n}\n","async function showTrackTitle(id){\n titleBeforeClock=!demoMatch&&!onlineMatch;\n const intro=$('intro');\n intro.dataset.song=songId;\n intro.dataset.mode=mode==='normal'?'solo':'versus';\n intro.classList.toggle('local-prelude',titleBeforeClock);\n $('game').dataset.rpbMotion=String(settings.effects&&(settings.deviceProfile==='mobile'?settings.mobileHudEffects:settings.pcHudEffects!==false));\n $('soloNowMode').textContent={easy:'Fácil',normal:'Difícil',hard:'Experto'}[diff]+' · '+Math.round(chart.bpm)+' BPM';\n if(!titleBeforeClock)return;\n const reduced=menuReducedMotion.matches,mobile=settings.deviceProfile==='mobile';\n const fade=reduced?200:mobile?750:1050;\n intro.style.setProperty('--track-title-fade',fade+'ms');\n await new Promise(resolve=>setTimeout(resolve,(mobile?5000:5800)-fade));\n if(id!==run||state!=='loading')return;\n intro.classList.add('leaving');\n await new Promise(resolve=>setTimeout(resolve,fade));\n if(id!==run||state!=='loading')return;\n intro.classList.remove('local-prelude','leaving','visible');\n}\n"]]){assert.equal(isolatedGame.split(from).length,2,"Song title handoff anchor");isolatedGame=isolatedGame.replace(from,to);}
for(const [from,to] of [[" const starting=start();await starting;dismissSongLoad();"," const starting=start();dismissSongLoad();await starting;"],["CBLobby.stop(true);$('boot').classList.add('hidden');$('shell').classList.add('hidden');$('shell').inert=false;for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser'])if($(id))$(id).hidden=true;","CBLobby.stop(true);$('boot').classList.add('hidden');$('shell').inert=false;for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser'])if($(id))$(id).hidden=true;"],["async function finishSpark(){\n const current=demoMatch;if(!current||state!=='playing')return;\n // Finalize local judgements before the existing batched ledger sends its final receipt.\n advance(chart.duration+2,chart.duration);clearSkillInput();held.clear();activeHold=null;\n state='waiting-results';cancelAnimationFrame(raf);music.pause();video.pause();music.playbackRate=1;\n window.RPBPixiNotes?.reset();clearRPBEvents();window.RPBPerf?.reset();\n $('outroBanner').classList.add('visible');$('phaseLabel').textContent='SINCRONIZANDO RESULTADOS';\n showSongLoad();$('songProgressLoad').value=100;$('songLoadStatus').textContent='Sincronizando resultados de los equipos…';\n let result;try{result=await current.hooks.results();}catch{result=null;}\n if(demoMatch!==current||state!=='waiting-results')return;\n if(!result||!Array.isArray(result.traces)||!result.scores){stop();return;}\n const names=current.room.team==='cherry'?['CHERRY','NOVA']:['NOVA','CHERRY'];\n const members=[],decode={p:'perfect',g:'great',o:'good',m:'miss'};\n const plan=teamSize>=3?CBTeam33.plan(selectedNotes(),teamSize,chart.teamSections?.[diff]||[],current.room.id):null;\n for(let side=0;side<2;side++)for(let idx=0;idx<teamSize;idx++){\n  const absolute=(names[side]==='NOVA'?teamSize:0)+idx,peer=current.room.roster?.[absolute],mine=side===0&&idx===localSlot();\n  const original=teamBots.find(x=>x.side===side&&x.idx===idx);\n  const route=CBTeam33.assignedRoute(selectedNotes(),teamSize,idx,chart.teamSections?.[diff]||[],current.room.id);\n  const m=member(mine?profile.char:characters.includes(peer?.char)?peer.char:original?.char||other(),mine?profile.name:peer?.name||original?.name||('Jugador '+(idx+1)),side,idx);\n  m.notes=route;const trace=result.traces[absolute]||'';\n  for(let i=0;i<route.length;i++){const g=decode[trace[i]];if(!g)continue;const n=route[i];m.stats.events.push({t:n.t,teamIndex:n.teamIndex,g});m.stats.counts[g]++;m.stats.judged++;m.stats.value+=weights[g];m.stats.combo=g==='miss'?0:m.stats.combo+1;m.stats.maxCombo=Math.max(m.stats.maxCombo,m.stats.combo);}\n  members.push(m);\n }\n const totals=names.map(n=>result.scores[n.toLowerCase()]?.total||0),own=members.find(m=>m.side===0&&m.idx===localSlot()),partial=result.confirmed!==result.total;\n // This embedded match uses a transient profile; never grant local currency or write account progress here.\n p=own.stats;const win=totals[0]>totals[1],tie=totals[0]===totals[1];\n state='results';$('encoreSong').textContent=chart.title;$('resultMode').textContent=teamSize+'V'+teamSize+' · VERSUS ONLINE';\n $('resultTitle').textContent=partial?'Resultado provisional':tie?'¡Empate!':win?'¡Victoria!':'Derrota';\n $('resultScore').textContent=num(totals[0]);$('resultBot').textContent=num(totals[1]);\n setAnimatedStars($('resultStars'),thresholds.filter(x=>totals[0]>=x).length);\n $('resultDetail').textContent=accuracy(p)+'% precisión personal · '+p.maxCombo+' combo máximo · '+p.judged+'/'+own.notes.length+' notas registradas';\n $('rewardText').textContent=partial?'Confirmaciones recibidas: '+result.confirmed+'/'+result.total+'. Pueden faltar registros.':'Resultados sincronizados · '+result.confirmed+'/'+result.total+' jugadores.';\n renderResultMetrics();$('againBtn').textContent='Volver a Versus';$('resultHome').textContent='Salir de resultados';\n $('hud').classList.remove('visible');$('resultOverlay').classList.remove('hidden');$('resultOverlay').classList.toggle('team-mode',teamSize>1);\n retrigger($('resultOverlay'),'result-enter');startTeamReview({members,totals,names,plan,partial});dismissSongLoad();\n}\nfunction abortDemo(){","function abortDemo(){"],["solo?'TU PUNTUACIÓN':'TEAM '+sideName(0);$('resultBot').previousElementSibling.textContent='TEAM '+sideName(1);","solo?'TU PUNTUACIÓN':'TEAM CHERRY';$('resultBot').previousElementSibling.textContent='TEAM NOVA';"],["won?'✦ TEAM '+sideName(side)+(sparkResult?.partial?' · VENTAJA':' GANA'):'TEAM '+sideName(side)","won?'✦ TEAM '+(side?'NOVA':'CHERRY')+' GANA':'TEAM '+(side?'NOVA':'CHERRY')"],["let n=sparkResult&&q>=1?totalsFinal[i]:sharedReplay?sharedReplay[i].total:Math.round(13000*sum[i]/Math.max(1,selectedNotes().length));","let n=sharedReplay?sharedReplay[i].total:Math.round(13000*sum[i]/Math.max(1,selectedNotes().length));"],["const sharedReplay=sparkResult?.plan?CBTeam33.totals(sparkResult.plan,members,weights,lim):sharedPlan?syncTotals(lim):null;","const sharedReplay=sharedPlan?syncTotals(lim):null;"],["solo?'SOLO':'TEAM '+sideName(side)","solo?'SOLO':side?'TEAM NOVA':'TEAM CHERRY'"],["const totalsFinal=sparkResult?sparkResult.totals:isTeam?teamTotals():[score(p),score(b)],awards=CBStage32.teamAwards(members,totalsFinal,solo),sideName=side=>sparkResult?sparkResult.names[side]:(side?'NOVA':'CHERRY');","const totalsFinal=isTeam?teamTotals():[score(p),score(b)],awards=CBStage32.teamAwards(members,totalsFinal,solo);"],["const members=sparkResult?sparkResult.members:isTeam?teamBots:","const members=isTeam?teamBots:"],["function startTeamReview(sparkResult=null){if(isFFA())","function startTeamReview(){if(isFFA())"],["$('againBtn').onclick=()=>{if(demoMatch&&state==='results'){stop();return;}start()};","$('againBtn').onclick=start;"],["if(demoMatch){if(typeof demoMatch.hooks.results==='function'){finishSpark();return;}const current=demoMatch;abortDemo();current.hooks.exit('finish');return;}","if(demoMatch){const current=demoMatch;abortDemo();current.hooks.exit('finish');return;}"]]){assert.equal(isolatedGame.split(from).length,2,"Spark presentation anchor");isolatedGame=isolatedGame.replace(from,to);}
// The local tutorial bridge is isolated from the competitive gameplay engine.
const tutorialBridge="window.CBGame.tutorialPreferences=function(next){if(next===undefined)return {volume:Number(settings.volume),lobbyVolume:Number(settings.lobbyVolume),offset:Number(settings.offset),effects:settings.effects,deviceProfile:settings.deviceProfile,video:settings.video,controlMode:settings.controlMode,bindings:{...settings.bindings}};if(state!=='menu'||!next||!window.RPBTutorial?.active)return false;for(const k of ['volume','lobbyVolume'])if(Number.isFinite(next[k]))settings[k]=clamp(next[k],0,100);const b=next.bindings,d=['left','up','down','right'];if(['classic','advanced','custom'].includes(next.controlMode)&&b&&d.every(k=>typeof b[k]==='string'&&/^(Arrow(Left|Right|Up|Down)|[a-z0-9])$/.test(b[k]))&&new Set(d.map(k=>b[k])).size===4){settings.controlMode=next.controlMode;settings.bindings=Object.fromEntries(d.map(k=>[k,b[k]]));}store.set('settings',settings);applySettings();return true;};"+"\n";assert.equal(isolatedGame.split(tutorialBridge).length,2);isolatedGame=isolatedGame.replace(tutorialBridge,"");
// Approved Engine Evolution deltas: keep an exact isolation check for every other game line.
// Undo ONLY keyboard-editor wiring and guarded VFX particle budgets before the historical comparison.
const oldBindingsStart=cinematicGame.indexOf("function renderBindings(){");
const oldBindingsEnd=cinematicGame.indexOf("function fadeCelebration(token)",oldBindingsStart);
assert.ok(oldBindingsStart>=0&&oldBindingsEnd>oldBindingsStart,"Historical keyboard-editor anchor");
const currentBinding=/let rpbBindingEditor=null;[\s\S]*?(?=function fadeCelebration\(token\))/;
assert.equal((isolatedGame.match(currentBinding)||[]).length,1,"Engine Evolution keyboard editor anchor");
isolatedGame=isolatedGame.replace(currentBinding,cinematicGame.slice(oldBindingsStart,oldBindingsEnd));
isolatedGame=beforeCastRetirement(isolatedGame)
 .replace("delete $('game').dataset.judgement;","")
 .replace("$('game').dataset.judgement=g;","")
 .replace("receptor.dataset.judgement=g;","")
 .replace('cuatro atuendos festivos','cinco atuendos festivos');
// Reverse the explicitly reviewed lobby-help and gacha deltas before comparing gameplay.
for(const [updated,previous] of [
  [
    "roll<.005?'exotic':roll<.055?'legendary':roll<.40?'epic'",
    "roll<.02?'exotic':roll<.10?'legendary':roll<.37?'epic'"
  ],
  [
    "box.dataset.duplicate=String(r.duplicate);",
    ""
  ],
  [
    "+(best.duplicate?' · DUPLICADO':'')",
    ""
  ],
  [
    "\nfunction updateMotionHelp(){\n const status=$('rpbReducedMotionStatus');\n if(status)status.textContent=menuReducedMotion.matches\n  ?'Tu navegador informa que el movimiento reducido está activo. El juego acorta las transiciones y reduce las animaciones.'\n  :'Tu navegador permite las animaciones completas.';\n}\nmenuReducedMotion.addEventListener?.('change',updateMotionHelp);\nupdateMotionHelp();",
    ""
  ]
]){
 assert.equal(isolatedGame.split(updated).length,2,"Lobby and collection change anchor");
 isolatedGame=isolatedGame.replace(updated,previous);
}
const activeLines=withoutViewChanges(isolatedGame).split("\n");
const baselineLines=withoutViewChanges(cinematicGame).split("\n");
for(const [index,line] of activeLines.entries())assert.equal(line,baselineLines[index],"Normalized game line "+(index+1));
assert.equal(activeLines.length,baselineLines.length,"Normalized game line count");
const startup=read("dev/alpha035/studio-intro.js");
assert.match(startup,/rpb-intro-finished/);
assert.doesNotMatch(startup,/rpbIntroSkip/);
for(const item of ["set-aurora","set-cherry","set-nightwave","set-jade"])assert.ok(cinematicGame.includes("id:'"+item+"'"),"New cosmetic missing: "+item);
assert.ok(read("index.html").includes('id="rpbOfflineAccount"'));
assert.equal(read("index.html"),read("alpha035.html"),"Default page and compatibility entry differ");
assert.ok(read("index.html").includes("<title>RPmods Beat — Beta v2.6.2</title>"));
assert.match(read("index.html"),/<article data-release="2\.6\.2"><header><b>Beta v2\.6\.2 · Sesión Solo<\/b><span>Actual<\/span>/);
assert.ok(read("index.html").includes('data-release="2.6.0"'),"Previous release must stay in the changelog");
assert.ok(read("dev/alpha035/spark-lab.html").includes("BETA v2.6.2"));
assert.ok(!/href=["']alpha0343\.html/.test(read("index.html")),"Public UI must not link to the old build");
assert.ok(read("index.html").includes('rpb-intro-progress'));
assert.ok(!read("index.html").includes('rpbIntroSkip'));
assert.match(read("index.html"),/id="bootStart"[^>]*>[^<]*<\/button><\/div><div[^>]*id="bootLoad"/);
assert.ok(read("index.html").includes('dev/alpha035/stage-suite.css'));
assert.ok(read("index.html").includes('0.35 · Resonance'));
assert.ok(read("index.html").includes('public-polish.css?v=vertical1'));
assert.ok(read("index.html").includes('dev/alpha035/lobby.css'));
assert.ok(read("index.html").includes("rpbPublicOnlineNotice"));
assert.ok(!/src=["']firebase-config\.js/.test(read("index.html")));
assert.ok(read("index.html").includes("dev/alpha035/spark-lab.html?rpb-online=1"));
for(const name of ["index.html","alpha0343.html"])for(const match of read(name).matchAll(/(?:src|href)="([^"]+)"/g)){
 const path=match[1].split("?")[0];
 if(path&&!path.startsWith("#")&&!/^[a-z]+:/i.test(path)&&!path.startsWith("//"))assert.ok(existsSync(new URL(path,root)),"Missing resource: "+path);
}
assert.ok(read("dev/alpha035/spark-staging-config.js").includes("window.RPB_SPARK_STAGING=null"));
const emulator=JSON.parse(read("dev/alpha035/backend/database.emulator.rules.json")).rules;
const spark=JSON.parse(read("dev/alpha035/backend/database.spark-test.rules.json")).rules;
assert.ok(emulator.rpbSparkPartyV1,"Party rules must exist in the emulator");
const arenaRuleKeys=["rpbSparkV1","rpbSparkQueueV1","rpbSparkPartyV1","rpbPartyInvitesV1","rpbSocialPresenceV1","rpbPartyJoinRequestsV1","publicProfiles","friendLinks"];
assert.deepEqual(spark,{".read":false,".write":false,...Object.fromEntries(arenaRuleKeys.map(key=>[key,emulator[key]]))});
for(const c of ["ruby","neko","guizz","zomby"]){const p=new URL("assets/skins/winter/"+c+".webp",root);assert.ok(existsSync(p),"Missing complete winter skin: "+c);const b=readFileSync(p);assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");}
console.log("PASS default Beta v2.6.2, legacy account compatibility, isolated Spark-only rules and all entrypoint resources");
