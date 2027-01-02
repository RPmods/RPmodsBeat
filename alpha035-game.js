'use strict';
(()=>{
const $=id=>document.getElementById(id), music=$('music'), video=$('bg');
let songId='aiscream';const songs=Object.create(null);for(const l of (Array.isArray(window.CHERRY_LEVELS)?window.CHERRY_LEVELS:[])){if(!l||l.eventOnly===true||typeof l.id!=='string'||!(/^[a-z0-9-]{1,60}$/).test(l.id)||!l.chart)continue;if(l.soloOnly){
 if(!l.variants||Object.values(l.variants).some(c=>CBChart.validate(c,true,{soloExpert:true}).errors.length))continue;
 songs[l.id]=l;
 continue;
}
let playable;try{playable=CBChart.withAlphaChords(l);}catch(e){console.warn('Ruta de acordes inválida',l.id,e);continue;}if(CBChart.validate(playable,true).errors.length)continue;let path=l.id==='aiscream'?'assets/aiscream/':l.id==='nakano'?'assets/nakano/':'assets/levels/'+l.id+'/';const candidate=RPBExpertRoutes.expand(l.id,playable);const expert=candidate&&!CBChart.validate(candidate,true).errors.length?candidate:null;const studio=window.RPBStudioRoutes?.build(l.id,playable);
const local=studio&&!CBChart.validate(studio,true,{soloExpert:true}).errors.length?studio:null;
if(studio&&!local)console.warn('Ruta local inválida',l.id);
songs[l.id]={chart:playable,local,localHash:local?chartHash(local):null,expert,expertHash:expert?RPBExpertRoutes.hash(chartHash(playable),expert):null,path,videoLite:l.chart.videoLite===true||l.id==='aiscream'||l.id==='nakano'}}if(!songs[songId])songId=Object.keys(songs)[0];if(!songId){alert('No hay niveles válidos. Revisa levels.js con Level Studio.');return;}let chart=songs[songId].chart;
const versusIds=Object.keys(songs).filter(id=>!songs[id].soloOnly);
// Singles use the local multi-lane engine. Keep them out of the shared room catalogue.
for(const entry of window.RPBSoloSingles||[]){
 if(songs[entry.id]||CBChart.validate(entry.chart,true,{soloExpert:true}).errors.length)continue;
 songs[entry.id]={...entry,local:entry.chart,localHash:chartHash(entry.chart),expertOnly:true};
}
const soloTrack=id=>!versusIds.includes(id);
const soloOnly=()=>!!songs[songId].soloOnly;
const coverFor=track=>track.cover||track.path+'cover.jpg';
let routeName='David',previousSong=songId,previousDiff;
const laneHolds=new Map();

const glyph={left:'←',down:'↓',up:'↑',right:'→'}, keys={ArrowLeft:'left',ArrowDown:'down',ArrowUp:'up',ArrowRight:'right',a:'left',s:'down',w:'up',d:'right'}, rows={idle:0,left:1,down:2,up:3,right:4,perfect:5,miss:6,victory:7};
const store={get(k,d){try{if(window.RPB_DEV_MODE)return JSON.parse(localStorage.getItem('rpb-alpha035-dev.'+k))??d;return JSON.parse(localStorage.getItem('cherrybeat04.'+k))??JSON.parse(localStorage.getItem('cherrybeat03.'+k))??JSON.parse(localStorage.getItem('cherrybeat02.'+k))??d}catch{return d}},set(k,v){if(k==='profile'&&window.RPBAccountProfile?.save(v))return;if(k==='profile'&&window.CBOnline?.active){window.CBOnline.save(v);return}try{localStorage.setItem((window.RPB_DEV_MODE?'rpb-alpha035-dev.':'cherrybeat04.')+k,JSON.stringify(v))}catch{}}};
const old=(()=>{try{if(window.RPB_DEV_MODE)return {};return JSON.parse(localStorage.getItem('cherrybeat.profile'))||{}}catch{return {}}})();
let profile={name:old.name||'Player',char:'ruby',matches:0,wins:0,best:{},history:[],...store.get('profile',{})}, settings={volume:40,lobbyVolume:15,offset:0,video:true,effects:true,speed:1,...store.get('settings',{})};profile.best=profile.best||{};if(profile.chartVersion!==5){profile.legacyBest={...profile.best};profile.best={};profile.chartVersion=5;}profile.coins=Number.isFinite(profile.coins)?Math.max(0,Math.floor(profile.coins)):150;profile.owned=Array.isArray(profile.owned)?profile.owned:[];profile.looks=profile.looks||{};settings.controlMode=settings.controlMode||'classic';settings.bindings=settings.bindings||{left:'ArrowLeft',down:'ArrowDown',up:'ArrowUp',right:'ArrowRight'};const {ids:characters,names:charNames}=RPBArtists;RPBArtists.migrate(profile);profile.tickets=Math.max(0,Math.floor(Number(profile.tickets)||0));profile.gachaHistory=Array.isArray(profile.gachaHistory)?profile.gachaHistory:[];profile.best??={};profile.history??=[];let held=new Set(),activeHold=null,resumeGrace=0;const poseNames=['idle','ready','left','right','up','down','perfect','miss','victory','rest-sway','rest-breathe','rest-bow'];const preloaded=[];
// Device preferences are local to this browser, never part of the online chart hash.
const detectedDevice=()=>{
 const ua=navigator.userAgent;
 if(/Android|iPhone|iPad|iPod|RPBMobile/i.test(ua)||navigator.userAgentData?.mobile)return 'mobile';
 if(/Windows|CrOS/i.test(ua))return 'pc';
 return navigator.maxTouchPoints>0&&(matchMedia('(pointer: coarse)').matches||navigator.platform==='MacIntel')?'mobile':'pc';
};
const previousDevice=settings.deviceProfile;
settings.deviceProfile=detectedDevice();
if(settings.deviceProfile==='pc')settings.touchMode='off';
if(/RPBMobile\//.test(navigator.userAgent))document.documentElement.dataset.nativeApp='android';
// Preserve independent video preferences across profile changes; migrate old single setting once.
const validVideoQuality=(q)=>q==='lite'||q==='hd';
settings.videoQualityByDevice={pc:'hd',mobile:'lite',...Object.fromEntries(['pc','mobile'].filter(k=>validVideoQuality(settings.videoQualityByDevice?.[k])).map(k=>[k,settings.videoQualityByDevice[k]]))};
if(validVideoQuality(settings.videoQuality)&&['mobile','pc'].includes(previousDevice))settings.videoQualityByDevice[previousDevice]=settings.videoQuality;
settings.videoQuality=settings.videoQualityByDevice[settings.deviceProfile];
let draftVideoQuality={...settings.videoQualityByDevice};
function videoFile(id,quality){return quality==='lite'&&songs[id]?.videoLite?'background-lite.mp4':'background.mp4'}
function applyDevice(){
 const mobile=settings.deviceProfile==='mobile',game=$('game');
 document.documentElement.dataset.device=settings.deviceProfile;
 RPBRenderPreferences.migrate(settings);RPBRenderPreferences.apply(settings,settings.deviceProfile);
 delete settings.pcLane;delete settings.mobileLane;
 settings.mobileParticles=settings.mobileParticles!==false;settings.mobileFilters=settings.mobileFilters===true;settings.mobileMotion=settings.mobileMotion===true;settings.mobileMainMotion=settings.mobileMainMotion!==false;settings.mobileHudEffects=settings.mobileHudEffects===true;settings.mobileReplayMotion=settings.mobileReplayMotion===true;settings.mobileHudLite=settings.mobileHudLite!==false;settings.pcParticles=settings.pcParticles!==false;settings.pcFilters=settings.pcFilters!==false;settings.pcMotion=settings.pcMotion!==false;settings.pcMainMotion=settings.pcMainMotion!==false;settings.pcHudEffects=settings.pcHudEffects!==false;settings.pcReplayMotion=settings.pcReplayMotion!==false;settings.pcHudLite=settings.pcHudLite===true;settings.gradeFade=settings.gradeFade!==false;settings.mobileGradeGlow=settings.mobileGradeGlow===true;settings.pcGradeGlow=settings.pcGradeGlow!==false;settings.mobileTeamGrades=settings.mobileTeamGrades===true;settings.pcTeamGrades=settings.pcTeamGrades!==false;
 game.dataset.lane='vertical';game.dataset.mobileLayout=mobile?'yes':'no';game.dataset.mobileFilters=(mobile?!settings.mobileFilters:!settings.pcFilters)?'off':'on';game.dataset.mobileMotion=(mobile?!settings.mobileMotion:!settings.pcMotion)?'reduced':'full';game.dataset.mobileHudEffects=(mobile?!settings.mobileHudEffects:!settings.pcHudEffects)?'off':'on';game.dataset.gradeGlow=(mobile?settings.mobileGradeGlow:settings.pcGradeGlow)?'on':'off';
 $('deviceProfile').value=settings.deviceProfile;$('videoQuality').value=settings.videoQuality;$('videoQuality').disabled=!$('videoEnabled').checked;
 $('mobileOptions').hidden=!mobile;$('mobileParticles').checked=settings.mobileParticles;$('mobileFilters').checked=settings.mobileFilters;$('mobileMotion').checked=settings.mobileMotion;$('mobileMainMotion').checked=settings.mobileMainMotion;$('mobileHudEffects').checked=settings.mobileHudEffects;$('mobileReplayMotion').checked=settings.mobileReplayMotion;$('mobileHudLite').checked=settings.mobileHudLite;$('pcOptions').hidden=mobile;for(const key of ['pcParticles','pcFilters','pcMotion','pcMainMotion','pcHudEffects','pcReplayMotion','pcHudLite','gradeFade','mobileGradeGlow','pcGradeGlow','mobileTeamGrades','pcTeamGrades'])$(key).checked=!!settings[key];
 noteGeometry=null;
}
// Space is reserved for the personal skill; migrate only conflicting legacy bindings.
if(Object.values(settings.bindings).includes(' ')){let used=new Set(Object.values(settings.bindings));for(const d of ['left','down','up','right'])if(settings.bindings[d]===' '){let k=[{left:'ArrowLeft',down:'ArrowDown',up:'ArrowUp',right:'ArrowRight'}[d],...['a','s','w','d','j','k','i','l']].find(x=>!used.has(x));settings.bindings[d]=k;used.add(k)}store.set('settings',settings)}
// Five-second reserve: full charge unlocks it; releasing pauses consumption.
const SKILL={duration:5,charge:{perfect:2.5,great:1.6,good:.8,miss:0}},drain=100/SKILL.duration;
const freshSkill=()=>({charge:0,unlocked:false,active:false,start:-Infinity,end:-Infinity,autoCount:0,uses:0,sources:new Set(),hudKey:''});
let skill=freshSkill(),noteGeometry=null,botSeed='preview',pendingBotSeed=null;
function skillActive(raw){return skill.active&&raw>=skill.start&&raw<skill.end}
function skillTick(raw){if(!skill.active)return;skill.charge=Math.max(0,Math.min(100,(skill.end-raw)*drain));if(raw>=skill.end){skill.active=false;skill.unlocked=false;skill.charge=0}}
function endSkill(raw){if(skill.active){skillTick(raw);skill.end=Math.min(skill.end,raw);skill.active=false}}
function clearSkillInput(){skill.sources.clear();endSkill(music.currentTime);for(const h of laneHolds.values())h.assisted=false;if(activeHold?.assisted){activeHold.usedAssist=true;activeHold.assisted=false}}
function resetSkill(){skill=freshSkill();skillHUD(0)}
function skillDown(source){
 if(demoMatch||soloOnly())return;
 if(state!=='playing'||music.paused||music.currentTime<hudStart()||$('hud').classList.contains('cinematic-rest')||skill.sources.has(source))return;
 const raw=music.currentTime,t=raw-settings.offset/1000;advance(t,raw);skill.sources.add(source);
 if(skill.active||!skill.unlocked||skill.charge<=0||raw>=CBChart.endFor(chart,diff)||!activeHold&&!notes[cursor])return;
 skill.start=raw;skill.end=raw+skill.charge/drain;skill.active=true;skill.uses++;
 for(const h of laneHolds.values())h.assisted=h.usedAssist=true;
 if(activeHold){activeHold.assisted=true;activeHold.usedAssist=true}retrigger($('skillPanel'),'skill-burst');skillHUD(raw)
}
function skillUp(source){if(!skill.sources.has(source))return;const raw=music.currentTime;
 if(state==='playing'&&skill.sources.size===1)advance(raw-settings.offset/1000,raw);
 skill.sources.delete(source);
 if(!skill.sources.size){endSkill(raw);if(independentLanes())return advance(raw-settings.offset/1000,raw);if(activeHold?.assisted){activeHold.usedAssist=true;activeHold.assisted=false;if(!held.has(activeHold.n.d))resolveHold(false,raw)}}skillHUD(raw)
}
function skillHUD(raw){const panel=$('skillPanel');if(!panel)return;if(skill.charge>=100)skill.unlocked=true;
 const active=skillActive(raw),ready=!soloOnly()&&skill.unlocked&&skill.charge>0,amount=soloOnly()?0:Math.max(0,skill.charge),value=ready?(amount/drain).toFixed(1)+' s':Math.floor(amount)+'%';
 const status=soloOnly()?'SIN BEAT SURGE · EVENTO':settings.deviceProfile==='mobile'?(active?'SUELTA PARA PAUSAR':ready?'MANTÉN PARA USAR':'CARGA CON ACIERTOS'):
  active?'AUTO PERFECT · SUELTA PARA PAUSAR':ready?'MANTÉN PARA USAR · SUELTA PARA GUARDAR':'CARGA CON ACIERTOS';
 const key=[active,ready,value,Math.floor(amount),status].join('|');if(skill.hudKey===key)return;skill.hudKey=key;
 panel.dataset.state=active?'active':ready?'ready':'charge';$('skillFill').style.width=amount.toFixed(1)+'%';$('skillHoldFill').style.width='0%';$('skillValue').textContent=value;$('skillStatus').textContent=status;$('skillButton').setAttribute('aria-disabled',String(!ready));$('game').classList.toggle('skill-live',active)
}
window.addEventListener('resize',()=>{noteGeometry=null});
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{noteGeometry=null}).observe($('runway'));

let practiceRun=null,practiceCurve=null,scrollOrigin=0;
let chartMinGap=.19,domNotesActive=false;let diff='normal',botLevel='standard',mode='normal',state='menu',pageId='home',run=0,raf=0,queueTimer=0,notes=[],botEvents=[],cursor=0,spawn=0,botCursor=0,lastSync=0,lastHud=0,p,b,prevPhase='',lastTime=0;
let sharedPlan=null,sharedCache=null;let teamSize=1,teamNotes=[],teamBots=[],botTeamCursor=0,teamEventList=[],teamCards=[],teamLastPaint=-1,teamReviewFrame=0,spinBusy=false;let reviewRaf=0,reviewToken=0,reviewDone=false,shopFilter='all',slot='all',dressChar=profile.char,shopFocusId='exotic-galaxy',draftMode='classic',draftBindings={},bindingDir=null;const celebration=new Audio();celebration.preload='auto';let celebrationEpoch=0,celebrationRaf=0,celebrationPending=false;const resultLife=CBResult321.create({onMusic:()=>playCelebration(),onReveal:()=>revealWinner(),onCountdown:n=>{$('resultCountdown').textContent='Regreso al lobby en '+n+' s'},onExit:()=>{if(state==='results')returnToMenu(mode==='versus'?'versus':'play')}});

const windows={easy:[.065,.115,.175,.210],normal:[.045,.085,.135,.180],hard:[.030,.060,.105,.150]}, weights={perfect:1,great:.8,good:.5,miss:0}, thresholds=[2600,5200,7800,10400,11700];
const fresh=()=>({value:0,judged:0,combo:0,maxCombo:0,stars:0,counts:{perfect:0,great:0,good:0,miss:0},pose:null,extra:0,events:[]});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), fmt=t=>`${Math.floor(Math.max(0,t)/60)}:${String(Math.floor(Math.max(0,t)%60)).padStart(2,'0')}`, other=()=>characters.find(c=>c!==profile.char), pad=s=>String(s).padStart(5,'0'), num=s=>s.toLocaleString('es-PE');
const score=s=>notes.length?Math.round(13000*s.value/notes.length):0, accuracy=s=>s.judged?Math.round(s.value/s.judged*100):100, starCount=s=>thresholds.filter(x=>score(s)>=x).length, stars=n=>'★'.repeat(n)+'☆'.repeat(5-n), eliteOutfits=['legend-nebula','legend-rose','legend-midnight','exotic-galaxy'];
const animatedStarsMarkup=n=>Array.from({length:5},(_,i)=>`<span class="result-star ${i<n?'lit':'dim'}" style="--star-delay:${i*0.11}s">★</span>`).join('');
function setAnimatedStars(el,n){if(!el)return;el.dataset.count=n;el.innerHTML=animatedStarsMarkup(n)};
function expandedExpert(){
 const {expert,expertHash}=songs[songId];
 return diff==='hard'&&expert&&!onlineMatch&&!onlinePreparing&&(!demoMatch||demoMatch.room.config.hash===expertHash);
}
function localExpert(){
 return diff==='hard'&&!onlinePreparing&&!onlineMatch&&!demoMatch&&songs[songId].local;
}
function independentLanes(){return soloOnly()||!!localExpert()}
function selectChart(){
 const entry=songs[songId];
 chart=localExpert()||entry.variants?.[routeName]||entry.chart;
}
function selectedNotes(){return (localExpert()||(expandedExpert()?songs[songId].expert:chart)).charts[diff]}
function rankHash(id,difficulty){
 const entry=songs[id];
 return (difficulty==='hard'&&(entry.localHash||entry.expertHash))||chartHash(entry.chart);
}
function arenaNotes(){return demoMatch&&diff==='hard'?RPBSparkCore.roomLanes(selectedNotes(),demoMatch.room.id):mode==='versus'&&diff==='hard'&&!demoMatch&&!onlineMatch&&botSeed?RPBSparkCore.roomLanes(selectedNotes(),botSeed):selectedNotes();}
let demoMatch=null;
let onlineMatch=null, onlinePreparing=false, finishWaiting=false, onlineTimer=0, forfeitWin=false;const localSlot=()=>demoMatch?.room.slot??onlineMatch?.slot??0;const isFFA=()=>onlineMatch?.meta?.kind==='ffa'||!!onlineMatch?.meta?.quickDuel;const rivalNames=['LunaVex','AsterNoir','MikaPulse','RenEcho','SoraLynx'],allyNames=['NaviRose','KaiTempo','YumiNova','RinSky','EchoMint'];const rivalName=i=>rivalNames[i%5];function matchNotes(){if(demoMatch)return CBTeam33.assignedRoute(arenaNotes(),teamSize,localSlot(),chart.teamSections?.[diff]||[],demoMatch.room.id);if(isFFA())return selectedNotes();return mode==='versus'&&teamSize>1?(sharedPlan?.routes||splitRoutes(arenaNotes(),teamSize))[localSlot()]:arenaNotes()}
function renderSongDensity(notes,duration){
 const density=$('songDensity'),segments=24;
 const counts=Array(segments).fill(0);
 for(const note of notes){
  const index=Math.min(segments-1,Math.max(0,Math.floor(note.t/duration*segments)));
  counts[index]++;
 }
 if(!density.children.length)for(let i=0;i<segments;i++)density.append(document.createElement('i'));
 const peak=Math.max(1,...counts);
 for(let i=0;i<segments;i++)density.children[i].style.setProperty('--note-load',String(counts[i]/peak));
 $('songChartDuration').textContent=fmt(Math.round(duration));
}
function updateDiff(){
 const solo=soloOnly(),fixed=soloTrack(songId);
 if(fixed)diff='hard';
 selectChart();
 $('rankOpen').disabled=fixed;
 $('difficultyLabel').textContent=solo?'Ruta · Experto':fixed?'Solo · Experto':'Dificultad';
 for(const button of document.querySelectorAll('[data-solo-route]')){
  button.hidden=!solo;
  button.classList.toggle('selected',button.dataset.soloRoute===routeName);
  button.setAttribute('aria-pressed',String(button.dataset.soloRoute===routeName));
 }
 for(const button of document.querySelectorAll('[data-diff]')){
  button.hidden=fixed&&button.dataset.diff!=='hard';
  button.disabled=fixed;
  const selected=button.dataset.diff===diff;
  button.classList.toggle('selected',selected);
  button.setAttribute('aria-pressed',String(selected));
 }
 $('vsDiff').value=diff;
 const notes=selectedNotes(),holds=notes.filter(n=>n.hold).length,timing=windows[diff][0]*1000;
 $('songNoteCount').textContent=notes.length;
 $('songHoldCount').textContent=holds;
 $('songTiming').textContent='±'+timing+' ms';
 $('chartInfo').textContent=`${notes.length} movimientos · ${holds} sostenidas · Perfect ±${timing} ms · ${CBChart.phrasesFor(chart,diff).length} secciones estimadas`+(solo?' · Práctica sin premios · Entra a Versus desde Eventos para competir':'');
 renderSongDensity(notes,chart.duration);
}
function setSprite(el,id,custom=true){el.classList.remove(...characters);el.classList.add(id);el.dataset.character=id;el.dataset.custom=custom?'yes':'no';el.dataset.pose='';el.classList.remove('motion-mounted','motion-ready');el.style.backgroundImage='';el.style.transform='';el.replaceChildren();paint(el,id,'idle',custom,peerAppearance.get(el))}
function syncProfile(){profile.name=String(profile.name||'Player').slice(0,24);$('headerName').textContent=profile.name;$('vsPlayerName').textContent=profile.name;$('nameInput').value=profile.name;$('statMatches').textContent=profile.matches;$('statWins').textContent=profile.wins;const bestScores=Object.values(profile.best||{}).filter(Number.isFinite);$('statBest').textContent=bestScores.length?num(Math.max(...bestScores)):'—';for(let id of ['profileSprite','vsPlayerSprite'])setSprite($(id),profile.char);setSprite($('vsBotSprite'),other(),false);$('walletCount').textContent=num(profile.coins);$('rpbCrystalBalance').textContent=num(profile.tickets);$('rpbShardBalance').textContent=num(Math.max(0,Number(profile.rpbGacha?.shards)||0));const seasonXP=Math.max(0,Number(profile.rpbProgress?.seasonXP)||0);$('rpbLobbyLevel').textContent='Nivel '+Math.min(50,1+Math.floor(seasonXP/1000));$('rpbLobbyXP').value=seasonXP>=49000?1000:seasonXP%1000;$('shopBalance').textContent=num(profile.coins)+' BC';if($('shopBalanceLarge'))$('shopBalanceLarge').textContent=num(profile.coins)+' Beat Coins';document.querySelectorAll('.hero-sprite,.character-art').forEach(el=>paint(el,el.dataset.charArt||characters.find(c=>el.classList.contains(c))||'ruby','idle',false));document.querySelectorAll('[data-char]').forEach(e=>{let on=e.dataset.char===profile.char;e.classList.toggle('selected',on);e.querySelector('.charlabel').textContent=on?'EQUIPADO':'EQUIPAR'});$('ticketBalance').textContent=profile.tickets+' BCR';renderArena();renderGachaHistory();if(window.RPB_DEV_MODE)window.dispatchEvent(new Event('rpb-profile-updated'))}
function renderHistory(){
 const root=$('historyList');
 root.replaceChildren();
 const matches=Array.isArray(profile.history)?profile.history.slice(0,8).filter(h=>h&&typeof h==='object'):[];
 if(!matches.length){root.textContent='Aún no hay partidas terminadas.';return;}
 for(const h of matches){
  const row=document.createElement('article'),info=document.createElement('div'),song=document.createElement('b'),meta=document.createElement('small'),score=document.createElement('strong'),result=document.createElement('span');
  row.className='history-row';
  result.className='history-result';
  result.textContent=h.result||'Partida';
  row.dataset.result=String(h.result||'').startsWith('Victoria')?'win':h.result==='Derrota'?'loss':h.result==='Práctica'?'solo':'other';
  song.textContent=songs[h.song]?.variants?.[h.route]?.title||songs[h.song]?.chart.title||h.song||'AI♡SCREAM！';
  const difficulty={easy:'Fácil',normal:'Difícil',hard:'Experto'}[h.diff];
  meta.textContent=[h.mode||'1v1',difficulty,Number.isFinite(Number(h.acc))?h.acc+'% de precisión':null].filter(Boolean).join(' · ');
  score.textContent=num(Number(h.score)||0)+(h.mode==='Solo'||!(Number(h.bot)>=0)?'':' / '+num(Number(h.bot)));
  info.append(song,meta);
  row.append(info,result,score);
  root.append(row);
 }
}
function page(id){if(id==='versus'&&soloTrack(songId))pickSong(previousSong);$('gachaReveal')?.classList.add('hidden');if(id==='characters')id='inventory';pageId=id;document.querySelectorAll('.page').forEach(e=>e.classList.toggle('active',e.id===id));document.querySelectorAll('.nav[data-page]').forEach(e=>e.classList.toggle('active',e.dataset.page===id));$('crumb').textContent={home:'Inicio',play:'Jugar',versus:'Versus',characters:'Personajes',profile:'Perfil',shop:'Tienda',inventory:'Vestidor',gacha:'Gacha'}[id];if(id==='profile')renderHistory();if(id==='shop')renderShop();if(id==='gacha')renderGacha();if(id==='inventory'){dressChar=profile.char;slot='all';document.querySelectorAll('#inventoryFilters [data-slot]').forEach(x=>x.classList.toggle('selected',x.dataset.slot==='all'));renderInventory()}document.querySelector('.main').scrollTop=0;window.scrollTo(0,0)}
function applySettings(){settings.lobbyVolume=Number.isFinite(Number(settings.lobbyVolume))?Math.max(0,Math.min(100,Number(settings.lobbyVolume))):15;$('lobbyVolume').value=settings.lobbyVolume;$('lobbyVolValue').value=settings.lobbyVolume+'%';CBLobby.setVolume(settings.lobbyVolume/100);music.volume=clamp(Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.4,0,1);video.style.visibility=settings.video?'visible':'hidden';if(!settings.video)video.pause();$('volume').value=settings.volume;$('offset').value=settings.offset;$('volValue').value=settings.volume+'%';$('offsetValue').value=settings.offset+' ms';$('videoEnabled').checked=settings.video;$('effectsEnabled').checked=settings.effects;applyDevice();$('speed').value=settings.speed;$('speedValue').value=settings.speed+'×';$('game').classList.toggle('reduced',!settings.effects);$('controlHint').textContent=(settings.controlMode==='classic'?'CLÁSICO · FLECHAS':settings.controlMode==='advanced'?'AVANZADO · WASD':'TECLAS PERSONALIZADAS')+' · MANTÉN LAS BARRAS';$('touchMode').value=settings.touchMode||'auto';$('game').dataset.touch=settings.touchMode||'auto';document.querySelectorAll('[data-key]').forEach(e=>{e.textContent=glyph[e.dataset.key];e.setAttribute('aria-label',e.dataset.key)});$('verticalTargets').querySelectorAll('[data-dir]').forEach(e=>{e.dataset.keyLabel=settings.controlMode==='classic'?'':keyLabel(settings.bindings[e.dataset.dir])})}
video.addEventListener('error',()=>{if(state==='playing'&&settings.video)video.style.visibility='hidden';});
let rpbEventPlayer=null;
function clearRPBEvents(){rpbEventPlayer?.clear();rpbEventPlayer=null;const box=$('rpbEventCaption');box.hidden=true;box.replaceChildren();delete $('game').dataset.rpbLight;}
function prepareRPBEvents(){clearRPBEvents();if(!window.RPBEvents||!chart.events)return;try{rpbEventPlayer=RPBEvents.controller(chart,diff,frame=>{const box=$('rpbEventCaption');box.hidden=!frame.text;box.replaceChildren();if(frame.text){if(frame.text.speaker){const speaker=document.createElement('strong');speaker.textContent=frame.text.speaker;box.append(speaker)}const text=document.createElement('span');text.textContent=frame.text.text;box.append(text)}if(frame.light)$('game').dataset.rpbLight=frame.light.tone;else delete $('game').dataset.rpbLight})}catch(e){console.warn('Invalid cosmetic event timeline',e)}}
function reset(){selectChart();window.RPBEncore?.reset();delete $('game').dataset.judgement;practiceCurve=practiceRun?RPBRhythmTools.scrollCurve(practiceRun.scrollMode,practiceRun.end-practiceRun.start):null;scrollOrigin=practiceRun?.start||0;if(diff==='hard'&&!onlineMatch&&!onlinePreparing){const flow=RPBRhythmTools.expertFlow(practiceRun?.route||selectedNotes(),practiceRun?practiceRun.scrollMode:'wave');practiceCurve=flow.curve;scrollOrigin=flow.origin;}window.RPBAdaptiveMotion?.reset();RPBRouteIndex.clear();window.RPBPixiNotes?.reset();prepareRPBEvents();forfeitWin=false;endReview();resetSkill();noteGeometry=null;botSeed=demoMatch?.room.id||onlineMatch?.code||pendingBotSeed||String(Math.random())+'|'+Date.now();pendingBotSeed=null;const botRoster=CB31.roster(botSeed);allyNames.splice(0,5,...botRoster.slice(0,5));rivalNames.splice(0,5,...botRoster.slice(5));for(let id of ['pStars','bStars']){let e=$(id);e.dataset.liveCount='0';e.replaceChildren();}$('game').classList.remove('is-paused');$('game').classList.toggle('chart-intro',hudStart()>0);$('hud').classList.remove('outro','exit-stage','cinematic-rest','cinematic-return');$('game').classList.remove('cinematic-rest');$('hud').querySelector('.rhythm').inert=false;$('game').dataset.mode=mode==='normal'?'solo':teamSize>1?'team':'duel';$('game').dataset.teamSize=String(teamSize);$('game').dataset.online=onlineMatch?'yes':'no';$('game').dataset.demo=demoMatch?'yes':'no';$('game').dataset.ffa=isFFA()?'yes':'no';$('game').dataset.quickDuel=onlineMatch?.meta?.quickDuel?'yes':'no';$('game').style.setProperty('--ffa-count',teamSize);$('ffaRanks').classList.toggle('hidden',!isFFA());$('ffaRanks').replaceChildren();$('squadStrip').style.setProperty('--slots',teamSize);$('allyStrip').style.setProperty('--slots',teamSize);$('enemyStrip').style.setProperty('--slots',teamSize);$('teamReview').classList.add('hidden');$('teamWinner').classList.add('hidden');$('reviewStage').classList.remove('hidden');$('winnerStage').classList.remove('team-result');$('resultOverlay').classList.remove('team-mode');document.querySelector('.livebadge').textContent=mode==='normal'?'● PRÁCTICA':teamSize>1?'● '+teamSize+'V'+teamSize+(onlineMatch?' · CO-OP / SIMULADO':' · Simulado'):'● DUELO · SIMULADO';$('intro').classList.remove('leaving');$('winnerStage').classList.add('hidden');$('reviewStage').classList.remove('hidden');sharedPlan=!demoMatch&&mode==='versus'&&teamSize>=3&&!isFFA()?CBTeam33.plan(arenaNotes(),teamSize,CBChart.teamSectionsFor(chart,diff),botSeed):null;sharedCache=null;$('teamBonus').classList.toggle('hidden',!sharedPlan);$('game').dataset.teamSync=sharedPlan?'yes':'no';$('teamBonus').textContent='SINCRONÍA · +0 / +0';notes=(practiceRun?(practiceRun.randomLanes?RPBRhythmTools.randomRoute(practiceRun.route):practiceRun.route):matchNotes()).map((n,i)=>({...n,id:i,done:!!demoMatch?.confirmed.has(i),el:null}));if(!onlineMatch&&!onlinePreparing||mode==='versus'&&diff==='hard'){RPBRhythmTools.markRush(notes,diff,arenaNotes(),mode==='versus');if(practiceCurve)for(const n of notes)if(n.rush)n.rush=Math.min(n.rush,Math.max(1.12,2.35/practiceCurve.rate(n.t-scrollOrigin)));}chartMinGap=notes.slice(1).reduce((g,n,i)=>Math.min(g,Math.max(.045,n.t-notes[i].t)),Infinity);cursor=spawn=botCursor=0;held.clear();laneHolds.clear();activeHold=null;resumeGrace=0;$('holdStatus').textContent='';$('outroBanner').classList.remove('visible');p=fresh();b=fresh();setupTeams();prevPhase='';lastSync=lastHud=lastTime=0;$('notesLayer').replaceChildren();$('pParticles').replaceChildren();$('bParticles').replaceChildren();for(let id of ['pFeedback','bFeedback','starToast']){const e=$(id);e._gradeAnim?.cancel();e._gradeMove?.cancel();clearTimeout(e._gradeTimer);e.classList.remove('show','grade-fallback')}$('boardTurnCount').dataset.value='';$('boardTurnCount').replaceChildren();hitFX.reset();buttonTargets.clear();$('boardTurnCount').classList.remove('count-pop','go');document.querySelectorAll('.player-dancer>.turn-count,.local-player>.turn-count').forEach(e=>e.remove());$('verticalTargets').dataset.dir='none';$('verticalTargets').classList.remove('holding');$('verticalTargets').querySelectorAll('span').forEach(el=>el.classList.remove('hit','bad'));$('timingLabel').textContent='TIMING · —';$('hud').classList.remove('visible');$('tint').classList.remove('visible');$('intro').classList.add('visible');$('pauseOverlay').classList.add('hidden');$('resultOverlay').classList.add('hidden');$('playerName').textContent=mode==='versus'&&teamSize>1?'TEAM CHERRY':profile.name.toUpperCase();document.querySelector('.enemy .scorelabel b').textContent=mode==='versus'&&teamSize>1?'TEAM NOVA':rivalName(0).toUpperCase();$('pTag').textContent=profile.name.toUpperCase();document.querySelector('.bot-dancer b').textContent=rivalName(0);setSprite($('pSprite'),profile.char);const rival=demoRival(),rivalChar=characters.includes(rival?.char)?rival.char:other(),rivalArt=$('bSprite');
 peerAppearance.delete(rivalArt);if(rival)peerAppearance.set(rivalArt,RPBArtists.equippedLook(rivalChar,rival.look));
 setSprite(rivalArt,rivalChar,false);setFrame($('pSprite'),0,0);setFrame($('bSprite'),0,0);$('restLabel').classList.remove('visible');updateHud(0);applySettings();
 // Deterministic bot timing errors, never based on player input or score. Same judgement function as player.
 botEvents=(!demoMatch&&mode==='versus'&&teamSize===1?notes:[]).map((n,i)=>{const w=windows[diff],delta=CB31.botDelta(botSeed,botLevel,1,0,i,w);return {n,delta,at:n.t+(n.hold||0)+Math.max(0,delta)}}).sort((a,b)=>a.at-b.at);

}
function stop(deferLobby=false){closePrologue?.();window.SynthDuel?.reset();if(songId==='synth-wars'){music.pause();music.removeAttribute('src');music.load();celebration.pause();celebration.removeAttribute('src');celebration.load();for(const url of mediaURLs)URL.revokeObjectURL(url);mediaURLs=[];cachedSong='';}$('synthBackdrop').hidden=true;practiceRun=null;practiceCurve=null;music.playbackRate=1;video.playbackRate=1;if(demoMatch){const current=demoMatch;abortDemo();current.hooks.exit("exit");return;}window.RPBPixiNotes?.reset();clearRPBEvents();window.RPBPerf?.reset();clearTimeout(onlineTimer);if(onlineMatch||onlinePreparing){window.CBOnline.leave();onlineMatch=null;onlinePreparing=false;}finishWaiting=false;clearSkillInput();endReview();run++;cancelAnimationFrame(raf);music.pause();video.pause();state='menu';$('game').classList.remove('cinematic-rest','chart-intro');$('hud').querySelector('.rhythm').inert=false;$('hud').classList.remove('cinematic-rest','cinematic-return');if(!deferLobby)CBLobby.play();try{music.currentTime=0;video.currentTime=0}catch{};$('intro').classList.remove('local-prelude','leaving','visible');$('game').classList.add('hidden');$('shell').classList.remove('hidden')}
let rpbRunId='';

async function showTrackTitle(id){
 // The title is a presentation before the music clock, not a section of the chart.

 const intro=$('intro'),reduced=menuReducedMotion.matches,mobile=settings.deviceProfile==='mobile';
 const clock=demoMatch?()=>demoMatch?.hooks.now()??Infinity:onlineMatch?()=>CBOnline.now():()=>performance.now();
 const deadline=demoMatch?.room.startAt??onlineMatch?.startAt??(clock()+4800);
 const valid=()=>id===run&&state==='loading';
 const waitUntil=async time=>{while(valid()&&clock()<time)await new Promise(resolve=>setTimeout(resolve,Math.min(50,Math.max(1,time-clock()))));};
 const finish=()=>{intro.classList.remove('local-prelude','leaving','visible');intro.setAttribute('aria-hidden','true');};
 intro.dataset.song=songId;
 window.RPBEvolution?.prepareTitle(intro);
 intro.dataset.mode=mode==='normal'?'solo':'versus';
 $('game').dataset.rpbMotion=String(settings.effects&&(mobile?settings.mobileHudEffects:settings.pcHudEffects!==false));
 $('soloNowMode').textContent={easy:'Fácil',normal:'Difícil',hard:'Experto'}[diff]+' · '+Math.round(chart.bpm)+' BPM';
 // A late join/recovery must not consume song time or hide playable notes.
 const left=deadline-clock();
 if(left<800){finish();$('songLoad').classList.add('hidden');await waitUntil(deadline);return;}
 const fade=Math.min(reduced?180:700,Math.max(180,left-450));
 intro.style.setProperty('--track-title-fade',fade+'ms');
 intro.classList.remove('leaving','title-enter');intro.classList.add('local-prelude','visible');intro.setAttribute('aria-hidden','false');
 // Commit the black title surface behind the loading screen before its fade.
 void intro.offsetWidth;
 // Online participants share a deadline; do not start the title more than 4.8s early.
 await waitUntil(Math.max(clock(),deadline-4800));
 if(!valid())return;
 dismissSongLoad();
 // Reveal the title during the loader handoff; leave the rest of the shared time for the title.
 await waitUntil(Math.min(deadline-fade,clock()+Math.min(reduced?140:460,Math.max(0,deadline-fade-clock()))));
 if(!valid())return;
 intro.classList.add('title-enter');
 await waitUntil(deadline-fade);
 if(!valid())return;
 intro.classList.add('leaving');
 await waitUntil(deadline);
 if(!valid())return;
 finish();
}
function refreshSoloTrack(){
 const values={soloNowPerfect:p.counts.perfect,soloNowGreat:p.counts.great,soloNowGood:p.counts.good,
  soloNowMiss:p.counts.miss,soloNowCombo:p.maxCombo,soloNowAccuracy:p.judged?accuracy(p)+'%':'—',
  soloNowJudged:p.judged+' / '+notes.length};
 for(const [key,value] of Object.entries(values)){
  const node=$(key),text=String(value);
  if(node.textContent!==text)node.textContent=text;
 }
 const bar=$('soloNoteProgress'),max=Math.max(1,notes.length);
 if(bar.max!==max)bar.max=max;
 if(bar.value!==p.judged)bar.value=p.judged;
}


let closePrologue=null;
function prologue(){
 const wrap=$('synthPrologue'),clip=wrap.querySelector('video'),skip=wrap.querySelector('button');
 return new Promise(resolve=>{
  const done=()=>{
   clearTimeout(timeout);closePrologue=null;clip.onended=clip.onerror=skip.onclick=clip.onplaying=null;
   clip.ontimeupdate=null;if(!clip.ended)window.SynthDuel?.silence();clip.pause();clip.removeAttribute('src');clip.load();wrap.hidden=true;resolve();
  };
  const timeout=setTimeout(done,10000);
  clip.onplaying=()=>clearTimeout(timeout);
  closePrologue=clip.onended=clip.onerror=skip.onclick=done;
  clip.volume=clamp(settings.volume/100,0,1);
  if(!clip.getAttribute('src'))clip.src=songs[songId].path+'Synth-Wars-Intro-ES-v3.mp4';
  wrap.hidden=false;skip.focus({preventScroll:true});window.SynthDuel?.sound(clip);clip.play().catch(()=>{if(closePrologue===done)done()});
 });
}
function synthArt(t){window.SynthDuel?.draw(t,settings.effects&&!menuReducedMotion.matches,routeName)}
async function start(practiceConfig=null){if(window.CBOnline?.busy&&!onlineMatch)return;if(soloOnly()&&!practiceConfig&&window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;fairInput.reset();practiceRun=mode==='normal'&&!demoMatch&&!onlineMatch&&!onlinePreparing?practiceConfig:null;if(onlineMatch&&state==='results'){returnToMenu('versus');return;}CBLobby.stop(true);run++;let id=run;rpbRunId=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);cancelAnimationFrame(raf);music.pause();video.pause();music.playbackRate=practiceRun?.rate||1;video.playbackRate=music.playbackRate;try{music.currentTime=0;video.currentTime=0}catch{};$('shell').classList.add('hidden');$('game').classList.remove('hidden');reset();state='loading';
 const wall=$('synthBackdrop');wall.hidden=songId!=='synth-wars';
 if(!wall.hidden){for(const el of wall.querySelectorAll('i'))el.style.opacity='0';window.SynthDuel?.scene(routeName)}
 try{
  if(!wall.hidden&&settings.video&&!practiceRun){
   $('game').dataset.rpbMotion=String(settings.effects&&(settings.deviceProfile==='mobile'?settings.mobileHudEffects:settings.pcHudEffects!==false));
   $('intro').classList.remove('local-prelude','leaving','visible');
   $('intro').setAttribute('aria-hidden','true');
   dismissSongLoad();
  }else await showTrackTitle(id);
 if(id!==run||state!=='loading')return;
 if(!wall.hidden&&settings.video&&!practiceRun)await prologue();
 if(id!==run||state!=='loading')return;
 if(!wall.hidden&&window.RPBProgressReady)await window.RPBProgressReady;
 if(id!==run||state!=='loading')return;
 if(!wall.hidden&&window.SynthDuel?.current?.online&&!(await SynthDuel.ready())){
  if(id===run&&state==='loading')returnToMenu('home',()=>alert('El rival se desconectó o la sala expiró.'));
  return;
 }
 if(window.RPBProgressReady)await window.RPBProgressReady;if(id!==run||state!=='loading')return;music.currentTime=window.SynthDuel?.current?.online?Math.max(0,(SynthDuel.current.api.now()-SynthDuel.current.start)/1000):demoMatch?clamp((demoMatch.hooks.now()-demoMatch.room.startAt)/1000,0,chart.duration):onlineMatch?Math.max(0,(CBOnline.now()-onlineMatch.startAt)/1000):practiceRun?.playFrom||0;video.currentTime=music.currentTime;music.volume=0;await music.play();if(id!==run||state!=='loading')return;state='playing';if(checkOnlineDeparture())return;syncVideo(true);raf=requestAnimationFrame(loop)}catch(err){if(id!==run)return;state='paused';$('pauseMessage').textContent='No se pudo reproducir el audio. Pulsa Continuar para reintentar.';$('pauseOverlay').classList.remove('hidden')}}
let videoPlayAttempt=null,videoWarningSource='';
function syncVideo(force=false){if(!settings.video||video.error||!video.getAttribute('src')||state!=='playing')return;try{video.muted=true;video.playbackRate=music.playbackRate;const t=Math.min(music.currentTime,Number.isFinite(video.duration)?Math.max(0,video.duration-.04):music.currentTime);if(video.readyState>=1&&!video.seeking&&(force||video.readyState>=2&&Math.abs(video.currentTime-t)>.65))video.currentTime=t;if(video.paused&&!video.ended&&!videoPlayAttempt){const source=video.src;videoPlayAttempt=Promise.resolve(video.play()).then(()=>{if(state==='playing'&&settings.video&&video.src===source)video.style.visibility='visible';}).catch(e=>{if(e.name!=='AbortError'&&videoWarningSource!==source){videoWarningSource=source;console.warn('Vídeo de fondo no disponible:',e.name);}}).finally(()=>{videoPlayAttempt=null;});}}catch(e){if(videoWarningSource!==video.src){videoWarningSource=video.src;console.warn('Sincronización de vídeo:',e.name);}}}
function pause(message='El ritmo se detuvo.'){if(window.SynthDuel?.current && !message.startsWith('Audio no disponible'))return;if(closePrologue){if(message==='El ritmo se detuvo.')closePrologue();return;}if($('intro').classList.contains('local-prelude'))return;if(demoMatch){if(state==='paused'&&message==='El ritmo se detuvo.')resume();else if(message!=='El ritmo se detuvo.'){held.clear();if(activeHold)resolveHold(false,music.currentTime);}return;}if((onlineMatch||window.SynthDuel?.current?.online)&&(message==='El ritmo se detuvo.'||message==='La partida se pausó al cambiar de pestaña.'))return;if(state!=='playing'&&state!=='loading')return;state='paused';clearSkillInput();skillHUD(music.currentTime);$('game').classList.add('is-paused');cancelAnimationFrame(raf);music.pause();video.pause();held.clear();$('pauseMessage').textContent=message;$('pauseOverlay').classList.remove('hidden')}
async function resume(){if(state!=='paused')return;let id=run;state='loading';$('pauseOverlay').classList.add('hidden');try{if(demoMatch)music.currentTime=clamp((demoMatch.hooks.now()-demoMatch.room.startAt)/1000,0,chart.duration);else if(onlineMatch)music.currentTime=clamp((CBOnline.now()-onlineMatch.startAt)/1000,0,chart.duration);await music.play();if(id!==run||state!=='loading')return;state='playing';if(checkOnlineDeparture())return;$('game').classList.remove('is-paused');resumeGrace=music.currentTime+.22;syncVideo(true);raf=requestAnimationFrame(loop)}catch{if(id!==run)return;state='paused';$('pauseOverlay').classList.remove('hidden')}}
function grade(delta){let a=Math.abs(delta),w=windows[diff];return a<=w[0]?'perfect':a<=w[1]?'great':a<=w[2]?'good':'miss'}
function retrigger(el,cls){if((settings.deviceProfile==='mobile'?!settings.mobileHudEffects:settings.pcHudEffects===false)&&['pulse','skill-burst','cin-react'].includes(cls))return;if(cls==='hit'||cls==='burst'||cls==='pulse'||cls==='key-spark'){
  el.classList.toggle('prism-repeat',el.classList.contains(cls)&&!el.classList.contains('prism-repeat'));
  el.classList.add(cls);
  return;
 }
 if(el.classList.contains(cls)){el.classList.remove(cls);void el.offsetWidth}el.classList.add(cls)}
function renderGrade(el,g,assisted=false){
 const wasActive=el._gradeAnim?.playState==='running';el._gradeAnim?.cancel();el._gradeMove?.cancel();clearTimeout(el._gradeTimer);
 el.dataset.grade=g;el.classList.toggle('auto-perfect',assisted);el.classList.remove('show','grade-fallback');let text=el.querySelector('b'),detail=el.querySelector('small');
 if(!text||!detail){text=document.createElement('b');detail=document.createElement('small');el.replaceChildren(text,detail)}
 text.textContent={perfect:'PERFECT',great:'GREAT',good:'GOOD',miss:'MISS'}[g];detail.textContent=assisted?'✦ AUTO · BEAT SURGE ✦':{perfect:'✦ ON BEAT ✦',great:'GREAT TIMING',good:'KEEP THE RHYTHM',miss:'RECOVER'}[g];
 const smooth=settings.gradeFade!==false&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 if(typeof el.animate==='function'){
  el._gradeAnim=el.animate([{opacity:smooth?(wasActive?.82:0):1,offset:0},{opacity:1,offset:.13},{opacity:1,offset:.66},{opacity:0,offset:1}],{duration:smooth?1120:850,fill:'none',easing:'linear'});
  if(smooth)el._gradeMove=text.animate([{transform:'translateY(3px) scale(.96)',offset:0},{transform:'translateY(0) scale(1.05)',offset:.2},{transform:'translateY(-3px) scale(1)',offset:.72},{transform:'translateY(-8px)',offset:1}],{duration:1120,easing:'ease-out'});
 }else{retrigger(el,'grade-fallback');el._gradeTimer=setTimeout(()=>el.classList.remove('grade-fallback'),1120)}
}
function feedback(side,g,assisted=false){renderGrade($(side+'Feedback'),g,assisted)}
function particles(side,g){
 if(!effectsAllowed())return;
 const layer=$(side+'Particles'),mobile=settings.deviceProfile==='mobile';
 const base=mobile?(g==='perfect'?8:g==='miss'?3:5):(g==='perfect'?18:g==='great'?12:g==='miss'?7:9);
 const count=particleCount(base);
 if(!count||menuReducedMotion.matches)return;
 while(layer.childElementCount+count>45)layer.firstElementChild.remove();
 // Grades, device profiles and density levels form a small fixed set.
 // Clone fresh nodes so overlapping hits each get their own CSS animation.
 const patterns=particles.patterns??=new Map(),key=mobile+':'+g+':'+count;
 let pattern=patterns.get(key);
 if(!pattern){
  pattern=document.createDocumentFragment();
  for(let i=0;i<count;i++){
   const a=g==='miss'?Math.PI*i/Math.max(1,count-1):i/count*Math.PI*2,e=document.createElement('i'),reach=(mobile?52:78)+16*(i%3);
   e.className='particle performance-particle';e.dataset.grade=g;e.setAttribute('aria-hidden','true');
   e.style.setProperty('--dx',Math.cos(a)*reach+'px');e.style.setProperty('--dy',(g==='miss'?Math.sin(a)*reach*.65+12:Math.sin(a)*reach-45)+'px');
   e.dataset.shape=g==='miss'?'trail':['prism','star','trail'][i%3];
   e.style.setProperty('--particle-delay',i%3*24+'ms');pattern.append(e);
  }
  patterns.set(key,pattern);
 }
 const batch=pattern.cloneNode(true),group=Array.from(batch.children);
 layer.append(batch);
 setTimeout(()=>{for(const e of group)e.remove()},850);
}
function effectsAllowed(){
 return settings.effects&&!menuReducedMotion.matches&&(settings.deviceProfile==='mobile'?settings.mobileParticles:settings.pcParticles!==false);
}
function particleCount(base){
 const density=document.documentElement.dataset.pulseDensity;
 const tier=window.RPBAdaptiveMotion?.tier()||0;
 if(tier&&density!=='off')return Math.ceil(base*(tier===2?.25:.4));
 return density==='off'?0:density==='soft'?Math.ceil(base*.4):base;
}
// One shallow canvas for all lanes. Hits reuse slots, geometry and the same frame loop.
const hitFX=(()=>{
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 canvas.className='lane-sparks';
 canvas.style.cssText='position:absolute;left:0;width:100%;height:160px;bottom:calc(var(--vertical-note-size,48px) / 2 - 40px);pointer-events:none';
 const slots=Array.from({length:12},()=>({alive:false}));
 const colors={left:'#ff99d4',up:'#97c6ff',down:'#7affdb',right:'#ffad77'};
 const angles=Array.from({length:13},(_,n)=>Array.from({length:n},(_,i)=>{
  const a=(i+.5)*Math.PI/n;
  return {x:Math.cos(a),y:Math.sin(a),length:32+9*(i%3)};
 }));
 let frame=0,index=0,width=480,scale=1;
 function size(w){
  if(!w)return;
  width=w;scale=Math.min(devicePixelRatio||1,settings.deviceProfile==='mobile'?1:1.5,960/w);
  canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(160*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
 }
 function reset(){
  cancelAnimationFrame(frame);frame=0;
  for(const s of slots)s.alive=false;
  if(!ctx)return;
  if(!canvas.parentNode){
   $('boardFx').append(canvas);
   if(window.ResizeObserver)new ResizeObserver(([e])=>size(e.contentRect.width)).observe(canvas);
  }
  size(canvas.clientWidth||width);
 }
 function draw(now){
  frame=0;
  ctx.clearRect(0,0,width,160);
  let pending=false;
  for(const s of slots){
   if(!s.alive)continue;
   const f=Math.max(0,(now-s.start)/s.life);
   if(f>=1||!effectsAllowed()){s.alive=false;continue}
   pending=true;
   const q=f*(2-f),x=width*s.lane,y=112,alpha=1-f;
   ctx.globalAlpha=alpha*alpha;
   ctx.strokeStyle=ctx.fillStyle=s.color;
   ctx.lineWidth=1+alpha*2;
   ctx.beginPath();ctx.arc(x,y,7+q*s.radius,0,2*Math.PI);ctx.stroke();
   ctx.globalAlpha=alpha;
   ctx.beginPath();
   for(const ray of angles[s.count]){
    const r=9+q*ray.length*s.power,dx=ray.x*r,dy=ray.y*r*(s.miss?.45:-1);
    ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx*(.64+f*.32),y+dy*(.64+f*.32));
   }
   ctx.stroke();
   if(s.bright){
    ctx.fillStyle='#fffbe4';
    const k=alpha*5;
    for(let j=0;j<s.count;j+=3){
     const ray=angles[s.count][j],r=15+q*ray.length*s.power;
     const px=x+ray.x*r,py=y-ray.y*r;
     ctx.beginPath();ctx.moveTo(px,py-k*2);ctx.lineTo(px+k*.65,py);
     ctx.lineTo(px,py+k*2);ctx.lineTo(px-k*.65,py);ctx.fill();
    }
   }
  }
  if(pending)frame=requestAnimationFrame(draw);
 }
 function emit(dir,grade,accent){
  if(!ctx||!effectsAllowed())return;
  const lane=CB31.directions.indexOf(dir);
  if(lane<0)return;
  const bright=grade==='perfect',tap=grade==='tap',mobile=settings.deviceProfile==='mobile';
  const count=particleCount(bright?(mobile?7:12):tap?3:5);
  if(!count)return;
  const now=performance.now();
  // A tap followed by its judgement in the same frame is one effect.
  const prev=slots[(index+slots.length-1)%slots.length];
  const s=!tap&&prev.tap&&prev.alive&&prev.dir===dir&&now-prev.start<20?prev:slots[index++%slots.length];
  s.alive=true;s.start=now;s.lane=(lane+.5)/4;s.dir=dir;s.tap=tap;s.bright=bright;
  s.miss=grade==='miss';s.color=s.miss?'#ff6075':accent==='combo'?'#ffdc87':colors[dir];
  s.life=tap?160:bright?410:295;s.power=(mobile?.8:1)*(tap?.6:accent?1.35:1);
  s.radius=bright?36:24;s.count=count;
  if(!frame)frame=requestAnimationFrame(draw);
 }
 return {reset,emit};
})();
const buttonTargets=new Map();
function boardBurst(dir,grade='tap',accent=''){
 hitFX.emit(dir,grade,accent);
 if(!buttonTargets.has(dir))buttonTargets.set(dir,$('game').querySelectorAll('#verticalTargets [data-dir="'+dir+'"], .touchkeys [data-key="'+dir+'"]'));
 for(const target of buttonTargets.get(dir)){
  if(grade!=='tap'){
   clearTimeout(target.missTimeout);
   if(grade==='miss'){
    target.dataset.missed='yes';
    target.missTimeout=setTimeout(()=>target.removeAttribute('data-missed'),370);
   }else target.removeAttribute('data-missed');
  }
  if(grade==='tap'&&target.hasAttribute('data-key')&&effectsAllowed()&&particleCount(1))retrigger(target,'key-spark');
 }
}
function lobbyBurst(){
 if(!settings.effects||menuReducedMotion.matches||document.documentElement.dataset.rpbMenuFx!=='on')return;
 const stage=$('lobbyDancer').closest('.lobby-stage');if(!stage)return;
 stage.querySelector('.lobby-beat-sparks')?.remove();
 const burst=document.createElement('span');burst.className='lobby-beat-sparks';burst.setAttribute('aria-hidden','true');
 const mobile=settings.deviceProfile==='mobile',count=mobile?8:14;
 for(let i=0;i<count;i++){
  const spark=document.createElement('i'),angle=i/count*Math.PI*2,reach=mobile?65:105;
  spark.dataset.shape=['star','prism','trail'][i%3];
  spark.style.setProperty('--fx-x',Math.cos(angle)*reach*(1+i%3*.15)+'px');
  spark.style.setProperty('--fx-y',(Math.sin(angle)*reach-32)+'px');
  spark.style.setProperty('--fx-angle',angle+'rad');
  spark.style.setProperty('--fx-delay',(i%4)*35+'ms');burst.append(spark);
 }
 stage.querySelector('.lobby-camera-light')?.remove();
 const camera=document.createElement('i');camera.className='lobby-camera-light';camera.setAttribute('aria-hidden','true');
 stage.append(camera,burst);
 setTimeout(()=>{burst.remove();camera.remove()},1150);
}
let lastCast=-Infinity;
function castSpark(el,grade){
 const now=performance.now();
 if(now-lastCast<(window.RPBAdaptiveMotion?.tier()?320:145))return;
 lastCast=now;
 if(!effectsAllowed()||!particleCount(1))return;
 let fx=el.querySelector('.cast-spark');
 if(!fx){fx=document.createElement('span');fx.className='cast-spark';fx.setAttribute('aria-hidden','true');
  for(let i=0;i<8;i++){const dot=document.createElement('i');dot.style.setProperty('--angle',i*45+'deg');fx.append(dot);}
  el.append(fx);
 }
 fx.dataset.grade=grade;
 retrigger(fx,'burst');
}
function judge(s,side,n,g,t,delta=null,assisted=false){s.events.push({t:n.t,g,delta,hold:n.hold||0,...(Number.isInteger(n.teamIndex)?{teamIndex:n.teamIndex}:{}),...(assisted?{assisted:true}:{})});if(side==='p'){if(assisted){if(g==='perfect')skill.autoCount++;}else if(!skillActive(t))skill.charge=Math.min(100,skill.charge+SKILL.charge[g]);}s.judged++;s.counts[g]++;if(side==='p')window.RPBEncore?.grade(g,assisted,skill,mode==='versus'&&!onlineMatch&&!demoMatch);s.value+=weights[g];s.combo=g==='miss'?0:s.combo+1;s.maxCombo=Math.max(s.maxCombo,s.combo);s.pose={action:g==='miss'?'miss':n.d,start:t,duration:.95,reaction:g==='miss'?'recover':g==='perfect'&&s.combo%5===0?'combo-celebrate':n.hold&&g!=='miss'?'hold-release':g==='perfect'?'perfect':null};feedback(side,g,assisted);particles(side,g);
 if(g==='miss')s.comboAccent=undefined;
 else if(g==='perfect'&&s.combo>0&&s.combo%5===0)s.comboAccent=t;
 if(side==='p'){$('game').dataset.judgement=g;boardBurst(n.d,g,s.comboAccent===t?'combo':n.hold?'hold':'');castSpark(teamCards.find(m=>m.stats===p)?.el||$('pSprite').parentElement,g);}const sc=starCount(s);if(sc>s.stars){s.stars=sc;if(side==='p'){if(settings.effects)particles(side,'perfect');/* star award must not override the input gesture */}}
 if(side==='p'){if(delta!==null)$('timingLabel').textContent=`${assisted?'ASISTIDO':delta<-.015?'TEMPRANO':delta>.015?'TARDE':'A TIEMPO'} · ${delta>0?'+':''}${Math.round(delta*1000)} ms`;else $('timingLabel').textContent='TIEMPO · FALLO';if(settings.effects&&(settings.deviceProfile==='pc'?settings.pcHudEffects:settings.mobileHudEffects)){const receptor=$('verticalTargets').children[CB31.directions.indexOf(n.d)];receptor.dataset.judgement=g;receptor.classList.toggle('bad',g==='miss');retrigger(receptor,'hit');}if(g!=='miss')retrigger($('combo'),'pulse')}if(settings.deviceProfile!=='mobile')updateHud(t)}
function mark(n,g,t,delta,assisted=false){if(n.done)return;n.done=true;n.el?.remove();n.tail?.remove();n.el=null;n.tail=null;judge(p,'p',n,g,t,delta,assisted);globalThis.SynthDuel?.hit(g,assisted,n.t,delta);if(demoMatch?.hooks.localFirst){demoMatch.hooks.record(n.id,g);$('rpbDemoReceipt').textContent=g.toUpperCase();}if(onlineMatch)CBOnline.publish(n.id,g,assisted)}
// Lane holds keep their note alive for both renderers while the input cursor advances.
function beginLaneHold(n,g,delta,raw,assisted=false){
 const h={n,g,delta,assisted,usedAssist:assisted};
 laneHolds.set(n.d,h);n.holding=true;activeHold=h;
 p.pose={action:n.d,start:raw,duration:n.hold};
 $('verticalTargets').classList.add('holding');
}
function finishLaneHold(h,ok,raw){
 const {n,g,delta,usedAssist}=h;
 laneHolds.delete(n.d);n.holding=false;
 mark(n,ok?g:'miss',raw,ok?delta:null,ok&&usedAssist);
 activeHold=laneHolds.values().next().value||null;
 if(!activeHold){$('holdStatus').textContent='';$('verticalTargets').classList.remove('holding')}
}
function advanceLanes(t,raw,offset){
 for(const h of laneHolds.values()){
  const end=h.n.t+h.n.hold;
  if(t>=end)finishLaneHold(h,held.has(h.n.d)||h.assisted&&end<=skill.end-offset,raw);
  else if(!skillActive(raw)){
   h.assisted=false;
   if(!held.has(h.n.d)&&raw>=resumeGrace)finishLaneHold(h,false,raw);
  }
 }
 while(cursor<notes.length){
  const n=notes[cursor];
  if(n.done||n.holding){cursor++;continue}
  if(t>=n.t&&n.t>=skill.start-offset&&n.t<skill.end-offset){
   if(n.hold&&t<n.t+n.hold&&skillActive(raw))beginLaneHold(n,'perfect',0,raw,true);
   else mark(n,n.t+n.hold<=skill.end-offset?'perfect':'miss',raw,0,true);
  }else if(t>n.t+windows[diff][3])mark(n,'miss',raw,null);
  else break;
  cursor++;
 }
 skillHUD(raw);
}
function resolveHold(ok,raw){if(!activeHold)return;let {n,g,delta,assisted,usedAssist}=activeHold;if(demoMatch)demoInput(n,'release');activeHold=null;$('holdStatus').textContent='';window.RPBEncore?.clearHold();$('verticalTargets').classList.remove('holding');mark(n,ok?g:'miss',raw,ok?delta:null,!!(assisted||usedAssist)&&ok)}
function advance(t,raw){skillTick(raw);let offset=settings.offset/1000;
 if(independentLanes())return advanceLanes(t,raw,offset);
 // The chart clock, not the frame rate, decides whether a note is covered.
 if(activeHold){let {n,assisted}=activeHold;const coveredEnd=assisted&&n.t+n.hold<=skill.end-offset;
 if(t>=n.t+n.hold)resolveHold(coveredEnd||held.has(n.d),raw);
 else if(assisted&&!skillActive(raw)){activeHold.usedAssist=true;activeHold.assisted=false;if(!held.has(n.d))resolveHold(false,raw)}
 else if(!assisted&&!held.has(n.d)&&raw>=resumeGrace)resolveHold(false,raw)}
 while(cursor<notes.length){let n=notes[cursor];if(n.done){cursor++;continue}if(activeHold)break;
  let covered=n.t>=skill.start-offset&&n.t<skill.end-offset;
  if(covered&&t>=n.t){
 if(n.hold){const end=n.t+n.hold;if(t>=end){mark(n,end<=skill.end-offset?'perfect':'miss',raw,end<=skill.end-offset?0:null,true);cursor++;continue}
 if(!skillActive(raw)){mark(n,'miss',raw,null,true);cursor++;continue}
 activeHold={n,g:'perfect',delta:0,assisted:true,usedAssist:true};p.pose={action:n.d,start:raw,duration:n.hold};$('verticalTargets').classList.add('holding');$('holdStatus').textContent='AUTO · '+glyph[n.d];break;}
 mark(n,'perfect',raw,0,true);cursor++;continue}
  if(t>n.t+windows[diff][3]){mark(n,'miss',raw,null);cursor++;continue}break;
 }
 skillHUD(raw);
}
function botAdvance(t){if(demoMatch){updateDemoPeers(t);return;}advanceTeam(t);while(botCursor<botEvents.length&&botEvents[botCursor].at<=t){let ev=botEvents[botCursor++];judge(b,'b',ev.n,grade(ev.delta),t,ev.delta)}}
function press(d){if(state!=='playing'||music.paused||music.currentTime<hudStart()||$('hud').classList.contains('cinematic-rest'))return;const fresh=!held.has(d);if(fresh){boardBurst(d);}held.add(d);let raw=music.currentTime,t=raw-settings.offset/1000;advance(t,raw);if(fresh&&!activeHold)p.inputPose={action:d,start:raw};if(skillActive(raw)||activeHold?.assisted)return;if(p.pose?.action==='miss')p.pose={action:d,start:raw,duration:.85};if(independentLanes()){
 if(!fresh||laneHolds.has(d))return;
 const limit=windows[diff][3];
 let target=null;
 for(let i=cursor;i<notes.length&&notes[i].t<=t+limit;i++){
  const n=notes[i];
  if(n.d===d&&!n.done&&!n.holding&&(!target||Math.abs(t-n.t)<Math.abs(t-target.t)))target=n;
 }
 if(!target){
  const next=notes[cursor];
  if(next&&!activeHold&&Math.abs(next.t-t)<=limit&&notes[cursor+1]?.t!==next.t&&notes[cursor-1]?.t!==next.t){
   mark(next,'miss',raw,null);advance(t,raw);
  }
  return;
 }
 const delta=t-target.t,g=grade(delta);
 if(target.hold&&g!=='miss')beginLaneHold(target,g,delta,raw);
 else mark(target,g,raw,delta);
 advance(t,raw);return;
}
if(activeHold){if(fresh&&window.RPBEncore?.tap(activeHold,d,t,skill,!!(onlineMatch||demoMatch)))boardBurst(d,'perfect','hold');return;}const chord=CBChart.chordTarget(notes,cursor,d,t,windows[diff][3]);if(chord){if(chord.note){const delta=t-chord.note.t,g=grade(delta);if(demoMatch&&g!=='miss')demoInput(chord.note,'press');mark(chord.note,g,raw,delta);advance(t,raw);}return;}let n=notes[cursor],next=notes[cursor+1];if(next&&!next.done&&notes[cursor+2]?.t!==next.t&&next.d===d&&Math.abs(next.t-t)<Math.abs((n?.t??-10)-t)&&Math.abs(next.t-t)<=windows[diff][2]){if(n&&!n.done)mark(n,'miss',raw,null);cursor++;n=next;}if(!n||Math.abs(n.t-t)>windows[diff][3])return;let delta=t-n.t,g=n.d===d?grade(delta):'miss';if(demoMatch&&g!=='miss')demoInput(n,'press');if(n.hold&&g!=='miss'){activeHold={n,g,delta};p.pose={action:d,start:raw,duration:n.hold};$('verticalTargets').classList.add('holding');$('holdStatus').textContent='MANTÉN '+glyph[d];return}mark(n,g,raw,delta);advance(t,raw)}
function release(d){held.delete(d);
 if(independentLanes()){
  const h=laneHolds.get(d),raw=music.currentTime;
  if(state==='playing'&&h&&!h.assisted)finishLaneHold(h,raw-settings.offset/1000>=h.n.t+h.n.hold-.075,raw);
  return;
 }
 if(state!=='playing'||!activeHold||activeHold.assisted||activeHold.n.d!==d)return;let raw=music.currentTime,t=raw-settings.offset/1000;resolveHold(t>=activeHold.n.t+activeHold.n.hold-.075,raw);advance(t,raw)}
function setFrame(el,row,frame){let action=typeof row==='string'?row:({0:'idle',7:'victory'}[row]||'idle');setPose(el,action)}
const peerAppearance=new WeakMap();
function actorLook(el,c,custom){return peerAppearance.get(el)||(custom?lookFor(c):emptyLook());}
function demoRival(){const room=demoMatch?.room;return room?.roster?.[room.team==='cherry'?room.size:0];}
function setPose(el,action){if(el.dataset.pose===action)return;el.dataset.pose=action;paint(el,el.dataset.character||'ruby',action,el.dataset.custom!=='no',peerAppearance.get(el));}
let castFrame;
function stageContext(t){
 if(!castFrame||castFrame.time!==t||castFrame.chart!==chart||castFrame.diff!==diff||castFrame.cards!==teamCards){
  castFrame={time:t,chart,diff,cards:teamCards,near:new Map(),
   rest:CBChart.excludedFor(chart,diff).some(([a,z])=>t>=a&&t<z)||!CBChart.phrasesFor(chart,diff).some(([a,z])=>t>=a&&t<=z),
   end:CBChart.endFor(chart,diff),intro:hudStart()};
 }
 return castFrame;
}
function nearestMate(member,t,near){
 let best,dist=Infinity;
 for(const candidate of teamCards){
  if(candidate===member||candidate.side!==member.side)continue;
  const delta=Math.abs(candidate.idx-member.idx);
  if(delta>=dist)continue;
  if(!near.has(candidate))near.set(candidate,RPBRouteIndex.near(candidate.notes,t));
  if(near.get(candidate)){best=candidate;dist=delta;}
 }
 return best;
}
function animate(s,el,t,member=null){
 if((settings.deviceProfile==='mobile'?(s===p?!settings.mobileMainMotion:!settings.mobileMotion):(s===p?settings.pcMainMotion===false:settings.pcMotion===false))){
  if(el.classList.contains('motion-mounted')||!el.classList.contains('painted'))paint(el,el.dataset.character||'ruby','idle',el.dataset.custom!=='no',peerAppearance.get(el));
  const pose=s.pose&&t-s.pose.start<Math.min(.65,s.pose.duration)?s.pose.action:'idle';if(el.dataset.litePose!==pose)el.dataset.litePose=pose;return;
 }
 if(el.dataset.litePose!==undefined)delete el.dataset.litePose;
 if(s!==p&&window.RPBAdaptiveMotion&&!RPBAdaptiveMotion.allow(el,t))return;

 const side=member?member.idx+member.side*5:s===p?0:1, c=el.dataset.character||'ruby', custom=el.dataset.custom!=='no', look=actorLook(el,c,custom);
 const routeTime=s===p?t-settings.offset/1000:t;
 const route=member?member.notes:notes, {next,prev}=RPBRouteIndex.around(route,routeTime), frame=stageContext(t);
 const {rest:globalRest,intro}=frame,outro=t>=frame.end, ownActive=!!(next&&next.t-t<=1.0||prev&&t-(prev.t+(prev.hold||0))<.75)||(s===p&&!!activeHold);
 let action='idle-breathe',stamp='',facing=side%2?-1:1;
 const cue={stage:true,secondary:!!member&&s!==p,subtle:menuReducedMotion.matches,quiet:!effectsAllowed()||!particleCount(1)};
 const wait=next?.t-routeTime,previousEnd=prev?prev.t+(prev.hold||0):-Infinity;
 if(s.comboAccent!==undefined&&t>=s.comboAccent&&t-s.comboAccent<.74)cue.combo=s.comboAccent;
 if(outro){action=t>=chart.duration-1.6?'exit':'idle-breathe';stamp=action;}
 else if(t<intro){action='idle-breathe';stamp='intro-wait';}
 else if(t<Math.min(intro+1.8,selectedNotes()[0]?.t??intro)){action='entry';stamp=action;}
 else if(s===p&&wait>.10&&wait<=5&&next.t-previousEnd>1.5&&!activeHold&&!(s.inputPose&&t>=s.inputPose.start&&t-s.inputPose.start<.46)){
  const beats=Math.ceil(wait);
  action='ready-beat';cue.start=t+wait-beats;stamp=action+next.t+':'+beats;
 }
 else if(globalRest){s.pose=null;s.react=null;let n=Math.floor((t+side*1.7)/6.8);action=['idle-breathe','idle-tired','idle-dance','idle-excited'][(n+side)%4];stamp=action+n;}
 else if(member&&!ownActive&&!isFFA()){
  s.pose=null;const mate=nearestMate(member,t,frame.near);
  if(mate){facing=mate.idx>member.idx?1:-1;let ev=mate.stats.events.at(-1),k=mate.idx+':'+mate.stats.events.length;
   if(ev&&t-(ev.t+(ev.hold||0))<.95&&['miss','perfect'].includes(ev.g)&&s.lastMateEvent!==k&&(!s.react||t>=s.react.until)){s.lastMateEvent=k;let ix=((mate.stats.events.length+side*3)%5)+1;let name=(ev.g==='miss'?'fail-':'cheer-')+ix;s.react={name,until:t+CherryMotion.durations[name],stamp:k,dir:facing};}
   if(s.react&&t<s.react.until){action=s.react.name;stamp=s.react.stamp;facing=s.react.dir;}else{action=facing<0?'look-left':'look-right';stamp=action;}
  }else{let n=Math.floor((t+side*1.7)/6.8);action=['idle-breathe','idle-tired','idle-dance','idle-excited'][(n+side)%4];stamp=action+n;}
 }else if(s===p&&activeHold){
  action='sustain-'+activeHold.n.d;cue.start=s.pose?.start??t;stamp='hold'+activeHold.n.t;
 }else if(s===p&&s.inputPose&&t>=s.inputPose.start&&t-s.inputPose.start<.46){
  action='strike-'+s.inputPose.action;cue.start=s.inputPose.start;stamp='input-'+s.inputPose.start;
 }else if(s.pose&&t>=s.pose.start){
  const {reaction,start,duration}=s.pose,age=t-start;
  const strike=CB31.directions.includes(s.pose.action)?'strike-'+s.pose.action:'recovery';
  const nextAction=reaction==='hold-release'?'release':reaction==='recover'?'recovery':strike;
  if(age<Math.max(.20,Math.min(duration,RPBChoreography.duration(nextAction)))){
   action=nextAction;cue.start=start;cue.perfect=reaction==='perfect'||reaction==='combo-celebrate';stamp=action+start;
  }
 }
 CherryMotion.update(el,c,look,action,t,stamp||action,facing,cue);
}
function hudText(id,value){
 const node=$(id),text=String(value);
 if(node.textContent!==text)node.textContent=text;
}
function versusHud(t){
 // Paint a single coherent snapshot. Local provisional stars must never trigger online awards.
 const {room,hooks}=demoMatch,view=hooks.snapshot();
 const own=room.team,other=own==='cherry'?'nova':'cherry';
 const left=view?.teamScores?.[own],right=view?.teamScores?.[other];
 const a=left?.total||0,z=right?.total||0;
 const scale=(CBTeam33.baseMax+(teamSize>=3?CBTeam33.bonusMax:0))/100;
 function label(node,value){if(node.textContent!==value)node.textContent=value;}
 function bar(id,value){
  const el=$(id),width=clamp(value/scale,0,100)+'%';
  if(el.style.width!==width)el.style.width=width;
 }
 label($('combo').querySelector('strong'),String(p.combo));
 hudText('pScore',pad(a));hudText('bScore',pad(z));
 bar('pBar',a);bar('bBar',z);
 hudText('pAcc',(hooks.localFirst?'Aciertos: ':'Confirmados: ')+(view?.performance?.hits||0)+'/'+notes.length);
 hudText('bAcc',hooks.localFirst?'Equipo rival':'Rival · puntos del servidor');
 hudText('lead',a===z?'EMPATE':a>z?'VENTAJA +'+num(a-z):'RIVAL +'+num(z-a));
 $('lead').style.color=a===z?'#fff':a>z?'#ffc0de':'#b4e1ff';
 label(document.querySelector('.livebadge'),(hooks.localFirst?'● VERSUS · ':'● ONLINE DEMO · ')+teamSize+'V'+teamSize);
 hudText('playerName','TEAM '+own.toUpperCase());
 label(document.querySelector('.enemy .scorelabel b'),'TEAM '+other.toUpperCase());
 $('teamBonus').classList.toggle('hidden',teamSize<3);
 if(teamSize>=3)hudText('teamBonus','SINCRONÍA · +'+num(left?.bonus||0)+' / +'+num(right?.bonus||0));
 liveStars($('pStars'),thresholds.filter(v=>a>=v).length,true);
 liveStars($('bStars'),thresholds.filter(v=>z>=v).length,false);
 hudText('songTime',fmt(t)+' / '+fmt(Math.round(chart.duration)));
 $('songProgress').style.width=clamp(t/chart.duration*100,0,100)+'%';
}
function updateHud(t){
 if(demoMatch)return versusHud(t);
 if(window.SynthDuel?.current){
  const combo=$('combo').querySelector('strong'),value=String(p.combo);
  if(combo.textContent!==value)combo.textContent=value;
  hudText('songTime',fmt(t)+' / '+fmt(Math.round(chart.duration)));
  $('songProgress').style.width=clamp(t/chart.duration*100,0,100)+'%';
  return;
 }
 let ps=score(p),bs=score(b);hudText('pScore',pad(ps));hudText('bScore',pad(bs));$('pBar').style.width=ps/130+'%';$('bBar').style.width=bs/130+'%';hudText('pAcc',`${accuracy(p)}% · ${p.combo} combo`);hudText('bAcc',`${accuracy(b)}% · ${b.combo} combo`);const badge=$('combo').querySelector('strong');if(badge.textContent!==String(p.combo))badge.textContent=p.combo;if(mode!=='normal'&&teamSize===1)hudText('lead',ps===bs?'EMPATE':ps>bs?'YOU +'+num(ps-bs):'NOVA +'+num(bs-ps));if(mode==='normal')hudText('lead','SOLO TRAINING');if(mode==='versus'&&teamSize>1){let [a,z]=teamTotals();ps=a;bs=z;hudText('pScore',pad(a));hudText('bScore',pad(z));hudText('lead',a===z?'EMPATE':a>z?'CHERRY +'+num(a-z):'NOVA +'+num(z-a));const scale=sharedPlan?(CBTeam33.baseMax+CBTeam33.bonusMax)/100:130;$('pBar').style.width=clamp(a/scale,0,100)+'%';$('bBar').style.width=clamp(z/scale,0,100)+'%';if(sharedPlan){const [x,y]=syncTotals(),label='SINCRONÍA · +'+num(x.bonus)+' / +'+num(y.bonus);if($('teamBonus').textContent!==label)$('teamBonus').textContent=label;}hudText('bAcc','TEAM NOVA · '+teamSize+' rivales');hudText('pAcc','Tu precisión '+accuracy(p)+'% · '+p.combo+' combo');}liveStars($('pStars'),thresholds.filter(v=>ps>=v).length,true);liveStars($('bStars'),thresholds.filter(v=>bs>=v).length,false);if(isFFA()){const rank=ffaRanking();$('playerName').textContent=profile.name;document.querySelector('.enemy .scorelabel b').textContent='MEJOR RIVAL';document.querySelector('.livebadge').textContent=onlineMatch?.meta?.quickDuel?'● DUELO 1V1':'● TODOS CONTRA TODOS';hudText('lead',onlineMatch?.meta?.quickDuel?(ps===bs?'EMPATE':ps>bs?'VENTAJA +'+num(ps-bs):'RIVAL +'+num(bs-ps)):'PUESTO '+(rank.findIndex(m=>m.idx===localSlot())+1)+' / '+teamSize);hudText('bAcc',rank.find(m=>m.idx!==localSlot())?.name||'Rival');const box=$('ffaRanks');if((settings.deviceProfile==='mobile'?settings.mobileHudLite:settings.pcHudLite)){while(box.children.length<rank.length)box.append(document.createElement('span'));while(box.children.length>rank.length)box.lastElementChild.remove();rank.forEach((m,i)=>{const e=box.children[i],label=`${i+1}. ${m.name} · ${pad(score(m.stats))}`,cls=m.idx===localSlot()?'mine':'';if(e.className!==cls)e.className=cls;if(e.textContent!==label)e.textContent=label})}else box.replaceChildren(...rank.map((m,i)=>{let e=document.createElement('span');e.className=m.idx===localSlot()?'mine':'';e.textContent=`${i+1}. ${m.name} · ${pad(score(m.stats))}`;return e}));}$('lead').style.color=ps===bs?'#fff':ps>bs?'#ffc0de':'#b4e1ff';hudText('songTime',fmt(t)+' / '+fmt(Math.round(chart.duration)));$('songProgress').style.width=clamp(t/chart.duration*100,0,100)+'%'}
function clearDomNote(note){
 note.el?.remove();note.tail?.remove();note.el=null;note.tail=null;
}
function updateDomNote(note,layer,t,hit,speed,keyFor,distance=null){
 if(!note.el){
  const column=(CB31.directions.indexOf(note.d)+.5)*25+'%';
  const el=document.createElement('span'),arrow=document.createElement('strong'),label=document.createElement('small');
  el.className='note '+note.d+(note.hold?' sustained':'')+(note.teamWidth>1?' sync-note':'')+(note.rush?' rpb-rush-note':'');
  el.style.left=column;arrow.textContent=glyph[note.d];label.textContent=keyFor(note.d);el.append(arrow,label);
  if(note.hold){
   const tail=document.createElement('span');tail.className='hold-tail '+note.d;
   tail.style.left=column;tail.innerHTML='<i>‹ ‹ ‹ ‹ ‹</i><b></b>';
   note.tail=tail;el.title='Mantener presionado';layer.append(tail);
  }
  note.el=el;layer.append(el);
 }
 domNotesActive=true;
 const held=note.holding||activeHold?.n===note,y=held?hit:hit-(distance?distance(note.t):(note.t-t)*speed)*(note.rush||1);
 note.el.style.setProperty('transform','translate3d(-50%,calc('+y+'px - 50%),0)','important');
 if(note.tail){
  const end=hit-(distance?distance(note.t+note.hold):(note.t+note.hold-t)*speed);
  note.tail.style.top=end+'px';note.tail.style.height=Math.max(0,y-end)+'px';
  note.tail.classList.toggle('held',held);note.el.classList.toggle('held',held);
 }
}
function hudStart(){return Math.max(0,CBChart.startFor(chart,diff))}
function draw(raw){if(songId==='synth-wars')synthArt(raw);window.RPBAdaptiveMotion?.frame();rpbEventPlayer?.update(raw);let cinemaEnabled=!!settings.video&&video.hasAttribute('src')&&!video.error;const gain=clamp((Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.4)*clamp(Number.isFinite(raw)?raw/1.4:0,0,1),0,1);if(music.volume!==gain)music.volume=gain;let t=raw-settings.offset/1000;let showAt=hudStart();const hudView=window.RPBRhythmTools?.hudPresentation({raw,songId,excluded:CBChart.excludedFor(chart,diff),start:showAt,rests:CBChart.cinematicFor(chart,diff),first:chart.charts[diff][0]?.t,next:notes[cursor]?.t,ahead:CBChart.scrollTiming(1,0,settings.speed).ahead/(practiceCurve?.min||1),offset:Number(settings.offset)/1000||0,enabled:cinemaEnabled||soloOnly(),hold:!!activeHold});let showHud=hudView?.showHud??raw>=showAt;$('game').classList.toggle('chart-intro',!showHud);$('hud').classList.toggle('outro',raw>=CBChart.endFor(chart,diff));$('hud').classList.toggle('exit-stage',raw>=chart.duration-2.0);$('hud').classList.toggle('visible',showHud);$('tint').classList.toggle('visible',showHud);advance(t,raw);botAdvance(raw);const runway=$('runway'),receptors=$('verticalTargets');
 if(!noteGeometry){
  const noteSize=Math.max(16,Math.floor(Math.min(settings.deviceProfile==='pc'?64:96,Math.floor(runway.clientWidth/4-3),Math.floor(runway.clientHeight*.43))*(window.RPBEvolution?.boardScale()||1)));
  const hit=Math.max(noteSize,runway.clientHeight-noteSize/2-8);
  noteGeometry={noteSize,hit,space:Math.max(1,hit)};
  runway.style.setProperty('--vertical-note-size',noteSize+'px');
 }
 let {hit,space,noteSize}=noteGeometry;
 // A constant-speed strip, independent of FPS. Minimum speed keeps the closest notes separated even on smaller screens.
 let {speed,ahead}=CBChart.scrollTiming(space,noteSize,settings.speed);
 const curve=practiceCurve,origin=scrollOrigin;
 const position=curve?curve.position(t-origin):0;
 const distance=curve?when=>(curve.position(when-origin)-position)*speed:null;
 if(curve)ahead/=curve.min;
 const speedLabel=curve?' · '+Math.round(curve.rate(t-origin)*100)+'%':'';
 const speedOutput=$('rpbScrollRate');if(speedOutput&&speedOutput.textContent!==speedLabel)speedOutput.textContent=speedLabel;
 // Keep the lane in layout while hidden; its measured width and note clock never change.
 // Return before any note enters the runway (including calibration and the transition).
 const localCard=teamSize>1?teamCards.find(m=>m.stats===p)?.el:null,localCue=turnSignal(localCard||document.querySelector('.player-dancer'),notes,t,true);
 let upcoming=notes[cursor],cinematic=hudView?.cinematic??(cinemaEnabled&&CBChart.cinematicAt(chart,diff,raw)&&!activeHold&&(!upcoming||upcoming.t-t>Math.max(.85,ahead+.25)));
 let returning=hudView?.returning??(cinemaEnabled&&!cinematic&&(CBChart.cinematicAt(chart,diff,raw)||CBChart.cinematicReturning(chart,diff,raw)));
 $('hud').classList.toggle('cinematic-rest',cinematic);$('hud').classList.toggle('cinematic-return',returning);$('game').classList.toggle('cinematic-rest',cinematic);
 const rhythm=$('hud').querySelector('.rhythm');if(rhythm.inert!==(cinematic||!showHud))rhythm.inert=cinematic||!showHud;
 if(cinematic&&skill.sources.size)clearSkillInput();
 while(spawn<notes.length&&notes[spawn].t-t<=ahead)spawn++;
 const keyFor=d=>settings.controlMode==='classic'?'':keyLabel(settings.bindings[d]);
 let drawFrom=cursor;
 for(const h of laneHolds.values())drawFrom=Math.min(drawFrom,h.n.id);
 window.RPBEncore?.drawHold(!independentLanes()&&diff!=='easy'?activeHold:null,t,hit,speed,noteSize,CB31.directions,keyFor,distance);const gpuNotes=window.RPBPixiNotes?.draw(notes,drawFrom,spawn,t,hit,speed,noteSize,activeHold,CB31.directions,keyFor,distance);
 if(!gpuNotes){
  const layer=$('notesLayer');
  for(let i=drawFrom;i<spawn;i++){
   const n=notes[i];
   if(!n.done)updateDomNote(n,layer,t,hit,speed,keyFor,distance);
  }
 }else if(domNotesActive){
  for(let i=drawFrom;i<spawn;i++)clearDomNote(notes[i]);
  domNotesActive=false;
 }
 $('outroBanner').classList.toggle('visible',raw>=CBChart.endFor(chart,diff));if(activeHold){let n=activeHold.n;hudText('holdStatus',`${activeHold.assisted?'AUTO':'MANTÉN'} ${laneHolds.size>1?[...laneHolds.keys()].map(d=>glyph[d]).join(' + '):glyph[n.d]} · ${Math.max(0,n.t+n.hold-t).toFixed(1)}s`)}let next=notes[cursor],gap=next?next.t-t:Infinity,phrase=CBChart.phrasesFor(chart,diff).some(([a,z])=>raw>=a&&raw<=z);let status=!showHud?'INTRO':!next?(raw>=CBChart.endFor(chart,diff)?'FINISH':'REST'):gap>ahead?'REST':!phrase&&gap>.2?'READY':'VOCAL';
 const receptorDir=next&&gap<=ahead?next.d:'none';
 if(receptors.dataset.dir!==receptorDir)receptors.dataset.dir=receptorDir;
 $('restLabel').classList.toggle('visible',status==='REST'||status==='FINISH');hudText('restLabel',raw>=CBChart.endFor(chart,diff)?'✦ Coreografía completa':mode==='versus'&&teamSize>1&&!isFFA()&&gap>ahead?'RELEVO · tus compañeros continúan':'♡ Descanso musical');hudText('phaseLabel',{INTRO:'INTRO',REST:'INTERLUDIO',READY:'PREPÁRATE',VOCAL:'VOCAL PHRASE',FINISH:'OUTRO'}[status]);hudText('trackStatus',{INTRO:'Escucha la canción',REST:'Respira · sin notas',READY:'Siguiente frase',VOCAL:'Sigue el canto',FINISH:'Últimos compases'}[status]);hudText('nextHint',next?(gap>ahead?(gap<=3?'PREPÁRATE · '+Math.ceil(gap):'SIGUE EN '+Math.ceil(gap)+' s'):glyph[next.d]+(next.hold?'  MANTÉN':'  SIGUIENTE')):raw>=CBChart.endFor(chart,diff)?'♪ FINAL':'♪ RELEVO');
 if(mode==='versus'&&teamSize>1){for(let m of teamCards)animate(m.stats,m.art,raw,m);renderTeamLive(raw)}else{animate(p,$('pSprite'),raw);if(mode==='versus'){animate(b,$('bSprite'),raw);turnSignal(document.querySelector('.bot-dancer'),notes,t)}}if(raw-lastHud>((settings.deviceProfile==='mobile'?settings.mobileHudLite:settings.pcHudLite)?.19:.08)||raw<lastHud){lastHud=raw;updateHud(raw);if(mode==='normal'&&!window.SynthDuel?.current)refreshSoloTrack()}if(raw-lastSync>(settings.deviceProfile==='mobile'?1.25:.75)||raw<lastSync){lastSync=raw;syncVideo()}
}
function loop(){if(state!=='playing'||checkOnlineDeparture())return;if(demoMatch){const target=(demoMatch.hooks.now()-demoMatch.room.startAt)/1000;if(target>=chart.duration){finish();return;}const drift=target-music.currentTime;music.playbackRate=Math.abs(drift)>.12?clamp(1+drift*.06,.97,1.03):1;}/* Audio local is the gameplay clock; no network-driven seeks during play. */if(window.RPBPerf){const frameStart=RPBPerf.start();draw(music.currentTime);RPBPerf.end(frameStart)}else draw(music.currentTime);if(practiceRun&&music.currentTime>=practiceRun.playUntil-.02){finish();return}if(music.ended||music.currentTime>=chart.duration-.02){finish();return}raf=requestAnimationFrame(loop)}
function synthReward(profile,stats,total,assisted){
 return window.SynthDuel?.reward(profile,stats,total,assisted,SynthDuel.current)||{tier:0,coins:0,tickets:0};
}
function finish(){if(state!=='playing')return;
 if(soloOnly()&&!practiceRun&&!demoMatch&&window.SynthDuel?.current?.online&&!SynthDuel.current.settled){
  const token=run;cancelAnimationFrame(raf);music.pause();advance(chart.duration+2,chart.duration);
  state='waiting-results';$('synthDuelScore').textContent='Esperando resultado del rival…';
  SynthDuel.settle(SynthDuel.current.mine.points).then(()=>{
   if(token===run&&state==='waiting-results'){state='playing';finish()}
  });
  return;
 }
 if($('synthDuelScore'))$('synthDuelScore').hidden=true;
 if(practiceRun){finishPractice();return;}if(demoMatch){if(typeof demoMatch.hooks.results==='function'){finishSpark();return;}const current=demoMatch;abortDemo();current.hooks.exit('finish');return;}window.RPBPixiNotes?.reset();clearRPBEvents();window.RPBPerf?.reset();if(onlineMatch&&!finishWaiting&&!forfeitWin){finishWaiting=true;clearSkillInput();advance(chart.duration+2,chart.duration);botAdvance(chart.duration+2);CBOnline.flush?.();state='waiting-results';cancelAnimationFrame(raf);music.pause();video.pause();$('outroBanner').classList.add('visible');$('phaseLabel').textContent='SINCRONIZANDO RESULTADOS';onlineTimer=setTimeout(()=>{if(state!=='waiting-results')return;state='playing';finish()},Math.max(0,onlineMatch.startAt+chart.duration*1000+5000-CBOnline.now()));return;}clearSkillInput();if(!forfeitWin){advance(chart.duration+2,chart.duration);botAdvance(chart.duration+2);if(onlineMatch)applyRemote(true);}else applyRemote(false);state='results';if(onlineMatch){onlineMatch.finalDepartures={...CBOnline.departures()};CBOnline.complete?.(forfeitWin&&!onlineMatch.meta.quickDuel);}cancelAnimationFrame(raf);music.pause();video.pause();const duel=soloOnly()?window.SynthDuel?.current:null;
if(duel)SynthDuel.complete();
let personal=duel?duel.mine.points:score(p),ps=personal,bs=duel?(duel.score??0):score(b),isTeam=mode==='versus'&&teamSize>1,isSolo=mode==='normal'&&!duel;if(isTeam)[ps,bs]=teamTotals();let win=!isSolo&&!duel?.failed&&ps>bs,tie=!isSolo&&!duel?.failed&&ps===bs;if(isFFA()){win=ffaRanking()[0]?.idx===localSlot();tie=false;}let reward=p.value>0?Math.floor(personal/250)+(win&&!forfeitWin?20:0)+starCount(p)*3:0;const walletBefore=[profile.coins,profile.tickets,Number(profile.rpbGacha?.shards)||0];const eventPrize=soloOnly()?synthReward(profile,p,notes.length,skill.uses>0||skill.autoCount>0||!!forfeitWin):null;if(eventPrize){reward=eventPrize.coins;}profile.coins+=reward;profile.matches++;if(win&&(!duel||eventPrize?.tier===100))profile.wins++;let bestKey=onlineMatch?.meta?.quickDuel?'duel-'+diff:isFFA()?`ffa${teamSize}-${diff}`:isTeam?`team${teamSize}-${diff}`:isSolo?diff:`duel-${diff}`;if(songId!=='aiscream')bestKey=songId+'-'+bestKey;if(soloOnly())bestKey+='-'+routeName;if(localExpert())bestKey+='-studio-'+songs[songId].localHash;else if(expandedExpert())bestKey+='-expert-036';if(!forfeitWin&&(!duel||eventPrize?.tier||eventPrize?.tie))profile.best[bestKey]=Math.max(personal,profile.best[bestKey]??0);profile.history.unshift({result:forfeitWin?'Victoria por abandono':eventPrize?(eventPrize.tier===100?'Victoria Synth Wars':eventPrize.tier===50?'Derrota Synth Wars':eventPrize.tie?'Empate Synth Wars':duel?.kind==='host'||duel?.kind==='join'?'Duelo privado':window.SynthDuel?.current?'Duelo sin premio':'Práctica Synth Wars'):isSolo?'Práctica':win?'Victoria':tie?'Empate':'Derrota',diff,score:ps,bot:isSolo?0:bs,acc:accuracy(p),reward,assisted:skill.autoCount,skillUses:skill.uses,song:songId,...(soloOnly()?{route:routeName}:{}),mode:onlineMatch?.meta?.quickDuel?'1v1':isFFA()?'FFA '+teamSize:isTeam?teamSize+'v'+teamSize:isSolo?'Solo':'1v1'});profile.history=profile.history.slice(0,30);if(window.RPB_DEV_MODE&&!CBOnline.active&&!onlineMatch&&window.RPBProgress){try{RPBProgress.record(profile,{id:rpbRunId,completed:!forfeitWin,forfeit:!!forfeitWin,noteCount:notes.length,judged:p.judged,perfect:Math.max(0,p.counts.perfect-skill.autoCount),combo:p.maxCombo,accuracy:Number(accuracy(p)),versus:!isSolo,win:!!win&&(!duel||eventPrize?.tier===100),expert:diff==='hard'},Date.now())}catch(e){console.warn('RPB local progression',e)}}store.set('profile',profile);if(isSolo&&!soloTrack(songId)&&!forfeitWin&&p.judged===notes.length&&notes.length===selectedNotes().length&&notes.length>0&&skill.autoCount===0&&(CBOnline.active||window.RPBAccountProfile?.loaded)){const precision=clamp(Math.round(p.value/notes.length*10000),0,10000);(window.RPBAccountProfile?.loaded?window.RPBAccountProfile:CBOnline).rankSubmit(songId,diff,rankHash(songId,diff),precision,notes.length).catch(e=>console.warn('Top 10:',e.message))}$('encoreSong').textContent=chart.title;$('againBtn').textContent=window.SynthDuel?.current||onlineMatch?'Volver a Versus':'▶ Revancha';$('resultMode').textContent=onlineMatch?.meta?.quickDuel?'1V1 · DUELO ONLINE':isFFA()?`${teamSize} JUGADORES · TODOS CONTRA TODOS`:eventPrize?(window.SynthDuel?.current?'SYNTH WARS · VERSUS 1v1':'SYNTH WARS · PRÁCTICA'):isSolo?'SOLO TRAINING':isTeam?`${teamSize}V${teamSize} · ${onlineMatch?'CO-OP ONLINE / SIMULADO':'TEAM BATTLE'}`:'1V1 · DUELO SIMULADO';$('resultTitle').textContent=forfeitWin?'¡Victoria por abandono!':isFFA()&&!onlineMatch?.meta?.quickDuel?`${ffaRanking().findIndex(m=>m.idx===localSlot())+1}.º PUESTO`:eventPrize?(duel?.kind==='host'||duel?.kind==='join'?'Duelo privado':eventPrize.tier===100?'¡Victoria Synth Wars!':eventPrize.tier===50?'Derrota Synth Wars':eventPrize.tie?'Empate':window.SynthDuel?.current?'Duelo sin premio':'Práctica Synth Wars'):isSolo?'¡Ruta completa!':win?'¡Victoria!':tie?'¡Empate!':'Derrota';setAnimatedStars($('resultStars'),thresholds.filter(x=>ps>=x).length);$('resultScore').textContent=num(ps);$('resultBot').textContent=num(bs);$('resultDetail').textContent=`${eventPrize?((p.counts.perfect*10+p.counts.great*8+p.counts.good*5)/(notes.length*10)*100).toFixed(2):accuracy(p)}% precisión personal · ${p.maxCombo} combo máximo\n${diff.toUpperCase()} · ${notes.length} notas personales · ${skill.uses} habilidades · ${skill.autoCount} Perfect asistidos`; if(sharedPlan){const [x,y]=syncTotals();$('resultDetail').textContent+='\nSincronía: Cherry +'+num(x.bonus)+' · Nova +'+num(y.bonus)}if(forfeitWin)$('resultDetail').textContent+='\nRival retirado · solo cuentan las notas jugadas';renderResultMetrics();
 $('rewardText').textContent=eventPrize?(eventPrize.reason|| (eventPrize.coins?'✦ +'+reward+' BC · +'+eventPrize.tickets+' BCR · Saldo '+profile.coins+' BC':eventPrize.tier?'Saldo máximo alcanzado.':eventPrize.tie?'Empate sin premio':window.SynthDuel?.current?'Sin resultado válido o sin aciertos.':'Práctica sin premios · Compite desde Eventos')):'✦ +'+reward+' Beat Coins · Saldo '+profile.coins+' BC';if(eventPrize&&window.SynthDuel?.current){const rival=SynthDuel.current;$('resultDetail').textContent+=' · '+rival.rival+' '+(rival.failed?'sin conexión':rival.score+' pts · Tu bono +'+rival.mine.bonus+' pts');}paint($('resultPlayerArt'),profile.char,eventPrize?(eventPrize.tier===100?'victory':'ready'):isSolo?(personal>=7800?'victory':'ready'):win?'victory':tie?'perfect':'miss',true);paint($('resultBotArt'),duel?.avatar||other(),win?'miss':tie?'perfect':'victory',false);$('resultPlayerArt').className=win||isSolo||tie?'champion':'defeated';$('resultBotArt').className=win?'defeated':'champion';$('hud').classList.remove('visible');$('resultOverlay').classList.remove('hidden');$('resultOverlay').classList.toggle('team-mode',isTeam);retrigger($('resultOverlay'),'result-enter');
 syncWallet();
 window.RPBWallet?.award(walletBefore,isSolo?'solo':tie?'tie':win?'win':'loss');
 if(duel){
  $('game').dataset.mode='duel';
  SynthDuel.results(duel,profile,paint,other(),win,tie);
  mountRecital('event');
  ++reviewToken;
  resultLife.start(3100);
 }else startTeamReview()}
for(let el of document.querySelectorAll('[data-page]'))el.onclick=e=>{e.preventDefault();page(el.dataset.page)};
for(let el of document.querySelectorAll('[data-diff]'))el.onclick=()=>{diff=el.dataset.diff;updateDiff()};$('vsDiff').onchange=()=>{diff=$('vsDiff').value;updateDiff()};
for(let el of document.querySelectorAll('[data-char]'))el.onclick=()=>{profile.char=el.dataset.char;store.set('profile',profile);syncProfile()};$('saveProfile').onclick=async()=>{const name=$('nameInput').value.trim(),btn=$('saveProfile');if(!name||name===profile.name)return;if(!CBOnline.active){profile.name=name.slice(0,24);store.set('profile',profile);syncProfile();$('saveStatus').textContent='Nombre local actualizado.';return}const fee=profile.renameCount?5000:0;if(!confirm(fee?'¿Cambiar nombre por 5.000 Beat Coins?':'¿Usar tu primer cambio de nombre gratuito?'))return;btn.disabled=true;$('nameInput').disabled=true;const shell=$('shell'),wasInert=shell.inert;shell.inert=true;try{await CBOnline.rename(name);$('saveStatus').textContent='Nombre actualizado en la nube.'}catch(e){$('saveStatus').textContent=e.message}finally{shell.inert=wasInert;btn.disabled=false;$('nameInput').disabled=false;syncProfile()}};
$('copyProfileUID').onclick=async()=>{try{await navigator.clipboard.writeText(CBOnline.user.uid);$('saveStatus').textContent='ID copiado.'}catch{$('saveStatus').textContent='Selecciona y copia tu ID.'}};
let rankRequest=0;
async function refreshRank(){const token=++rankRequest,id=$('rankSong').value,d=$('rankDiff').value,list=$('rankRows');list.replaceChildren();$('rankStatus').textContent='Cargando Top 10…';try{const rows=await (window.RPBAccountProfile||CBOnline).rankList(id,d,rankHash(id,d));if(token!==rankRequest||!$('rankDialog').open)return;for(const [i,r] of rows.entries()){const row=document.createElement('div');row.className='rank-row';if(r.mine)row.dataset.mine='yes';for(const [cls,v] of [['rank-position',String(i+1).padStart(2,'0')],['rank-name',r.name],['rank-accuracy',(r.accuracy/100).toFixed(2)+'%']]){const e=document.createElement('span');e.className=cls;e.textContent=v;row.append(e)}list.append(row)}$('rankStatus').textContent=rows.length?'Mejor precisión de cada cuenta · ruta completa sin asistencia.':'Todavía no hay récords para esta ruta.'}catch(e){if(token===rankRequest)$('rankStatus').textContent=e.message}}
$('rankOpen').onclick=()=>{const select=$('rankSong');select.replaceChildren(...Object.entries(songs).filter(([id])=>!soloTrack(id)).map(([id,x])=>new Option(x.chart.title,id)));select.value=soloTrack(songId)?previousSong:songId;$('rankDiff').value=diff;$('rankDialog').showModal();refreshRank()};$('rankSong').onchange=$('rankDiff').onchange=refreshRank;$('rankClose').onclick=()=>{$('rankDialog').close();rankRequest++};$('rpbRankRefresh')?.addEventListener('click',refreshRank);$('rpbRankProfile')?.addEventListener('click',()=>$('rankOpen').onclick());$('rankDialog').addEventListener('close',()=>{rankRequest++});
let localQueueToken=0;
function cancelLocalQueue(){localQueueToken++;clearTimeout(queueTimer);pendingBotSeed=null;if($('queue').open)$('queue').close()}
function prepareLocalQueue(quick=false,requested=null){
 if(CBOnline.busy||CBOnline.room||state!=='menu'||$('queue').open)return;
 mode='versus';botLevel=quick?'standard':$('botVersus').value;diff=quick?CB31.chooseDifficulty($('quickDiff').value):$('vsDiff').value;
 if(requested){teamSize=requested.size;diff=requested.difficulty;botLevel='standard';pickSong(requested.song);}else if(quick)pickSong(CB31.pick(versusIds));else updateDiff();
 if(requested&&typeof requested.seed==='string'&&/^[A-F0-9]{12}$/.test(requested.seed)){pendingBotSeed=requested.seed;prepareSong();return;}
 const size=teamSize,seed=String(Math.random())+'|'+Date.now(),names=CB31.roster(seed),token=++localQueueToken,roster=$('queueRoster'),cards=[];
 pendingBotSeed=null;roster.replaceChildren();roster.classList.add('rpb-local-roster');roster.style.setProperty('--rpb-queue-size',size);
 for(let side=0;side<2;side++){const group=document.createElement('section'),head=document.createElement('h3'),grid=document.createElement('div');group.className='rpb-queue-team';group.dataset.side=side?'nova':'cherry';head.textContent=side?'TEAM NOVA':'TEAM CHERRY';grid.className='rpb-queue-slots';group.append(head,grid);roster.append(group);
  for(let i=0;i<size;i++){const card=document.createElement('div'),art=document.createElement('div'),name=document.createElement('strong'),status=document.createElement('small');card.className='room-member rpb-queue-slot';art.className='party-avatar empty';art.textContent='＋';name.textContent='Plaza '+(i+1);status.textContent='Preparando';card.append(art,name,status);grid.append(card);cards.push({card,art,name,status,side,i})}}
 function fill(entry){entry.card.classList.add('filled');entry.art.classList.remove('empty');entry.art.textContent='';const local=entry.side===0&&entry.i===0;entry.art.style.backgroundImage="url('assets/rig/"+(local?profile.char:characters[(entry.i+entry.side+1)%characters.length])+"/base.png?v=fuyu1')";entry.name.textContent=local?profile.name:names[entry.side?5+entry.i:entry.i];entry.status.textContent=local?'Tú · listo':'Simulado · listo'}
 fill(cards[0]);let filled=1;$('queueTitle').textContent=size+'v'+size+' · Preparando entrenamiento';$('queueText').textContent='1/'+cards.length+' plazas · participantes simulados';$('queue').showModal();
 const step=()=>{if(token!==localQueueToken||!$('queue').open)return;fill(cards[filled++]);$('queueText').textContent=filled+'/'+cards.length+' plazas · participantes simulados';if(filled===cards.length){$('queueTitle').textContent='Alineaciones preparadas';pendingBotSeed=seed;queueTimer=setTimeout(()=>{if(token!==localQueueToken||!$('queue').open)return;$('queue').close();prepareSong()},650)}else queueTimer=setTimeout(step,quick?Math.max(350,Math.floor(8000/(cards.length-1))):250)};
 queueTimer=setTimeout(step,quick?Math.max(350,Math.floor(8000/(cards.length-1))):250)
}
window.SynthDuel?.bind(route=>{
 if(state!=='menu'||CBOnline.busy||CBOnline.room){SynthDuel.reset();return}
 mode='normal';teamSize=1;routeName=route;pickSong('synth-wars');prepareSong();
});
$('startNormal').onclick=()=>{if(CBOnline.busy||CBOnline.room||state!=='menu'||!$('songLoad').classList.contains('hidden'))return;mode='normal';const lang=$('rpbPracticeLanguage').value;if(songId===window.RPBGeraPo?.level.id&&lang!=='ja'){const config=RPBRhythmTools.practiceSegment(selectedNotes(),0,chart.duration,1,chart.duration);if(!config)return;config.audioTrack=lang;config.fullChallenge=true;config.scrollMode=diff==='hard'?'wave':'fixed';prepareSong(config);return;}prepareSong()};
function openPractice(){
 if(state!=='menu'||CBOnline.busy||CBOnline.room||!$('songLoad').classList.contains('hidden'))return;
 const d=$('rpbPractice');$('rpbPracticeTitle').textContent=chart.title+' · Entrenamiento';
 const audio=$('rpbPracticeAudio'),lang=$('rpbPracticeLanguage');audio.hidden=songId!==window.RPBGeraPo?.level.id;
 $('rpbPracticeTrackInfo').textContent=audio.hidden?'':'Audio seleccionado: '+lang.selectedOptions[0].textContent;
 const begin=Math.max(0,Math.floor(CBChart.startFor(chart,diff))),end=Math.min(Math.ceil(CBChart.endFor(chart,diff)),Math.floor(chart.duration));
 for(const id of ['rpbPracticeFrom','rpbPracticeTo'])$(id).max=String(Math.floor(chart.duration));
 $('rpbPracticeFrom').value=begin;$('rpbPracticeTo').value=Math.min(end,begin+30);
 $('rpbPracticeStatus').textContent='Sin monedas, experiencia, récords ni clasificación.';
 $('rpbPracticeGo').hidden=false;$('rpbChallengeGo').hidden=false;$('rpbPracticeRepeat').hidden=true;d.showModal();
}
$('rpbPracticeOpen').onclick=openPractice;
$('rpbPracticeGo').onclick=()=>{
 if(state!=='menu'||CBOnline.busy||CBOnline.room||!$('songLoad').classList.contains('hidden'))return;
 const config=RPBRhythmTools.practiceSegment(selectedNotes(),Number($('rpbPracticeFrom').value),Number($('rpbPracticeTo').value),Number($('rpbPracticeRate').value),chart.duration);
 if(!config){$('rpbPracticeStatus').textContent='Elige al menos 3 segundos que contengan notas completas.';return;}
 config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;config.audioTrack=$('rpbPracticeAudio').hidden?'ja':$('rpbPracticeLanguage').value;
 mode='normal';$('rpbPractice').close();prepareSong(config);
};
$('rpbChallengeGo').onclick=()=>{
 if(state!=='menu'||CBOnline.busy||CBOnline.room||!$('songLoad').classList.contains('hidden'))return;
 const config=RPBRhythmTools.practiceSegment(selectedNotes(),0,chart.duration,1,chart.duration);
 if(!config)return;
 config.fullChallenge=true;
 config.randomLanes=$('rpbRandomLanes').checked;config.scrollMode=$('rpbScrollMode').value;config.audioTrack=$('rpbPracticeAudio').hidden?'ja':$('rpbPracticeLanguage').value;
 mode='normal';$('rpbPractice').close();prepareSong(config);
};
function finishPractice(){
 const config=practiceRun,raw=music.currentTime;
 advance(Math.max(raw-settings.offset/1000,config.end+.25),raw);
 const stats=RPBRhythmTools.performanceSummary(p.events,notes.length,chart.duration);
 $('rpbPracticeTitle').textContent=config.fullChallenge?'Desafío completado':'Fragmento completado';
 $('rpbPracticeStatus').textContent=stats.accuracy.toFixed(2)+'% · '+stats.judged+' / '+notes.length+' notas · '+stats.miss+' fallos'+(stats.award?' · '+stats.award:'')+' · Sin recompensas ni clasificación.';
 $('rpbPracticeGo').hidden=true;$('rpbChallengeGo').hidden=true;$('rpbPracticeRepeat').hidden=false;$('rpbPracticeRepeat').textContent=config.fullChallenge?'Repetir desafío':'Repetir fragmento';
 $('rpbPracticeRepeat').onclick=()=>{if(state!=='menu'||CBOnline.busy||CBOnline.room)return;$('rpbPractice').close();mode='normal';prepareSong(config)};
 returnToMenu(null,()=>$('rpbPractice').showModal());
}$('queueBtn').onclick=()=>prepareLocalQueue(false);$('queue').addEventListener('cancel',e=>{e.preventDefault();cancelLocalQueue()});
$('onlineQuit').onclick=()=>{
 if(window.SynthDuel?.current){
  if(state!=='playing')return;
  const btn=$('onlineQuit');
  if(btn.dataset.confirm===String(run)){
   returnToMenu('versus');return;
  }
  btn.dataset.confirm=String(run);btn.textContent='¿Salir sin premio?';
  setTimeout(()=>{delete btn.dataset.confirm;btn.textContent='×'},2400);
  return;
 }
 if(onlineMatch&&confirm(onlineMatch.meta.quickDuel?'¿Abandonar el duelo? Si hay otro jugador real, ganará por abandono.':'¿Abandonar la partida online? En privado perderás por abandono; en matchmaking una CPU ocupará tu lugar.')){returnToMenu('versus')}};$('pauseBtn').onclick=()=>pause();$('resumeBtn').onclick=resume;$('restartBtn').onclick=()=>{if(window.SynthDuel?.current)return returnToMenu('versus');if(!onlineMatch&&!demoMatch)start(practiceRun)};$('againBtn').onclick=()=>{if(window.SynthDuel?.current)return returnToMenu('versus');if(demoMatch&&state==='results'){returnToMenu('versus');return;}start()};for(let id of ['quitBtn','resultHome'])$(id).onclick=()=>returnToMenu(mode==='versus'?'versus':'play');$('fullBtn').onclick=()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.().catch(()=>{})};
const fairInput=RPBFairPlay.createGuard(()=>{
 if(demoMatch){
  const current=demoMatch;
  abortDemo();
  current.hooks.exit('fair-play');
  return;
 }
 stop();
 page('home');
 const warning=$('fairPlayWarning');
 if(!warning.open){$('fairPlayTitle').textContent=RPBFairPlay.title;warning.querySelector('p').textContent=RPBFairPlay.message;warning.showModal();}
});
const inputAllowed=event=>fairInput.acceptLive(event,state==='playing'&&!music.paused);
for(const button of document.querySelectorAll('[data-key]')){
 button.addEventListener('pointerdown',event=>{
  if(!inputAllowed(event))return;
  event.preventDefault();
  button.setPointerCapture(event.pointerId);
  press(button.dataset.key);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>{
  if(inputAllowed(event))release(button.dataset.key);
 });
}
window.addEventListener('keyup',event=>{
 const skill=event.code==='Space'||event.key===' ',direction=directionFor(event.key);
 if((!skill&&!direction)||!inputAllowed(event))return;
 if(state==='playing')event.preventDefault();
 if(skill)skillUp('keyboard');else release(direction);
});
window.addEventListener('blur',()=>{
 clearSkillInput();
 if(state==='playing'&&!matchMedia('(pointer:coarse)').matches)pause('La ventana perdió el foco. Mantén la tecla de una nota sostenida al continuar.');
});
window.addEventListener('keydown',event=>{
 if(document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
 if(event.key==='Escape'&&state!=='menu'&&state!=='results'){
  if(!event.isTrusted)return;
  event.preventDefault();state==='paused'?resume():pause();return;
 }
 if(state!=='playing')return;
 const skill=event.code==='Space'||event.key===' ',direction=directionFor(event.key);
 if((!skill&&!direction)||!inputAllowed(event))return;
 event.preventDefault();
 if(event.repeat)return;
 if(skill)skillDown('keyboard');else press(direction);
});
const skillButton=$('skillButton');
skillButton.addEventListener('pointerdown',event=>{
 if(!inputAllowed(event)||!event.isPrimary&&event.pointerType==='mouse')return;
 event.preventDefault();
 skillButton.setPointerCapture(event.pointerId);
 skillDown('touch:'+event.pointerId);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])skillButton.addEventListener(type,event=>{
 if(inputAllowed(event))skillUp('touch:'+event.pointerId);
});
skillButton.addEventListener('click',event=>event.preventDefault());
$('rpbMobileMore').onclick=()=>$('rpbMobileMenu').showModal();$('rpbMobileMenu').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.page||b.dataset.rpbOpen)$('rpbMobileMenu').close();if(b.dataset.rpbOpen)$(b.dataset.rpbOpen).click()});$('settingsBtn').onclick=()=>{applySettings();draftVideoQuality={...settings.videoQualityByDevice};draftMode=settings.controlMode;draftBindings={...settings.bindings};bindingDir=null;renderBindings();$('settings').showModal()};$('creditsBtn').onclick=()=>$('credits').showModal();$('updatesBtn').onclick=()=>$('updates').showModal();document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>$(el.dataset.close).close());$('lobbyVolume').oninput=()=>{$('lobbyVolValue').value=$('lobbyVolume').value+'%';CBLobby.setVolume(+$('lobbyVolume').value/100)};$('settings').addEventListener('close',()=>CBLobby.setVolume(settings.lobbyVolume/100));$('volume').oninput=()=>{$('volValue').value=$('volume').value+'%'};$('offset').oninput=()=>{$('offsetValue').value=$('offset').value+' ms'};$('speed').oninput=()=>{$('speedValue').value=$('speed').value+'×'};$('videoEnabled').onchange=()=>{$('videoQuality').disabled=!$('videoEnabled').checked};$('saveSettings').onclick=()=>{draftVideoQuality[settings.deviceProfile]=$('videoQuality').value;settings={...settings,videoQuality:$('videoQuality').value,videoQualityByDevice:{...draftVideoQuality},mobileParticles:$('mobileParticles').checked,mobileFilters:$('mobileFilters').checked,mobileMotion:$('mobileMotion').checked,mobileMainMotion:$('mobileMainMotion').checked,mobileHudEffects:$('mobileHudEffects').checked,mobileReplayMotion:$('mobileReplayMotion').checked,mobileHudLite:$('mobileHudLite').checked,...Object.fromEntries(['pcParticles','pcFilters','pcMotion','pcMainMotion','pcHudEffects','pcReplayMotion','pcHudLite','gradeFade','mobileGradeGlow','pcGradeGlow','mobileTeamGrades','pcTeamGrades'].map(k=>[k,$(k).checked])),volume:+$('volume').value,lobbyVolume:+$('lobbyVolume').value,offset:+$('offset').value,video:$('videoEnabled').checked,effects:$('effectsEnabled').checked,speed:+$('speed').value,touchMode:$('touchMode').value,controlMode:draftMode,bindings:{...draftBindings}};store.set('settings',settings);applySettings();$('settings').close()};
music.addEventListener('ended',finish);music.addEventListener('error',()=>{if(state==='playing'||state==='loading')pause('Audio no disponible. Comprueba que el MP3 del nivel exista.')});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearSkillInput();pause('La partida se pausó al cambiar de pestaña.')}else resultLife.check()});
const catalog=[
{id:'zomby-starmap',outfit:'zomby-starmap',character:'zomby',slot:'set',name:'Starmap Scholar',desc:'Set exclusivo de Zombyexx · efectos astrales',price:0,exclusive:true,color:'#79b7ff',parts:[]},
{id:'zomby-void',outfit:'zomby-void',character:'zomby',slot:'set',name:'Void Circuit',desc:'Set exclusivo de Zombyexx · efectos astrales',price:0,exclusive:true,color:'#7593ff',parts:[]},
{id:'zomby-astral',outfit:'zomby-astral',character:'zomby',slot:'set',name:'Astral Conductor',desc:'Set exclusivo de Zombyexx · efectos astrales',price:0,exclusive:true,color:'#ffd184',parts:[]},
{id:'zomby-night',outfit:'zomby-night',character:'zomby',slot:'set',name:'Night Sovereign',desc:'Set exclusivo de Zombyexx · efectos astrales',price:0,exclusive:true,color:'#b39bff',parts:[]},
{id:'zomby-nexus',rarity:'epic',outfit:'zomby-nexus',character:'zomby',slot:'set',name:'Galaxy Nexus',desc:'Set exclusivo de Zombyexx · efectos astrales',price:0,exclusive:true,color:'#91efff',parts:[]},
{id:'exotic-galaxy',outfit:'exotic-galaxy',slot:'set',name:'Astral Galaxy',desc:'Tejido estelar, órbitas luminosas y diseño exclusivo para cada personaje',price:0,exclusive:true,color:'#8deaff',parts:['hair-ocean','eyes-violet','accessory-aura']},
{id:'legend-nebula',outfit:'legend-nebula',slot:'set',name:'Nebula Sovereign',desc:'Cabello océano · violeta facetado · ámbar',price:0,exclusive:true,color:'#c6a0ff',parts:['hair-ocean','cloth-violet','eyes-amber','accessory-crown']},
{id:'legend-rose',outfit:'legend-rose',slot:'set',name:'Rose Mirage',desc:'Cabello ciruela · encaje rosa · aqua',price:0,exclusive:true,color:'#ff91c5',parts:['hair-plum','cloth-rose','eyes-aqua','accessory-moon']},
{id:'legend-midnight',outfit:'legend-midnight',slot:'set',name:'Midnight Pulse',desc:'Cabello esmeralda · oro · violeta · notas',price:0,exclusive:true,color:'#ffdc85',parts:['hair-emerald','cloth-gold','eyes-violet','accessory-notes']},
{id:'hair-plum',slot:'hair',value:'plum',name:'Plum Velvet',desc:'Cabello ciruela',price:85,color:'#9f6fc7'},
{id:'hair-ocean',slot:'hair',value:'ocean',name:'Ocean Ink',desc:'Cabello azul océano',price:95,color:'#5797df'},
{id:'hair-emerald',slot:'hair',value:'emerald',name:'Emerald Silk',desc:'Cabello verde esmeralda',price:95,color:'#53ae96'},
{id:'hair-peach',slot:'hair',value:'peach',name:'Peach Bloom',desc:'Cabello cobrizo',price:85,color:'#e38d70'},
{id:'accessory-moon',slot:'accessory',value:'moon',name:'Lunar Charm',desc:'Luna flotante',price:75,color:'#acd2ff'},
{id:'accessory-notes',slot:'accessory',value:'notes',name:'Music Orbit',desc:'Órbita musical',price:85,color:'#f1c8ff'},
{id:'accessory-bow',slot:'accessory',value:'bow',name:'Ribbon Pop',desc:'Lazo flotante',price:65,color:'#ff80ad'},
{id:'set-ocean',outfit:'epic-ocean',slot:'set',name:'Ocean Idol',desc:'Cabello azul + ropa menta + ojos aqua + luna',price:235,color:'#62c9e9',parts:['hair-ocean','cloth-mint','eyes-aqua','accessory-moon']},
{id:'set-plum',outfit:'epic-dream',slot:'set',name:'Dream Stage',desc:'Cabello ciruela + ropa violeta + ojos violeta + notas',price:235,color:'#b3a0ed',parts:['hair-plum','cloth-violet','eyes-violet','accessory-notes']},
{id:'set-peach',slot:'set',name:'Peach Pop',desc:'Cabello cobre + ropa rosa + ojos ámbar + lazo',price:215,color:'#ffc2a8',parts:['hair-peach','cloth-rose','eyes-amber','accessory-bow']},
{id:'set-emerald',slot:'set',name:'Emerald Star',desc:'Cabello esmeralda + ropa dorada + ojos aqua + aura',price:245,color:'#77c9a4',parts:['hair-emerald','cloth-gold','eyes-aqua','accessory-aura']},
{id:'cloth-mint',slot:'cloth',value:'mint',name:'Mint Wave',desc:'Tono verde menta · chaqueta / top',price:75,color:'#60d6b6'},
{id:'cloth-violet',slot:'cloth',value:'violet',name:'Moon Violet',desc:'Tono violeta · chaqueta / top',price:75,color:'#a997ff'},
{id:'cloth-gold',slot:'cloth',value:'gold',name:'Honey Pop',desc:'Tono dorado · chaqueta / top',price:90,color:'#ffc96b'},
{id:'cloth-rose',slot:'cloth',value:'rose',name:'Rose Club',desc:'Tono rosa · chaqueta / top',price:75,color:'#e887b7'},
{id:'eyes-aqua',slot:'eyes',value:'aqua',name:'Aqua Gaze',desc:'Iris turquesa',price:45,color:'#62dbe3'},
{id:'eyes-amber',slot:'eyes',value:'amber',name:'Amber Gaze',desc:'Iris ámbar',price:45,color:'#ffc76c'},
{id:'eyes-violet',slot:'eyes',value:'violet',name:'Violet Gaze',desc:'Iris violeta',price:45,color:'#b298ff'},
{id:'accessory-crown',slot:'accessory',value:'crown',name:'Idol Crown',desc:'Corona dorada',price:100,color:'#ffda82'},
{id:'accessory-heart',slot:'accessory',value:'heart',name:'Sweet Heart',desc:'Corazón flotante',price:55,color:'#ff91bd'},
{id:'accessory-aura',slot:'accessory',value:'aura',name:'Starlight Aura',desc:'Halo de estrellas',price:90,color:'#cdabff'},
{id:'set-moon',slot:'set',name:'Moonlight Set',desc:'Ropa violeta + ojos aqua + aura',price:175,color:'#b5a6ff',parts:['cloth-violet','eyes-aqua','accessory-aura']},
{id:'set-honey',slot:'set',name:'Golden Idol Set',desc:'Ropa dorada + ojos ámbar + corona',price:195,color:'#ffcf77',parts:['cloth-gold','eyes-amber','accessory-crown']},
{id:'set-sweet',slot:'set',name:'Sweet Pop Set',desc:'Ropa menta + ojos violeta + corazón',price:145,color:'#85e2cc',parts:['cloth-mint','eyes-violet','accessory-heart']}
];
// Additional combinations use existing supported pieces, without new texture requirements.
catalog.push(
{id:'set-aurora',slot:'set',name:'Aurora Stage',desc:'Cabello plateado · ropa azul · ojos esmeralda · aura',price:245,color:'#a8e1f4',parts:['hair-silver','cloth-blue','eyes-emerald','accessory-aura']},
{id:'set-cherry',slot:'set',name:'Cherry Spotlight',desc:'Cabello rosa · ropa carmesí · ojos rosa · lazo',price:225,color:'#f2a3c5',parts:['hair-rose','cloth-crimson','eyes-rose','accessory-bow']},
{id:'set-nightwave',slot:'set',name:'Nightwave',desc:'Cabello océano · ropa violeta · ojos ámbar · notas',price:240,color:'#a6a4ed',parts:['hair-ocean','cloth-violet','eyes-amber','accessory-notes']},
{id:'set-jade',slot:'set',name:'Jade Serenade',desc:'Cabello esmeralda · ropa menta · ojos esmeralda · luna',price:230,color:'#85dbc2',parts:['hair-emerald','cloth-mint','eyes-emerald','accessory-moon']}
);
// Sets are bundles; the individual slots are always the source of truth.
const originalSetParts=new Map(), legacySetDefaults=new Map();
for(const item of catalog.filter(i=>i.slot==='set'&&i.outfit)){
 const oldParts=[...item.parts];originalSetParts.set(item.id,oldParts);
 const original=Object.fromEntries(oldParts.map(id=>catalog.find(i=>i.id===id)).filter(Boolean).map(i=>[i.slot,i.value]));legacySetDefaults.set(item.outfit,original);
 const outfit=item.outfit, specialCloth=outfit==='exotic-galaxy'?'galaxy':outfit==='legend-midnight'?null:outfit;
 const clothId='piece-cloth-'+outfit,fxId='piece-fx-'+outfit;
 if(specialCloth){catalog.push({id:clothId,slot:'cloth',value:specialCloth,name:item.name+' · Atuendo',desc:'Vestimenta del conjunto',price:0,exclusive:true,character:item.character,color:item.color,bundle:item.id});}
 catalog.push({id:fxId,slot:'accessory',value:'fx-'+outfit,name:item.name+' · Efecto',desc:'Efecto y accesorio del conjunto',price:0,exclusive:true,character:item.character,color:item.color,bundle:item.id});
 item.parts=[...oldParts.filter(id=>{let a=catalog.find(i=>i.id===id);return a.slot!=='accessory'&&(!specialCloth||a.slot!=='cloth')}),...(specialCloth?[clothId]:[]),fxId];
 item.grants=[...new Set([...oldParts,...item.parts])];
 if(['epic-ocean','epic-dream'].includes(outfit))item.exclusive=true;
}
for(const [slot,value,name,desc,color,price] of [
 ['hair','silver','Silver Mist','Cabello plateado','#c3c7df',95],['hair','rose','Sakura Silk','Cabello rosa','#e78aa9',95],['cloth','blue','Azure Stage','Vestimenta azul','#77a6ef',90],['cloth','crimson','Crimson Stage','Vestimenta carmesí','#ec758b',90],['eyes','emerald','Jade Gaze','Iris esmeralda','#69d59c',50],['eyes','rose','Rose Gaze','Iris rosa','#ef86b0',50]])catalog.push({id:slot+'-'+value,slot,value,name,desc,color,price});
// Encore materials reuse the registered rig layers so seams stay aligned on the five artists.
for(const [slot,value,name,desc,color,price] of [
 ['hair','glacier-indigo','Glacier Indigo','Cabello índigo frío','#84a9ff',105],
 ['hair','copper-ember','Copper Ember','Cabello cobre encendido','#ff9a64',105],
 ['hair','orchid-glass','Orchid Glass','Cabello orquídea','#e8a3ff',105],
 ['cloth','aurora-weave','Aurora Weave','Tejido violeta iridiscente','#c9aeff',130],
 ['cloth','solar-velvet','Solar Velvet','Traje de terciopelo ámbar','#ffcd82',130],
 ['cloth','prism-silk','Prism Silk','Seda magenta brillante','#f298ce',130]
])catalog.push({id:slot+'-'+value,slot,value,name,desc,color,price});
for(const [id,name,desc,color,parts] of [
 ['exotic-aurora-pulse','Aurora Pulse','Índigo glacial, tejido iridiscente y órbita de aurora','#a4e7ff',['hair-glacier-indigo','cloth-aurora-weave','eyes-violet']],
 ['legend-solar-arc','Solar Arc','Cobre encendido y terciopelo ámbar con ribetes dorados','#ffd88e',['hair-copper-ember','cloth-solar-velvet','eyes-amber']],
 ['legend-prism-bloom','Prism Bloom','Cabello orquídea y seda magenta con bordado facetado','#f7a9eb',['hair-orchid-glass','cloth-prism-silk','eyes-aqua']]
]){
 const accessory='accessory-'+id;
 catalog.push({id:accessory,slot:'accessory',value:'fx-'+id,name:'Aura '+name,desc:'Órbita y partículas al equipar',exclusive:true,color});
 catalog.push({id,outfit:id,slot:'set',name,desc,color,parts:[...parts,accessory],exclusive:true});
}
const collectionAdditions=[
 {id:'set-frost-encore',slot:'set',name:'Frost Encore',desc:'Plata y azul con aura estelar',price:290,color:'#90ddff',parts:['hair-silver','cloth-blue','eyes-aqua','accessory-aura']},
 {id:'set-velvet-sunset',slot:'set',name:'Velvet Sunset',desc:'Cabello cobrizo, carmesí y mirada ámbar',price:275,color:'#ffad83',parts:['hair-peach','cloth-crimson','eyes-amber','accessory-crown']},
 {id:'set-jade-nocturne',slot:'set',name:'Jade Nocturne',desc:'Esmeralda y violeta con órbita musical',price:280,color:'#8be7bf',parts:['hair-emerald','cloth-violet','eyes-emerald','accessory-notes']},
 {id:'legend-rose-celestial',slot:'set',name:'Celestial Rose',desc:'Conjunto legendario · órbita rosa y estrella plateada',outfit:'legend-prism-bloom',exclusive:true,color:'#fbb4e5',parts:['hair-orchid-glass','cloth-prism-silk','eyes-rose','piece-fx-legend-prism-bloom']},
 {id:'exotic-polar-eclipse',slot:'set',name:'Polar Eclipse',desc:'Conjunto exótico · seda aurora y órbita glacial',outfit:'exotic-aurora-pulse',exclusive:true,color:'#94f3ff',parts:['hair-glacier-indigo','cloth-aurora-weave','eyes-aqua','piece-fx-exotic-aurora-pulse']}
];
catalog.push(...collectionAdditions);
// Preserve the piece IDs used by previously granted Encore bundles.
for(const outfit of ['exotic-aurora-pulse','legend-solar-arc','legend-prism-bloom']){
 const accessory=catalog.find(i=>i.id==='accessory-'+outfit);
 catalog.push({...accessory,id:'piece-fx-'+outfit});
}
// Two illustrated garments fitted by shoulder/neck coordinates on every artist.
catalog.push(
 {id:'cloth-stage-regalia',slot:'cloth',value:'stage-regalia',name:'Encore Regalia',desc:'Terciopelo carmesí con bordado dorado',price:180,color:'#d5a1ff'},
 {id:'cloth-lunar-brocade',slot:'cloth',value:'lunar-brocade',name:'Lunar Brocade',desc:'Brocado granate con encaje dorado',price:185,color:'#9bdfef'}
);
for(const [character,name,hair,eyes] of [['ruby','Ruby Headliner','rose','rose'],['neko','Neko Encore','plum','violet'],['guizz','Violet Virtuoso','silver','amber'],['meli','Wisteria Waltz','plum','violet'],['zomby','Astral Maestro','ocean','aqua']]){
 catalog.push({id:'set-encore-'+character,character,slot:'set',name,desc:'Vestuario de escenario ilustrado para '+charNames[character],price:345,color:'#d5adff',parts:['cloth-stage-regalia','hair-'+hair,'eyes-'+eyes,'accessory-aura']});
}
catalog.push(
 {id:'legend-royal-encore',slot:'set',name:'Royal Encore',desc:'Regalia bordada y corona solar animada',outfit:'legend-solar-arc',exclusive:true,color:'#ffe19f',parts:['cloth-stage-regalia','hair-copper-ember','eyes-amber','piece-fx-legend-solar-arc']},
 {id:'exotic-lunar-opera',slot:'set',name:'Lunar Opera',desc:'Brocado lunar ilustrado y aurora prismática animada',outfit:'exotic-aurora-pulse',exclusive:true,color:'#a0f7f0',parts:['cloth-lunar-brocade','hair-glacier-indigo','eyes-violet','piece-fx-exotic-aurora-pulse']}
);

 // Winter rewards are additive: old banner arrays and saved item IDs are untouched.
catalog.push(
 {id:'cloth-shark',slot:'cloth',character:'ruby',value:'shark',name:'Pijama tiburona',exclusive:true,price:0,color:'#ffaacb',rarity:'exotic',bundle:'exotic-shark'},
 {id:'exotic-shark',slot:'set',character:'ruby',name:'Pink Tide',desc:'WizzSv · Pijama tiburona rosa y burbujas de coral',exclusive:true,price:0,color:'#ffaacb',rarity:'exotic',parts:['cloth-shark']}
);
const winterCast=[
 ['meli','Campanas de acebo','#ef4263','winter-bell','legendary'],
 ['ruby','Crimson Noel','#d94d70','winter-halo','exotic'],
 ['neko','Silent Winter','#74c7c8','winter-snowflake','epic'],
 ['guizz','Frost Stage','#99c8ee','winter-snowflake','legendary'],
 ['zomby','Midnight Yule','#baa9ef','winter-bell','epic']
];
const winterPools={exotic:[],legendary:[],epic:[],rare:[]};
for(const [value,name,color,price,desc] of [
 ['winter-snowflake','Copo de cristal','#b5eaff',85,'Prendedor de escarcha'],
 ['winter-bell','Campana dorada','#f7cf86',95,'Adorno de Navidad'],
 ['winter-candy','Dulce de invierno','#f29caf',75,'Bastón de caramelo'],
 ['winter-halo','Aurora de nieve','#a5e6f1',0,'Órbita invernal con destellos']
]){
 const id='winter-item-'+value.slice(7);
 catalog.push({id,slot:'accessory',value,name,color,price,desc,exclusive:price===0});
 if(price)winterPools.rare.push(id);
}
for(const [character,name,color,accessory,rarity] of winterCast){
 const clothId='winter-cloth-'+character,id='winter-set-'+character;
 catalog.push({id:clothId,character,slot:'cloth',value:'winter-'+character,name:name+' · Atuendo',desc:'Vestimenta festiva con ribetes de invierno y broche',price:210,color});
 catalog.push({id,character,slot:'set',name,desc:'Conjunto navideño de '+charNames[character],color,price:0,exclusive:true,rarity,parts:[clothId,'winter-item-'+accessory.slice(7)]});
 winterPools[rarity].push(id);
}
let winterPreviewChar=null;
function bannerItem(){return lookup(summonPool==='winter'?'winter-set-'+(winterPreviewChar||profile.char):({all:'exotic-lunar-opera',classic:'exotic-galaxy',shark:'exotic-shark'})[summonPool]||'exotic-galaxy');}
function migrateCosmetics(p){let owned=new Set(p.owned||[]);for(const i of catalog.filter(i=>i.slot==='set'&&owned.has(i.id)))for(const id of i.grants||i.parts||[])owned.add(id);p.owned=[...owned];for(const c of characters){const l=p.looks?.[c];if(!l)continue;if(!l.cosmeticVersion){let item=catalog.find(i=>i.slot==='set'&&i.outfit===l.outfit&&(!i.character||i.character===c));if(item&&owned.has(item.id)){let defaults=legacySetDefaults.get(item.outfit)||{},parts=item.parts.map(id=>catalog.find(i=>i.id===id));let cl=parts.find(i=>i.slot==='cloth'),fx=parts.find(i=>i.slot==='accessory');if(cl&&(!l.cloth||l.cloth==='original'||l.cloth===defaults.cloth))l.cloth=cl.value;if(fx&&(!l.accessory||l.accessory==='original'||l.accessory===defaults.accessory))l.accessory=fx.value;}}l.cosmeticVersion=2;l.outfit=CherryMotion.appearance(c,l).outfit;}}
function grantItem(i){profile.owned=[...new Set([...profile.owned,i.id,...(i.grants||i.parts||[])])];}
migrateCosmetics(profile);
const lookup=id=>catalog.find(x=>x.id===id), own=id=>profile.owned.includes(id), emptyLook=()=>({cloth:'original',eyes:'original',hair:'original',accessory:'original',outfit:'original',cosmeticVersion:2}), lookFor=c=>{let l={...emptyLook(),...profile.looks[c]};l.outfit=CherryMotion.appearance(c,l).outfit;return l}, defaults=m=>m==='advanced'?{left:'a',down:'s',up:'w',right:'d'}:{left:'ArrowLeft',down:'ArrowDown',up:'ArrowUp',right:'ArrowRight'};
function keyLabel(k){return ({ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',' ':'SPACE'})[k]||String(k||'?').toUpperCase()}
function normalizeKey(k){return k.length===1?k.toLowerCase():k}
function directionFor(k){k=normalizeKey(k);return Object.keys(settings.bindings).find(d=>settings.bindings[d]===k)}
const artPose=(c,p)=>p==='defeat'&&c!=='zomby'?'miss':p;
function paint(el,c,pose='idle',custom=true,override=null,hd=undefined){pose=artPose(c,pose);el.dataset.paintChar=c;el.dataset.paintPose=pose;const look=override||(custom?lookFor(c):emptyLook());el.classList.add('painted');el.classList.remove('motion-ready','motion-mounted');for(const child of [...el.children])if(!child.matches('.costume-canvas'))child.remove();CherryMotion.applyStatic(el,c,look,pose,true,hd);}
function previewLook(item){let l=emptyLook();for(let a of item.parts?item.parts.map(lookup):[item])if(a?.value)l[a.slot]=a.value;l.outfit=CherryMotion.appearance(item.character||profile.char,l).outfit;return l}
function equipped(item,c){let l=lookFor(c);if(item.slot==='set'){let target=previewLook(item);return ['cloth','eyes','hair','accessory'].every(k=>l[k]===target[k])}return !RPBAtelier.replacesSuit(l,item)&&l[item.slot]===item.value}
const cardPortraits=new WeakMap();
const queuePortraits=RPBAtelier.portraitQueue(cb=>requestAnimationFrame(cb));
const hasStyle=item=>item.value==='original'||own(item.id)||(!item.exclusive&&!!item.parts?.every(own));
function trialLook(item,character){
 const next=RPBAtelier.compose(lookFor(character),item,previewLook);
 next.outfit=CherryMotion.appearance(character,next).outfit;
 next.cosmeticVersion=2;
 return next;
}
function tryStyle(item,inventory){
 const artist=item.character||(inventory?dressChar:profile.char);
 const owned=hasStyle(item),wearing=equipped(item,artist),buyer=profile;
 const short=Math.max(0,item.price-profile.coins);
 RPBAtelier.open({
  item,artist,artists:characters,names:charNames,current:lookFor,trial:trialLook,paint,inventory,
  label:inventory?(wearing?'Equipado':'Equipar'):owned?'Adquirido':'Comprar · '+num(item.price)+' BC',
  blocked:inventory?wearing:owned||short>0,
  reason:inventory?'':owned?'En tu vestidor':short?'Te faltan '+num(short)+' BC':'Saldo después de la compra · '+num(profile.coins-item.price)+' BC',
  action:()=>{
   if(profile!==buyer)return;
   if(!inventory)buy(item);
   else if(dressChar===artist)equip(item);
  }
 });
}
function shopCard(item,inventory){
 const el=document.createElement('article'),art=document.createElement('div'),character=document.createElement('div');
 const artist=item.character||(inventory?dressChar:profile.char);
 const current=lookFor(artist),owned=hasStyle(item),wearing=inventory&&equipped(item,artist);
 const conflict=RPBAtelier.replacesSuit(current,item);
 el.className='shop-item';
 el.dataset.item=item.id;
 el.dataset.slot=item.slot;
 el.dataset.state=wearing?'equipped':inventory?'available':owned?'owned':'sale';
 el.dataset.rarity=item.rarity||(item.id.startsWith('exotic-')?'exotic':item.id.startsWith('legend-')||['zomby-night','zomby-astral'].includes(item.id)?'legendary':item.exclusive?'epic':'rare');
 if(item.outfit)el.dataset.outfit=item.outfit;
 if(item.exclusive)el.classList.add('exclusive');
 art.className='item-art';
 art.style.setProperty('--item-color',item.color||'#a4bddd');
 character.className='item-character';
 const kind=document.createElement('span');
 kind.className='item-kind';
 kind.textContent=RPBAtelier.labels[item.slot];
 art.append(character,kind);
 const title=document.createElement('h3'),desc=document.createElement('p'),btn=document.createElement('button');
 title.textContent=item.name;
 desc.textContent=item.desc||'';
 btn.type='button';btn.className='secondary';
 btn.textContent=inventory?(wearing?'✓ Equipado':conflict?'Probar':'Equipar'):owned?'✓ Adquirido':num(item.price)+' BC';
 btn.disabled=inventory?wearing:owned||profile.coins<item.price;
 btn.onclick=()=>inventory?(conflict?tryStyle(item,true):equip(item)):buy(item);
 art.tabIndex=0;
 art.setAttribute('role','button');
 art.setAttribute('aria-label','Vista previa de '+item.name);
 art.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();art.click()}};
 if(inventory){
  art.setAttribute('aria-haspopup','dialog');
  art.onclick=()=>tryStyle(item,true);
 }else{
  const preview=()=>renderShopSpotlight(item);
  el.onpointerenter=e=>{if(e.pointerType==='mouse'&&shopFocusId!==item.id)preview()};
  el.onfocusin=preview;
  art.setAttribute('aria-pressed','false');
  art.onclick=()=>{
   preview();
   if(settings.deviceProfile==='mobile'&&innerHeight>innerWidth)$('shopPreview').scrollIntoView({block:'center',behavior:'instant'});
  };
 }
 el.append(art,title,desc,btn);
 // Do not decode the entire catalogue for a page of thumbnails.
 cardPortraits.set(el,()=>paint(character,artist,'idle',true,trialLook(item,artist),false));
 return el;
}
function syncCatalog(id,visible){
 const tasks=[];
 for(const card of visible){
  const draw=cardPortraits.get(card);
  if(draw)tasks.push(()=>{draw();cardPortraits.delete(card)});
 }
 queuePortraits($(id),tasks);
 if(id!=='shopGrid')return;
 const active=visible.find(el=>el.dataset.item===shopFocusId)||visible[0];
 const focus=active&&lookup(active.dataset.item);
 $('shopTry').disabled=!focus;
 $('shopPreview').hidden=!focus;
 if(focus)renderShopSpotlight(focus);
 else{
  shopFocusId=null;
  $('shopFocusName').textContent='Sin resultados';
  $('shopFocusMeta').textContent='Tienda';
  $('shopFocusDesc').textContent='Prueba otra categoría o búsqueda.';
  $('shopFocusBuy').textContent='Comprar';
  $('shopFocusBuy').disabled=true;
  $('shopFocusBuy').onclick=null;
 }
}
$('shopTry').onclick=()=>{const item=lookup(shopFocusId);if(item)tryStyle(item,false)};

function buy(i){if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;if(own(i.id)||i.parts?.every(own)||profile.coins<i.price)return;profile.coins-=i.price;grantItem(i);store.set('profile',profile);syncProfile();renderShop();$('shopStatus').textContent=i.name+' añadido al vestidor.'}
function equip(i){if(!hasStyle(i))return;if(i.character&&i.character!==dressChar)dressChar=i.character;const l=trialLook(i,dressChar);profile.looks[dressChar]=l;store.set('profile',profile);renderInventory();syncProfile();$('inventoryStatus').textContent=i.name+' equipado.'}
function renderShopSpotlight(item){
 if(!item)return;
 const selected=$('shopGrid').querySelector('.shop-item[data-preview]');
 selected?.removeAttribute('data-preview');
 selected?.querySelector('[role=button]').setAttribute('aria-pressed','false');
 shopFocusId=item.id;
 const card=$('shopGrid').querySelector(`[data-item="${item.id}"]`);
 if(card){
  card.dataset.preview='true';
  card.querySelector('[role=button]').setAttribute('aria-pressed','true');
 }
 const owned=own(item.id)||(!item.exclusive&&item.parts?.every(own));
 $('shopFocusName').textContent=item.name;
 $('shopFocusDesc').textContent=item.desc;
 const labels={set:'Set completo',cloth:'Ropa',hair:'Cabello',eyes:'Ojos',accessory:'Accesorio'};
 $('shopFocusMeta').textContent=labels[item.slot];
 const button=$('shopFocusBuy');
 button.textContent=owned?'✓ Adquirido':`Comprar · ${item.price} BC`;
 button.disabled=owned||profile.coins<item.price;
 button.onclick=()=>buy(item);
 // An animated preview keeps its previous complete frame until mount decodes
 // the selected look. Resetting it here would flash the base costume.
 if(!$('shopPreview').classList.contains('motion-mounted'))paint($('shopPreview'),item.character||profile.char,'idle',true,trialLook(item,item.character||profile.char));
}
function renderShop(){
 if(pageId!=='shop')return;
 const list=catalog.filter(i=>!i.exclusive&&(shopFilter==='all'||i.slot===shopFilter));
 setCatalog('shopGrid',list,shopFilter);
 $('shopBalance').textContent=num(profile.coins)+' BC';
 if($('shopBalanceLarge'))$('shopBalanceLarge').textContent=num(profile.coins)+' Beat Coins';
}
function renderClosetCast(){
 const root=$('closetCast');
 if(!root)return;
 const tasks=[];
 for(const [index,c] of characters.entries()){
  let button=root.children[index];
  if(!button){
   button=document.createElement('button');
   button.type='button';
   const art=document.createElement('div'),name=document.createElement('b');
   art.className='closet-art';name.textContent=charNames[c];
   button.append(art,name,document.createElement('small'));
   button.onclick=()=>{dressChar=c;renderInventory()};
   root.append(button);
  }
  button.className='closet-character'+(c===dressChar?' selected':'');
  button.lastElementChild.textContent=c===profile.char?'JUGABLE':'VER';
  const art=button.firstElementChild,look=lookFor(c),key=JSON.stringify(look);
  if(art.dataset.look!==key)tasks.push(()=>{
   paint(art,c,'idle',true,look,false);
   art.dataset.look=key;
  });
 }
 queuePortraits(root,tasks);
 $('equipCharacter').textContent=dressChar===profile.char?'✓ Personaje activo':'Usar '+charNames[dressChar];
 $('equipCharacter').disabled=dressChar===profile.char;
}
$('equipCharacter').onclick=()=>{profile.char=dressChar;store.set('profile',profile);syncProfile();renderInventory()};
function renderEquippedSummary(){const root=$('equippedSummary');if(!root)return;root.replaceChildren();const look=lookFor(dressChar), labels={set:'Set',cloth:'Ropa',hair:'Cabello',eyes:'Ojos',accessory:'Accesorio'};const currentName=(slotKey)=>{if(slotKey==='set'){let setItem=catalog.find(i=>i.slot==='set'&&(!i.character||i.character===dressChar)&&(own(i.id)||(!i.exclusive&&i.parts.every(own)))&&equipped(i,dressChar));return setItem?.name||(['cloth','hair','eyes','accessory'].every(k=>look[k]==='original')?'Sin set':'Personalizado')}const value=look[slotKey];if(look.cloth==='shark'&&['hair','eyes'].includes(slotKey))return 'Pink Tide';if(value==='original')return 'Original';let item=catalog.find(i=>i.slot===slotKey&&i.value===value&&(!i.character||i.character===dressChar));return item?.name||value};for(const key of ['set','cloth','hair','eyes','accessory']){let row=document.createElement('div');row.className='equipped-row';row.innerHTML=`<span>${labels[key]}</span><strong>${currentName(key)}</strong>`;root.append(row)}}
function renderInventory(){
 if(pageId!=='inventory')return;
 renderClosetCast();
 renderEquippedSummary();
 $('wardrobeName').textContent=charNames[dressChar];
 if(!$('wardrobeSprite').classList.contains('motion-mounted'))paint($('wardrobeSprite'),dressChar,'idle');
 const slotTitle={all:'Todos los objetos',set:'Sets completos',cloth:'Ropa',hair:'Cabello',eyes:'Ojos',accessory:'Accesorios'};
 $('inventoryTitle').textContent=slotTitle[slot]||'Inventario';
 const list=catalog.filter(i=>(!i.character||i.character===dressChar)&&(slot==='all'||i.slot===slot)&&hasStyle(i));
 $('inventoryCount').textContent=list.length+(list.length===1?' objeto':' objetos');
 if(slot!=='set'&&slot!=='all'){
  const original={id:'original-'+slot,slot,value:'original',name:'Original',desc:'Restaurar solo esta pieza',price:0};
  list.unshift(original);
 }
 setCatalog('inventoryGrid',list,dressChar+'|'+slot);
}
$('shopFilters').onclick=e=>{let b=e.target.closest('[data-filter]');if(!b)return;shopFilter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('selected',x===b));renderShop()};$('inventoryFilters').onclick=e=>{let b=e.target.closest('[data-slot]');if(!b)return;slot=b.dataset.slot;document.querySelectorAll('#inventoryFilters [data-slot]').forEach(x=>x.classList.toggle('selected',x===b));renderInventory()};$('wardrobePrev').onclick=()=>{dressChar=characters[(characters.indexOf(dressChar)+characters.length-1)%characters.length];renderInventory()};$('wardrobeNext').onclick=()=>{dressChar=characters[(characters.indexOf(dressChar)+1)%characters.length];renderInventory()};$('resetLook').onclick=()=>{profile.looks[dressChar]=emptyLook();store.set('profile',profile);renderInventory();syncProfile()};
let rpbBindingEditor=null;
function renderBindings(){
 if(rpbBindingEditor)rpbBindingEditor.destroy();
 const editor=window.RPBKeybindUI;
 if(!editor)throw Error('Falta el editor de teclas');
 rpbBindingEditor=editor.mount($('bindGrid'),{mode:draftMode,bindings:draftBindings,onChange({mode,bindings,complete,message}){
  draftMode=mode;draftBindings=bindings;
  $('bindStatus').textContent=message;
  $('saveSettings').disabled=mode==='custom'&&!complete;
 }});
 $('saveSettings').disabled=draftMode==='custom'&&!editor.valid(draftBindings);
 for(const [id,mode] of [['classicMode','classic'],['advancedMode','advanced'],['customMode','custom']])$(id).classList.toggle('selected',draftMode===mode);
}
for(const [id,mode] of [['classicMode','classic'],['advancedMode','advanced'],['customMode','custom']])$(id).onclick=()=>{
 draftMode=mode;draftBindings=mode==='custom'?window.RPBKeybindUI.empty():defaults(mode);bindingDir=null;renderBindings();
 $('bindStatus').textContent=mode==='custom'?'Las cuatro teclas están vacías. Selecciona una dirección y pulsa la tecla elegida.':'Preset seleccionado. Guarda tus ajustes.';
};
$('resetBindings').onclick=()=>{draftBindings=draftMode==='custom'?window.RPBKeybindUI.empty():defaults(draftMode);bindingDir=null;renderBindings();$('bindStatus').textContent='Asignaciones reiniciadas.'};
document.querySelectorAll('[data-settings]').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('[data-settings]').forEach(x=>x.classList.toggle('selected',x===b));
 $('audioSettings').classList.toggle('hidden',b.dataset.settings!=='audio');
 $('controlSettings').classList.toggle('hidden',b.dataset.settings!=='controls');
 $('redeemSettings').classList.toggle('hidden',b.dataset.settings!=='redeem');
 bindingDir=null;
});
$('settings').addEventListener('close',()=>{rpbBindingEditor?.destroy();rpbBindingEditor=null;$('saveSettings').disabled=false;});
function fadeCelebration(token){const start=performance.now();cancelAnimationFrame(celebrationRaf);function f(now){if(token!==celebrationEpoch||state!=='results'||celebration.paused)return;const q=clamp((now-start)/1000,0,1);celebration.volume=clamp((Number.isFinite(Number(settings.volume))?Number(settings.volume)/100:.4)*.65*q,0,1);if(q<1)celebrationRaf=requestAnimationFrame(f)}celebrationRaf=requestAnimationFrame(f)}
function stopCelebration(){celebrationEpoch++;celebrationPending=false;cancelAnimationFrame(celebrationRaf);celebration.pause();try{celebration.currentTime=0}catch{};celebration.volume=0;}
async function playCelebration(){if(state!=='results'||celebrationPending||!celebration.paused)return;const token=++celebrationEpoch;celebrationPending=true;celebration.volume=0;try{celebration.currentTime=0}catch{};const button=$('resultMusic');button.textContent='♪ Silenciar celebración';try{await celebration.play();if(token!==celebrationEpoch||state!=='results')return;celebrationPending=false;fadeCelebration(token)}catch{if(token!==celebrationEpoch)return;celebrationPending=false;button.textContent='♪ Reproducir celebración'}}
let reviewTransitioning=false;
function endReview(){RPBFinale.clear();window.RPBWallet?.clearReceipt();reviewToken++;cancelAnimationFrame(reviewRaf);resultLife.clear();stopCelebration();reviewDone=false;reviewTransitioning=false;$('teamReview').classList.remove('rpb-review-leaving');$('reviewStage').classList.remove('rpb-review-leaving');}
function startReview(){let token=++reviewToken;reviewDone=false;const g=$('reviewGraph');g.replaceChildren();let bins=Array.from({length:32},()=>({good:0,total:0,bot:0,bt:0}));for(let e of p.events){let i=Math.min(31,Math.floor(e.t/CBChart.endFor(chart,diff)*32));bins[i].good+=weights[e.g];bins[i].total++}for(let e of b.events){let i=Math.min(31,Math.floor(e.t/CBChart.endFor(chart,diff)*32));bins[i].bot+=weights[e.g];bins[i].bt++}for(let bin of bins){let cell=document.createElement('div');cell.className='review-bin';let a=document.createElement('i'),z=document.createElement('b');a.style.height=(bin.total?bin.good/bin.total*100:0)+'%';z.style.height=(bin.bt?bin.bot/bin.bt*100:0)+'%';cell.append(a,z);g.append(cell)}
 let start=performance.now(),last=[-1,-1],poses=['',''];$('reviewPName').textContent=profile.name;paint($('pReviewArt'),profile.char,'idle');function summarize(s,limit,side,i){let ev=s.events.filter(e=>e.t<=limit),sum=0,cur=0,max=0,miss=0;for(let e of ev){sum+=weights[e.g];if(e.g==='miss'){cur=0;miss++}else cur++;max=Math.max(max,cur)}let partial=Math.round(13000*sum/notes.length),starsN=thresholds.filter(x=>partial>=x).length;$(side+'ReviewScore').textContent=num(partial);$(side+'ReviewStars').textContent=stars(starsN);$(side+'ReviewStats').textContent=`${miss} fallos · ${max} combo máx.`;$(side+'ReviewAcc').textContent=`${ev.length?Math.round(sum/ev.length*100):100}% precisión`;let bucket=Math.floor(limit/12);if(bucket!==last[i]){last[i]=bucket;let recent=ev.filter(e=>e.t>=limit-15);let quality=recent.length?recent.reduce((n,e)=>n+weights[e.g],0)/recent.length:1;let pose=recent.length===0?'idle':quality<.48?'miss':quality>.83?'perfect':'ready';if(pose!==poses[i]){poses[i]=pose;paint($(side+'ReviewArt'),i?other():profile.char,pose,!i);retrigger($(side+'ReviewArt'),'review-react')}$(side+'ReviewReaction').textContent=pose==='miss'?'¡A recuperar!':pose==='perfect'?'¡Gran racha!':pose==='ready'?'¡Buen ritmo!':'Preparación';}}
 function tick(now){if(token!==reviewToken||state!=='results')return;let f=Math.min(1,(now-start)/9200),limit=f*CBChart.endFor(chart,diff);$('reviewProgress').firstElementChild.style.width=f*100+'%';[...g.children].forEach((e,i)=>e.classList.toggle('revealed',i/32<=f));summarize(p,limit,'p',0);summarize(b,limit,'b',1);$('reviewStats').textContent=`${fmt(limit)} / ${fmt(CBChart.endFor(chart,diff))} · recorrido de la canción`;if(now-start<10200)reviewRaf=requestAnimationFrame(tick)}resultLife.start(10200);reviewRaf=requestAnimationFrame(tick)}
function fullReplayMotion(){return settings.deviceProfile==='mobile'?settings.mobileReplayMotion===true:settings.pcReplayMotion!==false}
function revealWinner(){
 if(reviewDone||reviewTransitioning||state!=='results')return;
 reviewTransitioning=true;cancelAnimationFrame(reviewRaf);const token=reviewToken;
 for(const id of ['teamReview','reviewStage'])$(id).classList.add('rpb-review-leaving');
 setTimeout(()=>{if(state!=='results'||token!==reviewToken)return;reviewTransitioning=false;for(const id of ['teamReview','reviewStage'])$(id).classList.remove('rpb-review-leaving');showWinnerScene();},menuReducedMotion.matches?0:220);
}
function showWinnerScene(){
 if(reviewDone||state!=='results')return;
 $('teamReview').classList.add('hidden');reviewDone=true;cancelAnimationFrame(reviewRaf);
 $('reviewStage').classList.add('hidden');$('winnerStage').classList.remove('hidden');retrigger($('winnerStage'),'winner-enter');window.RPBWallet?.reveal();RPBFinale.reveal();
 if(fullReplayMotion()&&!menuReducedMotion.matches){
  const actors=[...$('winnerStage').querySelectorAll('[data-motion-result]')];
  const started=performance.now(),winToken=reviewToken,until=Math.max(0,...actors.map(art=>RPBChoreography.duration(art.dataset.motionResult)));
  function victoryMotion(now){
   if(state!=='results'||!reviewDone||reviewToken!==winToken)return;
    const age=Math.max(0,(now-started)/1000),time=age;
   for(const art of actors){
     const char=art.dataset.paintChar,opening=art.dataset.motionResult,duration=RPBChoreography.duration(opening),loop=age>=duration;
     const action=loop?opening+'-idle':opening;
     CherryMotion.update(art,char,actorLook(art,char,art.dataset.motionCustom==='yes'),action,time,action,1,{start:loop?duration:0,secondary:actors.length>2,quiet:!settings.effects});
   }
    requestAnimationFrame(victoryMotion);
  }
  if(actors.length)requestAnimationFrame(victoryMotion);
 }
 retrigger($('resultStars'),'stars-enter');
}
$('resultMusic').onclick=()=>{if(celebrationPending||!celebration.paused){stopCelebration();$('resultMusic').textContent='♪ Repetir celebración'}else playCelebration()};
celebration.addEventListener('ended',()=>{if(state==='results'&&reviewDone)$('resultMusic').textContent='♪ Repetir celebración'});
// All economy mutations use the same profile instance and storage as shop and inventory.
const rarityLabel={exotic:'EXÓTICO',legendary:'LEGENDARIO',epic:'ÉPICO',rare:'RARO'};
const pools={exotic:['exotic-galaxy','exotic-aurora-pulse'],legendary:['legend-nebula','legend-rose','zomby-astral','zomby-night','legend-solar-arc','legend-prism-bloom'],epic:['set-ocean','set-plum','zomby-starmap','zomby-void','set-aurora','set-cherry','set-nightwave','set-jade'],rare:['accessory-moon','accessory-notes','accessory-bow','eyes-aqua','eyes-violet','cloth-gold','hair-peach','hair-silver','hair-rose','cloth-blue','cloth-crimson','eyes-emerald','eyes-rose']};
pools.epic.push('zomby-nexus');
const tidePools={...pools,exotic:['exotic-shark']};
function currencyItem(id){return window.RPBGacha?.walletReward(id)}
function currencyArt(el,item){
 const img=document.createElement('img');
 const files={coins:'beat-coin',tickets:'beat-crystal',shards:'echo-shards'};
 const file=files[item.currency];
 const hd=el.classList.contains?.('rpb-prize-art')&&item.currency!=='tickets';
 img.src='dev/alpha035/assets/'+file+(hd?'-hd.webp':'.png?v=atelier1');
 img.alt=item.name;img.style.cssText='width:68%;height:68%;object-fit:contain;margin:auto;image-rendering:auto';
 el.replaceChildren(img);
}
function currentBanner(){
 if(summonPool!=='shark')return RPBGacha.bannerFor(summonPool,pools,summonPool==='winter'?winterPools:undefined);
 return {group:'limited',featured:'exotic-shark',offBanner:[...pools.exotic],pools:tidePools};
}
pools.legendary.push('legend-rose-celestial','legend-royal-encore');pools.exotic.push('exotic-polar-eclipse','exotic-lunar-opera');
function gachaCard(item,rarity,hero=false,lazy=false){
 const card=document.createElement('div'),art=document.createElement('div');
 const look=previewLook(item),char=item.character||profile.char;
 card.className='gacha-item '+rarity+(hero?' hero':'');
 card.dataset.outfit=item.outfit||look.outfit||'original';
 const badge=document.createElement('span');
 badge.className='gacha-rarity';badge.textContent=rarityLabel[rarity];
 art.className='gacha-art';art.dataset.item=item.id;
 if(lazy)observePrize(art,char,look);
 else paint(art,char,'idle',true,look);
 art.dataset.outfit=look.outfit||item.outfit||'original';
 const name=document.createElement('b'),desc=document.createElement('small');
 name.textContent=item.name;desc.className='gacha-desc';
 desc.textContent=item.slot==='set'?'SET COMPLETO':item.desc||'';
 card.append(badge,art,name,desc);
 return card;
}
// Only observe thumbnails in the hidden details and the legacy wheel.
// A pull reveal, its full-size portrait and the live banner stay immediate.
const pendingPrizes=new WeakMap();
const prizeObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting)continue;
  prizeObserver.unobserve(target);
  const draw=pendingPrizes.get(target);
  pendingPrizes.delete(target);
  if(target.isConnected&&!target.classList.contains('motion-mounted'))draw?.();
 }
}):null;
function observePrize(art,char,look){
 const draw=()=>paint(art,char,'idle',true,look,false);
 if(!prizeObserver){draw();return}
 pendingPrizes.set(art,draw);
 prizeObserver.observe(art);
}
function clearPrizeList(host){
 if(prizeObserver)for(const node of host.querySelectorAll('.gacha-art,.gacha-history-art,.galaxy-variant,.legend-preview')){
  prizeObserver.unobserve(node);
  pendingPrizes.delete(node);
 }
 host.replaceChildren();
}
let historyKey='';
function renderGachaHistory(){
 const details=$('rpbGachaDetails');
 if(!details.open||details.dataset.panel!=='history')return;
 const box=$('gachaHistory'),key=JSON.stringify([profile.char,profile.gachaHistory,!!window.RPBGacha]);
 if(key===historyKey)return;
 historyKey=key;
 clearPrizeList(box);
 const title=document.createElement('h3');
 title.textContent='Últimas recompensas';box.append(title);
 const date=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 for(const entry of profile.gachaHistory){
  const row=document.createElement('div'),art=document.createElement('div'),info=document.createElement('div');
  row.className='gacha-pull '+entry.rarity;art.className='gacha-history-art';info.className='gacha-history-info';
  const cash=currencyItem(entry.id);
  if(cash)currencyArt(art,cash);
  else{
   const item=lookup(entry.id)||catalog.find(i=>i.name===entry.name)||lookup(pools.legendary[0]);
   observePrize(art,item.character||profile.char,previewLook(item));
  }
  const name=document.createElement('b'),small=document.createElement('small'),time=document.createElement('span');
  name.textContent=entry.name;
  small.textContent=(rarityLabel[entry.rarity]||entry.rarity)+(entry.duplicate?(entry.shards?' · DUPLICADO +'+entry.shards+' ES':' · DUPLICADO +15 BC'):'');
  const stamp=Date.parse(entry.time);
  time.textContent=Number.isFinite(stamp)?date.format(stamp):'';
  info.append(name,small,time);row.append(art,info);box.append(row);
 }
 if(!profile.gachaHistory.length){
  const empty=document.createElement('p');empty.className='subtle';empty.textContent='Aún no hay tiradas.';box.append(empty);
 }
}
let featurePage=0,featuredSelection=null;
const featureLooks=new WeakMap();
function previewReward(card){
 if(featuredSelection&&featuredSelection!==card){
  const prev=featureLooks.get(featuredSelection);
  featuredSelection.querySelector('button').setAttribute('aria-pressed','false');
  if(prev.art.classList.contains('motion-mounted'))paint(prev.art,prev.char,'idle',true,prev.look,false);
 }
 featuredSelection=card;
 card.querySelector('button').setAttribute('aria-pressed','true');
 $('rewardPreviewHint').textContent=featureLooks.get(card).item.desc||'Estilo de la colección';
}
function paginateFeatures(reset=false){
 const grid=$('featuredRewards'),cards=[...grid.children];
 if(reset){featurePage=0;featuredSelection=null;}
 const cap=innerWidth<=720&&innerHeight<720?2:4;
 const pages=Math.max(1,Math.ceil(cards.length/cap));
 featurePage=Math.min(featurePage,pages-1);
 cards.forEach((card,i)=>{card.hidden=i<featurePage*cap||i>=(featurePage+1)*cap});
 if(cards[featurePage*cap]&&(!featuredSelection||featuredSelection.hidden))previewReward(cards[featurePage*cap]);
 let bar=$('featuredPager');
 if(!bar){bar=document.createElement('div');bar.id='featuredPager';bar.className='catalog-pager';grid.after(bar);}
 const a=document.createElement('button'),b=document.createElement('button'),label=document.createElement('span');
 a.className=b.className='secondary';a.textContent='‹';b.textContent='›';
 a.setAttribute('aria-label','Premios anteriores');b.setAttribute('aria-label','Premios siguientes');
 label.textContent=(featurePage+1)+' / '+pages+' · '+cards.length+' premios';
 a.disabled=featurePage===0;b.disabled=featurePage===pages-1;
 const move=step=>{
  featurePage+=step;paginateFeatures();
  const next=step>0?bar.lastElementChild:bar.firstElementChild;
  (next.disabled?featuredSelection?.querySelector('button'):next)?.focus({preventScroll:true});
 };
 a.onclick=()=>move(-1);b.onclick=()=>move(1);bar.replaceChildren(a,label,b);bar.hidden=pages<=1;
}
window.addEventListener('resize',()=>{if(gachaDetails.open&&gachaDetails.dataset.panel==='rewards')paginateFeatures()});
function featuredReward(item,rarity){
 const card=gachaCard(item,rarity,true,true),button=document.createElement('button');
 button.className='reward-preview-button';button.type='button';button.textContent='Previsualizar';
 button.setAttribute('aria-label','Previsualizar '+item.name);button.setAttribute('aria-pressed','false');
 button.onclick=()=>{
  previewReward(card);
  const {char,look}=featureLooks.get(card);
  if(summonPool==='winter'){
   winterPreviewChar=char;
   $('rpbWinterCast').value=char;
   paint($('summonArt'),char,'idle',true,look);
  }
  const modal=document.createElement('dialog'),art=document.createElement('div');
  modal.className='tide-preview';modal.dataset.rarity=rarity;
  const heading=document.createElement('h2'),back=document.createElement('button');
  heading.textContent=item.name+' · '+charNames[char];
  modal.setAttribute('aria-label',heading.textContent);
  back.type='button';back.textContent='Volver a premios';back.onclick=()=>modal.close();
  modal.onclose=()=>{modal.remove();button.focus({preventScroll:true});};
  art.className='gacha-art';modal.append(heading,art,back);document.body.append(modal);
  modal.showModal();paint(art,char,'idle',true,look);
 };
 featureLooks.set(card,{item,art:card.querySelector('.gacha-art'),char:item.character||profile.char,look:previewLook(item)});
 card.append(button);return card;
}

let featuredKey='';
function renderFeatured(){
 const features=$('featuredRewards'),key=summonPool+'|'+profile.char;
 if(featuredKey===key){paginateFeatures();return}
 clearPrizeList(features);
 for(const rarity of ['exotic','legendary','epic']){
  for(const id of eligiblePool(rarity))features.append(featuredReward(lookup(id),rarity));
 }
 paginateFeatures(true);
 const banner=document.querySelector('.gacha-banner'),spotlight=lookup(eligiblePool('exotic')[0]);
 let spot=banner.querySelector('.legend-spotlight');
 if(!spot){
  spot=document.createElement('div');spot.className='legend-spotlight';banner.append(spot);
 }
 clearPrizeList(spot);
 const art=document.createElement('div'),info=document.createElement('div');
 art.className='legend-preview';
 observePrize(art,spotlight.character||profile.char,previewLook(spotlight));
 info.innerHTML=`<span class="mini">EXÓTICO · ${summonPool==='winter'?'WINTER RESONANCE':spotlight.character?'PINK TIDE':'ASTRAL GALAXY'}</span><b>${spotlight.name}</b><small>${spotlight.desc}</small>`;spot.append(art,info);
 let variants=banner.querySelector('.galaxy-cast');
 if(!variants){
  variants=document.createElement('div');variants.className='galaxy-cast';banner.append(variants);
 }
 clearPrizeList(variants);
 for(const c of spotlight.character?[spotlight.character]:characters){
  const v=document.createElement('div'),a=document.createElement('div'),n=document.createElement('small');
  a.className='galaxy-variant';observePrize(a,c,previewLook(spotlight));
  n.textContent=charNames[c];v.append(a,n);variants.append(v);
 }
 featuredKey=key;
}
function renderGacha(){
 if(spinBusy||pageId!=='gacha')return;
 $('ticketBalance').textContent=profile.tickets+' BCR';
 $('buyTicket').disabled=!availableCrystals();
 $('spinGacha').disabled=profile.tickets<1;
 $('spinTen').disabled=profile.tickets<10;
 refreshBannerStatus();
 if(gachaDetails.open){
  if(gachaDetails.dataset.panel==='rewards')renderFeatured();
  else renderGachaHistory();
 }
 const track=$('gachaTrack'),key=summonPool+'|'+profile.char;
 if(localBannerMode()||(track.dataset.list===key&&track.childElementCount))return;
 // The alternate reel may be hidden on small displays. No work in the click handler.
 queuePortraits(track,[()=>{
  if(spinBusy||pageId!=='gacha'||key!==summonPool+'|'+profile.char||!$('gachaWheel').getClientRects().length)return;
  clearPrizeList(track);
  const fragment=document.createDocumentFragment();
  for(const rarity of ['exotic','legendary','epic','rare']){
   for(const id of eligiblePool(rarity))fragment.append(gachaCard(lookup(id),rarity,false,true));
  }
  track.append(fragment);track.dataset.list=key;
 }]);
}
function exchangeShards(){
 if(spinBusy||CBOnline.busy||window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;
 const balance=Number(profile.rpbGacha?.shards)||0;
 if(profile.tickets>=100000000){$('gachaStatus').textContent='Saldo de BCR al límite.';return;}
 if(balance<10){$('gachaStatus').textContent='Necesitas 10 Echo Shards para canjear 1 Beat Crystal.';return;}
 profile.rpbGacha={...profile.rpbGacha,shards:balance-10};profile.tickets++;
 store.set('profile',profile);syncWallet();refreshBannerStatus();
 $('gachaStatus').textContent='Canje completado · −10 ES · +1 BCR';
}
window.RPBCollection={exchangeShards};
const crystalPrice=40;
function availableCrystals(){
 return Math.max(0,Math.min(Math.floor(profile.coins/crystalPrice),100000000-profile.tickets));
}
function syncWallet(){
 $('walletCount').textContent=num(profile.coins);
 $('rpbCrystalBalance').textContent=num(profile.tickets);
 $('rpbShardBalance').textContent=num(Math.max(0,Number(profile.rpbGacha?.shards)||0));
 $('shopBalance').textContent=num(profile.coins)+' BC';
 if($('shopBalanceLarge'))$('shopBalanceLarge').textContent=num(profile.coins)+' Beat Coins';
 $('ticketBalance').textContent=profile.tickets+' BCR';
 $('buyTicket').disabled=spinBusy||!availableCrystals();
 $('spinGacha').disabled=spinBusy||profile.tickets<1;
 $('spinTen').disabled=spinBusy||profile.tickets<10;
 if(window.RPB_DEV_MODE)window.dispatchEvent(new Event('rpb-profile-updated'));
}
function setupCrystalStore(){
 const dialog=$('crystalStore'),qty=$('crystalQty'),confirm=$('crystalConfirm');
 let buyer=null;
 function update(n){
  const max=availableCrystals();
  if(n!==undefined)qty.value=Math.max(1,Math.min(max,n));
  qty.max=max;
  const value=qty.valueAsNumber;
  const valid=Number.isSafeInteger(value)&&value>=1&&value<=max;
  $('crystalMinus').disabled=!valid||value<=1;
  $('crystalPlus').disabled=!valid||value>=max;
  $('crystalMax').textContent='Máx. '+num(max);
  $('crystalBalance').textContent=num(profile.coins)+' BC disponibles';
  $('crystalTotal').textContent=valid?num(value*crystalPrice)+' BC':'Cantidad inválida';
  $('crystalLeft').textContent=valid?num(profile.coins-value*crystalPrice)+' BC':'—';
  confirm.disabled=!valid;
  confirm.textContent=valid?'Comprar '+num(value)+' BCR':'Comprar';
 }
 $('buyTicket').onclick=()=>{
  if(dialog.open||spinBusy||CBOnline.busy||!availableCrystals()||window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;
  buyer=profile;update(1);dialog.showModal();
 };
 qty.oninput=()=>update();
 $('crystalOne').onclick=()=>update(1);
 $('crystalMinus').onclick=()=>update(qty.valueAsNumber-1);
 $('crystalPlus').onclick=()=>update(qty.valueAsNumber+1);
 $('crystalMax').onclick=()=>update(availableCrystals());
 $('crystalCancel').onclick=()=>dialog.close();
 dialog.onclose=()=>{buyer=null};
 dialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  if(!dialog.open||spinBusy||CBOnline.busy)return;
  if(profile!==buyer||window.RPBAccountProfile&&!window.RPBAccountProfile.guard()){dialog.close();return}
  const count=qty.valueAsNumber;
  if(!Number.isSafeInteger(count)||count<1||count>availableCrystals()){update();return}
  confirm.disabled=true;buyer=null;dialog.close();
  profile.coins-=count*crystalPrice;
  profile.tickets+=count;
  store.set('profile',profile);
  syncWallet();refreshBannerStatus();
  $('gachaStatus').textContent='Compra completada · −'+num(count*crystalPrice)+' BC · +'+num(count)+' BCR';
 };
}
setupCrystalStore();
let summonPool='all';const localBannerMode=()=>!!window.RPB_DEV_MODE;function refreshBannerStatus(){const local=localBannerMode(),ready=local&&window.RPBGacha;const status=$('rpbGachaPity'),example=$('gachaRateExample');status.hidden=!local;example.hidden=!local;$('rpbPityPanel').hidden=!ready;$('gachaMachine').classList.toggle('rpb-banner-mode',local);if(local){if(!ready){status.textContent='Preparando banners…';$('spinGacha').disabled=$('spinTen').disabled=true;return}const b=currentBanner(),p=RPBGacha.bannerStatus(profile.rpbGacha,b);window.RPBSummon?.pity(p,b);status.textContent='Pity '+p.exotic+'/80 · Exótico siguiente '+(p.rate*100).toLocaleString('es')+'% · '+(b.group==='standard'?'Permanente independiente':p.guaranteed?'Destacado garantizado':'50/50 destacado')+' · '+p.shards+' ES';$('rpbGachaRates').hidden=false;
 example.textContent=b.group==='standard'
  ?'Ejemplo: si llevas 79 invocaciones de este grupo sin un exótico, el siguiente es exótico garantizado.'
  :'Ejemplo: si tu primer exótico no es el destacado, el siguiente exótico de este grupo será el destacado.';
 const nonExotic=1-p.rate,legendary=nonExotic*.01/.995;
 const rare=p.epic>=9?0:nonExotic*.885/.995;
 const chances={exotic:p.rate,legendary,epic:nonExotic-legendary-rare,rare};
 for(const tier of document.querySelectorAll('.gacha-rate-tier')){
  const chance=chances[tier.dataset.rarity]*100;
  const text=new Intl.NumberFormat('es',{maximumFractionDigits:1}).format(chance);
  tier.querySelector('small').textContent='Siguiente invocación · '+text+'%';
  tier.querySelector('meter').value=chance;
 }$('gachaStatus').textContent='10 Echo Shards = 1 giro. Canjéalos en Monedas y canje.'}else{
 $('rpbGachaRates').hidden=false;
 for(const tier of document.querySelectorAll('.gacha-rate-tier')){
  tier.querySelector('small').textContent='Probabilidad base';
  tier.querySelector('meter').value=Number.parseFloat(tier.querySelector('strong').textContent.replace(',','.'));
 }
 }}function eligiblePool(r){if(summonPool==='shark')return tidePools[r];if(summonPool==='winter')return winterPools[r];let pool=pools[r];if(r==='rare'||summonPool==='all')return pool;return pool.filter(id=>!id.startsWith('zomby-'))}// All active banners use the same draw and debit path.
function spin(count){if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return;if(spinBusy||![1,10].includes(count)||profile.tickets<count)return;let pulls;{if(!window.RPBGacha){$('gachaStatus').textContent='Preparando banners. Intenta de nuevo.';return}try{const banner=currentBanner(),planned=RPBGacha.rollBatch(profile.rpbGacha,banner,count,profile.tickets),entries=planned.result.map(r=>({...r,item:currencyItem(r.id)||lookup(r.id)}));if(entries.some(r=>!r.item||r.item.id!==r.id))throw Error('Cosmético inválido');const credit=entries.reduce((n,r)=>n+(r.item.currency==='coins'?r.item.amount:0),0);
const currentShards=RPBGacha.bannerStatus(profile.rpbGacha,banner).shards;
const directShards=entries.reduce((n,r)=>n+(r.item.currency==='shards'?r.item.amount:0),0);
if(!Number.isSafeInteger(currentShards+directShards+20*count))throw Error('Saldo de ES al límite.');
if(profile.coins+credit>100000000)throw Error('Saldo de monedas al límite.');
profile.tickets-=count;let shards=currentShards;pulls=entries.map(r=>{
 if(r.item.currency){
  if(r.item.currency==='shards')shards+=r.item.amount;
  else profile[r.item.currency]+=r.item.amount;
  profile.gachaHistory.unshift({id:r.id,name:r.item.name,rarity:r.rarity,time:new Date().toISOString(),duplicate:false});
  return {...r,duplicate:false};
 }
 const duplicate=own(r.item.id)||(!r.item.exclusive&&r.item.parts?.every(own));if(duplicate)shards+=r.duplicateShards;else grantItem(r.item);const entry={id:r.item.id,name:r.item.name,rarity:r.rarity,time:new Date().toISOString(),duplicate,...(duplicate?{shards:r.duplicateShards}:{})};profile.gachaHistory.unshift(entry);return {item:r.item,rarity:r.rarity,duplicate,shards:duplicate?r.duplicateShards:0}});profile.rpbGacha={pity:planned.pity,shards}}catch(e){$('gachaStatus').textContent=e.message;return}}spinBusy=true;let rank={rare:0,epic:1,legendary:2,exotic:3},best=pulls.reduce((a,b)=>rank[b.rarity]>rank[a.rarity]?b:a),{item,rarity}=best;profile.gachaHistory=profile.gachaHistory.slice(0,20);store.set('profile',profile);syncWallet();for(let id of ['buyTicket','spinGacha','spinTen','redeemBtn'])$(id).disabled=true;let track=$('gachaTrack'),machine=$('gachaMachine'),reveal=$('gachaReveal');$('gachaFx').replaceChildren();reveal.classList.add('hidden');machine.classList.remove('legendary-hit','epic-hit','exotic-hit');machine.classList.add('spinning');$('gachaResult').textContent='SINTONIZANDO '+count+' RECOMPENSA'+(count>1?'S':'')+'…';track.style.transition='none';track.style.transform='none';clearPrizeList(track);machine.classList.add('rpb-summoning');let revealTimer=0,revealed=false;const revealNow=()=>{if(revealed)return;revealed=true;clearTimeout(revealTimer);window.RPBSummon?.end();$('rpbGachaSkip').hidden=true;machine.classList.remove('rpb-summoning');spinBusy=false;machine.classList.remove('spinning');machine.classList.add(rarity+'-hit');$('gachaResult').textContent=rarityLabel[rarity]+' · '+item.name+(best.duplicate?' · DUPLICADO':'');reveal.replaceChildren();reveal.className='gacha-reveal '+rarity;let grid=document.createElement('div');grid.className='pull-grid '+(count===1?'single':'');for(let [i,r] of pulls.entries()){if(r.item.currency){
 const box=document.createElement('div'),art=document.createElement('div'),label=document.createElement('b');
 box.className='gacha-item rare wallet-card';art.className='currency-prize';
 const badge=document.createElement('span'),status=document.createElement('small');
 badge.className='gacha-rarity';badge.textContent=r.item.currency==='coins'?'MONEDAS':r.item.currency==='shards'?'FRAGMENTOS':'TICKET';
 currencyArt(art,r.item);label.textContent=r.item.name;
 status.className='pull-status';status.textContent='Abonado al saldo';
 box.append(badge,art,label,status);grid.append(box);continue;
}let box=gachaCard(r.item,r.rarity,count===1);box.dataset.duplicate=String(r.duplicate);box.style.setProperty('--reveal-delay',i*.026+'s');let note=document.createElement('small');note.className='pull-status';note.textContent=r.duplicate?(r.shards?'DUPLICADO +'+r.shards+' ES':'DUPLICADO +15 BC'):'NUEVO';box.append(note);let btn=document.createElement('button');btn.className='secondary';btn.textContent='Equipar';btn.onclick=()=>{dressChar=r.item.character||profile.char;equip(r.item);let target=dressChar;page('inventory');dressChar=target;renderInventory()};box.append(btn);grid.append(box)}reveal.append(grid);if(rarity!=='rare'&&!window.RPBSummon){for(let i=0;i<(rarity==='exotic'?36:24);i++){let e=document.createElement('i');e.textContent=i%2?'✦':'★';let a=i*2.399;e.style.setProperty('--x',Math.cos(a)*(120+i%5*48)+'px');e.style.setProperty('--y',Math.sin(a)*(90+i%4*35)+'px');e.style.setProperty('--d',i%6*.04+'s');$('gachaFx').append(e)}}$('gachaStatus').textContent=count===1?'Recompensa acreditada.':count+' recompensas acreditadas.';$('buyTicket').disabled=!availableCrystals();$('spinGacha').disabled=profile.tickets<1;$('spinTen').disabled=profile.tickets<10;$('redeemBtn').disabled=false;renderGachaHistory();refreshBannerStatus()};$('rpbGachaSkip').hidden=false;$('rpbGachaSkip').onclick=revealNow;const duration=window.RPBSummon?.begin({rarity,count,pulls,renderArt:(el,item)=>{if(item.currency){currencyArt(el,item);return null}const character=item.character||profile.char,look=previewLook(item);paint(el,character,'idle',true,look);return {character,look}},skip:$('rpbGachaSkip'),onSkip:revealNow,volume:typeof settings==='undefined'?0:settings.volume/100,sound:typeof settings!=='undefined'&&settings.effects})||1800;if(duration>0)revealTimer=setTimeout(revealNow,duration)}
$('spinGacha').onclick=()=>spin(1);$('spinTen').onclick=()=>spin(10);$('redeemBtn').onclick=async()=>{if(spinBusy||CBOnline.busy)return;let code=$('redeemInput').value.trim().toLowerCase();if(CBOnline.active){$('redeemBtn').disabled=true;try{let r=await CBOnline.redeem(code);$('redeemStatus').textContent=[r.coins?'+'+r.coins+' Beat Coins':'',r.tickets?'+'+r.tickets+' BCR':''].filter(Boolean).join(' · ')+' · canje sincronizado'}catch(e){$('redeemStatus').textContent=e.message}finally{$('redeemBtn').disabled=false}return;}if(window.RPBAccountProfile?.signed){$('redeemStatus').textContent='El canje de cuenta todavía no está disponible en esta versión.';return;}if(code==='rpmodswelcome'){$('redeemStatus').textContent='Inicia sesión con Cherry ID para canjear una vez por cuenta.';return;}$('redeemStatus').textContent='Código incorrecto';};

// Deterministic team maps. Split consecutive notes into small vocal groups, rotate 1–3 active lanes.
function splitRoutes(base,n){return CBTeam33.splitRoutes(base,n)}
function botChar(i,side){const start=characters.indexOf(profile.char);return characters[(start+i+(side?2:0))%characters.length]}
function member(char,name,side,idx){return {char,name,side,idx,stats:fresh(),notes:[],cursor:0,el:null}}
function renderArena(){let box=$('arenaRosters');if(!box)return;box.replaceChildren();for(let side=0;side<2;side++){let col=document.createElement('div');col.className='arena-roster '+(side?'rival':'ally');col.dataset.slots=teamSize;col.style.setProperty('--roster-slots',teamSize);for(let i=0;i<teamSize;i++){let c=!side&&i===0?profile.char:teamSize===1?other():botChar(i,side),card=document.createElement('div');card.className='roster-member';card.dataset.local=(!side&&i===0?'yes':'no');let art=document.createElement('div');art.className='roster-art';paint(art,c,'idle',!side&&i===0);let label=document.createElement('b');label.textContent=!side&&i===0?profile.name:(side?rivalName(i):allyNames[i]);card.append(art,label);col.append(card)}box.append(col)}$('teamInfo').textContent=teamSize===1?'Cada participante juega la ruta completa.':teamSize>=3?`Relevos y secciones compartidas entre 2, 3 o todos los ${teamSize} integrantes. Hasta +1.500 puntos de sincronía.`:`Relevos vocales entre ${teamSize} integrantes. Solo tu carril recibe tus teclas.`;$('versusFormation').textContent=teamSize+'v'+teamSize;document.querySelectorAll('[data-team]').forEach(el=>{const selected=+el.dataset.team===teamSize;el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected))})}
$('teamModes').onclick=e=>{let el=e.target.closest('[data-team]');if(el){teamSize=+el.dataset.team;renderArena()}};
function setupTeams(){for(let id of ['pFeedback','pParticles'])document.querySelector('.player-dancer').prepend($(id));teamNotes=[];teamBots=[];teamEventList=[];botTeamCursor=0;teamCards=[];teamLastPaint=-1;let strip=$('squadStrip');document.querySelector('.stage').append(strip);strip.classList.toggle('hidden',!(mode==='versus'&&teamSize>1));$('teamTurn').classList.toggle('hidden',!(mode==='versus'&&teamSize>1));if(mode!=='versus'||teamSize===1)return;teamNotes=demoMatch?Array.from({length:teamSize},(_,i)=>CBTeam33.assignedRoute(arenaNotes(),teamSize,i,chart.teamSections?.[diff]||[],demoMatch.room.id)):isFFA()?Array.from({length:teamSize},()=>selectedNotes()):sharedPlan?.routes||splitRoutes(arenaNotes(),teamSize);$('enemyStrip').replaceChildren();for(let side=0;side<(isFFA()?1:2);side++){let parent=$(side?'enemyStrip':'allyStrip');parent.replaceChildren();for(let i=0;i<teamSize;i++){let live=!side&&onlineMatch?.roster[i]?.uid?onlineMatch.roster[i]:null,mine=!side&&i===localSlot(),c=live?live.char:mine?profile.char:onlineMatch?characters[i]:botChar(i,side),m=member(c,live?live.name:mine?profile.name:(side?rivalName(i):allyNames[i]),side,i);m.notes=teamNotes[i];m.remote=(!!demoMatch||!!live)&&!mine;if(demoMatch&&!mine){const rosterSlot=((side?demoMatch.room.team==='cherry':demoMatch.room.team==='nova')?teamSize:0)+i;const peer=demoMatch.room.roster?.[rosterSlot];if(characters.includes(peer?.char)){c=peer.char;m.char=c;m.look=RPBArtists.equippedLook(c,peer.look);}m.name=peer?.name||((side?'Rival':'Aliado')+' P'+(i+1));}if(mine)m.stats=p;teamBots.push(m);parent.dataset.size=teamSize;parent.style.setProperty('--slots',teamSize);let card=document.createElement('div');card.className='squad-member';card.dataset.side=side?'enemy':'ally';card.dataset.size=teamSize;let art=document.createElement('div');art.className='team-art';art.dataset.character=c;art.dataset.custom=mine?'yes':'no';if(m.look)peerAppearance.set(art,m.look);art.dataset.pose='';setPose(art,'ready');let label=document.createElement('b');label.textContent=m.name;let stat=document.createElement('small');stat.textContent='LISTO';let lane=document.createElement('div');lane.className='mini-lane';card.append(art,label,stat,lane);parent.append(card);m.el=card;m.art=art;m.label=stat;m.lane=lane;teamCards.push(m);if(mine){card.classList.add('local-player');card.prepend($('pFeedback'),$('pParticles'));continue;}if(m.remote)continue;for(let [j,note] of m.notes.entries()){let seed=CB31.random(botSeed+'|event|'+side+'|'+i+'|'+j);let g=CB31.botGrade(botSeed,botLevel,side,i,j);teamEventList.push({m,note,g,at:note.t+(note.hold||0)+.025+seed*.055})}}}teamEventList.sort((a,b)=>a.at-b.at)}
function departureTime(i){const d=(onlineMatch.finalDepartures||CBOnline.departures?.()||{})[i];return Number.isFinite(d)&&d<onlineMatch.startAt+chart.duration*1000?d:null}
function checkOnlineDeparture(){if(!onlineMatch||!['playing','paused','waiting-results'].includes(state))return false;const own=departureTime(localSlot());if(own!==null){returnToMenu('versus');$('onlineStatus').textContent='Has abandonado la partida. No se registrará una victoria.';return true;}if(!isFFA())return false;if(onlineMatch.meta.quickDuel&&onlineMatch.roster.filter(Boolean).length<2)return false;const survivors=onlineMatch.roster.map((m,i)=>m&&departureTime(i)===null?i:-1).filter(i=>i>=0);if(survivors.length===1&&survivors[0]===localSlot()){forfeitWin=true;clearTimeout(onlineTimer);$('pauseOverlay').classList.add('hidden');$('game').classList.remove('is-paused');state='playing';finish();return true;}return false;}
function takeoverGrade(i,j){return CB31.botGrade(botSeed,botLevel,0,i,j)}
function applyRemote(final=false){if(!onlineMatch||teamSize===1)return;const all=CBOnline.events();for(let m of teamBots.filter(x=>x.remote)){let data=all[m.idx]||{},s=m.stats,departed=departureTime(m.idx),cutoff=departed===null?Infinity:Math.max(0,(departed-onlineMatch.startAt)/1000)+.30;if(departed!==null&&!m.departed){m.departed=true;m.name+=(isFFA()?' · Abandonó':' · CPU');if(m.el){m.el.dataset.departure=isFFA()?'left':'cpu';m.el.querySelector('b').textContent=m.name;}}
while(m.cursor<m.notes.length){let n=m.notes[m.cursor],e=data[m.cursor],due=n.t+(n.hold||0),takeover=departed!==null&&due>cutoff;if(takeover&&isFFA())break;if(!final&&due>music.currentTime+(takeover?-.025:.25))break;if(!e&&!final&&departed===null)break;let g=takeover?takeoverGrade(m.idx,m.cursor):e&&Object.hasOwn(weights,e.g)?e.g:'miss';s.events.push({t:n.t,g,hold:n.hold||0,...(Number.isInteger(n.teamIndex)?{teamIndex:n.teamIndex}:{}),assisted:!takeover&&!!e?.assisted});s.judged++;s.counts[g]++;s.value+=weights[g];s.combo=g==='miss'?0:s.combo+1;s.maxCombo=Math.max(s.maxCombo,s.combo);s.pose={action:g==='miss'?'miss':n.d,start:music.currentTime,duration:g==='miss'?Infinity:.95};m.cursor++;}}}
function advanceTeam(t){if(mode!=='versus'||teamSize===1)return;applyRemote();while(botTeamCursor<teamEventList.length&&teamEventList[botTeamCursor].at<=t){let {m,note,g}=teamEventList[botTeamCursor++],s=m.stats;s.events.push({t:note.t,g,hold:note.hold||0,...(Number.isInteger(note.teamIndex)?{teamIndex:note.teamIndex}:{})});s.value+=weights[g];s.judged++;s.counts[g]++;s.combo=g==='miss'?0:s.combo+1;s.maxCombo=Math.max(s.maxCombo,s.combo);s.pose={action:g==='miss'?'miss':note.d,start:t,duration:g==='miss'?Infinity:.95};m.cursor++}}
function syncTotals(limit=Infinity){if(!sharedPlan)return null;if(limit!==Infinity)return CBTeam33.totals(sharedPlan,teamBots,weights,limit);const key=teamBots.map(m=>m.stats.events.length).join('|');if(sharedCache?.key!==key)sharedCache={key,result:CBTeam33.totals(sharedPlan,teamBots,weights)};return sharedCache.result}
function teamTotals(limit=Infinity){if(demoMatch)return demoTotals();if(sharedPlan)return syncTotals(limit).map(x=>x.total);if(isFFA()){let points=m=>Math.round(13000*(limit===Infinity?m.stats.value:m.stats.events.filter(e=>e.t<=limit).reduce((v,e)=>v+weights[e.g],0))/Math.max(1,selectedNotes().length));return [score(p),Math.max(0,...teamBots.filter(m=>m.idx!==localSlot()).map(points))]}let total=[0,0],den=selectedNotes().length;for(let m of teamBots){total[m.side]+=limit===Infinity?m.stats.value:m.stats.events.filter(e=>e.t<=limit).reduce((v,e)=>v+weights[e.g],0)}return total.map(n=>Math.round(n/Math.max(1,den)*13000))}
function turnSignal(el,route,t,own=false){
 const {value,ongoing}=RPBRouteIndex.cue(route,t,CBChart.endFor(chart,diff),CBStage32.cue);
 let label=own?$('boardTurnCount'):el.querySelector('.turn-count');
 if(!label){label=document.createElement('div');label.className='turn-count';el.append(label)}
 if(label.dataset.value!==value){label.dataset.value=value;
  if(value){if(own){const number=document.createElement('strong'),caption=document.createElement('small');number.textContent=value==='GO!'?'¡AHORA!':value;caption.textContent=value==='GO!'?'SIGUE EL RITMO':'TU TURNO';label.replaceChildren(caption,number);}else{const art=el.querySelector('.sprite,.team-art');if(art){const h=Math.min(art.clientHeight,art.clientWidth);label.style.setProperty('--turn-y',(art.offsetTop+(art.clientHeight-h)/2+h*.66)+'px');label.style.setProperty('--count-size',Math.max(18,Math.min(48,h*.25))+'px');label.style.setProperty('--count-font',Math.max(10,Math.min(26,h*.135))+'px')}label.textContent=value;}label.classList.remove('count-out');retrigger(label,'count-pop')}
  else if(!own&&label.textContent){label.classList.remove('count-pop');retrigger(label,'count-out');const leaving=label.textContent;setTimeout(()=>{if(label.dataset.value===''&&label.textContent===leaving){label.textContent='';label.classList.remove('count-out')}},220)}else{label.textContent='';label.classList.remove('count-pop','count-out')}
 }
 label.classList.toggle('go',value==='GO!');el.classList.toggle('on-turn',ongoing);el.classList.toggle('turn-warning',!!value&&value!=='GO!');
 const turn=ongoing?'live':value?'next':'rest';if(el.dataset.turn!==turn)el.dataset.turn=turn;
 return value
}
function ffaRanking(){return [...teamBots].sort((a,b)=>Number(departureTime(a.idx)!==null)-Number(departureTime(b.idx)!==null)||b.stats.value-a.stats.value||b.stats.maxCombo-a.stats.maxCombo||b.stats.counts.perfect-a.stats.counts.perfect||a.idx-b.idx)}
// Routes are time-ordered, including simultaneous notes.
function routeWindow(route,t){
 let lo=0,hi=route.length;
 while(lo<hi){
  const mid=(lo+hi)>>>1;
  if(route[mid].t<t-.15)lo=mid+1;else hi=mid;
 }
 const upcoming=[];
 let next;
 for(let j=lo;j<route.length;j++){
  const note=route[j];
  if(note.t>=t-.1&&!next)next=note;
  if(note.t>=t+2.6)break;
  if(upcoming.length<4)upcoming.push(note);
  if(next&&upcoming.length===4)break;
 }
 return {next,upcoming};
}
function renderTeamLive(t){if(t-teamLastPaint<((settings.deviceProfile==='mobile'?settings.mobileHudLite:settings.pcHudLite)?.30:.15)&&t>=teamLastPaint)return;teamLastPaint=t;const snapshot=demoMatch?.hooks.snapshot();for(let m of teamCards){if(m.stats!==p)turnSignal(m.el,m.notes,t);const {next,upcoming}=routeWindow(m.notes,t);let s=m.stats,active=next&&next.t-t<1.6&&t<CBChart.endFor(chart,diff);m.el.classList.toggle('active',!!active);const teamLabel=demoMatch&&m.stats!==p?num(demoPeer(m.side,m.idx,snapshot)?.points||0)+' PTS':isFFA()?`${pad(score(s))} · ${s.combo} COMBO`:active?`${s.combo} COMBO · ${accuracy(s)}%`:(t>=CBChart.endFor(chart,diff)?'FIN DE RUTA':'RELEVO / DESCANSO');if(m.label.textContent!==teamLabel)m.label.textContent=teamLabel;if(m.stats!==p&&(settings.deviceProfile==='mobile'?settings.mobileTeamGrades:settings.pcTeamGrades!==false)){const count=s.events.length,e=s.events.at(-1);if(count!==m.lastGradeCount&&e&&t-(e.t+(e.hold||0))<1.1){if(!m.feedback){m.feedback=document.createElement('div');m.feedback.className='feedback team-grade';m.el.prepend(m.feedback)}renderGrade(m.feedback,e.g,!!e.assisted);castSpark(m.el,e.g)}m.lastGradeCount=count}let signature=upcoming.map(n=>n.d).join(',');if(m.signature!==signature){m.signature=signature;m.lane.replaceChildren();for(let n of upcoming){let span=document.createElement('span');span.dataset.dir=n.d;span.textContent=glyph[n.d];m.lane.append(span)}}}let active=teamCards.filter(m=>!m.side&&m.el.classList.contains('active'));const next=notes[cursor],shared=sharedPlan&&next?.teamWidth>1&&next.t-t<=1.6&&next.t+(next.hold||0)>=t-.2;$('teamTurn').textContent=shared?(next.teamWidth===teamSize?'SINCRONÍA · TODO EL EQUIPO':'SINCRONÍA · '+next.teamWidth+' JUGADORES') :isFFA()?'RUTA COMPLETA · TODOS CONTRA TODOS':t>=CBChart.endFor(chart,diff)?'COREOGRAFÍA FINALIZADA':active.some(m=>m.idx===localSlot())?'TU TURNO · '+active.map(m=>m.name).join(' / '):active.length?'RELEVO · '+active.map(m=>m.name).join(' / '):'INTERLUDIO · TODO EL EQUIPO';}
function gradeGrid(values){
 const grid=document.createElement('dl');grid.className='grade-grid';
 for(const [grade,label] of [['perfect','Perfect'],['great','Great'],['good','Good'],['miss','Miss']]){
  const cell=document.createElement('div'),term=document.createElement('dt'),value=document.createElement('dd');
  cell.dataset.grade=grade;term.textContent=label;value.textContent=num(values[grade]||0);cell.append(term,value);grid.append(cell);
 }
 return grid;
}
function renderResultMetrics(){
 const old=$('resultGradeGrid'),g=gradeGrid(p.counts);g.id='resultGradeGrid';
 if(old)old.replaceWith(g);else $('resultDetail').before(g);
 window.RPBEvolution?.renderResult(p.events,notes.length,chart.duration);
}
function bindSummarySkip(heading){
 const skip=document.createElement('button');
 skip.type='button';skip.className='cin-skip';skip.textContent='Ver resultado ›';
 skip.onclick=()=>{
  if(state!=='results'||reviewTransitioning||reviewDone)return;
  skip.disabled=true;
  resultLife.start(0);
  revealWinner();
 };
 heading.append(skip);
}
function mountRecital(kind){
 return RPBFinale.mount({kind,video,film:kind!=='event'&&settings.video&&settings.effects,
  events:p.events,weights,end:CBChart.endFor(chart,diff),combo:p.maxCombo,format:fmt});
}
function startFFAReview(){const box=$('teamReview'),winner=$('teamWinner'),ranking=ffaRanking(),el=(tag,cls,text)=>{let e=document.createElement(tag);e.className=cls;if(text!=null)e.textContent=text;return e};$('reviewStage').classList.add('hidden');box.classList.remove('hidden');box.replaceChildren();winner.replaceChildren();const title=el('div','cin-heading');title.append(el('span','cin-kicker','PRIVATE ARENA / FREE FOR ALL'),el('h2','','CADA NOTA CUENTA'),el('p','','Clasificación en directo de la trayectoria'));const clock=el('strong','cin-clock','0:00'),timeline=el('div','cin-timeline'),fill=el('i');timeline.append(fill);const grid=el('div','ffa-review-grid');grid.style.setProperty('--count',ranking.length);const cards=teamBots.map(m=>{let c=el('article','ffa-result-card'),art=el('div','ffa-art'),name=el('b','',m.name),points=el('strong','','0'),st=el('span','cin-stars','☆☆☆☆☆'),detail=el('small','','0 fallos'),rank=el('span','ffa-place','—');paint(art,m.char,'idle',m.idx===localSlot());c.append(rank,art,name,points,st,detail);grid.append(c);return {m,c,art,points,st,detail,rank}});box.append(title,clock,timeline,grid);
 bindSummarySkip(title);
 const replay=RPBFinale.timeline(teamBots,weights,CBChart.endFor(chart,diff));
 const duration=RPBFinale.progress(false,true,forfeitWin);
 const podium=el('div','ffa-podium'),awards=CBStage32.ffaAwards(ranking,m=>departureTime(m.idx)!==null);podium.dataset.count=ranking.length;podium.style.setProperty('--count',ranking.length);ranking.forEach((m,i)=>{const c=el('article','ffa-result-card '+(i===0?'ffa-champion':'')),art=el('div','ffa-art');paint(art,m.char,i===0?'victory':'miss',m.idx===localSlot());art.dataset.motionResult=i===0?'victory':'defeat';art.dataset.motionCustom=m.idx===localSlot()?'yes':'no';c.append(el('span','ffa-place',`${i+1}.º`),art,el('b','',m.name),el('strong','',num(score(m.stats))),el('small','',`${accuracy(m.stats)}% · ${m.stats.maxCombo} combo`));if(awards.has(m)){const award=awards.get(m);c.dataset.award=award;c.append(el('span','mvp-mark '+(award==='SVP'?'svp-mark':''),'✦ '+award))}podium.append(c)});winner.append(el('h2','ffa-winner-title','✦ '+ranking[0].name+(forfeitWin?' GANA POR ABANDONO':' GANA')),podium);winner.classList.remove('hidden');$('winnerStage').classList.add('team-result');$('resultScore').previousElementSibling.textContent='TU PUNTUACIÓN';$('resultBot').previousElementSibling.textContent='MEJOR RIVAL';let controls=$('winnerActions');if(!controls){controls=el('div','');controls.id='winnerActions';$('winnerStage').append(controls);for(let id of ['resultMusic','againBtn','resultHome'])controls.append($(id))}let token=++reviewToken,begin=performance.now(),last=-1;function tick(now){if(token!==reviewToken||state!=='results'||reviewDone)return;let q=Math.min(1,(now-begin)/(duration-200)),lim=q*(forfeitWin?music.currentTime:CBChart.endFor(chart,diff));fill.style.width=q*100+'%';clock.textContent=fmt(lim)+' / '+fmt(CBChart.endFor(chart,diff));let bucket=Math.floor(lim/4);if(bucket!==last||q===1){let live=cards.map(a=>{let {value,counts,recent,last}=replay.players.get(a.m)(lim,4);let pts=Math.round(13000*value/Math.max(1,a.m.notes.length));a.points.textContent=num(pts);a.detail.textContent=counts.miss+' fallos';liveStars(a.st,thresholds.filter(x=>pts>=x).length,false,false);a.pose=recent?(last==='miss'?'miss':last==='perfect'?'perfect':'idle-breathe'):'idle-breathe';return {a,value}}).sort((a,b)=>Number(departureTime(a.a.m.idx)!==null)-Number(departureTime(b.a.m.idx)!==null)||b.value-a.value||a.a.m.idx-b.a.m.idx);live.forEach(({a},i)=>{a.rank.textContent=(i+1)+'.º';a.c.style.order=i;if(q>=.90&&awards.has(a.m)&&!a.c.querySelector('.mvp-mark')){const award=awards.get(a.m);a.c.dataset.award=award;a.c.append(el('span','mvp-mark '+(award==='SVP'?'svp-mark':''),'✦ '+award))}});last=bucket;}if(fullReplayMotion())for(let a of cards)CherryMotion.update(a.art,a.m.char,a.m.idx===localSlot()?lookFor(a.m.char):emptyLook(),a.pose||'idle-breathe',(now-begin)/1000,String(bucket));if(q<1)reviewRaf=requestAnimationFrame(tick)}resultLife.start(duration);reviewRaf=requestAnimationFrame(tick)}
function startTeamReview(sparkResult=null){
 const best=mountRecital(isFFA()?'ffa':mode==='normal'?'solo':teamSize>1?'team':'duel');
 if(isFFA()){startFFAReview();return;}const box=$('teamReview'),winbox=$('teamWinner'),isTeam=mode==='versus'&&teamSize>1,solo=mode==='normal';const members=sparkResult?sparkResult.members:isTeam?teamBots:[{char:profile.char,name:profile.name,side:0,idx:0,stats:p,notes},...(solo?[]:[{char:other(),name:rivalName(0),side:1,idx:0,stats:b,notes}])];$('reviewStage').classList.add('hidden');box.classList.remove('hidden');box.replaceChildren();winbox.replaceChildren();const el=(tag,cls,text)=>{let x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x};const totalsFinal=sparkResult?sparkResult.totals:isTeam?teamTotals():[score(p),score(b)],awards=CBStage32.teamAwards(members,totalsFinal,solo),sideName=side=>sparkResult?sparkResult.names[side]:(side?'NOVA':'CHERRY');let heading=el('div','cin-heading');heading.append(el('span','cin-kicker',chart.title),el('h2','','Tu trayectoria'),el('p','',solo?'Precisión y combo en el tiempo':'Puntuación y combo por equipo'));let clock=el('strong','cin-clock','00:00'),timeline=el('div','cin-timeline'),fill=el('i'),graph=el('div','cin-graph');timeline.append(fill);bindSummarySkip(heading);
 const end=CBChart.endFor(chart,diff),replay=RPBFinale.timeline(members,weights,end);
 const scan=RPBFinale.plot(graph,replay,solo,[sideName(0),sideName(1)],solo?best:null);
 let rows=el('div','cin-rows'+(solo?' solo':'')),cards=[],totals=[];for(let side=0;side<(solo?1:2);side++){let group=el('section','cin-team '+(side?'nova':'cherry'));let top=el('header','cin-teamhead');let pts=el('strong','','00000'),st=el('span','cin-stars','☆☆☆☆☆');top.append(el('b','',solo?'SOLO':'TEAM '+sideName(side)),pts,st);totals.push({pts,st});let lineup=el('div','cin-lineup');lineup.style.setProperty('--count',members.filter(m=>m.side===side).length);for(let m of members.filter(m=>m.side===side)){let card=el('article','cin-player'),art=el('div','cin-art'),react=el('span','cin-reaction','READY'),name=el('b','',m.name),points=el('strong','','0'),stat=el('small','','0 fallos • 0 combo'),accuracy=el('small','cin-accuracy','— % de precisión'),star=el('span','cin-stars','☆☆☆☆☆');if(m.look)peerAppearance.set(art,m.look);paint(art,m.char,'idle',!m.side&&m.idx===localSlot(),m.look);if(solo){
 const stats=el('div','cin-solo-panel'),grades=gradeGrid({});
 stats.append(react,name,points,star,stat,accuracy,grades);card.append(art,stats);
 cards.push({m,art,react,points,stat,star,card,accuracy,grades});
 }else{
 card.append(react,art,name,points,star,stat,accuracy);cards.push({m,art,react,points,stat,star,card,accuracy});
 }if(!side&&m.idx===localSlot())card.classList.add('cin-local');lineup.append(card)}group.append(top,lineup);rows.append(group)}box.append(heading,clock,timeline,graph,rows);let token=++reviewToken,begin=performance.now(),lastBucket=-1,lastFrame=-100;
 const reviewDuration=RPBFinale.progress(solo,isTeam,forfeitWin);
 let lastSample=-1,sharedReplay=null;
 const plan=sparkResult?sparkResult.plan:sharedPlan;
 const routeLength=Math.max(1,selectedNotes().length);
 function tick(now){if(token!==reviewToken||state!=='results'||reviewDone)return;if(now-lastFrame<33){reviewRaf=requestAnimationFrame(tick);return}lastFrame=now;let q=Math.min(1,(now-begin)/(reviewDuration-200)),lim=q*end;if(q>=.90)for(let c of cards)if(awards.has(c.m)&&!c.card.querySelector('.mvp-mark')){const award=awards.get(c.m);c.card.dataset.award=award;c.card.append(el('span','mvp-mark '+(award==='SVP'?'svp-mark':''),'✦ '+award))}fill.style.width=q*100+'%';clock.textContent=fmt(lim)+' / '+fmt(end);
 const sample=Math.floor(q*replay.bins);
 scan(q);
 let bucket=Math.floor(lim/9),sum=[0,0];
 for(let a of cards){let {m,art,react,points,stat,star,card,accuracy,grades}=a;
 const {value:v,count,counts,max,quality,recent}=replay.players.get(m)(lim);
 const pts=Math.round(13000*v/Math.max(1,m.notes.length)),miss=counts.miss;
 sum[m.side]+=v;
 if(count===a.drawn&&bucket===lastBucket&&q<1)continue;
 a.drawn=count;
 points.textContent=num(pts);stat.textContent=miss+' fallos · '+max+' combo';accuracy.textContent=(count?Math.round(v/count*100)+'%':'—')+' de precisión';liveStars(star,thresholds.filter(x=>pts>=x).length,false,false);if(grades){
 for(const cell of grades.children)cell.lastElementChild.textContent=num(counts[cell.dataset.grade]);
 }
 if(bucket!==lastBucket||q===1){let pose=recent?(quality>.85?'perfect':quality<.55?'miss':'ready'):'rest-breathe';react.textContent=recent?(quality>.85?'¡EXCELENTE!':quality<.55?'RECUPÉRATE':'BUEN RITMO'):'DESCANSO';card.dataset.reaction=pose;art.dataset.motionReplay=pose==='perfect'?'perfect':pose==='miss'?'miss':'idle-breathe';art.dataset.motionCustom=!m.side&&m.idx===localSlot()?'yes':'no';art.dataset.motionStamp=String(bucket);if(!menuReducedMotion.matches&&a.lastPose!==pose)art.animate?.([{scale:'.97'},{scale:'1'}],{duration:180});a.lastPose=pose}}if(fullReplayMotion())for(let {m,art} of cards){CherryMotion.update(art,m.char,!m.side&&m.idx===localSlot()?lookFor(m.char):emptyLook(),art.dataset.motionReplay||'idle-breathe',(now-begin)/1000,art.dataset.motionStamp||'init')}lastBucket=bucket;
 // Preserve the actual sync bonus formula. Re-evaluate only on a new graph column.
 if(plan&&sample!==lastSample&&q<1)sharedReplay=CBTeam33.totals(plan,members,weights,lim);
 lastSample=sample;
 for(let [i,a] of totals.entries()){let n=q>=1?totalsFinal[i]:sharedReplay?sharedReplay[i].total:Math.round(13000*sum[i]/routeLength);if(a.drawn===n)continue;a.drawn=n;a.pts.textContent=pad(n);liveStars(a.st,thresholds.filter(x=>n>=x).length,false,false)}if(q<1)reviewRaf=requestAnimationFrame(tick)}let [a,z]=totalsFinal;for(let side of (solo?[0]:[0,1])){let won=solo||a===z||(side?z>a:a>z),section=el('section','podium-team '+(side?'nova':'cherry')+(won?' victorious':' defeated'));section.append(el('h2','',solo?'ACTUACIÓN COMPLETA':a===z?'EMPATE':won?'✦ TEAM '+sideName(side)+(sparkResult?.partial?' · VENTAJA':' GANA'):'TEAM '+sideName(side)));let line=el('div','podium-line'),formation=CBStage32.formation(members.filter(m=>m.side===side),awards);line.dataset.count=formation.length;line.style.setProperty('--count',formation.length);for(let m of formation){let item=el('div','podium-member'),art=el('div','winner-team-art');if(m.look)peerAppearance.set(art,m.look);paint(art,m.char,won?'victory':'miss',!m.side&&m.idx===localSlot(),m.look);art.dataset.motionResult=won?'victory':'defeat';art.dataset.motionCustom=!m.side&&m.idx===localSlot()?'yes':'no';item.append(art,el('b','',m.name));if(awards.has(m)){const award=awards.get(m);item.dataset.award=award;item.append(el('span','mvp-mark '+(award==='SVP'?'svp-mark':''),'✦ '+award))}line.append(item)}section.append(line);winbox.append(section)}winbox.classList.remove('hidden');$('winnerStage').classList.add('team-result');$('resultScore').previousElementSibling.textContent=solo?'TU PUNTUACIÓN':'TEAM '+sideName(0);$('resultBot').previousElementSibling.textContent='TEAM '+sideName(1);let controls=$('winnerActions');if(!controls){controls=document.createElement('div');controls.id='winnerActions';$('winnerStage').append(controls);for(let id of ['resultMusic','againBtn','resultHome'])controls.append($(id))}begin=performance.now();resultLife.start(reviewDuration);reviewRaf=requestAnimationFrame(tick)}




let cachedSong='', loadAbort=null, mediaURLs=[];
for(const button of document.querySelectorAll('[data-solo-route]'))button.onclick=()=>{
 if(!soloOnly()||state!=='menu')return;
 routeName=button.dataset.soloRoute;
 pickSong(songId);
};
function pickSong(id){
 if(soloTrack(id)&&!soloTrack(songId)){previousSong=songId;previousDiff=diff;}
 if(!soloTrack(id)&&soloTrack(songId)&&state==='menu'&&!onlinePreparing&&!onlineMatch&&!demoMatch&&mode!=='versus')diff=previousDiff;
 songId=id;chart=songs[id].variants?.[routeName]||songs[id].chart;let path=songs[id].path;for(const button of document.querySelectorAll('.track-picker [data-song]')){const selected=button.dataset.song===id;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected))}RPBCovers.apply(document.querySelector('.trackimage img'),coverFor(songs[songId]));document.querySelector('.trackimage span').textContent='♪ '+fmt(Math.round(chart.duration));document.querySelector('.song-title h2').textContent=chart.title;document.querySelector('.song-title p').textContent=chart.artist+(soloTrack(id)?' · Experto':' · Video musical');$('songTempo').textContent=Number(chart.bpm.toFixed(1))+' BPM';document.querySelector('.song-title .tag').textContent=chart.method?.includes('Level Editor')?'Ruta editada · manual':chart.method?.includes('rejilla calibrada')?'Ruta de ritmo y acentos':id==='nakano'?'Ruta estimada · mezcla completa':id==='aiscream'?'Voz aislada · ruta fija':'Ruta fija · personalizada';$('intro').querySelector('h1').textContent=chart.title;$('intro').querySelector('p').textContent=chart.artist;$('soloNowName').textContent=chart.title;RPBCovers.apply($('soloNowArt'),coverFor(songs[songId]));updateDiff();renderArena()}
for(let id of ['soloTracks','versusTracks']){for(let [key,track] of Object.entries(songs)){if(id==='versusTracks'&&soloTrack(key))continue;let button=document.createElement('button');button.className='track-option secondary';button.dataset.song=key;let img=document.createElement('img');RPBCovers.apply(img,coverFor(track));img.alt='';const label=document.createElement('span'),title=document.createElement('b'),length=document.createElement('time');title.textContent=track.title||track.chart.title;length.textContent=fmt(Math.round(track.chart.duration));label.append(title,length);button.append(img,label);button.onclick=()=>pickSong(key);$(id).append(button)}}
async function preloadImage(url,retain=true){
 if(preloaded.some(i=>i.dataset.preloadURL===url))return true;
 const img=new Image();img.dataset.preloadURL=url;
 let timeout;
 try{
  await Promise.race([new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('image load'));img.src=url;if(img.complete&&img.naturalWidth)resolve()}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('timeout')),4500)})]);
  if(retain)preloaded.push(img);return true;
 }catch{return false}finally{clearTimeout(timeout);img.onload=null;img.onerror=null}
}
// Smooth final transition after real resource preparation. Abortable; no countdown labels.
function finishLoadingProgress(bar,signal,duration=5000,onProgress=null){
 return new Promise(resolve=>{
  if(signal?.aborted)return resolve(false);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const from=Math.min(99,Math.max(0,Number(bar.value)||0)), began=performance.now();
  let frame=0,timer=0,ended=false;
  function complete(ok){if(ended)return;ended=true;cancelAnimationFrame(frame);clearTimeout(timer);signal?.removeEventListener('abort',abort);bar.classList.remove('finalizing');if(ok){bar.value=100;onProgress?.(100);}resolve(ok)}
  function abort(){complete(false)}
  function tick(){if(signal?.aborted)return abort();const ratio=Math.min(1,Math.max(0,(performance.now()-began)/duration));bar.value=from+(100-from)*ratio;onProgress?.(bar.value);if(ratio>=1)complete(true);else frame=requestAnimationFrame(tick)}
  function deadline(){if(signal?.aborted)return abort();const left=duration-(performance.now()-began);if(left>0){timer=setTimeout(deadline,Math.ceil(left));return;}complete(true)}
  bar.classList.add('finalizing');signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(deadline,duration);
  frame=requestAnimationFrame(tick);
 });
}
let songLoadExit=0,returningScene=false;
const sceneFade=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?140:650;
function showSongLoad(){
 clearTimeout(songLoadExit);
 const audioOnly=$('songAudioOnly');audioOnly.classList.add('hidden');audioOnly.onclick=null;
 const overlay=$('songLoad');
 overlay.classList.remove('hidden','loading-done','return-loading');
 overlay.setAttribute('aria-hidden','false');
}
function dismissSongLoad(after){
 const overlay=$('songLoad');
 if(overlay.classList.contains('hidden')){after?.();return;}
 overlay.classList.add('loading-done');
 clearTimeout(songLoadExit);
 songLoadExit=setTimeout(()=>{overlay.classList.add('hidden');overlay.classList.remove('return-loading');overlay.setAttribute('aria-hidden','true');after?.();},sceneFade());
}
// Menu return uses existing cached artwork; never download media or delay online departure.
function returnToMenu(target,after){
 if(returningScene||$('songLoad').classList.contains('return-loading'))return;
 returningScene=true;state='returning';const token=run,fade=menuReducedMotion.matches?140:550,scene=$('game');
 clearSkillInput();cancelAnimationFrame(raf);cancelAnimationFrame(reviewRaf);cancelAnimationFrame(celebrationRaf);
 const volumes=[music.volume,celebration.volume],began=performance.now();scene.classList.add('rpb-return-fade');
 function step(now){if(token!==run){scene.classList.remove('rpb-return-fade');returningScene=false;return;}const q=Math.min(1,(now-began)/fade);music.volume=volumes[0]*(1-q);celebration.volume=volumes[1]*(1-q);if(q<1){requestAnimationFrame(step);return;}loadAbort?.abort();const embedded=!!demoMatch;stop(true);scene.classList.remove('rpb-return-fade');returningScene=false;if(embedded)return;if(target)page(target);menuHandoff(after);}
 requestAnimationFrame(step);
}
function menuHandoff(after){
 if(state!=='menu')return;
 const overlay=$('songLoad'),bar=$('songProgressLoad');
 showSongLoad();overlay.classList.add('return-loading');
 if(!overlay.querySelector('.loading-wall').dataset.wall)setLoadingArt('songLoad');
 $('songCancel').classList.add('hidden');$('songReady').classList.add('hidden');
 $('loadTitle').textContent='Volviendo al menú';$('rpbLoadingCover').hidden=true;delete $('rpbLoadingCover').dataset.rpbCover;$('rpbLoadingArtist').textContent='Preparando la interfaz';
 $('songLoadStatus').textContent='Preparando interfaz…';bar.value=0;
 const token=run;void overlay.offsetWidth;
 const ac=new AbortController();loadAbort?.abort();loadAbort=ac;
 let lobbyStarted=false;CBLobby.stop(true);
 const progress=value=>{if(!lobbyStarted&&value>=85&&run===token&&!ac.signal.aborted&&state==='menu'){lobbyStarted=true;CBLobby.play();}};
 finishLoadingProgress(bar,ac.signal,soloOnly()?650:5000,progress).then(ok=>{if(!ok||run!==token||!overlay.classList.contains('return-loading'))return;$('songLoadStatus').textContent='Todo listo';dismissSongLoad(()=>{if(run===token&&state==='menu')after?.();});});
}
function tutorialHandoff(){
 if(state!=='menu'||$('songLoad').classList.contains('return-loading'))return;
 const shell=$('shell');
 shell.inert=true;
 menuHandoff(()=>{
  page('home');shell.dataset.rpbArrive='yes';shell.inert=false;
  delete document.documentElement.dataset.rpbStartup;
  document.querySelector('#home [data-page=play]')?.focus({preventScroll:true});
 });
 $('loadTitle').textContent='Volviendo al lobby';
 $('boot').classList.add('boot-done','hidden');
}
$('bootStart').onclick=async()=>{
 const button=$('bootStart'), overlay=$('boot');if(button.disabled)return;
 CBLobby.unlock();button.disabled=true;document.documentElement.dataset.rpbStartup='loading';const wallpaper=setLoadingArt('boot');$('bootLoad').classList.remove('hidden');$('bootStatus').textContent='Preparando recursos…';$('bootProgress').value=0;
 let done=0,failed=0,closed=false,timer;
 async function enter(message){
  if(closed)return;
  closed=true;clearTimeout(timer);
  const duration=5000,fade=matchMedia('(prefers-reduced-motion: reduce)').matches?140:720;
  let musicStarted=false;
  const playLobby=()=>{if(!musicStarted&&state==='menu'){musicStarted=true;CBLobby.play()}};
  $('bootStatus').textContent='Finalizando preparación…';
  const firstTutorial=window.RPBTutorial?.needsOffer?.();const musicCue=firstTutorial?null:setTimeout(playLobby,duration+fade-2000);
  await finishLoadingProgress($('bootProgress'),undefined,duration);
  clearTimeout(musicCue);
  if(firstTutorial){await window.RPBTutorial.offerFirst();tutorialHandoff();return;}
  playLobby();
  $('bootStatus').textContent=message;
  const shell=$('shell');
  shell.dataset.rpbArrive='yes';
  overlay.classList.add('boot-done');
  setTimeout(()=>{
   overlay.classList.add('hidden');shell.inert=false;
   delete document.documentElement.dataset.rpbStartup;
   if(!shell.contains(document.activeElement))document.querySelector('#home [data-page=play]')?.focus({preventScroll:true});
  },fade);
 }
 $('shell').inert=true;
 // A slow or unavailable image must never trap the player at START.
 timer=setTimeout(()=>enter('Carga parcial: recursos no confirmados. Modo local disponible.'),45000);
 try{
  const mobile=settings.deviceProfile==='mobile';
  const warmed=mobile?null:Promise.all(characters.map(c=>CherryMotion.warm(c,lookFor(c))));
  const lobbyAssets=characters.flatMap(c=>CherryMotion.assets(c,lookFor(c)));
  const desktopAssets=mobile?[]:[
   ...characters.flatMap(c=>CherryMotion.assets(c,emptyLook())),
   ...['crown','moon','heart','notes','bow','aura'].map(n=>`assets/ui/${n}.svg`),
   ...characters.map(c=>`assets/ui/galaxy-${c}.svg`)
  ];
  const urls=[...new Set([...lobbyAssets,...desktopAssets,wallpaper])];
  for(let i=0;i<urls.length;i+=8){if(closed)break;await Promise.all(urls.slice(i,i+8).map(async url=>{if(!await preloadImage(url,url!==wallpaper))failed++;done++;if(!closed){$('bootProgress').value=done/urls.length*85;$('bootStatus').textContent='Preparando recursos…'}}))}
  await warmed; if(closed)return; const online=await (window.CBOnline?.verifyConnection?.()||Promise.resolve(false));enter(failed?`${failed} recursos no disponibles; entrada en modo degradado.`:online?'Recursos y conexión verificados.':'Recursos listos.',!failed);
 }catch(error){console.warn('Carga inicial parcial:',error);enter('Carga parcial. Puedes continuar al menú.')}
};
if(previousDevice!==settings.deviceProfile)store.set('settings',settings);
function verifyMedia(el,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(Error('Cancelado'));if(el.readyState>=2)return resolve();let timer=setTimeout(()=>finish(Error('No se pudo verificar el medio')),12000);function finish(err){clearTimeout(timer);el.removeEventListener('loadeddata',ok);el.removeEventListener('error',bad);signal.removeEventListener('abort',abort);err?reject(err):resolve()}const ok=()=>finish(),bad=()=>finish(Error('Archivo multimedia inválido')),abort=()=>finish(Error('Cancelado'));el.addEventListener('loadeddata',ok);el.addEventListener('error',bad);signal.addEventListener('abort',abort,{once:true});if(el.error)bad();else if(el.readyState>=2)ok()})}
async function prepareSong(practiceConfig=null,withoutVideo=false){selectChart();if(window.RPBAccountProfile&&!window.RPBAccountProfile.guard())return false;const renderers=Promise.all([window.RPBPixiNotes?.warm($('notesLayer')),CherryMotion.warmRenderer()]);
 let path=songs[songId].path, requested=songId;
 const useVideo=settings.video&&!withoutVideo&&!soloTrack(requested)&&requested!=='unity',audioOnly=$('songAudioOnly');
 let audioDownloaded=false,videoFailed=false;
 if(songId==='synth-wars'&&settings.video&&!practiceConfig){
  const introClip=$('synthPrologue').querySelector('video');
  introClip.preload='auto';introClip.src=songs[songId].path+'Synth-Wars-Intro-ES-v3.mp4';
 }
 const wallpaper=setLoadingArt('songLoad'),artReady=preloadImage(wallpaper,false);loadAbort?.abort();let ac=new AbortController(),openedAt=performance.now();loadAbort=ac;showSongLoad();$('songCancel').classList.remove('hidden');$('songCancel').textContent='Cancelar descarga';$('songReady').classList.add('hidden');$('loadTitle').textContent=chart.title;$('rpbLoadingArtist').textContent=chart.artist;$('rpbLoadingCover').hidden=false;RPBCovers.apply($('rpbLoadingCover'),coverFor(songs[songId]));$('songProgressLoad').value=0;$('songLoadStatus').textContent=useVideo?'Preparando audio y vídeo…':'Preparando audio…';const file=videoFile(requested,settings.videoQuality);const audioFile=window.RPBGeraPo?.audioFile(requested,practiceConfig,mode==='normal'&&!demoMatch&&!onlineMatch&&!onlinePreparing)||'song.mp3';let key=requested+'|'+(useVideo?file:'off')+(audioFile==='song.mp3'?'':'|'+audioFile);let warmMedia=cachedSong===key;const loadTimeout=Error('Se agotó el tiempo de preparación');let timeout=setTimeout(()=>ac.abort(loadTimeout),90000);try{if(cachedSong!==key){music.pause();video.pause();music.removeAttribute('src');video.removeAttribute('src');celebration.removeAttribute('src');music.load();video.load();celebration.load();for(let url of mediaURLs)URL.revokeObjectURL(url);mediaURLs=[];cachedSong='';let urls=[path+audioFile,...(useVideo?[path+file]:[])],loaded=[];if(location.protocol==='file:'){loaded=urls;$('songProgressLoad').value=85;}else{const resources=await RPBMediaCache.loadForPlayback(urls,{signal:ac.signal,onProgress:({fraction,states})=>{if(ac.signal.aborted||loadAbort!==ac)return;audioDownloaded=states[0].done;if(!onlinePreparing&&!demoMatch){clearTimeout(timeout);timeout=setTimeout(()=>ac.abort(loadTimeout),90000);}$('songProgressLoad').value=Math.min(85,fraction*85);$('songLoadStatus').textContent=states.map((s,i)=>(i?'Vídeo':'Audio')+': '+(s.source==='cache'?'guardado':s.done?'verificado':s.source==='checking'?'comprobando…':(s.retrying?'reintentando · ':s.resumed?'reanudando · ':'')+(s.bytes/1e6).toFixed(1)+' / '+(s.total/1e6).toFixed(1)+' MB')).join(' · ');}}).catch(error=>{videoFailed=useVideo&&audioDownloaded;throw error;});if(ac.signal.aborted)throw ac.signal.reason;warmMedia=resources.every(r=>r.cached);for(const resource of resources){if(resource.url){loaded.push(resource.url);continue;}const obj=URL.createObjectURL(resource.blob);mediaURLs.push(obj);loaded.push(obj);}}if(ac.signal.aborted)throw ac.signal.reason;music.src=loaded[0];celebration.src=loaded[0];if(loaded[1]){video.style.visibility='visible';video.muted=true;video.src=loaded[1];}else{video.style.visibility='hidden';}music.preload='auto';video.preload='auto';celebration.preload='auto';celebration.load();music.load();if(loaded[1])video.load();cachedSong=key}if(ac.signal.aborted)throw ac.signal.reason;
 $('songProgressLoad').value=85;$('songLoadStatus').textContent='Verificando archivos y preparando el tablero…';
 await Promise.all([renderers,...(settings.deviceProfile==='mobile'?settings.mobileMainMotion:settings.pcMainMotion!==false)?[CherryMotion.warm(profile.char,lookFor(profile.char))]:[],...(settings.deviceProfile==='mobile'?settings.mobileMotion:settings.pcMotion!==false)?characters.map(c=>CherryMotion.warm(c,emptyLook())):[],verifyMedia(music,ac.signal),...(useVideo?[verifyMedia(video,ac.signal).catch(error=>{videoFailed=!ac.signal.aborted;throw error;})]:[])]);const wall=$('songLoad').querySelector('.loading-wall');
 const hasArt=await artReady;
 if(ac.signal.aborted)throw ac.signal.reason;
 if(!hasArt&&wall.dataset.wallUrl===wallpaper)wall.style.backgroundImage='none';
 if(onlinePreparing){
  $('songLoadStatus').textContent='Verificando conexión con la sala…';
  if(!(await CBOnline.verifyConnection()))throw Error('Conexión Firebase no disponible');
 }if(ac.signal.aborted)throw ac.signal.reason;clearTimeout(timeout);$('songProgressLoad').value=85;$('songLoadStatus').textContent=(warmMedia?'Recursos guardados · preparando partida…':'Finalizando preparación…');if(demoMatch){if(demoMatch.room.status==='loading'&&!(await finishLoadingProgress($('songProgressLoad'),ac.signal,Math.max(150,5000-(performance.now()-openedAt)))))return false;$('songProgressLoad').value=100;$('songLoadStatus').textContent='Recursos preparados · esperando sala';return true;}if(ac.signal.aborted)return;
 if(!(await finishLoadingProgress($('songProgressLoad'),ac.signal,Math.max(150,(soloOnly()?650:5000)-(performance.now()-openedAt)))))return;const ready=async()=>{if(ac.signal.aborted)return;if(onlinePreparing){try{music.volume=0;const muted=music.muted;music.muted=true;try{await music.play();}finally{music.pause();music.muted=muted;}music.currentTime=0;if(ac.signal.aborted)return;$('songLoadStatus').textContent='Recursos verificados · esperando a la sala…';
 await CBOnline.setReady();if(!onlineMatch){dismissSongLoad();CBOnline.cancelPrepare();}}catch(e){if(ac.signal.aborted)return;$('songLoadStatus').textContent='El navegador necesita autorización de audio. Pulsa para continuar.';$('songReady').textContent='Activar audio';$('songReady').classList.remove('hidden');$('songReady').onclick=ready;}return;}start(practiceConfig)};await ready()}catch(e){if(loadAbort!==ac||ac.signal.aborted&&ac.signal.reason!==loadTimeout)return;cachedSong='';$('songCancel').classList.remove('hidden');$('songCancel').textContent=onlinePreparing?'Volver a la sala':'Volver';$('songLoadStatus').textContent='No se pudo cargar: '+(ac.signal.reason===loadTimeout?loadTimeout.message:e.message)+'. Vuelve a intentar.';if(!onlinePreparing&&!demoMatch){$('songReady').textContent='Reintentar descarga';$('songReady').classList.remove('hidden');$('songReady').onclick=()=>{if(loadAbort===ac)void prepareSong(practiceConfig,withoutVideo)};}
 if(videoFailed&&mode==='normal'&&!onlinePreparing&&!onlineMatch&&!demoMatch){
  $('songLoadStatus').textContent='No se pudo preparar el vídeo. Puedes reintentar o jugar esta partida solo con audio.';
  audioOnly.classList.remove('hidden');audioOnly.onclick=()=>{if(loadAbort===ac)void prepareSong(practiceConfig,true);};
 }
 $('songCancel').focus({preventScroll:true})}finally{clearTimeout(timeout)}}
$('songCancel').onclick=()=>{window.SynthDuel?.reset();if(demoMatch){stop();return;}pendingBotSeed=null;loadAbort?.abort();if(onlinePreparing){onlinePreparing=false;CBOnline.cancelPrepare()}dismissSongLoad();};
// Paginated catalogs: retain one mounted page per section, never the entire collection.
const catalogViews=new Map();
function setCatalog(id,list,filter){
 const view=catalogViews.get(id)||{page:0};
 if(view.filter!==filter)view.page=0;
 view.list=list;view.filter=filter;
 catalogViews.set(id,view);
 paginate(id);
}
function paginate(id,reset=false){
 const view=catalogViews.get(id),inventory=id==='inventoryGrid';
 if(!view||pageId!==(inventory?'inventory':'shop'))return;
 const grid=$(id),layout=getComputedStyle(grid);
 const cols=Number(layout.getPropertyValue('--catalog-columns'))||2;
 const rows=Number(layout.getPropertyValue('--catalog-rows'))||2;
 const result=RPBAtelier.pageOf(view.list,$(id+'Search')?.value||'',reset?0:view.page,cols*rows);
 const {index:pg,pages:n,total,visible}=result;
 view.page=pg;
 $(id+'Empty').hidden=total>0;
 // The button states, trial looks and artist-specific outfits must never go stale.
 const artist=inventory?dressChar:profile.char;
 const key=JSON.stringify([artist,inventory?null:profile.coins,visible.map(item=>[
  item.id,hasStyle(item),lookFor(item.character||artist)
 ])]);
 if(view.key!==key||view.owner!==profile){
  const cards=visible.map(item=>{
   const card=shopCard(item,inventory);
   if(item.value==='original')card.classList.add('original-item');
   return card;
  });
  grid.replaceChildren(...cards);
  view.key=key;view.owner=profile;
 }
 syncCatalog(id,[...grid.children]);
 let bar=$(id+'Pager');
 if(!n){bar?.remove();return}
 if(!bar){
  bar=document.createElement('div');bar.id=id+'Pager';bar.className='catalog-pager';
  const prev=document.createElement('button'),next=document.createElement('button'),text=document.createElement('span');
  prev.className=next.className='secondary';prev.type=next.type='button';
  prev.textContent='‹';next.textContent='›';
  prev.setAttribute('aria-label','Página anterior');next.setAttribute('aria-label','Página siguiente');
  prev.onclick=()=>{view.page--;paginate(id)};
  next.onclick=()=>{view.page++;paginate(id)};
  bar.append(prev,text,next);grid.after(bar);
 }
 const [prev,text,next]=bar.children;
 text.textContent=(pg+1)+' / '+n+' · '+total+(total===1?' objeto':' objetos');
 prev.disabled=pg===0;next.disabled=pg>=n-1;
}
let catalogResize=0;
window.addEventListener('resize',()=>{
 if(catalogResize)return;
 catalogResize=requestAnimationFrame(()=>{
  catalogResize=0;
  if(pageId==='shop'||pageId==='inventory')paginate(pageId+'Grid');
 });
});
for(const id of ['shopGrid','inventoryGrid'])$(id+'Search')?.addEventListener('input',()=>paginate(id,true));
// Make reward reveal its own scene, not an expansion of the store layout.
const revealNode=$('gachaReveal');
document.body.append(revealNode);
let fitRewardPage=()=>{};
window.addEventListener('resize',()=>fitRewardPage());
const revealObserver=new MutationObserver(()=>{
 if(revealNode.classList.contains('hidden')){
  fitRewardPage=()=>{};
  return;
 }
 const grid=revealNode.querySelector('.pull-grid');
 if(revealNode.classList.contains('hidden')||!grid||revealNode.querySelector('.close-rewards'))return;
 const head=document.createElement('header'),heading=document.createElement('h2');
 const single=grid.classList.contains('single');
 head.className='pull-heading';
 heading.textContent=single?'Recompensa obtenida':'Recompensas obtenidas';
 head.append(heading);
 const rarity=['exotic','legendary','epic','rare'].find(r=>revealNode.classList.contains(r));
 const highlighted=grid.querySelector('.gacha-item.'+rarity);
 if(highlighted)highlighted.dataset.spotlight='true';
 const featured=single?null:highlighted?.querySelector('b');
 if(featured){
  const name=document.createElement('p');
  name.className='rpb-best-pull';
  name.textContent='Destacado · '+featured.textContent;
  head.append(name);
 }
 revealNode.prepend(head);
 const close=document.createElement('button');
 close.type='button';close.className='secondary close-rewards';close.textContent='Continuar ›';
 close.onclick=()=>{
  revealNode.classList.add('hidden');
  const target=$('spinGacha').disabled?document.querySelector('[data-gacha-panel="history"]'):$('spinGacha');
  target.focus({preventScroll:true});
 };
 const controls=document.createElement('footer');
 controls.className='gacha-reward-actions';
 if(!single){
  const cards=[...grid.children];
  const pager=document.createElement('div');
  pager.className='gacha-reward-pager';
  const prev=document.createElement('button'),next=document.createElement('button'),count=document.createElement('span');
  prev.className=next.className='secondary';
  prev.textContent='‹';next.textContent='›';
  prev.type=next.type='button';
  prev.setAttribute('aria-label','Premios anteriores');
  next.setAttribute('aria-label','Siguientes premios');
  count.setAttribute('aria-live','polite');
  let start=0;
  let capacity=0;
  const show=()=>{
   cards.forEach((card,index)=>{card.hidden=index<start||index>=start+capacity});
   pager.hidden=capacity>=cards.length;
   count.textContent=`${start+1}–${Math.min(start+capacity,cards.length)} / ${cards.length}`;
   prev.disabled=start===0;
   next.disabled=start+capacity>=cards.length;
  };
  prev.onclick=()=>{start-=capacity;show();if(prev.disabled)next.focus()};
  next.onclick=()=>{start+=capacity;show();if(next.disabled)prev.focus()};
  fitRewardPage=()=>{
   const fit=Number(getComputedStyle(grid).getPropertyValue('--reward-page-size'))||10;
   if(fit===capacity)return;
   start=Math.floor(start/fit)*fit;
   capacity=fit;
   show();
  };
  pager.append(prev,count,next);
  controls.append(pager);
  fitRewardPage();
 }
 controls.append(close);
 revealNode.append(controls);
 close.focus({preventScroll:true});
});
revealObserver.observe(revealNode,{attributes:true,childList:true});
function liveStars(el,n,local=false,announce=true){let prev=Number(el.dataset.liveCount||0);if(el.children.length!==5){el.replaceChildren();for(let j=0;j<5;j++){let a=document.createElement('span');a.className='live-star';a.textContent='★';el.append(a)}}if(prev===n&&el.dataset.liveInit)return;el.dataset.liveInit='yes';el.dataset.liveCount=n;[...el.children].forEach((a,j)=>{a.classList.toggle('earned',j<n);if(j>=prev&&j<n){a.style.setProperty('--star-delay',(j-prev)*.13+'s');retrigger(a,'star-arrive')}});if(announce&&local&&n>prev){$('starToast').innerHTML='<span>★</span><b>'+n+' / 5 ESTRELLAS</b><small>¡SUBE EL RITMO!</small>';retrigger($('starToast'),'show')}}
const newLoadingArt=[
 {id:'ladyfuyu',portrait:'83% 30%',landscape:'75% 30%'},
 {id:'pink-tide',portrait:'center',landscape:'center'},
 {id:'pink-dream',portrait:'center',landscape:'center'},
 {id:'guizz-cyberstage',portrait:'36% 33%',landscape:'center 18%'},
 {id:'neon-duel',portrait:'50% 46%',landscape:'center 43%'},
 {id:'astral-raven',portrait:'54% 28%',landscape:'center 21%'},
 {id:'keey-neon',portrait:'41% 27%',landscape:'center 16%'},
 {id:'wizz-winter-forest',portrait:'50% 30%',landscape:'center 25%'},
 {id:'studio-afterglow',portrait:'50% 50%',landscape:'center 50%'}
];
const firstLoadingArt=Math.floor(Math.random()*newLoadingArt.length);
const loadingRotation=[
 ...newLoadingArt.slice(firstLoadingArt),...newLoadingArt.slice(0,firstLoadingArt)
];
let loadingIndex=0;
function updateLoadingWall(wall){
 const portrait=innerHeight>innerWidth;
 const mobile=portrait||settings.deviceProfile==='mobile'||innerWidth<=1024||matchMedia('(pointer:coarse)').matches;
 const id=wall.dataset.wall;
 const scene=newLoadingArt.find(art=>art.id===id)||newLoadingArt[0];
 const url='assets/ui/loading/'+scene.id+(mobile?'-mobile':'')+'.webp';
 const focus=portrait?scene.portrait:mobile?scene.landscape:'center';
 const changed=wall.dataset.wallUrl!==url;
 wall.dataset.wallUrl=url;
 wall.toggleAttribute('data-loading-cover',true);
 wall.style.setProperty('--loading-focus',focus);
 if(changed||wall.style.backgroundImage==='none')wall.style.backgroundImage='url("'+url+'")';
 return url;
}
function setLoadingArt(id){
 const overlay=$(id),wall=overlay.querySelector('.loading-wall');
 const scenes=loadingRotation.filter(x=>['ladyfuyu','pink-tide','pink-dream','guizz-cyberstage','keey-neon','wizz-winter-forest'].includes(x.id));
 const scene=scenes[loadingIndex++%scenes.length];
 wall.dataset.wall=scene.id;
 const url=updateLoadingWall(wall);
 overlay.classList.add('art-loading');
 return url;
}
window.addEventListener('resize',()=>{
 for(const wall of document.querySelectorAll('.boot:not(.hidden) > .loading-wall[data-wall]'))updateLoadingWall(wall);
});
const wardrobeClips=['wardrobe-wave','wardrobe-bow','wardrobe-spin','wardrobe-dance','wardrobe-think','wardrobe-pose','wardrobe-cheer'],wardrobeLabels=['Saludo','Reverencia','Pasos de baile','Balanceo','Pensativo','Pose de sesión','Celebración'];let wardrobeIndex=0,wardrobeStart=performance.now(),lastWardrobe='',lastLobby='';
let wardrobeManualUntil=0;
function wardrobeStep(n,manual=true){wardrobeIndex=(wardrobeIndex+n+7)%7;wardrobeStart=performance.now();if(manual)wardrobeManualUntil=wardrobeStart+4700;$('motionLabel').textContent=String(wardrobeIndex+1).padStart(2,'0')+' / 07 · '+wardrobeLabels[wardrobeIndex]}
$('prevMotion').onclick=()=>wardrobeStep(-1);$('nextMotion').onclick=()=>wardrobeStep(1);
function refreshLobby(){
 const cast=$('lobbyCast');
 if(!cast.childElementCount){
  for(const c of characters){
   const button=document.createElement('button'),art=document.createElement('div'),name=document.createElement('b');
   button.type='button';button.className='lobby-artist';button.dataset.artist=c;
   art.className='lobby-thumb';art.setAttribute('aria-hidden','true');name.textContent=charNames[c];
   button.append(art,name);cast.append(button);
   button.onclick=()=>{
    if(profile.char===c)return;
    profile.char=c;store.set('profile',profile);syncProfile();refreshLobby();
   };
  }
 }
 for(const button of cast.children){
  const c=button.dataset.artist, selected=c===profile.char;
  button.classList.toggle('selected',selected);
  button.setAttribute('aria-pressed',String(selected));
  const art=button.firstElementChild,look=lookFor(c),key=JSON.stringify(look);
  if(art.dataset.look!==key){paint(art,c,'idle',true,look);art.dataset.look=key;}
 }
 const dancer=$('lobbyDancer'),look=lookFor(profile.char),key=profile.char+JSON.stringify(look);
 if(dancer.dataset.look!==key){paint(dancer,profile.char,'idle',true,look);dancer.dataset.look=key;}
 const name=$('lobbyName'),label=charNames[profile.char];
 if(name.textContent!==label)name.textContent=label;
 const equippedSet=catalog.find(item=>item.slot==='set'&&(!item.character||item.character===profile.char)&&equipped(item,profile.char));
 const custom=['cloth','eyes','hair','accessory'].some(slot=>look[slot]!=='original');
 const style=equippedSet?.name||(custom?'Estilo personalizado':'Estilo original');
 $('lobbyLook').textContent=style;
 const recent=profile.history[0];
 $('lobbyRecent').hidden=!recent;
 if(recent){
  $('lobbyRecentSong').textContent=songs[recent.song]?.variants?.[recent.route]?.title||songs[recent.song]?.chart.title||recent.result||'Partida';
  $('lobbyRecentScore').textContent=[recent.mode,Number.isFinite(recent.score)?num(recent.score)+' pts':'',
   Number.isFinite(Number(recent.acc))?recent.acc+'% de precisión':''].filter(Boolean).join(' · ');
 }
}
document.querySelector('#home .lobby-event').onclick=()=>{summonPool='shark';page('gacha');};
$('winterLobbyOpen').onclick=()=>{summonPool='winter';page('gacha');};
const versusTraining=$('rpbTraining');
versusTraining.addEventListener('toggle',()=>{
 $('rpbVersusPractice').setAttribute('aria-expanded',String(versusTraining.open));
});
$('rpbVersusPractice').onclick=()=>{
 const training=versusTraining,summary=training.querySelector('summary');
 training.open=true;
 summary.focus({preventScroll:true});
 training.scrollIntoView({block:'start',behavior:'instant'});
};
$('lobbyFriends').onclick=()=>{
 const friends=$('friendsOpen');
 (friends.disabled?$('accountOpen'):friends).click();
};
if($('rpbRehearse'))$('rpbRehearse').onclick=()=>{
 if(spinBusy||!window.RPBSummon?.rehearse)return;
 const item=bannerItem(),character=item.character||profile.char,look=previewLook(item);
 RPBSummon.rehearse(item,el=>{paint(el,character,'idle',true,look);return {character,look}},settings.effects?settings.volume/100:0);
};
function showcase(){
 if(pageId!=='gacha')return;
 const winter=summonPool==='winter',item=bannerItem(),titles={all:'Starlight Collection',classic:'Astral Galaxy',shark:'Pink Tide',winter:'Winter Resonance'};
 const descriptions={all:'Colección permanente · estilos para todo el elenco.',classic:'Órbitas astrales y atuendos de edición limitada.',shark:'WizzSv · Pijama tiburona rosa bajo las estrellas.',winter:'Noche de estrellas · cinco atuendos festivos y accesorios de escarcha.'};
 const stage=$('summonName').closest('.summon-showcase'),changed=stage.dataset.banner!==summonPool;
 $('summonName').textContent=titles[summonPool];
 stage.dataset.banner=summonPool;
 $('gacha').dataset.banner=summonPool;
 $('rpbBannerKind').textContent=winter?'COLECCIÓN NAVIDEÑA':summonPool==='all'?'COLECCIÓN PERMANENTE':'COLECCIÓN LIMITADA';
 const detail=document.querySelector('.gacha-banner');
 detail.querySelector('strong').textContent=titles[summonPool];
 detail.querySelector('small').textContent=descriptions[summonPool];
 $('summonDesc').textContent=descriptions[summonPool];
 const art=$('summonArt'),selector=$('rpbWinterCast');
 selector.hidden=!winter;
 if(winter){selector.value=item.character;selector.onchange=()=>{if(spinBusy){selector.value=bannerItem().character;return;}winterPreviewChar=characters.includes(selector.value)?selector.value:profile.char;const next=bannerItem();paint(art,next.character,'idle',true,previewLook(next));};}
 if(!art.classList.contains('motion-mounted')||changed)paint(art,item.character||profile.char,'idle',true,previewLook(item));
 if(changed){stage.classList.remove('winter-banner-enter');void stage.offsetWidth;stage.classList.add('winter-banner-enter');}
 let tabs=$('summonTabs');
 if(!tabs.children.length)for(const [key,label] of [['all','Permanente'],['classic','Astral'],['shark','Tiburona'],['winter','Navidad']]){
  const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.dataset.banner=key;b.onclick=()=>{if(spinBusy||summonPool===key)return;summonPool=key;if(key==='winter')winterPreviewChar=profile.char;renderGacha();showcase()};tabs.append(b);
 }
 for(const button of tabs.children){const active=button.dataset.banner===summonPool;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active))}
}
const gachaDetails=$('rpbGachaDetails');
for(const button of document.querySelectorAll('[data-gacha-panel]')){
 button.addEventListener('click',()=>{
  gachaDetails.dataset.panel=button.dataset.gachaPanel;
  $('rpbGachaDetailsTitle').textContent=button.textContent;
  for(const section of gachaDetails.querySelectorAll('[data-gacha-detail]')){
   section.hidden=section.dataset.gachaDetail!==button.dataset.gachaPanel;
  }
  if(gachaDetails.dataset.panel==='rewards')renderFeatured();
  gachaDetails.showModal();
  if(gachaDetails.dataset.panel==='history')renderGachaHistory();
  gachaDetails.querySelector('[data-gacha-detail]:not([hidden])').scrollTop=0;
 });
}
const originalPage=page;page=function(id){originalPage(id);if(id==='home')refreshLobby();if(id==='gacha'){showcase();window.RPBSummon?.warm();}if(id==='inventory'){wardrobeStart=performance.now();lastWardrobe=''}};
let lastMenuFrame=0,lastLobbyMotion=null,lobbyGreetingAt=-Infinity,lastAvatarControlState='';
const revealedMotion=new WeakMap();
const menuReducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function updateMotionHelp(){
 const status=$('rpbReducedMotionStatus');
 if(status)status.textContent=menuReducedMotion.matches
  ?'Tu navegador informa que el movimiento reducido está activo. El juego acorta las transiciones y reduce las animaciones.'
  :'Tu navegador permite las animaciones completas.';
}
menuReducedMotion.addEventListener?.('change',updateMotionHelp);
updateMotionHelp();
// Always animate by default; retain explicit device settings and OS reduced motion.
const avatarMotionOverride=null;
function menuActorMotion(){
 return settings.deviceProfile==='mobile'?settings.mobileMainMotion!==false:settings.pcMainMotion!==false;
}
const wardrobeControls=document.createElement('div');wardrobeControls.className='avatar-motion-controls';
const replay=document.createElement('button');replay.type='button';replay.className='secondary';replay.id='wardrobeReplay';replay.textContent='↻ Repetir pose';replay.onclick=()=>wardrobeStep(0);
const progress=document.createElement('progress');progress.id='wardrobeClipProgress';progress.max=4700;progress.value=0;progress.setAttribute('aria-label','Progreso de la pose');
wardrobeControls.append(replay,progress);$('motionLabel').parentElement.append(wardrobeControls);
function syncAvatarMotionControls(){}
$('lobbyGreeting').onclick=()=>{lobbyGreetingAt=performance.now();$('lobbyGreeting').dataset.playing='yes';lobbyBurst();};
menuReducedMotion.addEventListener?.('change',syncAvatarMotionControls);
syncAvatarMotionControls();
$('settings').addEventListener('close',syncAvatarMotionControls);
function menuMotion(now){
 requestAnimationFrame(menuMotion);
 if(state!=='menu'||document.hidden||now-lastMenuFrame<15||!$('boot').classList.contains('hidden')||document.querySelector('dialog.rpb-resonance[open],#rpbFitting[open]'))return;
 lastMenuFrame=now;
 const controlState=[settings.deviceProfile,menuActorMotion(),now<wardrobeManualUntil,now-lobbyGreetingAt<2000].join('|');
 if(controlState!==lastAvatarControlState){lastAvatarControlState=controlState;syncAvatarMotionControls();}
 const full=settings.effects&&!menuReducedMotion.matches&&document.documentElement.dataset.rpbMenuFx==='on';
 if(pageId==='home'){
  if(lastLobby!==profile.char){lastLobby=profile.char;refreshLobby();}
  const dancer=$('lobbyDancer');
  const greeting=now-lobbyGreetingAt<2000;
  const active=greeting||menuActorMotion();
  if(active)CherryMotion.update(dancer,profile.char,lookFor(profile.char),greeting?'greet':'idle-lobby',now/1000,greeting?lobbyGreetingAt:'lobby',1,{quiet:!full,gentle:menuReducedMotion.matches&&avatarMotionOverride!=='on'});
  else if(lastLobbyMotion!==false)paint(dancer,profile.char,'idle',true);
  if(!greeting&&$('lobbyGreeting').dataset.playing==='yes')delete $('lobbyGreeting').dataset.playing;
  lastLobbyMotion=active;
 }else if(pageId==='inventory'){
  if(lastWardrobe!==dressChar){lastWardrobe=dressChar;wardrobeStart=now;}
  const automatic=menuActorMotion(),manual=now<wardrobeManualUntil;
  if(automatic&&now-wardrobeStart>=4700)wardrobeStep(1,false);
  const elapsed=(now-wardrobeStart)/1000,clip=elapsed>2.8?'idle-breathe':wardrobeClips[wardrobeIndex];
  if((automatic||manual)&&Math.abs($('wardrobeClipProgress').value-(now-wardrobeStart))>80)$('wardrobeClipProgress').value=Math.min(4700,now-wardrobeStart);
  if(automatic||manual)CherryMotion.update($('wardrobeSprite'),dressChar,lookFor(dressChar),clip,now/1000,wardrobeIndex+'-'+wardrobeStart,1,{start:wardrobeStart/1000,quiet:!full,gentle:menuReducedMotion.matches&&avatarMotionOverride!=='on'});
  else if($('wardrobeSprite').classList.contains('motion-mounted'))paint($('wardrobeSprite'),dressChar,'idle',true);
 }else if(pageId==='shop'){
  const item=lookup(shopFocusId),art=$('shopPreview');
  if(item&&menuActorMotion())CherryMotion.update(art,item.character||profile.char,trialLook(item,item.character||profile.char),'idle-lobby',now/1000,item.id,1,{quiet:!full});
  else if(item&&art.classList.contains('motion-mounted'))paint(art,item.character||profile.char,'idle',true,trialLook(item,item.character||profile.char));
 }else if(pageId==='gacha'){
  if(!revealNode.classList.contains('hidden')){
   const card=revealNode.querySelector('.gacha-item[data-spotlight=true]:not([hidden])')||revealNode.querySelector('.gacha-item:not([hidden])');
   const reward=card?.querySelector('.gacha-art');
   if(reward&&settings.effects&&!menuReducedMotion.matches){
    const item=lookup(reward.dataset.item),char=item.character||profile.char;
    const clip=card.matches('.rare,.epic')?'reward-rare':'reward-elite';
    if(!revealedMotion.has(reward))revealedMotion.set(reward,now/1000);
    const start=revealedMotion.get(reward),active=now/1000-start<RPBChoreography.duration(clip);
    CherryMotion.update(reward,char,previewLook(item),active?clip:'idle-breathe',now/1000,item.id,1,active?{start}:{});
   }
   return;
  }
  const item=bannerItem(),art=$('summonArt'),char=item.character||profile.char,look=previewLook(item);
  const previewOpen=gachaDetails.open&&gachaDetails.dataset.panel==='rewards';
  if(previewOpen&&featuredSelection&&!menuReducedMotion.matches){
   const preview=featureLooks.get(featuredSelection);
   CherryMotion.update(preview.art,preview.char,preview.look,'idle-lobby',now/1000,preview.item.id);
  }else if(!gachaDetails.open&&menuActorMotion()&&!spinBusy)CherryMotion.update(art,char,look,'idle-excited',now/1000,summonPool,1,{quiet:!full});
  else if(!gachaDetails.open&&art.classList.contains('motion-mounted'))paint(art,char,'idle',true,look);
 }
}
requestAnimationFrame(menuMotion);
document.querySelector('#home .lobby-song b').textContent=Object.keys(songs).length+' canciones';document.querySelector('#play .sectionhead .pill').textContent=Object.keys(songs).length+' canciones';pickSong(songId);
syncProfile();updateDiff();applySettings();renderShop();renderInventory();renderGacha();refreshLobby();showcase();
const guestProfile=()=>{let data=store.get('profile',null);return data||guestBackup};let guestBackup=JSON.parse(JSON.stringify(profile));
function newProfile(name){return {name,char:'ruby',matches:0,wins:0,best:{},history:[],chartVersion:5,coins:150,tickets:0,owned:[],looks:{},gachaHistory:[]}}
function useProfile(data){profile={...newProfile('Player'),...data};RPBArtists.migrate(profile);for(let key of ['owned','history','gachaHistory'])if(!Array.isArray(profile[key]))profile[key]=[];for(let key of ['looks','best'])if(!profile[key]||typeof profile[key]!=='object')profile[key]={};migrateCosmetics(profile);dressChar=profile.char;lastLobby='';syncProfile();renderHistory();renderShop();renderInventory();renderGacha();refreshLobby();showcase();}
function chartHash(c){let str=CBTeam33.revision+'|'+JSON.stringify(c),h=2166136261;for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);return (h>>>0).toString(16)}
// Local-only renderer bridge. Authentication and scoring stay in the parent arena.
function demoFrameAllowed(){try{
 if(!window.RPB_DEV_MODE||window.parent===window||new URLSearchParams(location.search).get('rpb-gameplay-frame')!=='1'||window.parent.location.origin!==location.origin)return false;
 const parent=window.parent.location,q=new URLSearchParams(parent.search);
 if(location.protocol==='http:'&&['localhost','127.0.0.1'].includes(location.hostname)&&q.get('rpb-emulator')==='1')return ['matchmaking-lab.html','spark-lab.html'].some(p=>parent.pathname.endsWith('/dev/alpha035/'+p));
 return location.protocol==='https:'&&parent.pathname.endsWith('/dev/alpha035/spark-lab.html')&&((q.get('rpb-staging')==='1'&&window.parent.RPB_SPARK_ENVIRONMENT==='staging')||(location.origin==='https://rpmods.github.io'&&parent.pathname==='/RPmodsBeat/dev/alpha035/spark-lab.html'&&q.get('rpb-online')==='1'&&window.parent.RPB_SPARK_ENVIRONMENT==='production'));
 }catch{return false;}}
function demoPeer(side,slot,snapshot=demoMatch?.hooks.snapshot()){const m=demoMatch;if(!m)return null;const team=side?(m.room.team==='cherry'?'nova':'cherry'):m.room.team;return snapshot?.teamPerformance?.[team]?.[slot]||null;}
function demoTeamScore(side){const m=demoMatch;if(!m)return null;const team=side?(m.room.team==='cherry'?'nova':'cherry'):m.room.team;return m.hooks.snapshot()?.teamScores?.[team]||null;}
function demoTotals(){return [0,1].map(side=>demoTeamScore(side)?.total||0)}
function updateDemoPeers(t){const m=demoMatch;if(!m||t-m.lastPeer<.2&&t>=m.lastPeer)return;m.lastPeer=t;
 const snapshot=m.hooks.snapshot();
 const update=(stats,peer,n)=>{if(!peer)return;const e=peer.lastAction,key=e?e.at+'|'+e.note:null;if(key&&key!==stats.demoAction){stats.demoAction=key;const age=(m.hooks.now()-e.at)/1000;if(age>=-.1&&age<.95){stats.pose={action:e.grade==='miss'?'miss':e.direction,start:t-Math.max(0,age),duration:.95,after:e.grade==='perfect'?'perfect':null};}}stats.judged=peer.judged;stats.demoHits=peer.hits;stats.value=peer.points*Math.max(1,n)/13000;};
 if(teamSize===1)update(b,demoPeer(1,0,snapshot),notes.length);else for(const card of teamBots)if(card.stats!==p)update(card.stats,demoPeer(card.side,card.idx,snapshot),card.notes.length);
}
function demoInput(n,edge){const m=demoMatch;if(!m||m.hooks.localFirst||m.confirmed.has(n.id))return;const request=()=>{if(demoMatch!==m)return false;return Promise.resolve(m.hooks.submit({note:n.id,direction:n.d,edge})).then(receipt=>{if(demoMatch!==m)return false;if(receipt?.grade){m.confirmed.add(n.id);$('rpbDemoReceipt').textContent='Servidor: '+({perfect:'Perfect',great:'Great',good:'Good',miss:'Miss'}[receipt.grade]||'Confirmado');}else if(!receipt)$('rpbDemoReceipt').textContent='Entrada no confirmada';return !!receipt;}).catch(()=>false);};
 if(edge==='press'){if(m.requests.has(n.id))return;m.requests.set(n.id,request());}
 else {const pending=m.requests.get(n.id);if(pending)pending.then(ok=>{if(ok)request();});}
}
async function finishSpark(){
 const current=demoMatch;if(!current||state!=='playing')return;
 // Finalize local judgements before the existing batched ledger sends its final receipt.
 advance(chart.duration+2,chart.duration);clearSkillInput();held.clear();laneHolds.clear();activeHold=null;
 state='waiting-results';cancelAnimationFrame(raf);music.pause();video.pause();music.playbackRate=1;
 window.RPBPixiNotes?.reset();clearRPBEvents();window.RPBPerf?.reset();
 $('outroBanner').classList.add('visible');$('phaseLabel').textContent='SINCRONIZANDO RESULTADOS';
 showSongLoad();$('songProgressLoad').value=100;$('songLoadStatus').textContent='Sincronizando resultados de los equipos…';
 let result;try{result=await current.hooks.results();}catch{result=null;}
 if(demoMatch!==current||state!=='waiting-results')return;
 if(!result||!Array.isArray(result.traces)||!result.scores){stop();return;}
 const names=current.room.team==='cherry'?['CHERRY','NOVA']:['NOVA','CHERRY'];
 const members=[],decode={p:'perfect',g:'great',o:'good',m:'miss'};
 const plan=teamSize>=3?CBTeam33.plan(arenaNotes(),teamSize,chart.teamSections?.[diff]||[],current.room.id):null;
 for(let side=0;side<2;side++)for(let idx=0;idx<teamSize;idx++){
  const absolute=(names[side]==='NOVA'?teamSize:0)+idx,peer=current.room.roster?.[absolute],mine=side===0&&idx===localSlot();
  const original=teamBots.find(x=>x.side===side&&x.idx===idx);
  const route=CBTeam33.assignedRoute(arenaNotes(),teamSize,idx,chart.teamSections?.[diff]||[],current.room.id);
  const m=member(mine?profile.char:characters.includes(peer?.char)?peer.char:original?.char||other(),mine?profile.name:peer?.name||original?.name||('Jugador '+(idx+1)),side,idx);
  m.notes=route;if(!mine&&m.char===peer?.char)m.look=RPBArtists.equippedLook(m.char,peer.look);const trace=result.traces[absolute]||'';
  for(let i=0;i<route.length;i++){const g=decode[trace[i]];if(!g)continue;const n=route[i];m.stats.events.push({t:n.t,teamIndex:n.teamIndex,g});m.stats.counts[g]++;m.stats.judged++;m.stats.value+=weights[g];m.stats.combo=g==='miss'?0:m.stats.combo+1;m.stats.maxCombo=Math.max(m.stats.maxCombo,m.stats.combo);}
  members.push(m);
 }
 const totals=names.map(n=>result.scores[n.toLowerCase()]?.total||0),own=members.find(m=>m.side===0&&m.idx===localSlot()),partial=result.confirmed!==result.total;
 // This embedded match uses a transient profile; never grant local currency or write account progress here.
 p=own.stats;const win=totals[0]>totals[1],tie=totals[0]===totals[1];
 state='results';$('encoreSong').textContent=chart.title;$('resultMode').textContent=teamSize+'V'+teamSize+' · VERSUS ONLINE';
 $('resultTitle').textContent=partial?'Resultado provisional':tie?'¡Empate!':win?'¡Victoria!':'Derrota';
 $('resultScore').textContent=num(totals[0]);$('resultBot').textContent=num(totals[1]);
 setAnimatedStars($('resultStars'),thresholds.filter(x=>totals[0]>=x).length);
 $('resultDetail').textContent=accuracy(p)+'% precisión personal · '+p.maxCombo+' combo máximo · '+p.judged+'/'+own.notes.length+' notas registradas';
 $('rewardText').textContent=partial?'Confirmaciones recibidas: '+result.confirmed+'/'+result.total+'. Pueden faltar registros.':'Resultados sincronizados · '+result.confirmed+'/'+result.total+' jugadores.';
 renderResultMetrics();$('againBtn').textContent='Volver a Versus';$('resultHome').textContent='Salir de resultados';
 $('hud').classList.remove('visible');$('resultOverlay').classList.remove('hidden');$('resultOverlay').classList.toggle('team-mode',teamSize>1);
 retrigger($('resultOverlay'),'result-enter');
 $('winnerStage').dataset.outcome=partial||result.ranking?'pending':tie?'tie':win?'win':'loss';
 if(result.ranking){
  const ranking=result.ranking,active=ranking.filter(player=>!player.exited),leaders=active.filter(player=>player.points===active[0]?.points);
  const localWon=leaders.some(player=>player.slot===result.ownSlot);
  $('resultMode').textContent='TODOS CONTRA TODOS';
  $('resultTitle').textContent=partial?'Resultado provisional':localWon?(leaders.length>1?'Empate en el primer puesto':'Victoria'):active.length?'Clasificación final':'Sin jugadores activos';
  $('resultScore').previousElementSibling.textContent='TU PUNTUACIÓN';
  $('resultBot').previousElementSibling.textContent='MEJOR RIVAL';
  const board=$('teamReview'),heading=document.createElement('h2'),list=document.createElement('ol');
  heading.textContent='Clasificación individual';list.className='ffa-review-grid';
  list.style.setProperty('--count',ranking.length);
  for(const player of ranking){
   const card=document.createElement('li');card.className='ffa-result-card';
   const label=document.createElement('b'),points=document.createElement('strong');
   label.textContent=player.name+(player.slot===result.ownSlot?' (tú)':'');
   points.textContent=player.exited?'Abandonó':num(player.points);
   card.append(label,points);list.append(card);
  }
  $('reviewStage').classList.add('hidden');$('teamWinner').classList.add('hidden');
  $('winnerStage').classList.remove('hidden','team-result');
  board.replaceChildren(heading,list);board.classList.remove('hidden');
 }else startTeamReview({members,totals,names,plan,partial});
 dismissSongLoad();
}
function abortDemo(){if(!demoMatch)return;demoMatch=null;music.playbackRate=1;delete $('game').dataset.demo;run++;loadAbort?.abort();cancelAnimationFrame(raf);music.pause();video.pause();clearSkillInput();held.clear();laneHolds.clear();activeHold=null;window.RPBPixiNotes?.reset();clearRPBEvents();endReview();state='menu';$('songLoad').classList.add('hidden');$('game').classList.add('hidden');$('game').classList.remove('is-paused');$('skillPanel').hidden=false;$('restartBtn').hidden=false;$('shell').classList.remove('hidden');}
async function demoPrepare(room,hooks,device){
 if(!demoFrameAllowed()||state!=='menu'||demoMatch||!room||!['loading','scheduled'].includes(room.status)||!['cherry','nova'].includes(room.team)||!Number.isInteger(room.size)||room.size<1||room.size>5||!Number.isInteger(room.slot)||room.slot<0||room.slot>=room.size||!hooks||['now','submit','snapshot','exit'].some(k=>typeof hooks[k]!=='function'))return false;
 const c=room.config;if(!c||!versusIds.includes(c.song)||c.revision!==CBTeam33.revision||chartHash(songs[c.song].chart)!==c.hash&&!(c.difficulty==='hard'&&songs[c.song].expertHash===c.hash)||songs[c.song].chart.duration!==c.duration||!['easy','normal','hard'].includes(c.difficulty)||c.size!==room.size)return false;
 if(hooks.localFirst&&typeof hooks.record!=='function')return false;
 if(room.identity?.name){const identity=room.identity;useProfile({...newProfile(String(identity.name).slice(0,24)),char:characters.includes(identity.char)?identity.char:'ruby',looks:identity.looks||{}});}
 const current={room,hooks,confirmed:new Set(room.ownReceipts||[]),requests:new Map(),lastPeer:-1};demoMatch=current;
 CBLobby.stop(true);$('boot').classList.add('hidden');$('shell').classList.add('hidden');$('shell').inert=false;for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser'])if($(id))$(id).hidden=true;
 settings.deviceProfile=detectedDevice();settings.videoQuality=settings.videoQualityByDevice[settings.deviceProfile];applySettings();
 mode='versus';teamSize=room.size;diff=c.difficulty;pickSong(c.song);$('skillPanel').hidden=true;$('restartBtn').hidden=true;$('rpbDemoReceipt').textContent=hooks.localFirst?'Partida sincronizada':'Esperando confirmaciones';
 const ok=await prepareSong();if(demoMatch!==current||ok!==true){if(demoMatch===current)abortDemo();return false;}return true;
}
async function demoStart(room){
 const m=demoMatch;if(!demoFrameAllowed()||!m||state!=='menu'||room?.id!==m.room.id||room.status!=='scheduled'||!Number.isFinite(room.startAt)||m.hooks.now()>=room.startAt+room.config.duration*1000)return false;
 m.room=room;for(const i of room.ownReceipts||[])m.confirmed.add(i);
 if(m.hooks.now()<room.startAt){
  // The explicit launch gesture authorizes the already-prepared media before countdown.
  try{music.volume=0;const muted=music.muted;music.muted=true;try{await music.play();}finally{music.pause();music.muted=muted;}music.currentTime=0;}catch{return false;}
  if(demoMatch!==m)return false;
  showSongLoad();$('songCancel').classList.add('hidden');
  $('songLoadStatus').textContent='Inicio sincronizado…';
 }
 // Use the existing seven-second synchronization window for the title.
 await start();
 if(demoMatch===m){$('game').focus({preventScroll:true});$('skillPanel').hidden=true;$('restartBtn').hidden=true;document.querySelector('.bot-dancer b').textContent=room.config.free?'Mejor rival':room.roster?.[room.team==='cherry'?room.size:0]?.name||'Rival P1';}
 return demoMatch===m;
}
window.CBGame={menuHandoff:()=>menuHandoff(),tutorialHandoff,resumeLobby:()=>{if(state!=='menu')return false;settings.deviceProfile=['pc','mobile'].includes(settings.deviceProfile)?settings.deviceProfile:detectedDevice();store.set('settings',settings);applySettings();for(const id of ['alphaNotice','rpbStudioIntro','deviceChooser']){$(id).hidden=true;$(id).inert=false;}$('boot').classList.add('hidden');$('shell').inert=false;page('home');CBLobby.play();return true;},startCpuMatch:config=>{if(!config||!versusIds.includes(config.song)||!['easy','normal','hard'].includes(config.difficulty)||!Number.isInteger(config.size)||config.size<1||config.size>5||state!=='menu'||CBOnline.room||CBOnline.busy)return false;page('versus');prepareLocalQueue(false,config);return true;},demoPrepare,demoStart,demoAbort:abortDemo,refreshDevGacha:()=>{if(pageId==='gacha'&&!spinBusy){renderGacha();showcase()}},devProgressClaim:action=>{if(!window.RPB_DEV_MODE||CBOnline.active||!CBGame.canSwitch()||!window.RPBProgress)return false;try{if(!RPBProgress.claim(profile,action,Date.now()))return false;store.set('profile',profile);syncProfile();return true}catch(e){console.warn('RPB local reward',e);return false}},onlineRoomChanged:data=>{if(!onlineMatch||state==='results')return;if(!data){returnToMenu('versus');$('onlineStatus').textContent='La sala se cerró.';return;}checkOnlineDeparture();},newProfile,useProfile,restoreGuest:()=>useProfile(guestProfile()),importGuest:data=>{if(window.RPBAccountProfile?.signed)throw Error('Cierra sesión antes de importar progreso de invitado.');if(window.CBOnline?.active||!window.CBGame.canSwitch())throw Error('Solo se permite importar como invitado, fuera de una partida.');useProfile(data);store.set('profile',profile);},profile:()=>JSON.parse(JSON.stringify(profile)),roomClosed:()=>{onlinePreparing=false;loadAbort?.abort();if(!$('songLoad').classList.contains('return-loading'))dismissSongLoad();$('songCancel').classList.add('hidden')},canSwitch:()=>state==='menu'&&!spinBusy&&!onlinePreparing,songs:(includeSolo=false)=>Object.entries(songs).filter(([id])=>includeSolo||!soloTrack(id)).map(([id,x])=>({id,title:x.title||x.chart.title})),makeConfig:(song,diff,size,botLevel)=>({song,diff,size,botLevel,hash:chartHash(songs[song].chart),duration:songs[song].chart.duration,version:'0310'}),quickConfig:()=>{const pref=$('quickDiff').value||'any',song=CB31.pick(versusIds),d=CB31.chooseDifficulty(pref);return {...CBGame.makeConfig(song,d,teamSize===1?2:teamSize,'standard'),quickPreference:pref,quickDuel:teamSize===1}},quickCatalogKey:()=>CB31.hash([...versusIds].sort().map(id=>id+':'+chartHash(songs[id].chart)).join('|')).toString(16),botName:(i,side,seed)=>CB31.roster(seed)[(side?5:0)+i],quickLocal:()=>prepareLocalQueue(true),roomConfig:()=>({song:songId,diff:$('vsDiff').value,size:teamSize,botLevel:$('botVersus').value,hash:chartHash(songs[songId].chart),duration:chart.duration,version:'0310'}),checkRoom:m=>versusIds.includes(m.song)&&m.version==='0310'&&chartHash(songs[m.song].chart)===m.hash&&['easy','normal','hard'].includes(m.diff)&&['rookie','standard','expert'].includes(m.botLevel)&&Number.isInteger(m.size)&&m.size>=1&&m.size<=5,onlinePrepare:m=>{if(!CBGame.checkRoom(m))return;mode='versus';teamSize=m.size;botLevel=m.botLevel;diff=m.diff;pickSong(m.song);onlinePreparing=true;prepareSong()},onlineStart:m=>{onlineMatch=m;onlinePreparing=false;finishWaiting=false;mode='versus';teamSize=m.meta.size;diff=m.meta.diff;botLevel=m.meta.botLevel;pickSong(m.meta.song);showSongLoad();$('songReady').classList.add('hidden');const bar=$('songProgressLoad');bar.value=Math.max(bar.value,85);bar.classList.remove('finalizing');$('songCancel').classList.add('hidden');$('songLoadStatus').textContent='Sincronizando partida…';bar.value=100;start()}};
window.CBGame.tutorialPreferences=function(next){if(next===undefined)return {volume:Number(settings.volume),lobbyVolume:Number(settings.lobbyVolume),offset:Number(settings.offset),effects:settings.effects,deviceProfile:settings.deviceProfile,video:settings.video,controlMode:settings.controlMode,bindings:{...settings.bindings}};if(state!=='menu'||!next||!window.RPBTutorial?.active)return false;for(const k of ['volume','lobbyVolume'])if(Number.isFinite(next[k]))settings[k]=clamp(next[k],0,100);const b=next.bindings,d=['left','up','down','right'];if(['classic','advanced','custom'].includes(next.controlMode)&&b&&d.every(k=>typeof b[k]==='string'&&/^(Arrow(Left|Right|Up|Down)|[a-z0-9])$/.test(b[k]))&&new Set(d.map(k=>b[k])).size===4){settings.controlMode=next.controlMode;settings.bindings=Object.fromEntries(d.map(k=>[k,b[k]]));}store.set('settings',settings);applySettings();return true;};
})();
