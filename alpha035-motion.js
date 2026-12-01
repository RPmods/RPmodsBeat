/* RPmods Beat — rigid HD attachments with authored joint timelines.
   Canvas and PixiJS share contours, shoulder underlaps and canonical coordinates.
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
 // Render rigid sprite attachments for all queued actors in one WebGL pass.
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
   const P=window.PIXI,mesh=new P.Container(),root=new P.Container();
   mesh.addChild(root);mesh.rigRoot=root;
   mesh.parts={};
   for(const name of ['left','right','body','head']){
    const sprite=new P.Sprite(P.Texture.EMPTY);mesh.parts[name]=sprite;root.addChild(sprite);
   }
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
     const m=data[job.i.c],a=job.a,parts=actorParts(job.tex,m,job.i.c),rig=mesh.rigRoot;
     rig.position.set(240+a.x,442+a.y);rig.scale.set(.94);rig.pivot.set(240,398);
     rig.rotation=rad(clamp(a.body,-12,12)*.72);
     // The root pivot includes the same 44px foot anchor offset as Canvas 2D.
     rig.position.y-=44*.94;
     for(const name of ['body','head','left','right']){
      const sprite=mesh.parts[name],part=parts[name];
      sprite.texture=textureOf(part);used.add(part);sprite.width=sprite.height=480;
      const pivot=name==='head'?m.neck:name==='left'?m.shoulders[0]:name==='right'?m.shoulders[1]:[0,0];
      sprite.pivot.set(pivot[0]*part.width/480,pivot[1]*part.height/480);
      sprite.position.set(...pivot);
      sprite.rotation=rad(name==='head'?headAngle(a):name==='body'?0:armAngle(a,name==='right'));
     }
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
 const layeredTextures=new WeakMap();
 function actorParts(tex,m,c){
  if(layeredTextures.has(tex))return layeredTextures.get(tex);
  const size=tex.naturalWidth||tex.width,scale=size/480;
  const layer=(polygon)=>{const cv=canvas(size),ctx=cv.getContext('2d');ctx.scale(scale,scale);ctx.beginPath();polygon.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();ctx.drawImage(tex,0,0,480,480);return cv;};
  const head=layer(window.RPBCharacterRegions?.[c]||[[0,0],[480,0],[480,m.neck[1]],[0,m.neck[1]]]);
  const arms=m.shoulders.map((sh,side)=>{
   const sg=side?1:-1,el=m.elbows[side],hand=m.hands[side];
   return layer([[sh[0]-sg*7,sh[1]+5],[sh[0]+sg*13,sh[1]+2],
    [el[0]+sg*24,el[1]],[hand[0]+sg*32,hand[1]+8],
    [hand[0],hand[1]+27],[hand[0]-sg*20,hand[1]+9],[el[0]-sg*12,el[1]+3]]);
  });
  const body=canvas(size),ctx=body.getContext('2d');ctx.drawImage(tex,0,0,size,size);ctx.globalCompositeOperation='destination-out';ctx.drawImage(head,0,0);ctx.globalCompositeOperation='source-over';
  ctx.globalCompositeOperation='destination-out';arms.forEach(arm=>ctx.drawImage(arm,0,0));ctx.globalCompositeOperation='source-over';
  // Extend the painted torso under each arm. A shoulder cut must never expose
  // a transparent triangle when the sleeve swings away from its neutral pose.
  ctx.globalCompositeOperation='destination-over';
  m.shoulders.forEach(([sx,sy],side)=>{
   const sg=side?1:-1,end=m.hands[side][1]+5;
   for(let y=sy+8;y<end;y++){
    const q=(y-sy)/(end-sy),edge=sx-sg*7+(m.hips[side][0]-sx)*q;
    const sourceX=edge-sg*15;
    ctx.drawImage(tex,sourceX*scale,y*scale,3*scale,scale,
     (side?edge-10:edge-18)*scale,y*scale,28*scale,scale);
   }
  });
  ctx.globalCompositeOperation='source-over';
  // Small painted shoulder underlaps cover attachment pivots throughout the swing.
  m.shoulders.forEach(([x,y])=>ctx.drawImage(tex,(x-10)*scale,(y-4)*scale,20*scale,18*scale,(x-10)*scale,(y-4)*scale,20*scale,18*scale));
  const parts={head,body,left:arms[0],right:arms[1]};layeredTextures.set(tex,parts);return parts;
 }
 const armAngle=(a,right)=>clamp((right?a.ra:a.la)*.72+(right?a.re:a.le)*.12,-22,22);
 function drawCanvasActor(ctx,tex,m,a,c){
  const parts=actorParts(tex,m,c);
  ctx.save();applyRoot(ctx,a);
  for(const [index,name] of ['left','right'].entries()){
   ctx.save();ctx.translate(...m.shoulders[index]);ctx.rotate(rad(armAngle(a,!!index)));ctx.translate(-m.shoulders[index][0],-m.shoulders[index][1]);ctx.drawImage(parts[name],0,0,480,480);ctx.restore();
  }
  ctx.drawImage(parts.body,0,0,480,480);
  ctx.save();applyHead(ctx,m,a);ctx.drawImage(parts.head,0,0,480,480);ctx.restore();
  ctx.restore();
 }

 function render(i,a,t){
  if(!i.tex)return;
  const meshRequested=pixiMesh.wanted();
  const job={i,a,t,tex:i.tex,meshRequested};
  if(meshRequested&&pixiMesh.enqueue(job))return;
  commit(job);
 }
 function commit({i,a,t,tex,meshRequested,sx,sy},atlas,cell){
  const ctx=i.ctx,scale=i.cv.width/480,m=data[i.c];
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,480,480);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=clamp(a.alpha);
  const renderer=atlas?'pixi':meshRequested?'rigid-fallback':'rigid';
  if(i.cv.dataset.motionRenderer!==renderer)i.cv.dataset.motionRenderer=renderer;
  if(atlas)ctx.drawImage(atlas,sx,sy,cell,cell,0,0,480,480);
  else drawCanvasActor(ctx,tex,m,a,i.c);
  ctx.save();
  applyRoot(ctx,a);
  applyHead(ctx,m,a);
  const expression=a.face>0?i.happy:i.sad;
  if(expression&&Math.abs(a.face)>.18){
   ctx.globalAlpha=clamp(a.alpha)*smooth((Math.abs(a.face)-.18)/.64);
   ctx.drawImage(expression,0,0,480,480);
  }
  if(i.blink&&a.blink>.28){
   ctx.globalAlpha=clamp(a.alpha)*smooth((a.blink-.28)/.62);
   ctx.drawImage(i.blink,0,0,480,480);
  }
  if(i.iconImage){
   ctx.globalAlpha=clamp(a.alpha);
   const crown=i.icon==='crown',sz=crown?42:32;
   ctx.drawImage(i.iconImage,crown?219:322,crown?26:85+4*Math.sin(t*2.8),sz,sz);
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
    ctx.globalAlpha=clamp(a.alpha*a.fx*(.35+.48*wave));
    ctx.drawImage(i.glint,x-size/2,y-size/2,size,size);
   }
  }
  ctx.globalAlpha=1;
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
  for(const face of ['happy','sad','blink'])faceImage(c,face).then(img=>i[face]=img);
  if(!mobile||preview)image('assets/ui/motion/beat-glint.webp').then(img=>i.glint=img);
  Promise.all([texture(c,l,hd),look.icon?image(accessoryImage(look.icon)):null]).then(([tex,icon])=>{
   if(instances.get(el)!==i||!el.classList.contains('motion-mounted')||!tex)return;
   i.iconImage=icon;
   i.tex=tex;
   try{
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
 return {update,mount,assets,appearance,staticLayers,applyStatic,actions,durations,sample,warm:(c,l)=>Promise.all([texture(c,l,!onMobile()),...['happy','sad','blink'].map(face=>faceImage(c,face))]),vertices,engine:'articulated-sprite',backend:()=>pixiMesh.status().state==='ready'?'PixiJS articulado':'Canvas 2D articulado',warmRenderer:pixiMesh.warm,pixiStatus:pixiMesh.status,pixiCanvas:pixiMesh.canvas};
})();
