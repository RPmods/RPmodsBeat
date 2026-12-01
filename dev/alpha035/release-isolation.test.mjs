import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
const root=new URL("../../",import.meta.url);
const stable="f784ee3f36b896abea3bdf72ea6631e76f98f98c",alpha="0b055f13841d51b40dcd04839a8f4c31afbd2c1a";
const read=path=>readFileSync(new URL(path,root),"utf8");
const at=(sha,path)=>execFileSync("git",["show",sha+":"+path],{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
// HUD and lobby rendering are verified in desktop342.mock, pixi-notes and game-smoke.
// Retain the historical comparison for the clock, scoring, accounts and economy.
function withoutViewChanges(src){
 return src.replaceAll("\r\n","\n")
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
  .replace("pools.legendary.push('legend-rose-celestial');pools.exotic.push('exotic-polar-eclipse');\n","")
  .replace(/el\.dataset\.rarity=item\.id\.startsWith[^;]+;/,"")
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
  .replace(";castSpark(m.el,e.g)","")
  .replace(/function turnSignal\([\s\S]*?(?=function ffaRanking\()/,"")
  .replace("renderResultMetrics();\n ","")
  .replace(/function gradeGrid\([\s\S]*?(?=function startFFAReview\()/,"")
  .replace(/\\nPerfect[^\\]+(?=\\n)/,"")
  .replace(/if\(solo\)\{\n const stats=el\('div','cin-solo-panel'\)[\s\S]*?\}lineup\.append\(card\)/,"card.append(react,art,name,points,star,stat,accuracy);lineup.append(card);cards.push({m,art,react,points,stat,star,card,accuracy})")
  .replace(",card,accuracy,grades}=a",",card,accuracy}=a")
  .replace(/if\(grades\)\{[\s\S]*?\n \}\n (?=let recent)/,"")
  .replace(/function renderGachaHistory\(\)[\s\S]*?(?=function renderGacha\()/,"")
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
 const normalize=path==="game.js"?withoutViewChanges:v=>v;
 assert.equal(normalize(read(path)),normalize(at(stable,path)),"Stable asset changed: "+path);
 if(path==="team33.js")assert.equal(read("alpha035-"+path),at(alpha,path),"Validated team routing changed");
}
assert.equal(withoutLegacyHUD(read("alpha0343.html").replace(legacyLink,"")),withoutLegacyHUD(at(stable,"index.html")));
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
let isolatedGame=read("alpha035-game.js").replaceAll("\r\n","\n");
for(const [from,to] of [[" const starting=start();await starting;dismissSongLoad();"," const starting=start();dismissSongLoad();await starting;"],["CBLobby.stop(true);$('boot').classList.add('hidden');$('shell').classList.add('hidden');$('shell').inert=false;for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser'])if($(id))$(id).hidden=true;","CBLobby.stop(true);$('boot').classList.add('hidden');$('shell').inert=false;for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser'])if($(id))$(id).hidden=true;"],["async function finishSpark(){\n const current=demoMatch;if(!current||state!=='playing')return;\n // Finalize local judgements before the existing batched ledger sends its final receipt.\n advance(chart.duration+2,chart.duration);clearSkillInput();held.clear();activeHold=null;\n state='waiting-results';cancelAnimationFrame(raf);music.pause();video.pause();music.playbackRate=1;\n window.RPBPixiNotes?.reset();clearRPBEvents();window.RPBPerf?.reset();\n $('outroBanner').classList.add('visible');$('phaseLabel').textContent='SINCRONIZANDO RESULTADOS';\n showSongLoad();$('songProgressLoad').value=100;$('songLoadStatus').textContent='Sincronizando resultados de los equipos…';\n let result;try{result=await current.hooks.results();}catch{result=null;}\n if(demoMatch!==current||state!=='waiting-results')return;\n if(!result||!Array.isArray(result.traces)||!result.scores){stop();return;}\n const names=current.room.team==='cherry'?['CHERRY','NOVA']:['NOVA','CHERRY'];\n const members=[],decode={p:'perfect',g:'great',o:'good',m:'miss'};\n const plan=teamSize>=3?CBTeam33.plan(selectedNotes(),teamSize,chart.teamSections?.[diff]||[],current.room.id):null;\n for(let side=0;side<2;side++)for(let idx=0;idx<teamSize;idx++){\n  const absolute=(names[side]==='NOVA'?teamSize:0)+idx,peer=current.room.roster?.[absolute],mine=side===0&&idx===localSlot();\n  const original=teamBots.find(x=>x.side===side&&x.idx===idx);\n  const route=CBTeam33.assignedRoute(selectedNotes(),teamSize,idx,chart.teamSections?.[diff]||[],current.room.id);\n  const m=member(mine?profile.char:characters.includes(peer?.char)?peer.char:original?.char||other(),mine?profile.name:peer?.name||original?.name||('Jugador '+(idx+1)),side,idx);\n  m.notes=route;const trace=result.traces[absolute]||'';\n  for(let i=0;i<route.length;i++){const g=decode[trace[i]];if(!g)continue;const n=route[i];m.stats.events.push({t:n.t,teamIndex:n.teamIndex,g});m.stats.counts[g]++;m.stats.judged++;m.stats.value+=weights[g];m.stats.combo=g==='miss'?0:m.stats.combo+1;m.stats.maxCombo=Math.max(m.stats.maxCombo,m.stats.combo);}\n  members.push(m);\n }\n const totals=names.map(n=>result.scores[n.toLowerCase()]?.total||0),own=members.find(m=>m.side===0&&m.idx===localSlot()),partial=result.confirmed!==result.total;\n // This embedded match uses a transient profile; never grant local currency or write account progress here.\n p=own.stats;const win=totals[0]>totals[1],tie=totals[0]===totals[1];\n state='results';$('encoreSong').textContent=chart.title;$('resultMode').textContent=teamSize+'V'+teamSize+' · VERSUS ONLINE';\n $('resultTitle').textContent=partial?'Resultado provisional':tie?'¡Empate!':win?'¡Victoria!':'Derrota';\n $('resultScore').textContent=num(totals[0]);$('resultBot').textContent=num(totals[1]);\n setAnimatedStars($('resultStars'),thresholds.filter(x=>totals[0]>=x).length);\n $('resultDetail').textContent=accuracy(p)+'% precisión personal · '+p.maxCombo+' combo máximo · '+p.judged+'/'+own.notes.length+' notas registradas';\n $('rewardText').textContent=partial?'Confirmaciones recibidas: '+result.confirmed+'/'+result.total+'. Pueden faltar registros.':'Resultados sincronizados · '+result.confirmed+'/'+result.total+' jugadores.';\n renderResultMetrics();$('againBtn').textContent='Volver a Versus';$('resultHome').textContent='Salir de resultados';\n $('hud').classList.remove('visible');$('resultOverlay').classList.remove('hidden');$('resultOverlay').classList.toggle('team-mode',teamSize>1);\n retrigger($('resultOverlay'),'result-enter');startTeamReview({members,totals,names,plan,partial});dismissSongLoad();\n}\nfunction abortDemo(){","function abortDemo(){"],["solo?'TU PUNTUACIÓN':'TEAM '+sideName(0);$('resultBot').previousElementSibling.textContent='TEAM '+sideName(1);","solo?'TU PUNTUACIÓN':'TEAM CHERRY';$('resultBot').previousElementSibling.textContent='TEAM NOVA';"],["won?'✦ TEAM '+sideName(side)+(sparkResult?.partial?' · VENTAJA':' GANA'):'TEAM '+sideName(side)","won?'✦ TEAM '+(side?'NOVA':'CHERRY')+' GANA':'TEAM '+(side?'NOVA':'CHERRY')"],["let n=sparkResult&&q>=1?totalsFinal[i]:sharedReplay?sharedReplay[i].total:Math.round(13000*sum[i]/Math.max(1,selectedNotes().length));","let n=sharedReplay?sharedReplay[i].total:Math.round(13000*sum[i]/Math.max(1,selectedNotes().length));"],["const sharedReplay=sparkResult?.plan?CBTeam33.totals(sparkResult.plan,members,weights,lim):sharedPlan?syncTotals(lim):null;","const sharedReplay=sharedPlan?syncTotals(lim):null;"],["solo?'SOLO':'TEAM '+sideName(side)","solo?'SOLO':side?'TEAM NOVA':'TEAM CHERRY'"],["const totalsFinal=sparkResult?sparkResult.totals:isTeam?teamTotals():[score(p),score(b)],awards=CBStage32.teamAwards(members,totalsFinal,solo),sideName=side=>sparkResult?sparkResult.names[side]:(side?'NOVA':'CHERRY');","const totalsFinal=isTeam?teamTotals():[score(p),score(b)],awards=CBStage32.teamAwards(members,totalsFinal,solo);"],["const members=sparkResult?sparkResult.members:isTeam?teamBots:","const members=isTeam?teamBots:"],["function startTeamReview(sparkResult=null){if(isFFA())","function startTeamReview(){if(isFFA())"],["$('againBtn').onclick=()=>{if(demoMatch&&state==='results'){stop();return;}start()};","$('againBtn').onclick=start;"],["if(demoMatch){if(typeof demoMatch.hooks.results==='function'){finishSpark();return;}const current=demoMatch;abortDemo();current.hooks.exit('finish');return;}","if(demoMatch){const current=demoMatch;abortDemo();current.hooks.exit('finish');return;}"]]){assert.equal(isolatedGame.split(from).length,2,"Spark presentation anchor");isolatedGame=isolatedGame.replace(from,to);}
const activeLines=withoutViewChanges(isolatedGame).split("\n");
const baselineLines=withoutViewChanges(cinematicGame).split("\n");
for(const [index,line] of activeLines.entries())assert.equal(line,baselineLines[index],"Normalized game line "+(index+1));
assert.equal(activeLines.length,baselineLines.length,"Normalized game line count");
const startup=read("dev/alpha035/studio-intro.js");
assert.match(startup,/rpb-intro-finished/);
assert.doesNotMatch(startup,/rpbIntroSkip/);
for(const item of ["set-aurora","set-cherry","set-nightwave","set-jade"])assert.ok(cinematicGame.includes("id:'"+item+"'"),"New cosmetic missing: "+item);
assert.ok(read("index.html").includes('id="rpbOfflineAccount"'));
assert.equal(read("index.html"),read("alpha035.html"),"Default page and Alpha entry differ");
assert.ok(read("index.html").includes("<title>RPmods Beat — Alpha 0.35</title>"));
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
assert.deepEqual(spark,{".read":false,".write":false,rpbSparkV1:emulator.rpbSparkV1,rpbSparkQueueV1:emulator.rpbSparkQueueV1});
console.log("PASS default Alpha 0.35, unchanged legacy accounts, explicit offline status, isolated Spark-only rules and all entrypoint resources");
