/* Read-only match summary. Holds can be judged after taps with a later chart time. */
(function(root){
 'use strict';
 const bins=48;
 function timeline(members,weights,end){
  const graph=Array.from({length:2},()=>Array.from({length:bins},()=>({sum:0,n:0})));
  const players=new Map();
  for(const member of members){
   const hits=member.stats.events.slice().sort((a,b)=>a.t-b.t);
   for(const hit of hits){
    const k=Math.max(0,Math.min(bins-1,Math.floor(hit.t/end*bins)));
    const cell=graph[member.side][k];
    cell.sum+=weights[hit.g];cell.n++;
   }
   let first=0,count=0,value=0,combo=0,max=0,rolling=0;
   const counts={perfect:0,great:0,good:0,miss:0};
   // The recap clock advances monotonically. Each hit enters and leaves the window once.
   players.set(member,(time,span=9)=>{
    while(count<hits.length&&hits[count].t<=time){
     const {g}=hits[count++];
     counts[g]++;value+=weights[g];rolling+=weights[g];
     combo=g==='miss'?0:combo+1;max=Math.max(max,combo);
    }
    while(first<count&&hits[first].t<=time-span)rolling-=weights[hits[first++].g];
    return {count,value,max,counts,recent:count-first,quality:count===first?0:rolling/(count-first),last:hits[count-1]?.g};
   });
  }
  return {graph,bins,players,end};
 }
 function progress(solo,team,short){
  return short?2500:solo?3600:team?4600:4000;
 }
 // Eight equal intervals of song time. A rest cannot win over a played section.
 function highlight(events,weights,end){
  if(!Number.isFinite(end)||end<=0)return null;
  const spans=Array.from({length:8},(_,i)=>({from:end*i/8,to:end*(i+1)/8,n:0,sum:0}));
  for(const hit of events){
   if(!Number.isFinite(hit.t)||!Number.isFinite(weights[hit.g]))continue;
   const span=spans[Math.max(0,Math.min(7,Math.floor(hit.t/end*8)))];
   span.n++;span.sum+=weights[hit.g];
  }
  const best=spans.filter(s=>s.n).sort((a,b)=>b.sum/b.n-a.sum/a.n||b.n-a.n)[0];
  return best?{from:best.from,to:best.to,accuracy:Math.round(100*best.sum/best.n),count:best.n}:null;
 }
 function traces(cells){
  const runs=[];
  let line=null;
  cells.forEach(({sum,n},i)=>{
   if(!n){line=null;return}
   const x=(i+.5)*960/cells.length,y=106-96*Math.max(0,Math.min(1,sum/n));
   if(!line){line=[];runs.push(line)}
   line.push([x,Math.round(y*10)/10]);
  });
  return runs.map(points=>{
   const [[first,y]]=points,last=points.at(-1)[0];
   const half=480/cells.length;
   let d='M'+(first-half)+' '+y;
   for(const [x,v] of points)d+=' L'+x+' '+v;
   d+=' H'+(last+half);
   return {stroke:d,fill:d+' V116 H'+(first-half)+' Z'};
  });
 }
 const doc=root.document;
 const node=(tag,cls,text)=>{
  const el=doc.createElement(tag);el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
 };
 function plot(host,replay,solo,names,best){
  if(!doc)return ()=>{};
  const svg=(tag,attrs)=>{
   const child=doc.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [key,value] of Object.entries(attrs))child.setAttribute(key,value);
   return child;
  };
  const labels=node('div','recital-key'),scope=node('div','recital-wave');
  const lines=svg('svg',{viewBox:'0 0 960 116',preserveAspectRatio:'none',role:'img','aria-label':'Precisión por tramo. Los espacios sin línea corresponden a descansos.'});
  labels.append(node('strong','','Precisión por tramo'));
  if(best){
   const duration=replay.end;
   lines.append(svg('rect',{x:best.from/duration*960,y:0,width:120,height:116,fill:'#ffda812b'}));
   labels.append(node('span','recital-best','Mejor tramo'));
  }
  const defs=svg('defs',{});lines.append(defs);
  for(let i=0;i<(solo?1:2);i++){
   const color=i?'#ff95bd':'#69f7e0',id='recital-fill-'+i;
   labels.append(node('span',i?'recital-rival':'recital-local',solo?'Tu ruta':names[i]));
   const gradient=svg('linearGradient',{id,x1:'0%',x2:'0%',y1:'0%',y2:'100%'});
   for(const [offset,opacity] of [[0,.44],[1,.02]])gradient.append(svg('stop',{offset,'stop-color':color,'stop-opacity':opacity}));
   defs.append(gradient);
   const runs=traces(replay.graph[i]);
   lines.append(svg('path',{d:runs.map(r=>r.fill).join(' '),fill:'url(#'+id+')'}));
   lines.append(svg('path',{d:runs.map(r=>r.stroke).join(' '),fill:'none',stroke:color,'stroke-width':i?2:3,'stroke-linejoin':'round','vector-effect':'non-scaling-stroke',...(i?{'stroke-dasharray':'7 4'}:{})}));
  }
  scope.append(lines,node('i','recital-playhead'));
  host.replaceChildren(labels,scope);
  if(root.matchMedia('(prefers-reduced-motion: reduce)').matches||doc.getElementById('game').dataset.rpbMotion==='false'){
   scope.style.setProperty('--scan','100%');
   return ()=>{};
  }
  return fraction=>scope.style.setProperty('--scan',Math.max(0,Math.min(1,fraction))*100+'%');
 }
 function bufferedStart(video){
  if(!video||!video.buffered||video.error||video.readyState<2||!video.videoWidth||!Number.isFinite(video.duration))return null;
  // Avoid a black outro or an unbuffered seek, especially on mobile.
  for(let i=video.buffered.length-1;i>=0;i--){
   const end=Math.min(video.buffered.end(i),video.duration-1.5);
   const start=Math.max(video.buffered.start(i)+.1,end-14);
   if(end-start>=3)return {start,end};
  }
  return null;
 }
 let stopVideo=null;
 function clear(){
  if(stopVideo)stopVideo();
  if(!doc)return;
  const game=doc.getElementById('game');
  const detail=doc.getElementById('resultDetail'),analysis=doc.getElementById('rpbResultAnalysis');
  if(detail.parentNode===analysis)analysis.before(detail);
  delete game.dataset.recital;
  delete game.dataset.recitalPhase;
 }
 function playBackdrop(game,video){
  const range=bufferedStart(video);
  if(!range||!video.getAttribute('src'))return;
  const original={muted:video.muted,rate:video.playbackRate,loop:video.loop};
  const stop=()=>{
   if(stopVideo!==stop)return;
   stopVideo=null;
   delete game.dataset.recitalFilm;
   video.removeEventListener('playing',show);
   video.removeEventListener('timeupdate',rewind);
   video.removeEventListener('error',stop);
   video.removeEventListener('waiting',stop);
   video.removeEventListener('ended',stop);
   video.pause();
   video.muted=original.muted;video.playbackRate=original.rate;video.loop=original.loop;
  };
  function show(){
   if(stopVideo!==stop)return;
   game.dataset.recitalFilm='on';
   // Seeking the first frame may itself fire waiting. Only stop for a stall
   // after playback has started; the static venue is visible until then.
   video.addEventListener('waiting',stop);
  }
  function rewind(){
   if(video.currentTime<range.end||video.seeking)return;
   try{video.currentTime=range.start}catch{stop()}
  }
  stopVideo=stop;
  try{
   video.muted=true;video.loop=false;video.playbackRate=.75;
   video.currentTime=range.start;
   video.addEventListener('playing',show);
   video.addEventListener('timeupdate',rewind);
   video.addEventListener('error',stop);
   video.addEventListener('ended',stop);
   video.play().catch(stop);
  }catch{stop()}
 }
 function mount({kind,video,film,events,weights,end,combo,format}){
  if(!doc)return;
  clear();
  const game=doc.getElementById('game'),overlay=doc.getElementById('resultOverlay');
  game.dataset.recital=kind;game.dataset.recitalPhase='review';
  overlay.querySelector('.resultmodal').scrollTop=0;
  const analysis=doc.getElementById('rpbResultAnalysis');
  if(!analysis.hidden&&kind!=='event'){
   analysis.open=false;
   analysis.append(doc.getElementById('resultDetail'));
  }
  const best=highlight(events,weights,end);
  const stats=doc.getElementById('recitalStats');
  stats.replaceChildren();
  const add=(title,number,sub)=>{
   const cell=node('div','recital-stat');
   cell.append(node('small','',title),node('b','',number),node('span','',sub));
   stats.append(cell);
  };
  const judged=events.filter(e=>Number.isFinite(weights[e.g]));
  const sum=judged.reduce((n,e)=>n+weights[e.g],0);
  add('Precisión',judged.length?(sum/judged.length*100).toFixed(1).replace('.',',')+' %':'—','Personal');
  add('Mejor combo',String(combo),'Notas seguidas');
  if(best)add('Mejor tramo',best.accuracy+' %',format(best.from)+' – '+format(best.to));
  else add('Mejor tramo','—','Sin notas');
  if(film&&game.dataset.rpbMotion!=='false'&&!root.matchMedia('(prefers-reduced-motion: reduce)').matches){
   playBackdrop(game,video);
  }
  return best;
 }
 function reveal(){
  if(!doc)return;
  const game=doc.getElementById('game'),modal=game.querySelector('#resultOverlay .resultmodal');
  game.dataset.recitalPhase='score';
  modal.scrollTop=0;
  doc.getElementById('resultTitle').focus({preventScroll:true});
 }
 const api={timeline,progress,highlight,traces,plot,bufferedStart,mount,clear,reveal};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RPBFinale=api;
})(typeof window==='object'?window:globalThis);
