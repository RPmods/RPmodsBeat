/* Concierto estelar. All positions follow the pull clock, including after a dropped frame. */
(function(root){
 'use strict';
 const tau=2*Math.PI, {sin,cos}=Math;
 const palettes={
  rare:['#75eeff','#728bff','#ffe2aa'],
  epic:['#d8aaff','#9559ff','#86faff'],
  legendary:['#ffe08a','#ff893e','#fff8c2'],
  exotic:['#ff9edb','#ea4ca9','#82fff4']
 };
 const clamp=n=>Math.max(0,Math.min(n,1));
 const step=n=>{const u=clamp(n);return u*u*(3-2*u)};
 const ease=n=>1-(1-clamp(n))**3;
 const mix=(a,b,k)=>a+(b-a)*k;

 function star(c,x,y,r){
  c.beginPath();
  c.moveTo(x-r,y);c.lineTo(x-r*.16,y-r*.19);c.lineTo(x,y-r*1.45);
  c.lineTo(x+r*.16,y-r*.19);c.lineTo(x+r,y);c.lineTo(x+r*.16,y+r*.19);
  c.lineTo(x,y+r*1.45);c.lineTo(x-r*.16,y+r*.19);
  c.closePath();c.fill();
 }
 function ring(c,r,color,width,from=0,to=tau){
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.arc(0,0,r,from,to);c.stroke();
 }
 function halo(c,r,color){
  const glow=c.createRadialGradient(0,0,0,0,0,r);
  glow.addColorStop(0,'#fff');glow.addColorStop(.31,color+'ea');glow.addColorStop(1,color+'00');
  c.fillStyle=glow;c.fillRect(-r,-r,r*2,r*2);
 }

 // Project the moving beat divisions and the five lanes onto the bay.
 function runway(c,w,h,travel,pulse,colors,lite){
  const m=Math.min(w,h),width=Math.min(w*.54,h*.95);
  c.save();c.translate(w*.5,h*.61);
  const vanishing=1-travel*.6;
  const z=n=>n*n*(.7+.3*n);
  const bend=k=>m*.13*sin(k*4+travel*2)*k*(1-k)*vanishing;
  for(let i=0;i<22;i++){
   const n=(i+travel*15)%22/22,a=z(n),b=z(n+.045);
   const y=a*h*.4,end=b*h*.4,near=b*width,far=a*width;
   c.fillStyle=i%4?'#15245edb':colors[0]+'ad';
   c.beginPath();c.moveTo(bend(a)-far,y);c.lineTo(bend(a)+far,y);
   c.lineTo(bend(b)+near,end);c.lineTo(bend(b)-near,end);c.closePath();c.fill();
   if(i%3===1){
    const x=bend(a)+far*((i*7%5)-2)*.4;
    c.fillStyle=i%2?colors[2]:'#fff';
    c.fillRect(x-.155*far,y,.31*far,Math.max(1,a*h*.018));
   }
   for(let side=-1;side<=1;side+=2){
    const x=bend(a)+side*far*1.04;
    const len=m*a*(.055+.15*(.5+.5*sin(i*1.7+travel*32))+.12*pulse);
    c.fillStyle=i%2?colors[0]:colors[2];
    c.fillRect(x,y-len,1+a*m*.009,len);
    if(!lite){c.fillStyle=colors[0]+'44';c.fillRect(x,y,a*m*.009,len*.46)}
   }
  }
  for(let i=-5;i<=5;i+=2){
   const edge=Math.abs(i)===5;
   c.beginPath();
   for(let j=0;j<=24;j++){
    const a=j/24;
    c.lineTo(bend(a)+a*width*i/5,a*h*.4);
   }
   if(edge){c.strokeStyle=colors[1];c.lineWidth=8;c.stroke()}
   c.strokeStyle=edge?'#fff7d2':'#a9ffffba';c.lineWidth=edge?2.7:1.3;c.stroke();
  }
  c.restore();
 }

 // A reflective LP viewed edge-on at first. Gradients and grooves rotate with the label.
 function vinyl(c,r,t,tilt,pulse,colors,lite){
  const [rim,ink,gold]=colors;
  c.save();c.rotate(-.18*tilt);c.scale(1,1-.79*tilt);
  ring(c,r+2,ink,r*.106);
  ring(c,r*1.04,'#ffe197',r*.014);
  const gradient=c.createLinearGradient(-.7*r,-r,.95*r,.78*r);
  ['#080f36',ink,'#2a2461','#080e34','#26306f','#111038',rim,'#151956'].forEach((v,i)=>gradient.addColorStop(i/7,v));
  c.fillStyle=gradient;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  ring(c,r,'#fffce0',r*.014);
  for(let i=0;i<(lite?6:15);i++)ring(c,r*(.42+i*(lite ? .093 : .038)),i%3?'#ccccff4d':'#a3dcff88',.8);
  c.rotate(t*.88);
  for(let i=0;i<2;i++){
   c.rotate(Math.PI);
   ring(c,r*.69,'#e4ffff28',r*.59,-.41,-.08);
   ring(c,r*.69,'#fffde840',r*.59,-.02,.05);
   ring(c,r*.87,gold,r*.012,.34,1.24);
   ring(c,r*1.19,rim,r*.01,0,1.44);
   ring(c,r*1.22,'#fffbee',1,.22,1.87);
   c.fillStyle='#fffde2';star(c,r*1.19,0,r*.062);
  }
  const n=lite?48:96;
  c.beginPath();
  for(let i=0;i<n;i++){
   const a=i*tau/n,v=1.12+.05*sin(i*2.1+t*7)+pulse*.09*(1+sin(a*6+t*5));
   c.moveTo(cos(a)*r*1.066,sin(a)*r*1.066);c.lineTo(cos(a)*r*v,sin(a)*r*v);
  }
  c.strokeStyle=rim;c.lineWidth=r*(lite ? .028 : .016);c.stroke();
  c.fillStyle=ink;c.beginPath();c.arc(0,0,r*.385,0,tau);c.fill();
  ring(c,r*.39,'#fff8bd',r*.014);
  c.rotate(-t*.61);
  halo(c,r*.5,ink);c.fillStyle=gold;star(c,0,0,r*.24);c.fillStyle='white';star(c,0,0,r*.16);
  c.restore();
 }

 // Pitched trails converge on the final beat. They pass behind the open case.
 function cadence(c,w,h,p,colors,lite){
  const m=Math.min(w,h), [rim,,gold]=colors;
  const u=clamp((p-.58)/.42);
  c.save();
  for(let k=0;k<(lite?2:4);k++){
   const flip=k%2?-1:1,shift=k>1?1:-1;
   for(let i=0;i<3;i++){
    const v=ease(u),r=1-v;
    const x=flip*w*.62*r,y=shift*m*.42*r;
    const bend=m*(.35+v*.29+i*.025)*shift;
    c.beginPath();c.moveTo(flip*w*.62,shift*m*.42);
    c.bezierCurveTo(flip*w*.26,bend*1.4,flip*w*.2*r,-bend,x,y);
    c.lineWidth=i===1?2:1;c.strokeStyle=flip>0?rim:gold;
    c.globalAlpha=sin(u*Math.PI)*(i===1 ? .88 : .4);c.stroke();
    if(i===1){c.fillStyle='#fffdeb';star(c,x,y,m*.034)}
   }
  }
  c.restore();
 }

 // Timed from the current prize, never the most valuable item in the batch.
 // The character is a separate layer above the vinyl and its light trails.
 function signature(c,r,age,tier,colors,lite){
  const [rim,ink,accent]=colors;
  const beat=ease(age/.65),drift=age*.34;
  c.save();
  if(tier==='epic'){
   // Two elliptical comet paths cross on the downbeat.
   for(const side of [-1,1]){
    c.save();c.rotate(side*.46);
    const a=beat*3.7+drift+(side<0?Math.PI:0),rx=r*1.46,ry=r*.62;
    for(let i=lite?2:5;i>=0;i--){
     const start=a-i*.26;
     c.beginPath();c.ellipse(0,0,rx,ry,0,start-.28,start);
     c.globalAlpha=.93-i*.15;c.strokeStyle=side>0?rim:accent;
     c.lineWidth=r*.006*(6-i);c.stroke();
    }
    c.fillStyle='#fff';star(c,rx*cos(a),ry*sin(a),r*.067);
    c.restore();
   }
  }else if(tier==='legendary'){
   // An amber fan opens from the twelve o'clock mark like an octave of keys.
   const count=lite?8:16;
   c.rotate(-Math.PI/2);
   for(let i=-count;i<=count;i++){
    const spread=i/count;
    c.save();c.rotate(spread*2.22*beat);
    const length=r*(.13+.17*(1-Math.abs(spread))+.07*cos(3*age+i*2));
    c.globalAlpha=beat*(i%2?.54:.91);
    c.fillStyle=i%2?ink:rim;c.fillRect(r*1.13,-r*.025,length,r*.05);
    if(i%4===0){
     c.fillStyle=accent;
     star(c,r*1.19+length,0,r*(i===0?.08:.041));
    }
    c.restore();
   }
  }else if(tier==='exotic'){
   // A pair of iridescent ribbons unfurls into a moving stellar crown.
   const steps=lite?28:64;
   for(const side of [-1,1]){
    const color=side===1?accent:rim;
    for(let i=0;i<steps;i+=steps/4){
     const a=i/steps*tau+side*drift;
     const d=r*(1+.31*beat+.11*sin(5*a+side*age*2));
     c.fillStyle=color;star(c,cos(a)*d,sin(a)*d,r*(.05+.024*cos(age*3+i)));
    }
    c.beginPath();
    for(let i=0;i<=steps;i++){
     const u=i/steps,a=u*tau+side*drift;
     const d=r*(1+.31*beat+.11*sin(5*a+side*age*2));
     c.lineTo(cos(a)*d,sin(a)*d);
    }
    c.closePath();c.strokeStyle=color;c.lineWidth=r*.012;c.stroke();
    c.strokeStyle=color+'38';c.lineWidth=r*.057;c.stroke();
   }
  }
  c.restore();
 }

 function draw(c,w,h,elapsed,plan,prize,age,tier,lite,winter,sinceDeal=age){
  const t=elapsed/1000,m=Math.min(w,h),portrait=w<h;
  const progress=clamp(elapsed/plan.release),after=clamp((elapsed-plan.release)/(plan.reveal-plan.release));
  const beat=progress*4.0;
  const pulse=prize ? .3+.22*cos(age*5) : progress<1 ? (1-beat%1)**3 : (1-after)**2;
  const colors=palettes[prize?tier:progress<.68?'rare':plan.rarity]||palettes.rare;
  const move=prize ? ease(sinceDeal/(tier==="rare" ? .21 : .4)) : 0;
  const lift=step(progress/.7);
  const x=w*mix(.5,portrait ? .5 : .29,move)+(!prize?sin(progress*tau)*m*.073*(1-lift):0);
  const y=h*mix(.605-.145*lift,portrait ? .315 : .47,move);
  const radius=m*mix(.055+.20*lift+.035*progress+.031*after,portrait ? .317 : .296,move)*(1+pulse*.044);
  c.clearRect(0,0,w,h);
  if(!prize&&after<1){
   c.globalAlpha=1-step(after);runway(c,w,h,progress+after*.14,pulse,colors,lite);c.globalAlpha=1;
  }
  c.save();c.translate(x,y);
  halo(c,radius*1.62,colors[1]);
  vinyl(c,radius,t+progress*3,1-lift,pulse,colors,lite);
  if(prize&&tier!=='rare')signature(c,radius,age,tier,colors,lite);
  const blast=prize?age/.74:after*1.2;
  const high=colors===palettes.legendary||colors===palettes.exotic;
  if(!prize&&high&&progress>.58&&progress<1){
   cadence(c,w,h,progress,colors,lite);
  }
  if(blast>0&&blast<1){
   const size=m*(.11+ease(blast)*.57);
   c.globalAlpha=(1-blast)**2;
   ring(c,size,colors[2],m*.017);ring(c,size*.95,'white',2);
   c.beginPath();
   for(let i=0;i<(lite?18:42);i++){
    const a=i*2.39996,r=size*(1.2+i%5*.27);
    c.moveTo(size*cos(a)*.45,size*sin(a)*.45);c.lineTo(r*cos(a),r*sin(a));
   }
   c.lineWidth=high?3:1.5;c.strokeStyle=colors[0];c.stroke();
   if(!prize)halo(c,size,colors[2]);
  }
  c.globalAlpha=1;
  c.restore();
  // Trailing comets become floating stars and foil on each reveal.
  const sparks=lite?20:prize&&age>2?32:high?54:42;
  for(let i=0;i<sparks;i++){
   const k=(i*.618+t*(prize ? .092 : progress*.41+.16))%1;
   const a=i*2.39996+t*(prize ? .11 : .27);
   const d=(prize ? .225+.34*k : .05+.62*k*k);
   const sx=x+cos(a)*w*d,sy=y+sin(a)*h*d;
   c.globalAlpha=sin(k*Math.PI)*.97;
   c.fillStyle=i%4===0?'white':colors[i%3];
   if(!prize&&progress<1){
    c.strokeStyle=c.fillStyle;c.lineWidth=1.5;c.beginPath();c.moveTo(sx,sy);
    c.lineTo(sx+(x-sx)*k*.14,sy+(y-sy)*k*.14);c.stroke();
   }
   if(prize&&high&&i%3===1){
    c.save();c.translate(sx,(t*71+i*173)%h);c.rotate(i+t*2);
    c.fillRect(-3,-5,6*sin(i+t*4),10);c.restore();
   }else star(c,sx,sy,1+k*m*(i%4 ? .006 : .012));
  }
  if(winter){
   c.fillStyle='white';c.globalAlpha=.72;
   for(let i=0;i<(lite?16:40);i++){
    const y=(t*(21+i%4*12)+97*i)%h;
    c.beginPath();c.arc(w*((i*.631)%1)+12*sin(y/64+i),y,1+i%3,0,tau);c.fill();
   }
  }
  c.globalAlpha=1;
 }
 root.RPBHarbor={draw};
})(typeof globalThis!=='undefined'?globalThis:this);
