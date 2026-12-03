/* RPmods Beat — continuous, shared-vertex avatar surface.
   One complete costume texture in Canvas and WebGL; no destructive limb cutouts.
   The historical mesh sampler remains available for compatibility diagnostics. */
'use strict';
window.CherryMotion=(()=>{
 const PI=Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},rad=x=>x*PI/180;
 const data=window.CBRigData, choreography=window.RPBChoreography;
 const imgs=new Map(),textures=new Map(),instances=new WeakMap();
 const aimStates=new WeakMap();
 function lobbyAim(el){
  const stage=el.closest('.lobby-stage');
  if(!stage)return null;
  if(aimStates.has(stage))return aimStates.get(stage);
  const aim={x:0,y:0,lastX:0,lastY:0};
  stage.addEventListener('pointermove',event=>{
   if(event.pointerType!=='mouse')return;
   const rect=stage.getBoundingClientRect();
   aim.x=clamp((event.clientX-rect.left)/rect.width*2-1,-1,1);
   aim.y=clamp((event.clientY-rect.top)/rect.height*2-1,-1,1);
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{aim.x=aim.y=0});
  aimStates.set(stage,aim);
  return aim;
 }
 const onMobile=()=>document.documentElement.dataset.device==='mobile';
 const heroSelector='#lobbyDancer,#summonArt,#wardrobeSprite,.cin-art,.winner-team-art,.gacha-art.hero';
 const hdFor=el=>!onMobile();
 const faceImage=(c,face)=>image(`assets/rig/${c}/face-${face}.${face==='blink'?'webp':'png'}?v=avatar4`);
 const canvas=(n=480)=>{let c=document.createElement('canvas');c.width=c.height=n;return c};
 const costumePaints=new WeakMap();
 const costumeObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
  for(const {target} of entries){
   if(target.isConnected)costumePaints.get(target)?.();
   else costumeObserver.unobserve(target);
  }
 }):null;
 const image=url=>{if(!imgs.has(url)){let im=new Image();imgs.set(url,new Promise(resolve=>{im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;if(im.complete)resolve(im.naturalWidth?im:null)}));if(imgs.size>64)imgs.delete(imgs.keys().next().value)}return imgs.get(url)};
 const variants={hair:['plum','ocean','emerald','peach','silver','rose'],eyes:['aqua','amber','violet','emerald','rose'],cloth:['mint','violet','gold','rose','blue','crimson','galaxy','legend-nebula','legend-rose','epic-ocean','epic-dream','zomby-starmap','zomby-void','zomby-astral','zomby-night','zomby-nexus']};
 const materials={
  'hair-glacier-indigo':['hair-ocean','hue-rotate(21deg) saturate(1.3) brightness(1.08)'],
  'hair-copper-ember':['hair-peach','hue-rotate(345deg) saturate(1.36) brightness(1.10)'],
  'hair-orchid-glass':['hair-plum','hue-rotate(30deg) saturate(1.28) brightness(1.22)'],
  'cloth-aurora-weave':['cloth-galaxy','hue-rotate(46deg) saturate(1.24) brightness(1.16)'],
  'cloth-solar-velvet':['cloth-legend-rose','hue-rotate(50deg) saturate(1.13) brightness(1.16)'],
  'cloth-prism-silk':['cloth-epic-dream','hue-rotate(25deg) saturate(1.15) brightness(1.24)']
 };
 materials['cloth-stage-regalia']=['cloth-violet','none'];
 materials['cloth-lunar-brocade']=['cloth-blue','none'];
 const encore=['exotic-aurora-pulse','legend-solar-arc','legend-prism-bloom'];
 const accessoryImage=icon=>icon==='encore-crescent'?'assets/ui/encore/crescent-clip.webp':`assets/ui/${icon}.svg`;
 const icons=['crown','moon','heart','notes','bow','encore-crescent'];
 const effectIcons={'legend-nebula':'crown','legend-rose':'moon','legend-midnight':'notes','epic-ocean':'moon','epic-dream':'notes','exotic-aurora-pulse':'encore-crescent','legend-prism-bloom':'encore-crescent','legend-solar-arc':'crown'};
 function appearance(c,l={}){let outfit=l.accessory?.startsWith('fx-')?l.accessory.slice(3):'original';if(outfit.startsWith('zomby-')&&c!=='zomby')outfit='original';let icon=effectIcons[outfit]||(icons.includes(l.accessory)?l.accessory:null);let fx=encore.includes(outfit)?'assets/ui/encore/aurora-ring.webp':outfit==='exotic-galaxy'?`assets/ui/galaxy-${c}.svg`:outfit.startsWith('zomby-')||outfit.startsWith('legend-')?`assets/ui/${outfit}.svg`:l.accessory==='aura'?'assets/ui/aura.svg':null;return {outfit,icon,fx,cloth:l.cloth||'original'}}
 function assets(c,l={},hd=false){
  c=data[c]?c:'ruby';
  const path=`assets/rig/${c}/`,layers=[path+(hd?'base-hd.webp':'base.png')];
  for(const slot of ['cloth','hair','eyes']){
   const value=l[slot],layer=slot+'-'+value;
   if(materials[layer])layers.push(path+materials[layer][0]+(hd?'-hd.webp':'.png'));
   else if(variants[slot].includes(value)&&!(slot==='cloth'&&value.startsWith('zomby-')&&c!=='zomby'))layers.push(path+layer+(hd?'-hd.webp':'.png'));
  }
  if(['stage-regalia','lunar-brocade'].includes(l.cloth))layers.push('assets/ui/costume/encore-bolero.webp');
  return layers.map(url=>url+'?v=avatar4');
 }
 function staticLayers(c,l={},pose='idle',includeFx=true,hd=false){let v=appearance(c,l),a=assets(c,l,hd).reverse(),sizes=a.map(()=> 'contain'),positions=a.map(()=> 'center');if(v.icon){a.unshift(accessoryImage(v.icon));sizes.unshift('11% auto');positions.unshift(v.icon==='crown'?'50% 3%':'77% 25%')}if(v.fx&&includeFx){a.push(v.fx);sizes.push('contain');positions.push('center')}return {imgs:a,sizes,positions,...v}}
 function styleCostume(el,look,urls=look.imgs,sizes=look.sizes,positions=look.positions){
  el.dataset.outfit=look.outfit;
  el.style.removeProperty('--orbit-image');
  el.style.setProperty('--equipped-size',sizes.join(','));
  el.style.setProperty('--equipped-position',positions.join(','));
  el.style.backgroundImage=urls.map(url=>`url("${url}")`).join(',')||'none';
  el.style.backgroundSize=sizes.join(',');
  el.style.backgroundPosition=positions.join(',');
  el.style.backgroundRepeat='no-repeat';
 }
 const staticCostumes=new WeakMap();
 function applyStatic(el,c,l,pose='idle',includeFx=true){
  const hd=hdFor(el),look=staticLayers(c,l,pose,includeFx,hd);
  const layers=assets(c,l,hd),key=[l.cloth,l.hair,...look.imgs].join('|');
  let state=staticCostumes.get(el);
  if(!state||!el.contains(state.display)){
   if(layers.length===1){
    styleCostume(el,look);
    return look;
   }
   const display=canvas(1);
   display.className='costume-canvas';
   display.hidden=true;
   display.setAttribute('aria-hidden','true');
   state={display};
   staticCostumes.set(el,state);
  }
  if(state.key===key)return look;
  state.key=key;
  if(layers.length===1){
   Promise.all(look.imgs.map(image)).then(()=>{
    if(state.key!==key||!el.contains(state.display))return;
    styleCostume(el,look);
    state.display.remove();
    staticCostumes.delete(el);
   });
   return look;
  }
  const {display}=state;
  if(!el.contains(display)){
   styleCostume(el,look,[layers[0]],['contain'],['center']);
   el.append(display);
  }
  // Keep the previous, fully composited frame while the new layers decode.
  Promise.all([texture(c,l,hd),look.icon?image(accessoryImage(look.icon)):null]).then(([composed,icon])=>{
   if(!composed||state.key!==key||!el.contains(display))return;
   let lastSize=0;
   const render=()=>{
    const side=Math.min(el.clientWidth,el.clientHeight);
    if(!side)return;
    const size=Math.min(composed.width,Math.max(2,Math.ceil(side*Math.min(Math.max(devicePixelRatio||1,onMobile()?1:2),2))));
    if(size===lastSize)return;
    lastSize=size;
    display.width=display.height=size;
    const ctx=display.getContext('2d');
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(composed,0,0,size,size);
    if(icon){
     const sticker=size*.11,crown=look.icon==='crown';
     ctx.drawImage(icon,(size-sticker)*(crown?.5:.77),(size-sticker)*(crown?.03:.25),sticker,sticker);
    }
   };
   styleCostume(el,look,look.fx&&includeFx?[look.fx]:[],['contain'],['center']);
   display.dataset.textureTier=hd?'hd':'standard';
   display.hidden=false;
   if(costumeObserver){costumePaints.set(display,render);costumeObserver.observe(display);}
   render();
  });
  return look;
 }
 function texture(c,l,hd=false){
  const urls=assets(c,l,hd);
  const key=[l.cloth,l.hair,...urls].join('|');
  if(textures.has(key))return textures.get(key);
  const pending=Promise.all(urls.map(image)).then(async ims=>{
   if(!ims[0]&&hd)ims[0]=await image(assets(c,l)[0]);
   if(!ims[0])return null;
   if(ims.filter(Boolean).length===1)return ims[0];
   const size=hd?1536:768,cv=canvas(size),ctx=cv.getContext('2d');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(ims[0],0,0,size,size);
   ctx.globalCompositeOperation='source-atop';
   for(const [index,im] of ims.entries()){
    if(!index||!im)continue;
    if(urls[index].includes('/costume/')){
     const m=data[c],f=size/480;
     ctx.filter=l.cloth==='lunar-brocade'?'hue-rotate(155deg) saturate(.65) brightness(1.12)':'none';
     ctx.drawImage(im,(m.shoulders[0][0]-23)*f,(m.neck[1]+17)*f,(m.shoulders[1][0]-m.shoulders[0][0]+46)*f,73*f);
     continue;
    }
    const slot=urls[index].split('/').pop().split('-')[0];
    ctx.filter=materials[slot+'-'+l[slot]]?.[1]||'none';
    ctx.drawImage(im,0,0,size,size);
   }
   ctx.filter='none';
   ctx.globalCompositeOperation='source-over';
   return cv;
  });
  textures.set(key,pending);
  if(textures.size>24)textures.delete(textures.keys().next().value);
  return pending;
 }
 const durations={left:.65,right:.65,up:.82,down:.55,entry:1.8,exit:1.5,victory:3.6,defeat:3.1,miss:1.2,perfect:1.25,'look-left':1.3,'look-right':1.3,'idle-breathe':6,'idle-tired':6.8,'idle-dance':6.8,'idle-excited':5.8,...Object.fromEntries(['wave','bow','spin','dance','think','pose','cheer'].map(x=>['wardrobe-'+x,4.7])),...Object.fromEntries(Array.from({length:5},(_,i)=>['fail-'+(i+1),1.4+i*.1])),...Object.fromEntries(Array.from({length:5},(_,i)=>['cheer-'+(i+1),1.3+i*.1]))};
 durations['idle-lobby']=3.2;
 Object.assign(durations,{'combo-celebrate':.82,'hold-release':.58,'recover':.72,'count-in':1.1});
 const actions=Object.keys(durations),neutral=()=>({x:0,y:0,body:0,head:0,la:0,ra:0,le:0,re:0,legs:0,blink:0,alpha:1,fx:0,look:0,face:0});
 // Time, root X/Y, torso, head and arm angles for one lobby loop.
 const lobbyKeys=[
  [0,0,0,0,0,0,0], [.32,-3,3,-1,2,-3,4],
  [.72,-8,-12,-5,4,-12,9], [1.08,-5,-4,-2,1,-6,6],
  [1.60,0,1,0,0,0,0], [1.92,3,3,1,-2,-4,3],
  [2.32,8,-12,5,-4,-9,12], [2.68,5,-4,2,-1,-6,6],
  [3.20,0,0,0,0,0,0]
 ];
 function lobbyPose(time){
  const t=Math.max(0,time)%durations['idle-lobby'];
  const next=lobbyKeys.findIndex(frame=>frame[0]>t);
  const a=lobbyKeys[next-1],b=lobbyKeys[next],pose=neutral();
  const progress=smooth((t-a[0])/(b[0]-a[0]));
  ['x','y','body','head','la','ra'].forEach((joint,i)=>pose[joint]=a[i+1]+(b[i+1]-a[i+1])*progress);
  return pose;
 }
 function sample(action,time,side=1){if(action==='idle-lobby')return lobbyPose(time);let a=neutral(),d=durations[action]||1,t=Math.max(0,time),q=clamp(t/d),p=2*PI*q,w=Math.sin(PI*q),s=Math.sin(p),pulse=(rise=.22,fall=.72)=>smooth(q/rise)*(1-smooth((q-fall)/(1-fall))),h=pulse();if(action.startsWith('idle-')){p=2*PI*(t%d)/d;s=Math.sin(p);w=(1-Math.cos(p))/2;}let breath=Math.sin(t*2.2);a.y=-1.5*breath;a.blink=Math.max(0,1-Math.abs((t+1.7)%4.8-4.45)/.12);
 switch(action){
 case 'left':case 'right':{let sign=action==='left'?-1:1;let prep=Math.sin(PI*clamp(q/.18))*(q<.18?1:0);a.body=sign*(4*h-2*prep);a.head=sign*(6*h-2*prep);a.la=-24*h;a.ra=24*h;a.le=-32*h;a.re=32*h;a.x=sign*5*h;a.y+=2*prep;a.fx=h;break}
 case 'up':{let u=clamp((q-.17)/.66);a.y=-44*4*u*(1-u)+7*Math.sin(PI*clamp(q/.17))*(q<.17?1:0)+5*Math.sin(PI*clamp((q-.83)/.17));a.legs=9*w;a.la=28*w;a.ra=-28*w;a.le=-12*w;a.re=12*w;a.head=-4*w;a.fx=w;break}
 case 'down':a.y+=12*h;a.legs=12*h;a.body=5*h;a.head=8*h;a.la=-8*h;a.ra=8*h;a.blink=Math.max(a.blink,.8*h);break;
 case 'entry':a.x=side*78*(1-smooth(q));a.alpha=smooth(q*4);a.y=-10*Math.sin(PI*q);a.la=10*w;a.ra=-10*w;break;
 case 'exit':a.x=side*75*smooth(q);a.y=25*smooth(q);a.alpha=1-smooth(q);a.head=side*5*w;break;
 case 'miss':case 'defeat':{let f=smooth(q/.26);a.y+=6*f;a.head=5*f;a.body=3*f;a.la=-5*f;a.ra=5*f;a.blink=Math.max(a.blink,.85*f);break}
 case 'perfect':a.la=23*h;a.ra=-23*h;a.le=-12*h;a.re=12*h;a.head=-5*h;a.y-=8*h;a.blink=Math.max(a.blink,.7*h);a.fx=h;break;
 case 'victory':a.la=26*h;a.ra=-31*h;a.re=-18*h;a.le=10*h;a.head=-7*Math.sin(p);a.y-=13*Math.abs(Math.sin(p*2))*w;a.fx=w;a.blink=Math.max(a.blink,.65*w);break;
 case 'look-left':case 'look-right':{let k=action==='look-left'?-1:1;let f=smooth(q/.35);a.look=k*f;a.head=k*6*f;a.body=k*3*f;break}
 case 'combo-celebrate':a.body=-7*Math.sin(p)*h;a.head=6*Math.sin(p)*h;a.y=-18*h;a.la=23*h;a.ra=-27*h;a.fx=.9*h;a.face=h;break;
 case 'hold-release':a.y=-9*h;a.head=-5*h;a.la=12*h;a.ra=-16*h;a.fx=.58*h;a.face=h;break;
 case 'recover':a.body=5*h;a.head=5*h;a.y=5*h;a.face=-h;break;
 case 'count-in':{const tick=Math.sin(PI*((q*3)%1));a.y=-4*tick;a.head=3*tick;a.face=.5*h;break}
 case 'idle-breathe':a.body=1.5*s;a.head=-2*s;a.y=-2*w;a.la=3*s;a.ra=3*s;break;
 case 'idle-tired':a.head=7*w;a.body=3*w;a.y=5*w;a.blink=Math.max(a.blink,.65*w);a.la=-4*w;a.ra=4*w;break;
 case 'idle-dance':a.body=4*Math.sin(p*2);a.head=-4*Math.sin(p*2);a.la=12*Math.sin(p*2);a.ra=12*Math.sin(p*2);a.le=-8*w;a.re=8*w;a.x=5*s;a.y=-5*Math.abs(Math.sin(p*2));break;
 case 'idle-excited':a.la=15*w;a.ra=-15*w;a.head=4*s;a.y=-6*Math.abs(s);a.fx=.65*w;break;
 case 'wardrobe-wave':a.ra=-30*h-6*Math.sin(p*4)*h;a.re=-20*h;a.head=-6*h;a.body=-3*h;break;
 case 'wardrobe-bow':a.body=7*h;a.head=6*h;a.y+=9*h;a.la=-7*h;a.ra=7*h;a.blink=Math.max(a.blink,.95*h);break;
 case 'wardrobe-spin':a.body=7*Math.sin(p);a.head=5*Math.sin(p);a.look=.7*Math.sin(p);a.x=8*Math.sin(p);a.la=13*w;a.ra=-13*w;a.y=-6*Math.abs(s);break;
 case 'wardrobe-dance':a.body=5*Math.sin(p*2);a.head=-6*Math.sin(p*2);a.la=17*Math.sin(p*2);a.ra=17*Math.sin(p*2);a.le=-14*w;a.re=14*w;a.y=-11*Math.abs(Math.sin(p*2));a.x=7*s;break;
 case 'wardrobe-think':a.ra=24*h;a.re=29*h;a.head=-9*h;a.body=-2*h;a.look=-.5*h;break;
 case 'wardrobe-pose':a.la=17*h;a.ra=-24*h;a.le=-12*h;a.re=16*h;a.head=8*h;a.body=-4*h;a.fx=h;break;
 case 'wardrobe-cheer':a.la=26*h;a.ra=-26*h;a.le=-16*h;a.re=16*h;a.y=-13*Math.abs(Math.sin(p*2))*w;a.head=5*s;a.fx=w;break;
 default:{let n=+(action.split('-')[1]||1),good=action.startsWith('cheer-');if(good||action.startsWith('fail-')){a.look=side*h;a.head=side*(4+n)*h;a.body=side*(2+n*.4)*h;a.la=(good?[0,22,-19,26,13,-7]:[0,-6,13,-15,5,-9])[n]*h;a.ra=(good?[0,-22,19,-11,-24,22]:[0,6,-5,15,-14,8])[n]*h;a.le=(good?-10:8)*h;a.re=-a.le;a.y+=(good?-n*2:n)*h;a.fx=good?h:0;a.blink=Math.max(a.blink,(good?.55:.85)*h);}}
 }
 if(action==='miss'||action==='defeat')a.face=-smooth(q/.2);else if(action.startsWith('fail-'))a.face=-h;else if(action==='idle-tired')a.face=-w;else if(['perfect','victory','wardrobe-cheer','wardrobe-wave','wardrobe-pose','idle-excited'].includes(action)||action.startsWith('cheer-'))a.face=action==='victory'?smooth(q/.18):action==='idle-excited'?w:h;
 return a}
 // Continuous weighted mesh, fixed UVs and shared vertices. No swaps between art files.
 const N=30, count=(N+1)*(N+1),uv=new Float32Array(count*2),indices=new Uint16Array(N*N*6);let ix=0;for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){let k=(y*(N+1)+x)*2;uv[k]=x/N;uv[k+1]=y/N;if(x<N&&y<N){let i=y*(N+1)+x;indices.set([i,i+1,i+N+1,i+1,i+N+2,i+N+1],ix);ix+=6}}
 const rot=(x,y,p,deg)=>{let a=rad(deg),s=Math.sin(a),c=Math.cos(a),dx=x-p[0],dy=y-p[1];return [p[0]+c*dx-s*dy,p[1]+s*dx+c*dy]};
 const blend=(a,b,w)=>[a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w];
 // Face, hair, ears, glasses and hat share a rigid transform. Only body joints deform.
 const headBoundary=m=>Math.ceil((m.hairY+2)/32)*32;
 const headAngle=a=>clamp(a.head,-9,9)*.52+clamp(a.look,-1,1)*1.2;
 const headPoint=(m,a,x,y)=>rot(x,y,m.neck,a.hair===undefined?clamp(a.head,-7,7)*.48+clamp(a.look,-1,1)*1.0:headAngle(a));
 const rootPoint=(a,x,y)=>{let b=rot(x,y,[240,398],clamp(a.body,-8,8)*.72);return [240+(b[0]-240)*.94+a.x,442+(b[1]-442)*.94+a.y]};
 // Static mesh influences are computed once per character; animation math and UVs remain unchanged.
 const weightCache=new Map(),renderVertices=new Float32Array(count*2);
 function weightsFor(c){let cached=weightCache.get(c);if(cached)return cached;const m=data[c],lock=headBoundary(m),points=[];
 for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){let px=x/N*480,py=y/N*480,side=px<240?0:1,sg=side?1:-1,sh=m.shoulders[side],el=m.elbows[side],hand=m.hands[side];
 const h=1-smooth((py-lock)/92),arm=smooth((py-lock)/42)*smooth((Math.abs(px-240)-20)/39)*smooth((py-sh[1]+8)/24)*(1-smooth((py-hand[1]+5)/30))*(1-smooth((Math.abs(px-240)-108)/45));
 const elbow=smooth((py-el[1]+6)/28),leg=smooth((py-m.hips[side][1])/38)*(1-arm)*smooth(Math.abs(px-240)/32);
 const tips=smooth((Math.abs(px-m.neck[0])-47)/31)*smooth((py-lock+83)/54)*(1-smooth((py-lock+3)/23));
 points.push({px,py,side,sg,sh,el,h,arm,elbow,leg,tips,hip:m.hips[side]});}
 weightCache.set(c,points);return points;}
 function vertices(c,a,out=new Float32Array(count*2)){const m=data[c],points=weightsFor(c);let k=0;
 for(const {px,py,side,sg,sh,el,h,arm,elbow,leg,tips,hip} of points){let v=h?blend([px,py],headPoint(m,a,px,py),h):[px,py];
 if(arm){let av=rot(px,py,el,clamp(side?a.re:a.le,-30,30)*.23*elbow);av=rot(av[0],av[1],sh,clamp(side?a.ra:a.la,-35,35)*.47);v[0]+=clamp(av[0]-px,-16,16)*arm;v[1]+=clamp(av[1]-py,-16,16)*arm;}
 if(leg){const lv=rot(px,py,hip,sg*clamp(a.legs,-12,12)*.36);v[0]+=clamp(lv[0]-px,-9,9)*leg;v[1]+=clamp(lv[1]-py,-8,8)*leg;}
 if(a.hair&&tips){v[0]+=a.hair*tips;v[1]+=sg*a.hair*.36*tips;}
 const root=rootPoint(a,v[0],v[1]);out[k++]=root[0];out[k++]=root[1];}
 return out}
 // A single connected surface preserves opaque sleeves and collars in every pose.
 const surfaceX=[0,96,136,164,188,208,224,240,256,272,292,316,344,384,480];
 const surfaceY=[0,72,136,176,204,216,228,240,252,264,280,300,320,340,360,384,416,448,480];
 const surfaceUV=new Float32Array(surfaceX.length*surfaceY.length*2),surfaceIndices=[];
 for(let y=0;y<surfaceY.length;y++)for(let x=0;x<surfaceX.length;x++){
  const i=y*surfaceX.length+x;surfaceUV[i*2]=surfaceX[x]/480;surfaceUV[i*2+1]=surfaceY[y]/480;
  if(x<surfaceX.length-1&&y<surfaceY.length-1)surfaceIndices.push(i,i+1,i+surfaceX.length,i+1,i+surfaceX.length+1,i+surfaceX.length);
 }
 const surfaceIndex=new Uint16Array(surfaceIndices),surfaceCache=new Map();
 const surfaceTriangles=[];
 for(let k=0;k<surfaceIndex.length;k+=3){
  const i=surfaceIndex[k]*2,j=surfaceIndex[k+1]*2,l=surfaceIndex[k+2]*2;
  const u0=surfaceUV[i]*480,v0=surfaceUV[i+1]*480,u1=surfaceUV[j]*480,v1=surfaceUV[j+1]*480,u2=surfaceUV[l]*480,v2=surfaceUV[l+1]*480;
  const du1=u1-u0,dv1=v1-v0,du2=u2-u0,dv2=v2-v0,det=du1*dv2-du2*dv1;
  surfaceTriangles.push({i,j,l,u0,v0,du1,dv1,du2,dv2,det,
   x0:Math.max(0,Math.floor(Math.min(u0,u1,u2)/4)-1),x1:Math.min(119,Math.ceil(Math.max(u0,u1,u2)/4)+1),
   y0:Math.max(0,Math.floor(Math.min(v0,v1,v2)/4)-1),y1:Math.min(119,Math.ceil(Math.max(v0,v1,v2)/4)+1)});
 }
 function boundaryAt(c,x){
  const contour=window.RPBCharacterRegions?.[c];
  if(!contour)return data[c].neck[1];
  const lower=contour.slice(2).filter((p,i,a)=>i===0||p[0]!==a[i-1][0]);
  for(let j=1;j<lower.length;j++){
   const a=lower[j-1],b=lower[j];
   if(x<=a[0]&&x>=b[0])return a[1]+(b[1]-a[1])*(a[0]-x)/(a[0]-b[0]||1);
  }
  return data[c].neck[1];
 }
 function surfaceWeights(c){
  if(surfaceCache.has(c))return surfaceCache.get(c);
  const m=data[c],points=[];
  for(const y of surfaceY)for(const x of surfaceX){
   const side=x<240?0:1,sg=side?1:-1,shoulder=m.shoulders[side],hand=m.hands[side],elbow=m.elbows[side];
   const head=1-smooth((y-boundaryAt(c,x)+3)/52);
   const edge=shoulder[0]-sg*(13+Math.max(0,y-shoulder[1])*.10);
   const outside=smooth((sg*(x-edge)+28)/56)*(1-smooth((Math.abs(x-240)-104)/100));
   const arm=outside*smooth((y-shoulder[1]+9)/32)*(1-smooth((y-hand[1]-13)/40))*(1-head);
   points.push({x,y,head,arm,side,shoulder,elbow,forearm:smooth((y-elbow[1]+7)/23)});
  }
  surfaceCache.set(c,points);return points;
 }
 function surfaceVertices(c,a,out=new Float32Array(surfaceUV.length)){
  const m=data[c],points=surfaceWeights(c);
  const build=strength=>{let index=0;
   for(const p of points){
    const head=rot(p.x,p.y,m.neck,headAngle(a));
    let x=p.x+(head[0]-p.x)*p.head,y=p.y+(head[1]-p.y)*p.head;
    if(p.arm){
     let arm=rot(p.x,p.y,p.elbow,clamp(p.side?a.re:a.le,-25,25)*.14*p.forearm*strength);
     arm=rot(arm[0],arm[1],p.shoulder,clamp((p.side?a.ra:a.la)*.72,-22,22)*strength);
     x+=(arm[0]-p.x)*p.arm;y+=(arm[1]-p.y)*p.arm;
    }
    const root=rootPoint(a,x,y);out[index++]=root[0];out[index++]=root[1];
   }
  };
  // Limit a joint only when its current pose would fold the connected texture.
  // Root movement and the rigid face transform retain their authored timing.
  for(let attempt=0;attempt<=11;attempt++){
   build(attempt===11?0:Math.pow(.8,attempt));let valid=true;
   for(const {i,j,l,det} of surfaceTriangles){
    const area=(out[j]-out[i])*(out[l+1]-out[i+1])-(out[j+1]-out[i+1])*(out[l]-out[i]);
    if(area<det*.08){valid=false;break;}
   }
   if(valid)break;
  }
  return out;
 }
 // Render all actors queued by a scene update in one WebGL pass.
 const pixiMesh=(()=>{
  let state='legacy',app=null,loading=null,draws=0,batches=0,lastBatch=0,peakBatch=0,scheduled=false;
  const cache=new Map(),queue=new Map(),meshes=[];
  function wanted(){return typeof window!=='undefined'&&window.RPBRenderPreferences?window.RPBRenderPreferences.enabled('characters'):typeof location!=='undefined'&&new URLSearchParams(location.search).get('rpb-pixi-characters')==='1'}
  function fail(e){state='fallback';console.warn('RPB character Pixi fallback',e?.message||e);return false}
  function warm(){
   if(!wanted()||state==='fallback')return Promise.resolve(false);
   if(loading)return loading;
   if(location.protocol==='file:'){state='fallback';return Promise.resolve(false);}
   state='loading';
   loading=(async()=>{try{
    const P=await window.RPBRenderPreferences.loadPixi(),instance=new P.Application();
    await instance.init({width:1,height:1,backgroundAlpha:0,preference:['webgl'],antialias:true,resolution:1,autoStart:false,sharedTicker:false,preserveDrawingBuffer:true});
    instance.stop();app=instance;
    app.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('WebGL context lost'))});
    if(state==='loading')state='ready';
    return state==='ready';
   }catch(e){return fail(e)}})();
   return loading;
  }
  function enqueue(job){
   if(state==='legacy')warm();
   if(state!=='ready')return false;
   queue.set(job.i,job);
   if(!scheduled){scheduled=true;queueMicrotask(flush);}
   return true;
  }
  function meshAt(index){
   if(meshes[index])return meshes[index];
   const P=window.PIXI,mesh=new P.MeshSimple({texture:P.Texture.EMPTY,vertices:new Float32Array(surfaceUV.length),uvs:surfaceUV,indices:surfaceIndex});
   mesh.autoUpdate=false;
   app.stage.addChild(mesh);meshes.push(mesh);return mesh;
  }
  function textureOf(im){
   const tex=cache.get(im)||window.PIXI.Texture.from(im);
   cache.delete(im);cache.set(im,tex);return tex;
  }
  function flush(){
   scheduled=false;
   const jobs=[...queue.values()].filter(({i})=>instances.get(i.el)===i&&i.el.contains(i.cv));
   queue.clear();
   if(!jobs.length)return;
   if(state!=='ready'||!wanted()){
    jobs.forEach(job=>commit(job));
    return;
   }
   try{
    const cols=Math.ceil(Math.sqrt(jobs.length)),rows=Math.ceil(jobs.length/cols);
    const largest=Math.max(...jobs.map(({i})=>i.cv.width));
    const cell=Math.min(jobs.length>2?384:1536,Math.ceil(largest/32)*32);
    const w=cols*cell,h=rows*cell;
    if(app.canvas.width<w||app.canvas.height<h)app.renderer.resize(Math.max(w,app.canvas.width),Math.max(h,app.canvas.height));
    const used=new Set();
    jobs.forEach((job,index)=>{
     const mesh=meshAt(index);
     job.sx=(index%cols)*cell;job.sy=Math.floor(index/cols)*cell;
     mesh.visible=true;mesh.position.set(job.sx,job.sy);mesh.scale.set(cell/480);
     mesh.texture=textureOf(job.tex);used.add(job.tex);
     surfaceVertices(job.i.c,job.a,mesh.vertices);
     mesh.geometry.getBuffer('aPosition').update();
    });
    for(let index=jobs.length;index<meshes.length;index++)meshes[index].visible=false;
    app.render();
    jobs.forEach(job=>commit(job,app.canvas,cell));
    draws+=jobs.length;batches++;lastBatch=jobs.length;peakBatch=Math.max(peakBatch,lastBatch);
    for(const [source,texture] of cache){
     if(cache.size<=24)break;
     if(!used.has(source)){cache.delete(source);texture.destroy(true);}
    }
   }catch(e){fail(e);jobs.forEach(job=>commit(job));}
  }
  return {enqueue,warm,wanted,status:()=>({state:wanted()?state:'legacy',draws,batches,lastBatch,peakBatch}),canvas:()=>app?.canvas||null};
 })();
 // Both backends use the same contour attachments and shoulder underpainting.
 function applyRoot(ctx,a){
  ctx.translate(240+a.x,442+a.y);
  ctx.scale(.94,.94);
  ctx.translate(0,-44);
  ctx.rotate(rad(clamp(a.body,-8,8)*.72));
  ctx.translate(-240,-398);
 }
 function applyHead(ctx,m,a){
  ctx.translate(...m.neck);
  ctx.rotate(rad(headAngle(a)));
  ctx.translate(-m.neck[0],-m.neck[1]);
 }
 // Canvas uses the identical UV topology; internal clip edges overlap by one
 // display pixel so raster antialiasing cannot introduce transparent seams.
 const occupiedSurfaces=new WeakMap();
 function occupiedTriangles(tex){
  if(occupiedSurfaces.has(tex))return occupiedSurfaces.get(tex);
  const probe=canvas(120),ctx=probe.getContext('2d',{willReadFrequently:true});ctx.drawImage(tex,0,0,120,120);
  let pixels;
  try{pixels=ctx.getImageData(0,0,120,120).data;}
  catch{occupiedSurfaces.set(tex,surfaceTriangles);return surfaceTriangles;}
  const occupied=[];
  for(const tri of surfaceTriangles){
   const {x0,x1,y0,y1}=tri;
   let present=false;
   for(let y=y0;y<=y1&&!present;y++)for(let x=x0;x<=x1;x++)if(pixels[(y*120+x)*4+3]>8){present=true;break;}
   if(present)occupied.push(tri);
  }
  occupiedSurfaces.set(tex,occupied);return occupied;
 }
 function drawCanvasActor(ctx,tex,m,a,c){
  const points=surfaceVertices(c,a),padding=.65/(ctx.getTransform().a||1);
  for(const {i,j,l,u0,v0,du1,dv1,du2,dv2,det} of occupiedTriangles(tex)){
   const x0=points[i],y0=points[i+1],x1=points[j],y1=points[j+1],x2=points[l],y2=points[l+1];
   const aa=((x1-x0)*dv2-(x2-x0)*dv1)/det,bb=((y1-y0)*dv2-(y2-y0)*dv1)/det;
   const cc=(du1*(x2-x0)-du2*(x1-x0))/det,dd=(du1*(y2-y0)-du2*(y1-y0))/det;
   const cx=(x0+x1+x2)/3,cy=(y0+y1+y2)/3;
   ctx.save();ctx.beginPath();
   const d0=Math.hypot(x0-cx,y0-cy)||1,d1=Math.hypot(x1-cx,y1-cy)||1,d2=Math.hypot(x2-cx,y2-cy)||1;
   ctx.moveTo(x0+(x0-cx)/d0*padding,y0+(y0-cy)/d0*padding);
   ctx.lineTo(x1+(x1-cx)/d1*padding,y1+(y1-cy)/d1*padding);
   ctx.lineTo(x2+(x2-cx)/d2*padding,y2+(y2-cy)/d2*padding);
   ctx.closePath();ctx.clip();ctx.transform(aa,bb,cc,dd,x0-aa*u0-cc*v0,y0-bb*u0-dd*v0);
   ctx.drawImage(tex,0,0,480,480);ctx.restore();
  }
 }

 // WizzSv: compose the equipped look once, then cut two rigid sprite images.
 // All coordinates use the existing 480x480 artwork reference. No vertex mesh.
 const wizzParts=new Map();
 const wizzCut=[[480,252],[305,255],[286,254],[279,242],[263,237],[240,233],[219,237],[203,251],[183,256],[0,252]];
 function wizzBoundary(x){for(let k=1;k<wizzCut.length;k++){const a=wizzCut[k-1],b=wizzCut[k];if(x<=a[0]&&x>=b[0])return a[1]+(b[1]-a[1])*(a[0]-x)/(a[0]-b[0]);}return 252;}
 function wizzAngle(a){return clamp((a.head||0)*.32+(a.look||0)*.5,-2.2,2.2);}
 function wizzSprites(tex){
  if(wizzParts.has(tex))return wizzParts.get(tex);
  const size=tex.width,scale=size/480;
  // Crop to the visible vertical ranges rather than allocate two full HD surfaces.
  const top=226,bottom=259;
  const piece=(head)=>{
   const cv=document.createElement('canvas'),origin=head?0:top;
   cv.width=size;cv.height=Math.ceil((head?bottom:480-top)*scale);
   const ctx=cv.getContext('2d');ctx.setTransform(scale,0,0,scale,0,-origin*scale);
   ctx.beginPath();
   if(head){ctx.moveTo(0,0);ctx.lineTo(480,0);for(const [x,y] of wizzCut)ctx.lineTo(x,y);}
   else{ctx.moveTo(0,480);ctx.lineTo(480,480);for(const [x,y] of wizzCut)ctx.lineTo(x,y-6);}
   ctx.closePath();ctx.clip();ctx.drawImage(tex,0,0,480,480);
   return {cv,origin,height:cv.height/scale};
  };
  const parts={body:piece(false),head:piece(true)};wizzParts.set(tex,parts);
  if(wizzParts.size>6)wizzParts.delete(wizzParts.keys().next().value);
  return parts;
 }
 function applyWizzHead(ctx,m,a){ctx.translate(...m.neck);ctx.rotate(rad(wizzAngle(a)));ctx.translate(-m.neck[0],-m.neck[1]);}
 function drawWizz(ctx,tex,m,a,parts){
  ctx.save();applyRoot(ctx,a);
  // The neutral pose is the original exact composite, including all equipment.
  if(!parts||Math.abs(wizzAngle(a))<.08){ctx.drawImage(tex,0,0,480,480);}
  else{
   ctx.drawImage(parts.body.cv,0,parts.body.origin,480,parts.body.height);
   ctx.save();applyWizzHead(ctx,m,a);
   ctx.drawImage(parts.head.cv,0,0,480,parts.head.height);ctx.restore();
  }
  ctx.restore();
 }
 function wizzPoint(a,x,y){const p=y<=wizzBoundary(x)&&Math.abs(wizzAngle(a))>=.08?rot(x,y,data.ruby.neck,wizzAngle(a)):[x,y];return rootPoint(a,p[0],p[1]);}
 function wizzPose(a){
  // No limb/eye deformation. The original choreography still supplies timing.
  a.x=clamp(a.x,-78,78);a.y=clamp(a.y,-32,25);a.body=clamp(a.body,-5,5);
  a.head=clamp(a.head,-7,7);a.blink=0;a.hair=0;
  for(const k of ['la','ra','le','re','legs'])a[k]=0;
  return a;
 }
 function render(i,a,t){
  if(!i.tex)return;
  const meshRequested=i.c!=='ruby'&&pixiMesh.wanted();
  const job={i,a,t,tex:i.tex,meshRequested};
  if(meshRequested&&pixiMesh.enqueue(job))return;
  commit(job);
 }
 function commit({i,a,t,tex,meshRequested,sx,sy},atlas,cell){
  const opacity=clamp(a.alpha),scale=i.cv.width/480,m=data[i.c];
  let ctx=i.ctx;
  if(opacity<.999){
   if(!i.fadeSurface)i.fadeSurface=canvas(i.cv.width);
   if(i.fadeSurface.width!==i.cv.width)i.fadeSurface.width=i.fadeSurface.height=i.cv.width;
   ctx=i.fadeSurface.getContext('2d');
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,480,480);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=1;
  const renderer=i.c==='ruby'?'wizz-sprites':atlas?'pixi':meshRequested?'rigid-fallback':'rigid';
  if(i.cv.dataset.motionRenderer!==renderer)i.cv.dataset.motionRenderer=renderer;
  if(atlas)ctx.drawImage(atlas,sx,sy,cell,cell,0,0,480,480);
  else if(i.c==='ruby')drawWizz(ctx,tex,m,a,i.wizzParts);
  else drawCanvasActor(ctx,tex,m,a,i.c);
  ctx.save();
  applyRoot(ctx,a);
  if(i.c==='ruby'){if(i.wizzParts&&Math.abs(wizzAngle(a))>=.08)applyWizzHead(ctx,m,a);}else applyHead(ctx,m,a);
  const expression=a.face>0?i.happy:i.sad;
  // Mouth-only artwork, never blend two faces or overwrite equipped eye colors.
  if(expression&&Math.abs(a.face)>(i.c==='ruby'?.58:.18)){
   ctx.globalAlpha=i.c==='ruby'?1:smooth((Math.abs(a.face)-.18)/.64);
   ctx.drawImage(expression,0,0,480,480);
  }
  if(i.c!=='ruby'&&i.blink&&a.blink>.28){
   ctx.globalAlpha=smooth((a.blink-.28)/.62);
   ctx.drawImage(i.blink,0,0,480,480);
  }
  if(i.iconImage){
   ctx.globalAlpha=1;
   const crown=i.icon==='crown',sz=crown?42:32;
   if(i.c==='ruby'){
    // Use exactly the same placement as the static wardrobe composite.
    const sticker=480*.11;
    ctx.drawImage(i.iconImage,(480-sticker)*(crown?.5:.77),(480-sticker)*(crown?.03:.25),sticker,sticker);
   }else ctx.drawImage(i.iconImage,crown?219:322,crown?26:85+4*Math.sin(t*2.8),sz,sz);
  }
  ctx.restore();
  if(i.c==='zomby'){
   ctx.save();ctx.globalAlpha*=.36+.28*Math.sin(t*3)**2;
   const [x,y]=rootPoint(a,...headPoint(m,a,183,218)),g=ctx.createRadialGradient(x,y,0,x,y,11);
   g.addColorStop(0,'#b2eaff');g.addColorStop(1,'#77baff00');ctx.fillStyle=g;ctx.fillRect(x-11,y-11,22,22);ctx.restore();
  }
  if(i.glint&&a.fx>.15){
   for(let j=0;j<4;j++){
    const orbit=t*1.9+j*PI/2,extent=.83+.17*Math.sin(t*3.3+j),wave=(1+Math.sin(orbit*2.4))/2;
    const x=240+a.x+Math.cos(orbit)*135*extent,y=218+a.y+Math.sin(orbit)*97*extent;
    const size=13+15*a.fx+6*wave;
    ctx.globalAlpha=clamp(a.fx*(.35+.48*wave));
    ctx.drawImage(i.glint,x-size/2,y-size/2,size,size);
   }
  }
  ctx.globalAlpha=1;
  if(opacity<.999){
   const output=i.ctx;output.setTransform(1,0,0,1,0,0);output.clearRect(0,0,i.cv.width,i.cv.height);
   output.globalAlpha=opacity;output.drawImage(i.fadeSurface,0,0);output.globalAlpha=1;
  }
 }

 function mount(el,c,l={}){
  c=data[c]?c:'ruby';
  const hd=hdFor(el),key=c+hd+JSON.stringify(l),old=instances.get(el);
  const dpr=devicePixelRatio||1,preview=el.matches(heroSelector),mobile=onMobile();
  const scale=Math.min(Math.max(dpr,hd?1.65:1),mobile?1.5:2);
  const size=Math.min(hd?1536:768,Math.max(144,Math.round(Math.min(el.clientWidth,el.clientHeight)*scale)));
  if(old?.key===key&&el.classList.contains('motion-mounted')&&(old.pending||el.contains(old.cv))){
   if(Math.abs(old.cv.width-size)>(preview?20:65)){old.cv.width=old.cv.height=size;old.ctx.imageSmoothingQuality=preview?'high':'medium';old.renderAt=undefined;}
   return old;
  }
  const cv=canvas(size);
  cv.className='motion-canvas';
  cv.dataset.motionLook=JSON.stringify(l);
  cv.dataset.character=c;
  const i={el,key,c,cv,ctx:cv.getContext('2d'),last:neutral(),start:0,lastTime:0,pending:true};
  i.ctx.imageSmoothingQuality=preview?'high':'medium';
  instances.set(el,i);
  cv.dataset.textureTier=hd?'hd':'standard';
  const look=staticLayers(c,l,'idle',true,hd);
  if(!el.classList.contains('motion-ready')&&!el.querySelector('.costume-canvas:not([hidden])')){
   const base=assets(c,l,hd)[0];
   styleCostume(el,look,[base],['contain'],['center']);
  }
  el.classList.add('motion-mounted');
  const fx=document.createElement('div');
  fx.className='motion-fx';
  if(look.fx)fx.style.backgroundImage=`url(${look.fx})`;
  else fx.hidden=true;
  i.icon=look.icon;
  i.outfit=look.outfit;
  const faces=(c==='ruby'?['happy','sad']:['happy','sad','blink']).map(face=>faceImage(c,face).then(img=>i[face]=img));
  if(!mobile||preview)image('assets/ui/motion/beat-glint.webp').then(img=>i.glint=img);
  Promise.all([texture(c,l,hd),look.icon?image(accessoryImage(look.icon)):null,...(c==='ruby'?faces:[])]).then(([tex,icon])=>{
   if(instances.get(el)!==i||!el.classList.contains('motion-mounted')||!tex)return;
   i.iconImage=icon;
   i.tex=tex;
   try{
    if(c==='ruby'){try{i.wizzParts=wizzSprites(tex);}catch(e){i.wizzParts=null;console.warn('Wizz intact sprite fallback',e);}}
    render(i,i.last,i.lastTime);
    styleCostume(el,look,[],['contain'],['center']);
    el.replaceChildren(fx,cv);
    i.pending=false;
    el.classList.add('motion-ready');
   }catch(e){i.tex=null;console.warn('Rig fallback',e)}
  });
  return i;
 }
 function update(el,c,l,action,t,stamp=action,side=1,cue={}){
  const i=mount(el,c,l),rewind=t<i.lastTime;
  if(i.stamp!==stamp||i.action!==action||rewind){
   i.from=rewind?neutral():i.last;
   i.start=cue.start??t;
   i.transition=t;
   i.action=action;
   i.stamp=stamp;
   if(el.dataset.motionAction!==action)el.dataset.motionAction=action;
  }
  const elapsed=Math.max(0,t-i.start);
  const sustained=action.startsWith('sustain-');
  const base=(sustained?choreography?.hold(action.slice(8),elapsed):choreography?.sample(action,elapsed))||sample(action,elapsed,side);
  const a=choreography?.artist?.(action,i.c,elapsed,t,base)||base;
  if(/^(legend-|exotic-|zomby-(astral|night|nexus))/.test(i.outfit))a.fx=Math.max(a.fx,.48+.24*Math.sin(t*2.1)**2);
  if(cue.combo!==undefined&&t>=cue.combo&&t-cue.combo<choreography?.duration('combo'))choreography.mixCombo(a,t-cue.combo);
  if(cue.perfect){a.face=Math.max(a.face,.82*Math.sin(Math.PI*clamp(elapsed/.46)));a.fx=Math.max(a.fx,a.face*.7);}
  if(el.id==='lobbyDancer'&&action==='idle-lobby'&&!onMobile()&&!cue.subtle){
   const aim=lobbyAim(el),follow=1-Math.exp(-Math.max(0,Math.min(.15,t-i.lastTime))*7);
   if(aim){
    aim.lastX+=(aim.x-aim.lastX)*follow;
    aim.lastY+=(aim.y-aim.lastY)*follow;
    a.look=clamp(a.look+aim.lastX*.72,-1,1);
    a.head+=aim.lastX*2.6+aim.lastY*1.8;
   }
  }
  const style={ruby:1,neko:1.05,guizz:.88,meli:.77,zomby:.86}[i.c];
  for(const joint of ['head','body','la','ra','le','re'])a[joint]*=style;
  if(cue.gentle)for(const joint of ['x','y','head','body','la','ra','le','re','legs','hair'])if(Number.isFinite(a[joint]))a[joint]*=.65;
  if(cue.subtle){
   for(const joint of ['x','y','head','body','la','ra','le','re','legs','hair'])if(Number.isFinite(a[joint]))a[joint]*=.30;
   a.blink=0;
  }
  if(cue.subtle||cue.quiet)a.fx=0;
  const soft=action.startsWith('idle-')||action.startsWith('wardrobe-');
  const blend=smooth((t-i.transition)/(soft?.23:.072));
  for(const axis of Object.keys(a))a[axis]=(i.from?.[axis]??a[axis])*(1-blend)+a[axis]*blend;
  if(i.c==='ruby')wizzPose(a);
  i.last=a;i.lastTime=t;
  const mobile=document.documentElement.dataset.device==='mobile';
  const interval=1/(mobile?(cue.secondary?20:30):cue.secondary?30:60)-.001;
  if(cue.final||i.renderAt===undefined||rewind||t-i.renderAt>=interval){
   i.renderAt=t;
   if(i.tex)try{render(i,a,t);el.classList.add('motion-ready');}
   catch(e){el.classList.remove('motion-ready');if(!i.reported){i.reported=true;console.warn('Rig fallback',e);}}
  }
  return a;
 }
 return {update,mount,assets,appearance,staticLayers,applyStatic,actions,durations,sample,warm:(c,l)=>Promise.all([texture(c,l,!onMobile()),...(c==='ruby'?['happy','sad']:['happy','sad','blink']).map(face=>faceImage(c,face))]),vertices,wizzPoint,wizzBoundary,wizzAngle,wizzPose,engine:'continuous-avatar',surfaceVertices,surfaceTopology:()=>({uv:surfaceUV,indices:surfaceIndex}),backend:()=>pixiMesh.status().state==='ready'?'PixiJS continuo':'Canvas 2D continuo',warmRenderer:pixiMesh.warm,pixiStatus:pixiMesh.status,pixiCanvas:pixiMesh.canvas};
})();
