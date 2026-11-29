/* Cherry Beat 0.29 — canonical textured mesh. No pose-dependent textures.
   One artist master, region masks, shared joints and independent timeline state.
   All rendering paths use the same texture and coordinate system. */
'use strict';
window.CherryMotion=(()=>{
 const PI=Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},rad=x=>x*PI/180;
 const data=window.CBRigData, imgs=new Map(), textures=new Map(), instances=new WeakMap();
 const canvas=(n=480)=>{let c=document.createElement('canvas');c.width=c.height=n;return c};
 const image=url=>{if(!imgs.has(url)){let im=new Image();imgs.set(url,new Promise(resolve=>{im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;if(im.complete)resolve(im.naturalWidth?im:null)}));if(imgs.size>64)imgs.delete(imgs.keys().next().value)}return imgs.get(url)};
 const variants={hair:['plum','ocean','emerald','peach','silver','rose'],eyes:['aqua','amber','violet','emerald','rose'],cloth:['mint','violet','gold','rose','blue','crimson','galaxy','legend-nebula','legend-rose','epic-ocean','epic-dream','zomby-starmap','zomby-void','zomby-astral','zomby-night','zomby-nexus']};
 const icons=['crown','moon','heart','notes','bow'];
 const effectIcons={'legend-nebula':'crown','legend-rose':'moon','legend-midnight':'notes','epic-ocean':'moon','epic-dream':'notes'};
 function appearance(c,l={}){let outfit=l.accessory?.startsWith('fx-')?l.accessory.slice(3):'original';if(outfit.startsWith('zomby-')&&c!=='zomby')outfit='original';let icon=effectIcons[outfit]||(icons.includes(l.accessory)?l.accessory:null);let fx=outfit==='exotic-galaxy'?`assets/ui/galaxy-${c}.svg`:outfit.startsWith('zomby-')||outfit.startsWith('legend-')?`assets/ui/${outfit}.svg`:l.accessory==='aura'?'assets/ui/aura.svg':null;return {outfit,icon,fx,cloth:l.cloth||'original'}}
 function assets(c,l={}){c=data[c]?c:'ruby';let p=`assets/rig/${c}/`,a=[p+'base.png'];for(let s of ['cloth','hair','eyes'])if(variants[s].includes(l[s])&&!(s==='cloth'&&l[s].startsWith('zomby-')&&c!=='zomby'))a.push(p+s+'-'+l[s]+'.png');return a}
 function staticLayers(c,l={},pose='idle',includeFx=true){let v=appearance(c,l),a=assets(c,l).reverse(),sizes=a.map(()=> 'contain'),positions=a.map(()=> 'center');if(v.icon){a.unshift(`assets/ui/${v.icon}.svg`);sizes.unshift('11% auto');positions.unshift(v.icon==='crown'?'50% 3%':'77% 25%')}if(v.fx&&includeFx){a.push(v.fx);sizes.push('contain');positions.push('center')}return {imgs:a,sizes,positions,...v}}
 function applyStatic(el,c,l,pose='idle',includeFx=true){let v=staticLayers(c,l,pose,includeFx);el.dataset.outfit=v.outfit;el.style.removeProperty('--orbit-image');el.style.setProperty('--equipped-size',v.sizes.join(','));el.style.setProperty('--equipped-position',v.positions.join(','));el.style.backgroundImage=v.imgs.map(u=>`url("${u}")`).join(',');el.style.backgroundSize=v.sizes.join(',');el.style.backgroundPosition=v.positions.join(',');el.style.backgroundRepeat='no-repeat';return v}
 function texture(c,l,face="original"){let urls=assets(c,l);if(face!=="original")urls.push(`assets/rig/${c}/face-${face}.png`);let key=urls.join('|');if(!textures.has(key)){textures.set(key,Promise.all(urls.map(image)).then(ims=>{if(!ims[0])return null;let cv=canvas(768),ctx=cv.getContext('2d');for(let im of ims)if(im)ctx.drawImage(im,0,0,768,768);ctx.globalCompositeOperation='destination-in';ctx.drawImage(ims[0],0,0,768,768);ctx.globalCompositeOperation='source-over';return cv}));if(textures.size>24)textures.delete(textures.keys().next().value)}return textures.get(key)}
 const durations={left:.65,right:.65,up:.82,down:.55,entry:1.8,exit:1.5,victory:3.6,defeat:3.1,miss:1.2,perfect:1.25,'look-left':1.3,'look-right':1.3,'idle-breathe':6,'idle-tired':6.8,'idle-dance':6.8,'idle-excited':5.8,...Object.fromEntries(['wave','bow','spin','dance','think','pose','cheer'].map(x=>['wardrobe-'+x,4.7])),...Object.fromEntries(Array.from({length:5},(_,i)=>['fail-'+(i+1),1.4+i*.1])),...Object.fromEntries(Array.from({length:5},(_,i)=>['cheer-'+(i+1),1.3+i*.1]))};
 const actions=Object.keys(durations),neutral=()=>({x:0,y:0,body:0,head:0,la:0,ra:0,le:0,re:0,legs:0,blink:0,alpha:1,fx:0,look:0,face:0});
 function sample(action,time,side=1){let a=neutral(),d=durations[action]||1,t=Math.max(0,time),q=clamp(t/d),p=2*PI*q,w=Math.sin(PI*q),s=Math.sin(p),pulse=(rise=.22,fall=.72)=>smooth(q/rise)*(1-smooth((q-fall)/(1-fall))),h=pulse();if(action.startsWith('idle-')){p=2*PI*(t%d)/d;s=Math.sin(p);w=(1-Math.cos(p))/2;}let breath=Math.sin(t*2.2);a.y=-1.5*breath;a.blink=Math.max(0,1-Math.abs((t+1.7)%4.8-4.45)/.12);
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
 const headPoint=(m,a,x,y)=>rot(x,y,m.neck,clamp(a.head,-7,7)*.48+clamp(a.look,-1,1)*1.0);
 const rootPoint=(a,x,y)=>{let b=rot(x,y,[240,398],clamp(a.body,-8,8)*.72);return [240+(b[0]-240)*.94+a.x,442+(b[1]-442)*.94+a.y]};
 // Static mesh influences are computed once per character; animation math and UVs remain unchanged.
 const weightCache=new Map(),renderVertices=new Float32Array(count*2);
 function weightsFor(c){let cached=weightCache.get(c);if(cached)return cached;const m=data[c],lock=headBoundary(m),points=[];
 for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){let px=x/N*480,py=y/N*480,side=px<240?0:1,sg=side?1:-1,sh=m.shoulders[side],el=m.elbows[side],hand=m.hands[side];
 const h=1-smooth((py-lock)/92),arm=smooth((py-lock)/42)*smooth((Math.abs(px-240)-20)/39)*smooth((py-sh[1]+8)/24)*(1-smooth((py-hand[1]+5)/30))*(1-smooth((Math.abs(px-240)-108)/45));
 const elbow=smooth((py-el[1]+6)/28),leg=smooth((py-m.hips[side][1])/38)*(1-arm)*smooth(Math.abs(px-240)/32);
 points.push({px,py,side,sg,sh,el,h,arm,elbow,leg,hip:m.hips[side]});}
 weightCache.set(c,points);return points;}
 function vertices(c,a,out=new Float32Array(count*2)){const m=data[c],points=weightsFor(c);let k=0;
 for(const {px,py,side,sg,sh,el,h,arm,elbow,leg,hip} of points){let v=h?blend([px,py],headPoint(m,a,px,py),h):[px,py];
 if(arm){let av=rot(px,py,el,clamp(side?a.re:a.le,-30,30)*.23*elbow);av=rot(av[0],av[1],sh,clamp(side?a.ra:a.la,-35,35)*.47);v[0]+=clamp(av[0]-px,-16,16)*arm;v[1]+=clamp(av[1]-py,-16,16)*arm;}
 if(leg){const lv=rot(px,py,hip,sg*clamp(a.legs,-12,12)*.36);v[0]+=clamp(lv[0]-px,-9,9)*leg;v[1]+=clamp(lv[1]-py,-8,8)*leg;}
 const root=rootPoint(a,v[0],v[1]);out[k++]=root[0];out[k++]=root[1];}
 return out}
 // Dev 7: opt-in Pixi mesh bridge. Preserve canonical UVs, textures and existing compositing.
 const pixiMesh=(()=>{
  let state='legacy',app=null,mesh=null,cache=new Map(),draws=0;
  function wanted(){return typeof window!=='undefined'&&window.RPBRenderPreferences?window.RPBRenderPreferences.enabled('characters'):typeof location!=='undefined'&&new URLSearchParams(location.search).get('rpb-pixi-characters')==='1'}
  function fail(e){state='fallback';console.warn('RPB character Pixi fallback',e?.message||e);return false}
  function library(){
   if(window.PIXI)return Promise.resolve(window.PIXI);
   if(window.RPBPixiBundle)return window.RPBPixiBundle;
   const src='https://cdn.jsdelivr.net/npm/pixi.js@8.19.0/dist/pixi.min.js';
   window.RPBPixiBundle=new Promise((resolve,reject)=>{
    let s=Array.from(document.scripts).find(x=>x.src===src),owned=!s;
    if(!s){s=document.createElement('script');s.src=src}
    const done=()=>{clearTimeout(timer);window.PIXI?resolve(window.PIXI):reject(Error('PixiJS missing'))};
    const error=()=>{clearTimeout(timer);reject(Error('PixiJS unavailable'))};
    const timer=setTimeout(error,8000);
    s.addEventListener('load',done,{once:true});s.addEventListener('error',error,{once:true});
    if(owned)document.head.append(s);
   });
   return window.RPBPixiBundle;
  }
  function warm(){
   if(state!=='legacy'||!wanted())return;
   state='loading';
   (async()=>{try{
    const P=await library(),instance=new P.Application();
    await instance.init({width:768,height:768,backgroundAlpha:0,preference:'webgl',antialias:true,resolution:1,autoStart:false,sharedTicker:false,preserveDrawingBuffer:true});
    instance.stop();app=instance;
    app.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('WebGL context lost'))});
    mesh=new P.MeshSimple({texture:P.Texture.EMPTY,vertices:new Float32Array(count*2),uvs:new Float32Array(uv),indices:new Uint32Array(indices)});
    mesh.scale.set(768/480);mesh.autoUpdate=true;app.stage.addChild(mesh);if(state==='loading')state='ready';
   }catch(e){fail(e)}})();
  }
  function draw(ctx,im,v){
   if(!wanted())return false;
   if(state==='legacy')warm();
   if(state!=='ready')return false;
   try{
    let tex=cache.get(im);
    if(tex){cache.delete(im);cache.set(im,tex)}
    else{tex=window.PIXI.Texture.from(im);cache.set(im,tex)}
    mesh.texture=tex;
    if(cache.size>16){const [key,old]=cache.entries().next().value;cache.delete(key);old.destroy(true)}
    mesh.vertices.set(v);
    mesh.geometry.getBuffer('aPosition').update();
    app.render();
    ctx.drawImage(app.canvas,0,0,480,480);draws++;return true;
   }catch(e){return fail(e)}
  }
  return {draw,status:()=>({state:wanted()?state:'legacy',draws}),canvas:()=>app?.canvas||null};
 })();
 let gpu=null;function initGL(){try{let cv=canvas(768),gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true,preserveDrawingBuffer:true});if(!gl)return null;const shader=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec2 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p.x/240.0-1.0,1.0-p.y/240.0,0,1);}'));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 v;uniform sampler2D tex;void main(){gl_FragColor=texture2D(tex,v);}'));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);let pos=gl.createBuffer(),ub=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ub);gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);let u=gl.getAttribLocation(prog,'uv');gl.enableVertexAttribArray(u);gl.vertexAttribPointer(u,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,pos);let p=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);gl.viewport(0,0,768,768);gl.clearColor(0,0,0,0);return {cv,gl,pos,cache:new Map()}}catch(e){return null}}
 function drawGPU(ctx,im,v){if(gpu===null)gpu=initGL()||false;if(!gpu)return false;try{let {cv,gl,pos,cache}=gpu;if(gl.isContextLost())return false;let tex=cache.get(im);if(!tex){tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);cache.set(im,tex);if(cache.size>16){let [k,t]=cache.entries().next().value;gl.deleteTexture(t);cache.delete(k)}}gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindBuffer(gl.ARRAY_BUFFER,pos);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);ctx.drawImage(cv,0,0,480,480);return true}catch(e){gpu=false;return false}}
 // Canvas fallback for file:// or devices without WebGL: same UV mesh sampled at lower density.
 function drawCPU(ctx,im,v,c){const step=2, n=N+1,cut=headBoundary(data[c])/16;let pts=(x,y)=>{let i=(y*n+x)*2;return [v[i],v[i+1]]};const triangle=(a,b,c,A,B,C)=>{let dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;if(Math.abs(det)<.001)return;let u=B[0]-A[0],w=B[1]-A[1],j=C[0]-A[0],k=C[1]-A[1],aa=(u*ey-j*dy)/det,bb=(w*ey-k*dy)/det,cc=(j*dx-u*ex)/det,dd=(k*dx-w*ex)/det;ctx.save();ctx.beginPath();let center=[(A[0]+B[0]+C[0])/3,(A[1]+B[1]+C[1])/3];for(let [i,p] of [A,B,C].entries()){let x=p[0]+(p[0]-center[0])*.022,y=p[1]+(p[1]-center[1])*.022;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.clip();ctx.transform(aa,bb,cc,dd,A[0]-aa*a[0]-cc*a[1],A[1]-bb*a[0]-dd*a[1]);ctx.drawImage(im,0,0,480,480);ctx.restore()};for(let y=cut;y<N;y+=step)for(let x=0;x<N;x+=step){if(x+step<4||x>26||y>28)continue;let a=[x/N*480,y/N*480],b=[(x+step)/N*480,y/N*480],c=[x/N*480,(y+step)/N*480],d=[b[0],c[1]],A=pts(x,y),B=pts(x+step,y),C=pts(x,y+step),D=pts(x+step,y+step);triangle(a,b,c,A,B,C);triangle(b,d,c,B,D,C)}let A=pts(0,0),B=pts(N,0),C=pts(0,cut),height=cut*16;ctx.save();ctx.transform((B[0]-A[0])/480,(B[1]-A[1])/480,(C[0]-A[0])/height,(C[1]-A[1])/height,A[0],A[1]);let sourceH=Math.min(im.height,Math.round(im.height*(height+.6)/480));ctx.drawImage(im,0,0,im.width,sourceH,0,0,480,sourceH/im.height*480);ctx.restore()}
 let cpuCanvas=null;
 function render(i,a,t){if(!i.tex)return;let ctx=i.ctx,sc=i.cv.width/480;ctx.setTransform(sc,0,0,sc,0,0);ctx.clearRect(0,0,480,480);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=clamp(a.alpha);let v=vertices(i.c,a,renderVertices),tex=(a.face>.4?i.happy:a.face<-.4?i.sad:null)||i.tex;const pixiDrawn=pixiMesh.draw(ctx,tex,v);i.cv.dataset.motionRenderer=pixiDrawn?'pixi':'legacy';if(!pixiDrawn&&!drawGPU(ctx,tex,v)){if(!cpuCanvas||cpuCanvas.width!==i.cv.width)cpuCanvas=canvas(i.cv.width);let cc=cpuCanvas.getContext("2d");cc.setTransform(sc,0,0,sc,0,0);cc.clearRect(0,0,480,480);cc.globalAlpha=1;cc.imageSmoothingEnabled=true;cc.imageSmoothingQuality="high";drawCPU(cc,tex,v,i.c);ctx.drawImage(cpuCanvas,0,0,480,480)}if(i.iconImage){let crown=i.icon==='crown',sz=crown?42:32,x=crown?219:322,y=crown?26:85+4*Math.sin(t*2.8);ctx.save();ctx.translate(a.x,a.y);ctx.translate(240,205);ctx.rotate(rad(a.head*.6));ctx.translate(-240,-205);ctx.drawImage(i.iconImage,x,y,sz,sz);ctx.restore()}if(i.c==='zomby'){ctx.save();ctx.globalAlpha*=.36+.28*Math.sin(t*3)**2;let x=183+a.x,y=218+a.y,g=ctx.createRadialGradient(x,y,0,x,y,11);g.addColorStop(0,'#b2eaff');g.addColorStop(1,'#77baff00');ctx.fillStyle=g;ctx.fillRect(x-11,y-11,22,22);ctx.restore()}if(a.fx>.15){ctx.globalAlpha=clamp(a.alpha*a.fx*.7);ctx.fillStyle='#ffdf9c';for(let j=0;j<4;j++){let k=t*2.4+j*PI/2,x=240+Math.cos(k)*130,y=225+Math.sin(k)*95,r=3+2*Math.sin(k)**2;ctx.beginPath();ctx.moveTo(x,y-r*1.5);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r*1.5);ctx.lineTo(x-r,y);ctx.closePath();ctx.fill()}}ctx.globalAlpha=1}
 function mount(el,c,l={}){c=data[c]?c:'ruby';let key=c+JSON.stringify(l),old=instances.get(el),size=Math.min(720,Math.max(200,Math.round(Math.max(el.clientWidth,el.clientHeight,180)*Math.min(1.5,devicePixelRatio||1))));if(old?.key===key&&el.contains(old.cv)){if(Math.abs(old.cv.width-size)>120){old.cv.width=old.cv.height=size;old.renderAt=undefined}return old}let cv=canvas(size);cv.className='motion-canvas';let i={key,c,cv,ctx:cv.getContext('2d'),last:neutral(),start:0,lastTime:0};instances.set(el,i);el.classList.remove('motion-ready');el.classList.add('motion-mounted');let f=applyStatic(el,c,l,'idle',true);let fx=document.createElement('div');fx.className='motion-fx';if(f.fx){fx.style.backgroundImage=`url(${f.fx})`}else fx.hidden=true;el.replaceChildren(fx,cv);i.icon=f.icon;if(f.icon)image(`assets/ui/${f.icon}.svg`).then(im=>i.iconImage=im);texture(c,l,"happy").then(t=>i.happy=t);texture(c,l,"sad").then(t=>i.sad=t);texture(c,l).then(tex=>{if(instances.get(el)!==i||!el.contains(cv)||!tex)return;i.tex=tex;try{render(i,i.last,i.lastTime);el.classList.add('motion-ready')}catch(e){console.warn('Rig fallback',e)}});return i}
 function update(el,c,l,action,t,stamp=action,side=1){let i=mount(el,c,l);if(i.stamp!==stamp||i.action!==action||t<i.lastTime){i.from={...i.last};i.start=t;i.action=action;i.stamp=stamp}let a=sample(action,t-i.start,side);let style={ruby:1,neko:1.05,guizz:.88,meli:.77,zomby:.86}[i.c];for(let k of ['head','body','la','ra','le','re'])a[k]*=style;let f=smooth((t-i.start)/(action.startsWith('idle-')||action.startsWith('wardrobe-')?.25:.09));for(let k of Object.keys(a))a[k]=(i.from?.[k]??a[k])*(1-f)+a[k]*f;i.last=a;i.lastTime=t;if(i.renderAt===undefined||t<i.renderAt||t-i.renderAt>=1/(innerWidth<800?24:30)){i.renderAt=t;if(i.tex)try{render(i,a,t);el.classList.add('motion-ready')}catch(e){el.classList.remove('motion-ready');if(!i.reported){i.reported=true;console.warn('Rig fallback',e)}}}return a}
 return {update,mount,assets,appearance,staticLayers,applyStatic,actions,durations,sample,warm:(c,l)=>Promise.all([texture(c,l),texture(c,l,"happy"),texture(c,l,"sad")]),vertices,engine:'protected-face-30',backend:()=>pixiMesh.status().state==='ready'?'PixiJS mesh':gpu?'WebGL':'Canvas2D',pixiStatus:pixiMesh.status,pixiCanvas:pixiMesh.canvas};
})();
