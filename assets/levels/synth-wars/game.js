'use strict';
const $=id=>document.getElementById(id), canvas=$('stage'), c=canvas.getContext('2d'),audio=$('music'),clip=$('clip');
const tones=['#ff85b0','#aeb8ff','#61f5eb','#ffaf71'],sides=['David','Gary'],pal=['#ff987c','#8ef4ff'];
// Read only gameplay preferences from the host. The standalone build uses defaults.
let prefs={};
try{if(parent!==window)prefs=parent.CBGame?.tutorialPreferences?.()||{}}catch{}
const calibration=(Number(prefs.offset)||0)/1000;
const clock=()=>audio.currentTime-calibration;
const bindings=['left','up','down','right'].map(d=>String(prefs.bindings?.[d]||'').toLowerCase());
const reduce=prefs.effects===false?{matches:true}:matchMedia('(prefers-reduced-motion: reduce)');
const clamp=v=>Math.min(1,Math.max(0,v)),smooth=v=>clamp(v)**2*(3-2*clamp(v));
let side=1,mode='menu',notes=[],cursor,score,combo,best,hits,perfect,feedback,stamp,laneFX,loop,W,H,w,left,line,rate,scale,accent,token=0;
const holds=new Map(),down=new Map();
let points=0,bonus=-10;
audio.volume=clamp((prefs.volume??53)/100);clip.volume=clamp(audio.volume*1.85);
$('film').checked=prefs.video!==false;
if(bindings.every(Boolean))document.querySelector('aside').textContent=bindings.map(k=>k.toUpperCase().replace('ARROWLEFT','←').replace('ARROWRIGHT','→').replace('ARROWUP','↑').replace('ARROWDOWN','↓')).join('  ·  ')+'    /    Esc para pausar';
function choose(n){
 side=n;accent=pal[n];document.body.style.setProperty('--hot',accent);
 Array.from($('players').children).forEach((el,i)=>el.setAttribute('aria-pressed',n===i));
 $('part').textContent=(n?'Melodía y sintetizador':'Bajos y percusión')+'  ·  '+routes[sides[n]].length+' notas';
}
Array.from($('players').children).forEach((el,i)=>el.onclick=()=>choose(i));choose(1);
function resize(){
 W=innerWidth;H=innerHeight;scale=Math.min(devicePixelRatio,1.5,1920/W);
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);c.setTransform(scale,0,0,scale,0,0);
 w=Math.min(W*.222,H*.137,W<H?(W-82)/4:Math.max(W*.083,60));left=W/2-2*w;line=H-w*.72-12;rate=(line-(Math.min(H*.135,98)+(left>106?0:28)))/1.04;
}
addEventListener('resize',resize);resize();
function state(next){
 mode=next;document.body.classList.toggle('playing',next==='play');cancelAnimationFrame(loop);
 for(const [id,show] of Object.entries({menu:next==='menu',clip:next==='intro',skip:next==='intro',pause:next==='play',panel:['paused','end','retry'].includes(next)}))$(id).hidden=!show;
 if(next==='menu'||next==='intro')c.clearRect(0,0,W,H);
}
function panel(kind){
 state(kind);
 $('meta').textContent=sides[side]+'  ·  Experto';
 $('title').textContent=kind==='end'?'Fin del duelo':kind==='retry'?'Listo para tocar':'Pausa';
 $('report').textContent=score+' puntos · '+hits+'/'+notes.length+' aciertos · '+perfect+' perfectos · Racha máxima de '+best;
 if(kind==='retry'&&audio.error){
  $('report').textContent='No se pudo cargar la música. Revisa la conexión y vuelve a intentarlo.';
  $('again').textContent='Reintentar';return;
 }
 $('again').textContent=kind==='end'?'Volver a jugar':'Continuar';
}
function resume(){
 const run=++token;state('play');audio.play().catch(()=>{if(token===run)panel('retry')});draw();
}
audio.addEventListener('error',()=>{
 if(mode==='play'||mode==='retry')panel('retry');
});
function start(){
 token++;clip.pause();audio.pause();audio.currentTime=0;
 notes=routes[sides[side]].map(([ms,n,d])=>({ms,n,d,done:false}));
 points=score=combo=best=cursor=hits=perfect=0;laneFX=[null,null,null,null];feedback='';stamp=bonus=-10;
 holds.clear();down.clear();resize();resume();
}
function pause(){
 if(mode!=='play')return;
 token++;audio.pause();down.clear();
 for(const a of holds.values())a.recover=clock()+.32;
 panel('paused');
}
$('play').onclick=()=>{
 if(!$('film').checked)return start();
 clip.currentTime=0;state('intro');watchCut();const run=++token;
 clip.play().catch(()=>{if(mode==='intro'&&run===token)start()});
};
function watchCut(){
 if(mode!=='intro')return;
 $('skip').hidden=clip.currentTime>=39.80;
 requestAnimationFrame(watchCut);
}
clip.onended=$('skip').onclick=()=>{if(mode==='intro')start()};
clip.onclick=()=>clip.paused?clip.play():clip.pause();
$('pause').onclick=pause;
$('again').onclick=()=>{if(audio.error){audio.load();start()}else if(mode==='end')start();else resume()};
$('back').onclick=()=>{token++;audio.pause();$('film').checked=false;state('menu')};
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();if(mode==='intro')clip.pause()}});
window.addEventListener('blur',pause);
audio.onended=()=>{if(mode==='play'){expire(audio.duration);panel('end')}};
function result(n,t,rank){
 stamp=t;laneFX[n]=[t,rank];feedback=['FALLO','BIEN','PERFECTO'][rank];
 if(rank===0){combo=0;return}
 best=Math.max(best,++combo);hits++;if(rank===2)perfect++;
 points+=rank===2?1000:650;score=Math.round(points*1000/notes.length);
 if(combo%10===0)bonus=t;
}
function expire(t){
 while(cursor<notes.length){
  const a=notes[cursor];
  if(!a.done&&a.ms>=1000*t-107)break;
  if(!a.done)result(a.n,Math.min(t,a.ms/1000+.107),0);
  cursor++;
 }
 for(const [n,a] of holds){
  if(t>=a.end||a.recover&&t>a.recover){
   result(n,t,t>=a.end?a.rank:0);holds.delete(n);
  }
 }
}
function hit(n,key){
 if(mode!=='play'||audio.paused||down.has(key))return;
 const t=clock();expire(t);
 down.set(key,n);
 if(holds.has(n)){const held=holds.get(n);if(held.recover){held.recover=0;held.key=key}return}
 let found,delta=108;
 for(let i=cursor;i<notes.length&&notes[i].ms<=1000*t+107;i++){
  const a=notes[i],error=Math.abs(t*1000-a.ms);
  if(!a.done&&a.n===n&&error<delta){found=a;delta=error}
 }
 if(!found){
  if(notes[cursor]&&Math.abs(notes[cursor].ms-1000*t)<91){notes[cursor].done=true;result(n,t,0);expire(t)}
  return;
 }
 found.done=true;const rank=delta<=48?2:1;
 if(found.d){
  holds.set(n,{start:found.ms/1000,end:(found.ms+found.d)/1000,rank,key,recover:0});laneFX[n]=[t,rank];feedback='MANTÉN';stamp=t;
 }else result(n,t,rank);
 expire(t);
}
function release(key){
 const n=down.get(key);down.delete(key);const a=holds.get(n);
 if(mode!=='play'||!a||key!==a.key)return;
 const t=clock();result(n,t,t+.085>=a.end?a.rank:0);holds.delete(n);
}
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.key==='Escape'){if(mode==='play')pause();else if(mode==='paused')resume();else if(mode==='intro')start();return}
 const custom=bindings.indexOf(e.key.toLowerCase());
 const lane=custom>=0?custom:['arrowleft','arrowup','arrowdown','arrowright','a','w','s','d'].indexOf(e.key.toLowerCase());
 if(lane>=0&&mode==='play'){e.preventDefault();hit(lane%4,e.code)}
});
addEventListener('keyup',e=>release(e.code));
addEventListener('pointerdown',e=>{
 if(mode==='play'&&e.target.tagName!=='BUTTON'&&e.clientY>H*.18){
 const n=Math.floor((e.clientX-left)/w);if(n>=0&&n<4)hit(n,e.pointerId)}
});
for(const ev of ['pointerup','pointercancel'])addEventListener(ev,e=>release(e.pointerId));
function box(x,y,width,height,r,color,stroke){
 c.beginPath();r=Math.min(width/2,height/2,r);c.moveTo(x+r,y);c.arcTo(x+width,y,x+width,y+height,r);c.arcTo(x+width,y+height,x,y+height,r);c.arcTo(x,y+height,x,y,r);c.arcTo(x,y,x+width,y,r);c.closePath();c.fillStyle=color;c.fill();
 if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}
}
function txt(text,x,y,size,color='white',font='Space'){
 c.fillStyle=color;c.font=size+'px '+font;c.textBaseline='middle';c.textAlign='center';c.fillText(text,x,y);
}
function tile(n,y,base,t){
 let x=left+(n+.5)*w;const fx=laneFX[n],flash=base&&fx&&(holds.has(n)||t-fx[0]<.145),miss=flash&&!fx[1];
 const col=miss?'#ff5067':tones[n];
 c.save();c.translate(x,y);c.scale(w/100,w/100);
 box(-43,-40,86,80,13,flash?col:base?'#1b1a38':'#0c102d',base&&!flash?col+'ad':col);
 if(!base){box(-40,-37,80,74,11,col+'47');box(-26,-40,52,3,2,col)}
 c.rotate([Math.PI*1.5,0,Math.PI,Math.PI*.5][n]);
 c.lineWidth=8;c.strokeStyle=flash?'#130d2c':base?col:'white';c.lineCap='round';c.lineJoin='round';c.beginPath();
 if(miss){c.moveTo(-18,-18);c.lineTo(18,18);c.moveTo(-18,18);c.lineTo(18,-18)}
 else{c.moveTo(-19,-3);c.lineTo(0,-22);c.lineTo(19,-3);c.moveTo(0,-22);c.lineTo(0,22)}
 c.stroke();c.restore();
}
function aura(x,y,r,col,amount){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.globalAlpha=clamp(amount);c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1;
}
function veil(t){
 const opening=t<4.38,elapsed=opening?t/4.38:(t-196.24)/7.1;
 if(t>=4.38&&t<=196.24)return;
 const a=clamp(elapsed);
 if(reduce.matches){c.globalAlpha=opening?1-a:a;c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalAlpha=1;return}
 let f=c.createRadialGradient(W*.5,H*.46,0,W*.5,H*.46,Math.hypot(W/2,H*.54));
 for(let i=0;i<=16;i++){
  const r=i/16,p=opening?1-smooth(a*1.68-r*.64):smooth(a*1.56-(1-r)*.56);
  f.addColorStop(r,'rgba(0,0,0,'+p+')');
 }
 c.fillStyle=f;c.fillRect(0,0,W,H);
 const k=Math.sin(Math.PI*a);
 aura(W/2,H*.46,W*.24,'#8760ff',.32*k);
 aura(W/2,H*.46,W*.024,'#9af8ff',k);
}
function light(t,idx){
 const [bass,mel,hi]=energy[Math.floor(t*25)]||[0,0,0],portrait=W/H<=1.2,ph=portrait?W*9/16:H;
 const x=spans[idx],prev=spans[idx-1]||x,next=spans[idx+1]||x;
 const am=smooth((t-x[0]+.35)/.7),bm=smooth((x[1]-t+.35)/.7);
 for(let s=0;s<2;s++){
  const active=a=>((a[2]||3)>>s)&1;
  const v=active(x)+(active(prev)-active(x))*(1-am)+(active(next)-active(x))*(1-bm);
  c.save();if(s){c.translate(W,0);c.scale(-1,1)}
  const shade=c.createLinearGradient(W*.28,0,W*.42,0);shade.addColorStop(0,'#030421');shade.addColorStop(1,'#03042100');
  c.globalAlpha=(1-v)*.48;c.fillStyle=shade;c.fillRect(0,0,W*.42,ph);c.globalAlpha=1;
  const sustaining=side===s&&holds.size>0;
  const fx=sustaining?.7:side===s&&feedback!=='FALLO'?clamp(1-(t-stamp)*4):0;
  const power=reduce.matches?.12:v*(.12+(s?mel:bass)*.0028+.19*fx+.19*clamp(1-(t-bonus)*2));
  c.globalCompositeOperation='screen';
  aura(.16*W,.31*ph,.155*W,pal[s],power*.83);
  aura(.21*W,.72*ph,.17*W,pal[s],power);
  if(!reduce.matches){
   const ex=s?.195:.145,ey=s?.287:.323;
   aura(ex*W,ey*ph,.038*W,'#ffce45',power+.12*v);
   aura((ex+.031)*W,(ey+(s?-.018:.014))*ph,.038*W,'#ffce45',power+.12*v);
   aura(W*(.17+.095*Math.sin(2.65*t+s)),ph*.72,W*.055,pal[s],power*1.3);
   // Short staggered trails from the two instruments. No allocations per spark.
   const beats=(t-.328)*115/60;
   if(v>.01){
    c.lineCap='round';
    for(let i=0;i<33;i++){
     const e=beats*.25+i*.21736,p=e-Math.floor(e),r=(i*77%107)/107;
     const h=.17+.3*r,dx=.18*Math.sin(1.7*i+Math.floor(e)*.6);
     const x=W*(.261+dx*p+.014*Math.sin(p*5+i)),y=ph*(.73-h*p+.065*p*p);
     c.globalAlpha=v*Math.sin(p*Math.PI)*(.36+.33*power+.27*fx);
     c.strokeStyle=pal[s];c.lineWidth=1.3+r;
     c.beginPath();c.moveTo(x,y);c.lineTo(x-W*dx*.033,y+ph*(h-.13*p)*.033);c.stroke();
     if(i%5===0){
      c.lineWidth=1.15;c.strokeStyle='#fff';c.beginPath();c.moveTo(x-3,y);c.lineTo(x+3,y);
      c.moveTo(x,y-4);c.lineTo(x,y+4);c.stroke();
     }
    }
   }
   for(let i=0;i<62;i++){
    const p=(t*(.085+i%5*.025)+(i*.6127)+.3*s)%1,px=W*(.23+.079*Math.sin(11*i+p*3)),y=ph*(.87-p*.87);
    c.fillStyle=pal[s];c.globalAlpha=Math.sin(Math.PI*p)*(.31+.006*hi)*(.13+.87*v);
    c.beginPath();c.arc(px,y,(.6+i%4*.39)*(1+power),0,7);c.fill()
   }
  }
  c.restore();
 }
 veil(t);
}
function tail(n,y,end,active=false){
 const x=left+(n+.5)*w,dy=y-end;
 if(dy<2)return;
 const col=tones[n];
 box(x-w*.20,end,w*.40,dy,6,active?col+'bc':col+'66',col);
 box(x-w*.042,end,w*.084,dy,2,active?'#ffffff':col);
 box(x-w*.27,end-3,w*.54,7,3,'#fff',col);
 if(active){
  // Follow the sustained voice. The small flecks travel down to the receptor.
  if(!reduce.matches){
   const phase=(audio.currentTime*2.8)%1;
   for(let y1=y-phase*w;y1>end;y1-=w)box(x-w*.13,y1,w*.26,2,1,'#ffffffb5')
  }
  box(x-w*.33,y-w*.43,w*.66,4,2,'#fff');
 }
}
function board(t,alpha,idx){
 c.save();c.globalAlpha=alpha;
 const top=Math.min(H*.135,98),gap=left>106?0:28;
 box(left-3,6,4*w+6,H-12,14,'#06071ad9',accent+'99');
 for(let n=0;n<4;n++){
  const x=left+n*w;c.fillStyle=tones[n]+'0c';c.fillRect(x+1,top,w-2,H-top-17);tile(n,line,true,t)
 }
 c.save();c.beginPath();c.rect(left,top+gap,w*4,H-top-7-gap);c.clip();
 for(const [n,a] of holds)tail(n,line,line-rate*(a.end-t),true);
 for(let i=cursor;i<notes.length;i++){
  const {ms,n,d,done}=notes[i],y=line-rate*(ms/1000-t);
  if(y<top-w*.5)break;
  if(done)continue;
  if(d)tail(n,y,y-rate*d/1000);
  tile(n,y,false,t);
  if(notes[i-1]?.ms===ms||notes[i+1]?.ms===ms)box(left+(n+.32)*w,y-w*.35,w*.36,3,1,'#fff5af');
 }
 c.restore();
 box(left+4,11,4*w-8,top-13,8,'#0f1028');
 txt(sides[side].toUpperCase(),left+w*.56,top*.46,Math.min(w*.31,top*.32),accent,'Poster');
 txt(String(score).padStart(7,'0'),W/2,top*.46,Math.min(w*.38,top*.39),'white','Poster');
 txt('× '+combo,left+w*3.4,top*.46,Math.min(w*.31,top*.32),'#ffdba3','Poster');
 box(left+9,top-12,w*4-18,4,2,'#292742');box(left+9,top-12,(w*4-18)*t/203.709,4,2,accent);
 if(t>=196.24&&t<198.80&&holds.size){
  const f=clamp((t-196.24)/2.56);
  const cy=top+Math.min(w*.69,56);
  box(left+.35*w,cy-23,w*3.3,46,10,'#080d29f5',accent);
  txt(holds.size===2?'MANTÉN AMBAS':'MANTÉN',W/2,cy-5,Math.min(23,w*.28),'#fff','Poster');
  box(left+.56*w,cy+11,w*2.88,4,2,'#42385f');
  box(left+.56*w,cy+11,w*2.88*f,4,2,accent);
 }else if(t-stamp<.30){
 const x=left>106?left-65:W/2,y=left>106?line-60:top+14;
 c.strokeStyle='#08081c';c.lineWidth=4;c.font='21px Poster';c.strokeText(feedback,x,y);
 txt(feedback,x,y,21,feedback==='FALLO'?'#ff785f':'#fff6ca','Poster')
 }
 c.restore();
}
// All note times are contacts in MP3 seconds. Only the view looks ahead.
const approach=1.22;
function visibility(t,idx,player){
 const [a,b,bits]=spans[idx],mask=1<<player;
 const next=spans[idx+1]?.[2]||0;
 if(bits&mask){
  const enter=idx===0?smooth((t-3.01)/.49):1;
  const exit=idx===0?smooth((b-t)/.18):idx===spans.length-1?smooth((199.45-t)/.46):(next&mask)?1:smooth((b+.19-t)/.20);
  return [enter*exit,'',0]
 }
 const after=bits&&(spans[idx-1]?.[2]&mask)?smooth((a+.19-t)/.20):0;
 const incoming=next&mask?smooth((t-b+approach)/.18):0;
 const caption=bits&&b-t>approach?'SOLO DE '+sides[1-player].toUpperCase():'';
 return [Math.max(after,incoming),caption,b-t];
}
function draw(){
 if(mode!=='play')return;
 const t=clock();expire(t);c.clearRect(0,0,W,H);
 const idx=Math.max(0,spans.findIndex(s=>t<s[1])),[a,b,bits]=spans[idx],on=bits&(1<<side);
 light(Math.max(0,t),idx);
 const [alpha,caption,remain]=visibility(t,idx,side);
 if(alpha>0)board(t,alpha,idx);
 if(caption){
  const fade=smooth((t-a-.19)/.25)*smooth((b-t-approach)/.23);
  c.globalAlpha=fade;
  const cy=H*.48,size=Math.min(W*.057,H*.075);
  txt(caption,W*.5,cy,size,pal[1-side],'Poster');
  txt('Entras en '+Math.ceil(remain)+' s',W*.5,cy+size*.95,Math.min(20,W*.045));
  c.globalAlpha=1;
 }
 $('pause').style.opacity=t<.48||t>=202.8?'0':'.78';
 if(t>=199.45&&t<202.92){
  c.globalAlpha=smooth((t-199.45)/.78)*smooth((202.92-t)/1.02);
  txt('SYNTH WARS',W/2,H*.49,Math.min(W*.07,H*.104),'#fff','Poster');c.globalAlpha=1;
 }
 loop=requestAnimationFrame(draw);
}
