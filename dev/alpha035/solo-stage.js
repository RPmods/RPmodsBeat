/* One catalogue, one player. The original song, route and difficulty buttons still own playback. */
(()=>{
'use strict';
const $=id=>document.getElementById(id), play=$('play'), list=$('soloTracks'), picker=$('difficulty');
const rows=[...list.querySelectorAll('button[data-song]')];
if(!rows.length||!window.CBGame||!picker)return;
const levels=new Map(window.CHERRY_LEVELS.concat(window.RPBSoloSingles||[]).map(level=>[level.id,level]));
const selected=()=>rows.find(b=>b.classList.contains('selected'))||rows[0];
const make=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
const fmt=n=>Number(n).toLocaleString('es-PE');
const controls=play.querySelector('.rpb-library-tools');
const order=make('select','solo-order','');
order.id='soloOrder';order.setAttribute('aria-label','Ordenar canciones');
for(const [value,label] of [['original','Orden original'],['title','Título A–Z'],['speed','Mayor BPM'],['duration','Más cortas'],['recent','Recientes']])order.add(new Option(label,value));
const random=make('button','secondary solo-random','Aleatoria');
random.type='button';random.id='soloRandom';
controls.insertBefore(order,$('rpbSongFilter').nextSibling);
controls.querySelector('.rpb-library-actions').append(random);
const choices=make('div','solo-choices','');
choices.setAttribute('role','group');choices.setAttribute('aria-label','Elige una dificultad o ruta');
const records=make('section','solo-records','');
records.setAttribute('aria-label','Mis marcas de Solo');
play.querySelector('.track').append(records);
const accent=['#5de9d6','#ff92b9','#fbb967','#baa3ff','#9aedb3','#64cafa','#fd96df','#ff9a83','#8ff0f6','#ff769d'];
for(const [idx,row] of rows.entries()){
 const c=levels.get(row.dataset.song)?.chart;
 row.style.setProperty('--album',accent[idx%accent.length]);
 row.querySelector('span').prepend(make('small','solo-artist',c?.artist||'RPmods Beat'));
 const bpm=Math.round(c?.bpm||0);
 row.append(make('span','solo-tempo',c&&row.dataset.song!=='synth-wars'?bpm+' BPM':'EVENTO'));
 row.dataset.number=String(idx+1).padStart(2,'0');
}
function sort(){
 const metric=id=>levels.get(id)?.chart||{};
 const history=CBGame.profile().history||[];
 const recent=id=>{const i=history.findIndex(h=>h.song===id);return i<0?Infinity:i};
 const compare=(a,b)=>{
  const x=a.dataset.song,y=b.dataset.song;
  switch(order.value){
   case 'title':return String(metric(x).title).localeCompare(metric(y).title,'es');
   case 'speed':return metric(y).bpm-metric(x).bpm;
   case 'duration':return metric(x).duration-metric(y).duration;
   case 'recent':return recent(x)-recent(y);
   default:return 0;
  }
 };
 for(const b of [...rows].sort(compare))list.append(b);
 refresh(true);
}
const showRow=b=>{
 if(b.hidden||!play.classList.contains('active'))return;
 const r=b.getBoundingClientRect(),parent=list.getBoundingClientRect(),end=choices.getBoundingClientRect().bottom;
 if(r.top<parent.top+3||end>parent.bottom-3)list.scrollTop+=r.top-parent.top-6;
};
function refresh(reveal=false){
 const row=selected(),id=row.dataset.song,event=id==='synth-wars';
 const opts=[...picker.querySelectorAll(event?'[data-solo-route]':'[data-diff]')].filter(b=>!b.hidden);
 const key=b=>b.dataset.diff||b.dataset.soloRoute;
 const current=opts.find(b=>b.classList.contains('selected'))||opts[0];
 if(!current)return;
 const p=CBGame.profile();
 const history=(p.history||[]).filter(h=>h.song===id&&h.mode==='Solo'&&Number.isFinite(h.score));
 const runs=b=>history.filter(h=>event?h.route===key(b):h.diff===key(b)).sort((a,b)=>b.score-a.score||b.acc-a.acc);
 play.style.setProperty('--album',row.style.getPropertyValue('--album'));
 play.dataset.route=key(current);
 play.dataset.track=id;
 const activeKey=choices.contains(document.activeElement)?document.activeElement.dataset.level:null;
 if(row.nextElementSibling!==choices)row.after(choices);
 choices.hidden=row.hidden;
 choices.replaceChildren(...opts.map(b=>{
  const btn=make('button','solo-choice',''),best=runs(b)[0];
  btn.type='button';btn.dataset.level=key(b);
  btn.setAttribute('aria-current',String(b===current));
  btn.append(make('strong','',b.textContent),make('span','',best?fmt(best.score)+' pts':event?'Experto':'Sin marca'));
  btn.onclick=()=>b.click();
  return btn;
 }));
 if(activeKey)choices.querySelector('[data-level="'+activeKey+'"]')?.focus({preventScroll:true});
 const head=make('header','',''),top=runs(current).slice(0,3);
 head.append(make('strong','','Mis marcas'),make('small','',current.textContent+' · Historial reciente'));
 records.replaceChildren(head);
 if(!top.length)records.append(make('p','','Completa esta ruta en Solo para registrar tu primera marca.'));
 top.forEach((h,i)=>{
  const bar=make('div','solo-score','');
  bar.style.setProperty('--precision',Math.min(100,Math.max(0,h.acc||0))+'%');
  bar.append(make('b','','0'+(i+1)),make('span','',h.assisted?'Con asistencia':'Solo'),make('span','',h.acc+' %'),make('strong','',fmt(h.score)+' pts'));
  records.append(bar);
 });
 if(reveal)requestAnimationFrame(()=>showRow(row));
}
order.onchange=sort;
function visibility(){
 const hidden=selected().hidden;
 if(choices.hidden!==hidden)choices.hidden=hidden;
 random.disabled=rows.every(b=>b.hidden);
}
new MutationObserver(visibility).observe(list,{subtree:true,attributes:true,attributeFilter:['hidden']});
random.onclick=()=>{
 const all=rows.filter(b=>!b.hidden),other=all.filter(b=>b!==selected()),pool=other.length?other:all;
 pool[Math.floor(Math.random()*pool.length)]?.click();
};
list.addEventListener('click',e=>{if(e.target.closest('[data-song]'))refresh(true)});
list.addEventListener('keydown',e=>{
 if(!['ArrowDown','ArrowUp'].includes(e.key))return;
 const visible=[...list.querySelectorAll('button[data-song]:not([hidden])')];
 const i=visible.indexOf(e.target);if(i<0)return;
 e.preventDefault();const next=visible[(i+(e.key==='ArrowDown'?1:-1)+visible.length)%visible.length];
 next.focus({preventScroll:true});next.click();
});
picker.addEventListener('click',()=>refresh(true));
new MutationObserver(()=>{if(play.classList.contains('active'))sort()}).observe(play,{attributes:true,attributeFilter:['class']});
document.addEventListener('rpb-account-state',()=>{if(play.classList.contains('active'))refresh()});
play.classList.add('solo-stage');
play.querySelector('.music-browser').id='soloBrowser';
refresh();visibility();
})();
