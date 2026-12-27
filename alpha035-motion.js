/* RPmods Beat — continuous, shared-vertex avatar surface.
   One complete costume texture in Canvas and WebGL; no destructive limb cutouts.
   The historical mesh sampler remains available for compatibility diagnostics. */
'use strict';
window.CherryMotion=(()=>{
 const PI=Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},rad=x=>x*PI/180;
 const data=window.CBRigData, choreography=window.RPBChoreography;
 const assetRoot=globalThis.document?.currentScript?.dataset?.assetRoot||'';
 const stagePoses=globalThis.document?.currentScript?.hasAttribute('data-stage-poses')===true;
 const imgs=new Map(),textures=new Map(),instances=new WeakMap();
 const textureWeights=new Map();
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
 const loadImage=url=>new Promise(resolve=>{
  const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);
  im.src=assetRoot+url;if(im.complete)resolve(im.naturalWidth?im:null);
 });
 const image=url=>{
  if(!imgs.has(url)){imgs.set(url,loadImage(url));if(imgs.size>64)imgs.delete(imgs.keys().next().value);}
  return imgs.get(url);
 };
 const variants={hair:['plum','ocean','emerald','peach','silver','rose'],eyes:['aqua','amber','violet','emerald','rose']};
 const materials={
  'hair-glacier-indigo':['hair-ocean','hue-rotate(21deg) saturate(1.3) brightness(1.08)'],
  'hair-copper-ember':['hair-peach','hue-rotate(345deg) saturate(1.36) brightness(1.10)'],
  'hair-orchid-glass':['hair-plum','hue-rotate(30deg) saturate(1.28) brightness(1.22)']
 };
 const fixedWinter=(c,l={})=>!!data[c]&&l.cloth==='winter-'+c;
 const winterIcons={'winter-snowflake':'snowflake','winter-bell':'bell','winter-candy':'candy','winter-halo':'snowflake'};
 const encore=['exotic-aurora-pulse','legend-solar-arc','legend-prism-bloom'];
 const accessoryImage=icon=>winterIcons[icon]?`assets/ui/winter/${winterIcons[icon]}.svg`:icon==='encore-crescent'?'assets/ui/encore/crescent-clip.webp':`assets/ui/${icon}.svg`;
 const icons=['crown','moon','heart','notes','bow','encore-crescent',...Object.keys(winterIcons)];
 function appearance(c,l={}){let outfit=l.accessory?.startsWith('fx-')?l.accessory.slice(3):'original';if(outfit.startsWith('zomby-')&&c!=='zomby')outfit='original';let icon=(icons.includes(l.accessory)?l.accessory:null);let fx=l.accessory==='winter-halo'?'assets/ui/winter/halo.svg':encore.includes(outfit)?'assets/ui/encore/aurora-ring.webp':outfit==='exotic-galaxy'?`assets/ui/galaxy-${c}.svg`:outfit.startsWith('zomby-')||outfit.startsWith('legend-')?`assets/ui/${outfit}.svg`:l.accessory==='aura'?'assets/ui/aura.svg':null;return {outfit,icon,fx,cloth:l.cloth||'original'}}
 function assets(c,l={},hd=false){
  c=data[c]?c:'ruby';
  if(c==='ruby'&&l.cloth==='shark')return ['assets/rig/ruby/shark.webp?v=afterglow3'];
  if(fixedWinter(c,l)){
   const version=c==='ruby'?'winter-wallpapers1':c==='meli'?'fuyu2':'winter-fit2';
   return [`assets/skins/winter/${hd?'hd/':''}${c}.webp?v=${version}`];
  }
  const path=`assets/rig/${c}/`,layers=[path+(hd?'base-hd.webp':'base.png')];
  if(c==='meli')return layers.map(url=>url+'?v=fuyu2');
  for(const slot of ['hair','eyes']){
   const value=l[slot],layer=slot+'-'+value;
   if(materials[layer])layers.push(path+materials[layer][0]+(hd?'-hd.webp':'.png'));
   else if(variants[slot].includes(value))layers.push(path+layer+(hd?'-hd.webp':'.png'));
  }
  // Retired provisional winter overlay; keep existing cosmetic IDs and base recolor.
  // Retired shared bolero overlay: it obscured the original costume.
  return layers.map(url=>url+(c==='ruby'&&url.includes('/eyes-')?'?v=encore2':'?v=avatar4'));
 }
 function staticLayers(c,l={},pose='idle',includeFx=true,hd=false){let v=appearance(c,l),a=assets(c,l,hd).reverse(),sizes=a.map(()=> 'contain'),positions=a.map(()=> 'center');if(v.icon){a.unshift(accessoryImage(v.icon));sizes.unshift('11% auto');positions.unshift(v.icon==='crown'?'50% 3%':'77% 25%')}if(v.fx&&includeFx){a.push(v.fx);sizes.push('contain');positions.push('center')}return {imgs:a,sizes,positions,...v}}
 function styleCostume(el,look,urls=look.imgs,sizes=look.sizes,positions=look.positions){
  el.dataset.outfit=look.outfit;
  el.dataset.costume=look.cloth;
  el.style.removeProperty('--orbit-image');
  el.style.setProperty('--equipped-size',sizes.join(','));
  el.style.setProperty('--equipped-position',positions.join(','));
  el.style.backgroundImage=urls.map(url=>`url("${assetRoot+url}")`).join(',')||'none';
  el.style.backgroundSize=sizes.join(',');
  el.style.backgroundPosition=positions.join(',');
  el.style.backgroundRepeat='no-repeat';
 }
 const staticCostumes=new WeakMap();
 function applyStatic(el,c,l,pose='idle',includeFx=true,hd=hdFor(el)){
  const look=staticLayers(c,l,pose,includeFx,hd);
  const layers=assets(c,l,hd),key=[hd,l.cloth,l.hair,l.eyes,...look.imgs].join('|');
  const plainImage=layers.length===1&&!fixedWinter(c,l)&&c!=='meli'&&(c!=='ruby'||l.cloth==='shark')&&!fabricFor(c,l);
  let state=staticCostumes.get(el);
  if(!state||!el.contains(state.display)){
   if(plainImage){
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
  if(plainImage){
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
   styleCostume(el,look,[fixedWinter(c,l)?assets(c,{},hd)[0]:layers[0]],['contain'],['center']);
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
 // Paired collar and sole landmarks in a 300-unit square, per artist.
 // A uniform transform keeps the width of sleeves independent of head ornaments.
 const tailoring={
  ruby: [146,280,146,290, 'M0 161 H121 L130 146 Q150 148 170 146 L179 161 H300 V300 H0Z'],
  neko: [143,280,113,292, 'M0 114 H118 Q150 112 182 114 H300 V300 H0Z'],
  guizz:[152,280,116,287, 'M0 120 H122 Q150 114 178 120 H300 V300 H0Z'],
  zomby:[133,280,118,288, 'M0 112 H124 Q150 123 176 112 H300 V300 H0Z']
 };
 function tailorWinter(c,source,portrait,hd){
  const [neck,floor,collar,sole,seam]=tailoring[c];
  const size=hd?1536:768,cv=canvas(size),ctx=cv.getContext('2d');
  const k=(floor-neck)/(sole-collar);
  ctx.scale(size/300,size/300);
  ctx.imageSmoothingQuality='high';
  ctx.save();
  if(c==='ruby'){
   // Preserve the tapered side locks while excluding the old shoulder straps.
   ctx.clip(new Path2D('M0 0H300V159H176L166 148H134L124 159H0Z'));
  }else{ctx.beginPath();ctx.rect(0,0,300,neck+6);ctx.clip();}
  ctx.drawImage(portrait,0,0,300,300);ctx.restore();
  ctx.translate(150,neck);ctx.scale(k,k);ctx.translate(-150,-collar);
  ctx.clip(new Path2D(seam));ctx.drawImage(source,0,0,300,300);
  return cv;
 }
 // Material swatches are colors, never sprites. Map the original cloth's
 // luminance to a shadow, midtone and highlight in one cached texture bake.
 const swatches={
  mint:[0x102d31,0x42baa3,0xbfefcf],violet:[0x201541,0x7853cd,0xe0c9ff],
  gold:[0x4e2d1f,0xd89434,0xffe9a4],rose:[0x511d3c,0xdf639b,0xffd4df],
  blue:[0x142453,0x386ccf,0xb9eaff],crimson:[0x401524,0xc12946,0xffb79e],
  galaxy:[0x121740,0x1383a2,0x90ffed],'lunar-brocade':[0x331b39,0x994662,0xffc989],
  'stage-regalia':[0x211139,0x613a98,0xfac983],'legend-rose':[0x381526,0xb13362,0xffc3ca],
  'legend-nebula':[0x19173f,0x6952c1,0xf4c1ff],'epic-ocean':[0x09274b,0x147fae,0xacfafa],
  'epic-dream':[0x321d54,0x9f55cd,0xffdaff],'aurora-weave':[0x102c3f,0x1da596,0xceffbe],
  'solar-velvet':[0x48212c,0xc66131,0xffdd75],'prism-silk':[0x271f4e,0xa14fc3,0xffcbe6],
  'zomby-astral':[0x351932,0xaa443d,0xffdf95],'zomby-night':[0x101332,0x413987,0xc6c8ff],
  'zomby-nexus':[0x102755,0x2189be,0xaafaff],'zomby-void':[0x251543,0x713a8f,0xecbeff],
  'zomby-starmap':[0x111d48,0x455dad,0xdedfff]
 };
 function fabricFor(c,l){
  const id=l.cloth;
  if(typeof id!=='string'||!Object.hasOwn(swatches,id)||(id.startsWith('zomby-')&&c!=='zomby'))return null;
  return swatches[id];
 }
 const fabricTables=new Map();
 function fabricTable(colors){
  if(fabricTables.has(colors))return fabricTables.get(colors);
  const table=new Uint8ClampedArray(256*3),ramp=[0,...colors,0xffffff],stops=[0,44,113,204,255];
  for(let lum=0;lum<256;lum++){
   let i=0;while(lum>stops[i+1])i++;
   const u=(lum-stops[i])/(stops[i+1]-stops[i]);
   for(let k=0;k<3;k++){
    const shift=16-8*k,lo=(ramp[i]>>shift)&255,hi=(ramp[i+1]>>shift)&255;
    table[lum*3+k]=lo+(hi-lo)*u;
   }
  }
  fabricTables.set(colors,table);
  return table;
 }
 // Top seams in native 768 px coordinates. The collar follows the inner
 // lapels and falls *below* the loose hair, including Gizz's long side curls.
 const seams={
  ruby:[[208,436],[300,417],[321,404],[352,409],[390,406],[426,409],[458,404],[482,417],[560,436]],
  neko:[[208,430],[284,387],[350,371],[420,371],[494,390],[560,430]],
  guizz:[[208,482],[306,456],[320,438],[330,409],[343,414],[355,416],[367,416],[371,421],[404,421],[408,416],[421,416],[431,413],[440,409],[450,435],[465,455],[560,482]],
  zomby:[[208,397],[270,360],[332,332],[363,334],[390,351],[415,334],[458,333],[502,382],[560,422]]
 };
 const hems={ruby:573,neko:566,guizz:724,zomby:736};
 const edges={};
 function clothEdges(c){
  if(edges[c])return edges[c];
  const points=seams[c],result=new Float32Array(768);
  for(let j=1;j<points.length;j++){
   const [x0,y0]=points[j-1],[x1,y1]=points[j];
   for(let x=x0;x<x1;x++)result[x]=y0+(y1-y0)*(x-x0)/(x1-x0);
  }
  return edges[c]=result;
 }
 function fabricStrength(c,x,y,r,g,b,lum,edge){
  // Keep transparent contours, ink, hardware, warm skin and white stitches.
  if(y<edge||lum<10||lum>234)return 0;
  let pigment=smooth((b-g+6)/8);
  if(c==='ruby'){
   // Crimson sleeves, burgundy pleats and dark stockings are distinct fabrics.
   if(y<460) pigment*=smooth((r-g-6)/25);
   if(y>518) pigment*=smooth((b-r+27)/15);
  }else if(c==='neko'){
   // The navy jacket is bluer than either the pink strands or the undershirt.
   const jacket=smooth((b-r-6)/13)*smooth((g-r+12)/10);
   const skirt=smooth((g-r+26)/12);
   pigment*=jacket+(skirt-jacket)*smooth((y-445)/12);
  }else if(c==='guizz'){
   // Retain the gold trim and the neutral black straps.
   pigment*=smooth((b-r+12)/13);
  }
  const depth=smooth((y-edge)/4)*smooth((hems[c]-y)/9);
  return pigment*depth*smooth((lum-10)/24)*smooth((234-lum)/80);
 }
 // Restore Wizz's plain bodice in the source pixels, before choosing a dye.
 // Follow each row of satin, retaining its shading and untouched outline.
 function bodice(data,w,left,top,scale){
  const at=(x,y)=>((y-top)*w+x-left)*4;
  for(let y=414*scale;y<438*scale;y++){
   const dy=((y+.5)/scale-426)/12;
   const radius=(23-8*dy*dy)*scale,cx=390*scale;
   for(let x=Math.floor(cx-radius);x<=cx+radius;x++){
    const amount=smooth((radius-Math.abs(x-cx))/(3*scale))*smooth((1-Math.abs(dy))*7);
    const i=at(x,y),u=(x-cx+24*scale)/(48*scale);
    for(let k=0;k<3;k++){
     const a=data[at(366*scale,y)+k],b=data[at(414*scale,y)+k];
     data[i+k]+=((1-u)*a+u*b-data[i+k])*amount;
    }
   }
  }
 }
 function dyeBase(ctx,size,c,colors){
  const scale=size/768,edge=clothEdges(c);
  const [x,y,w,h]=(colors?[208,328,352,hems[c]-328]:[360,412,60,28]).map(n=>n*scale);
  const source=ctx.getImageData(x,y,w,h),rgba=source.data;
  if(c==='ruby')bodice(rgba,w,x,y,scale);
  if(colors){
   const table=fabricTable(colors);
   for(let row=0;row<h;row++){
    const sy=(y+row+.5)/scale;
    for(let col=0,i=row*w*4;col<w;col++,i+=4){
     if(rgba[i+3]<16)continue;
     const sx=Math.floor((x+col)/scale),r=rgba[i],g=rgba[i+1],b=rgba[i+2];
     const lum=(r*3+g*5+b*2+5)/10|0;
     const weight=fabricStrength(c,sx,sy,r,g,b,lum,edge[sx]);
     if(!weight)continue;
     for(let k=0;k<3;k++)rgba[i+k]+=(table[lum*3+k]-rgba[i+k])*weight;
    }
   }
  }
  ctx.putImageData(source,x,y);
 }

 function festivalTexture(src,l){
  if(!src)return null;
  const size=src.width;
  const palette={rose:0xff79ba,crimson:0xde204d,silver:0xe8ecff,plum:0x913bb5,ocean:0x328bdf,
   peach:0xff9851,emerald:0x29cc99,aqua:0x51ddee,amber:0xffb43a,violet:0x9961ed,mint:0x42ddb9,
   gold:0xffcd61,blue:0x4977ee,galaxy:0x28b6be,'lunar-brocade':0xffc681,'stage-regalia':0x9a74ff,
   'legend-rose':0xff4781,'legend-nebula':0x7856ef,'epic-ocean':0x38b9ee,'epic-dream':0xab54ce,
   'solar-velvet':0xe59939,'aurora-weave':0x40d3ce,'prism-silk':0xde5cd1,'orchid-glass':0xd382ff,
   'copper-ember':0xcf6529,'glacier-indigo':0x686dff};
  if(!palette[l.eyes]&&!palette[l.cloth]&&!palette[l.hair])return src;
  const cv=canvas(size),ctx=cv.getContext('2d');
  ctx.drawImage(src,0,0);
  const colors=fabricFor('meli',l),table=colors&&fabricTable(colors);
  const pixels=ctx.getImageData(0,0,size,size),rgba=pixels.data;
  // Blend dye through the midtones. Preserve highlights and ink instead of
  // switching abruptly between the original pigment and a flat RGB multiplier.
  const leftCurl=[[193,21],[212,22],[224,32],[233,43],[240,38],[248,30],[255,36],[263,48],[270,46]],rightCurl=
    [[193,20],[212,20],[224,36],[233,37],[242,29],[251,35],[260,41],[266,33],[271,48]];
  const scale=480/size;
  for(let i=0;i<rgba.length;i+=4){
   if(!rgba[i+3])continue;
   const x=(i/4%size+.5)*scale,y=(Math.floor(i/4/size)+.5)*scale;
   if(y>349)break;
   const dx=Math.abs(x-240),r=rgba[i],g=rgba[i+1],b=rgba[i+2];
   const lum=(r*3+g*5+b*2)/10;
   const iris=((x-(x<244?220:268))/11)**2+((y-150)/12)**2;
   const eye=iris<1.3;
   // Ribbon tails share the lilac dye of the kimono.
   if(y<194&&dx>54&&lum>105&&dx>Math.min(90,54+(y-86)*.55))continue;
   // Trace both curl tips separately. Their highlights are lighter than the
   // shadows of the kimono, so luminance alone cannot separate these regions.
   const edges=x<244?leftCurl:rightCurl;
   let edge=0;
   if(y>=193&&y<271){
    const j=edges.findIndex(pt=>pt[0]>y);
    if(j>0){const [a,m]=edges[j-1],[b,n]=edges[j];edge=m+(n-m)*(y-a)/(b-a);}
   }
   const curl=y>=193&&y<271&&Math.abs(x-244)>edge&&
    (y<222||y<241&&dx>52||y<255&&dx>73||lum<100&&b>r);
   const hair=y<193||curl;
   const silk=!eye&&!hair&&y>196;
   const tint=palette[eye?l.eyes:hair?l.hair:l.cloth];
   if(!tint||!(eye||hair||silk))continue;
   const strength=eye?smooth((1.3-iris)*3)*smooth((b-g)/32):
    hair?smooth((b-g)/20)*smooth((b-r+13)/17):
    smooth((b-g)/29)*smooth((b-r+8)/22);
   if(!strength)continue;
   const tone=clamp(lum/255);
   const mid=silk ? .74 : .38;
   const shadow=Math.min(1,tone/mid),shine=clamp((tone-mid)/(1-mid));
   for(let k=0;k<3;k++){
    const dye=(tint>>(16-8*k))&255;
    const value=silk&&table?table[Math.round(lum)*3+k]:dye*shadow+(255-dye)*shine;
    rgba[i+k]+=(value-rgba[i+k])*strength;
   }
  }
  ctx.putImageData(pixels,0,0);
  return cv;
 }
 function texture(c,l,hd=false){
  const urls=assets(c,l,hd);
  const key=c==='meli'?JSON.stringify([urls,l.hair,l.eyes,l.cloth]):fixedWinter(c,l)?['winter',c,hd,l.hair,l.eyes,...urls].join('|'):[l.cloth,l.hair,...urls].join('|');
  if(textures.has(key)){
   const cached=textures.get(key);
   textures.delete(key);textures.set(key,cached);
   return cached;
  }
  const pending=Promise.all(urls.map(image)).then(async ims=>{
   if(c==='meli'){
    const source=ims[0]||await image(assets(c,l,!hd)[0]);
    try{return festivalTexture(source,l)}catch(error){if(error.name==='SecurityError')return source;throw error}
   }
   if(fixedWinter(c,l)){
    const source=ims[0]||await image(assets(c,l,!hd)[0]);
    // Winter artwork has its own scale and neckline. Use the same collar
    // and sole anchors for the base look and every hair or eye tint.
    const head=await texture(c,{hair:l.hair,eyes:l.eyes,cloth:'original'},hd);
    return head&&source?tailorWinter(c,source,head,hd):head;
   }
   if(!ims[0]&&hd)ims[0]=await image(assets(c,l)[0]);
   if(!ims[0])return null;
   const modularTop=c==='ruby'&&l.cloth!=='shark';
   const colors=fabricFor(c,l);
   if(!modularTop&&!colors&&ims.filter(Boolean).length===1)return ims[0];
   const size=hd?1536:768,cv=canvas(size),ctx=cv.getContext('2d');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(ims[0],0,0,size,size);
   if(modularTop||colors){
    try{dyeBase(ctx,size,c,colors)}catch(error){
     // Local file origins can deny readback. Keep the intact original.
     if(error.name!=='SecurityError')throw error;
    }
   }
   ctx.globalCompositeOperation='source-atop';
   for(const [index,im] of ims.entries()){
    if(!index||!im)continue;
    const slot=urls[index].split('/').pop().split('-')[0];
    ctx.filter=materials[slot+'-'+l[slot]]?.[1]||'none';
    ctx.drawImage(im,0,0,size,size);
   }
   ctx.filter='none';
   ctx.globalCompositeOperation='source-over';
   return cv;
  });
  textures.set(key,pending);
  // A 1536px surface costs four times as much as a 768px thumbnail.
  textureWeights.set(key,hd?4:1);
  let used=0;
  for(const id of textures.keys())used+=textureWeights.get(id);
  while(used>32&&textures.size>1){
   const id=textures.keys().next().value;
   used-=textureWeights.get(id);textureWeights.delete(id);textures.delete(id);
  }
  pending.then(result=>{
   if(!result&&textures.get(key)===pending){textures.delete(key);textureWeights.delete(key);}
  },()=>{if(textures.get(key)===pending){textures.delete(key);textureWeights.delete(key);}});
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
    const root=rootPoint(a,x,y);
    out[index++]=root[0];out[index++]=root[1];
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
 function drawCanvasSurface(ctx,tex,points,triangles){
  const padding=.65/(ctx.getTransform().a||1);
  for(const {i,j,l,u0,v0,du1,dv1,du2,dv2,det} of triangles){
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
 function drawCanvasActor(ctx,tex,a,c){
  drawCanvasSurface(ctx,tex,surfaceVertices(c,a),occupiedTriangles(tex));
 }

 // WizzSv: compose the equipped look once, then cut two rigid sprite images.
 // All coordinates use the existing 480x480 artwork reference. No vertex mesh.
 // Rigid image pieces for all artists. Keep one fixed reference canvas and scale.
 const spriteParts=new Map();
 let legacyDiagnostics=false;
 const spriteMode=()=>!legacyDiagnostics;
 const spriteCut=c=>(window.RPBCharacterRegions?.[c]||[[0,0],[480,0],[480,data[c].neck[1]],[0,data[c].neck[1]]]).slice(2);
 function spriteBoundary(c,x){const cut=spriteCut(c);for(let k=1;k<cut.length;k++){const a=cut[k-1],b=cut[k];if(x<=a[0]&&x>=b[0])return a[1]+(b[1]-a[1])*(a[0]-x)/(a[0]-b[0]||1);}return data[c].neck[1];}
 // Keep the rigid cut within the collar overlap even at the edge of long hair.
 function spriteAngle(a){return clamp((a.head||0)*.23+(a.look||0)*.32,-1.45,1.45);}
 function spriteRoot(ctx,c,a){ctx.translate(240+a.x,data[c].floor+a.y);ctx.rotate(rad(clamp(a.body,-5,5)*.72));ctx.translate(-240,-data[c].floor);}
 function spriteRootPoint(c,a,x,y){const p=rot(x,y,[240,data[c].floor],clamp(a.body,-5,5)*.72);return [p[0]+a.x,p[1]+a.y];}
 // Authored eye aperture contours, in original 480-unit coordinates. No legacy blink file.
 // These are conservative overlays; preserve hair, eyebrows, glasses and original iris on open frames.
 // Eye contours traced against the actual 768px base images, then mapped
 // into the existing 480-unit reference. Do not touch the head silhouette.
 // Each path follows the visible eye aperture, including the lash only where
 // it is not occluded by hair or glasses. Skin samples come from the same face.
 const eyelids={
  ruby:{skin:['#f5c5b7','#f9d6c8'],eyes:[
   {path:'M 294 284 Q 309 267 331 264 Q 353 262 368 280 L 375 289 Q 366 313 354 321 Q 335 330 316 321 Q 300 310 294 284 Z',line:[302,295,333,308,367,293],samples:[[318,254],[337,329]]},
   {path:'M 409 285 Q 425 264 447 264 Q 470 265 485 281 Q 481 309 463 320 Q 444 329 426 319 Q 416 309 409 285 Z',line:[415,294,447,308,478,293],samples:[[449,253],[447,330]]}]},
  neko:{skin:['#f4c7b8','#ffddce'],eyes:[
   {path:'M 297 282 Q 309 265 332 261 Q 353 260 367 275 L 375 284 Q 366 307 350 315 Q 333 323 316 315 Q 301 305 297 282 Z',line:[303,289,335,302,366,286],samples:[[324,249],[340,323]]},
   {path:'M 405 280 Q 422 261 443 261 Q 466 262 479 281 Q 473 305 457 315 Q 439 323 421 314 Q 412 303 405 280 Z',line:[412,287,442,301,472,287],samples:[[440,249],[441,324]]}]},
  guizz:{skin:['#f3c7bc','#ffded0'],eyes:[
   {path:'M 300 315 Q 314 307 334 309 L 354 315 L 358 326 Q 351 338 337 341 Q 318 344 309 334 Z',line:[306,319,331,332,353,324],samples:[[329,298],[332,348]]},
   {path:'M 403 315 Q 425 304 449 307 L 465 311 Q 461 331 447 339 Q 428 346 413 335 Z',line:[409,321,435,333,458,316],samples:[[428,298],[435,348]]}]},
  zomby:{skin:['#f1c5b8','#f9d7c8'],eyes:[
   {path:'M 338 267 Q 352 260 374 262 L 394 267 Q 391 279 382 284 Q 364 291 350 284 Q 342 279 338 267 Z',line:[342,270,365,280,390,269],samples:[[358,252],[367,290]]},
   {path:'M 427 268 Q 443 263 462 263 L 474 269 Q 468 282 457 286 Q 441 290 431 282 Z',line:[431,270,450,282,469,269],samples:[[449,254],[451,292]]}]}
 };
 function eyePaths(c){return eyelids[c].eyes.map(e=>new Path2D(e.path));}
 function sampleSkin(ctx,x,y,f,fallback){
  try{
   const data=ctx.getImageData(Math.round(x*f)-1,Math.round(y*f)-1,3,3).data,colors=[];
   for(let k=0;k<data.length;k+=4){const [r,g,b,a]=data.subarray(k,k+4);if(a>245&&r>160&&g>100&&b>90&&r>=g&&r-b<125)colors.push([r,g,b]);}
   if(!colors.length)return fallback;
   const avg=[0,1,2].map(k=>Math.round(colors.reduce((sum,p)=>sum+p[k],0)/colors.length));
   return 'rgb('+avg.join(',')+')';
  }catch{return fallback;}
 }
 function eyelidFrame(c,parts,state){
  if(!parts||state==='open')return null;
  if(parts.frames.has(state))return parts.frames.get(state);
  const base=parts.head.cv,f=base.width/768,cv=document.createElement('canvas');
  // Small transparent overlay only; no duplicate head texture or full-face fade.
  const x=275,y=250,w=230,h=96;
  cv.width=Math.ceil(w*f);cv.height=Math.ceil(h*f);
  const ctx=cv.getContext('2d'),sc=base.getContext('2d');
  ctx.setTransform(f,0,0,f,-x*f,-y*f);
  const design=eyelids[c],paths=eyePaths(c),half=state==='half';
  design.eyes.forEach((e,index)=>{
   if(state==='wink-left'&&index!==0||state==='wink-right'&&index!==1)return;
   const [lx,ly,mx,my,rx,ry]=e.line;
   const top=sampleSkin(sc,...e.samples[0],f,design.skin[0]),bottom=sampleSkin(sc,...e.samples[1],f,design.skin[1]);
   ctx.save();ctx.clip(paths[index]);
   const grad=ctx.createLinearGradient(0,ly-18,0,my+14);
   grad.addColorStop(0,top);grad.addColorStop(1,bottom);ctx.fillStyle=grad;
   if(half){
    // Upper eyelid travels down over the original iris. Lower eye remains untouched.
    const offset=-8;ctx.beginPath();ctx.moveTo(lx-18,ly-40);ctx.lineTo(rx+18,ry-40);
    ctx.lineTo(rx+18,ry+offset);ctx.quadraticCurveTo(mx,my+offset,lx-18,ly+offset);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(lx,ly+offset);ctx.quadraticCurveTo(mx,my+offset,rx,ry+offset);
   }else{
    ctx.fillRect(x,y,w,h);
    ctx.beginPath();ctx.moveTo(lx,ly);ctx.quadraticCurveTo(mx,my,rx,ry);
   }
   ctx.strokeStyle=c==='zomby'?'#342e3b':'#39232d';
   ctx.lineWidth=c==='zomby'?3:3.7;ctx.lineCap='round';ctx.stroke();ctx.restore();
  });
  // Preserve the exact source alpha, including hair/face borders.
  ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='destination-in';
  ctx.drawImage(base,x*f,y*f,cv.width,cv.height,0,0,cv.width,cv.height);
  const patch={cv,x:x*480/768,y:y*480/768,w:cv.width*480/base.width,h:cv.height*480/base.width};
  parts.frames.set(state,patch);return patch;
 }
 function drawEyeFrame(ctx,c,parts,state){
  ctx.drawImage(parts.head.cv,0,0,480,parts.head.height);
  const patch=eyelidFrame(c,parts,state);
  if(patch)ctx.drawImage(patch.cv,patch.x,patch.y,patch.w,patch.h);
 }
 // Browser regression helper: verify eye patch pixels never extend beyond
 // the two traced apertures (and only one aperture for a wink).
 function auditEyeFrame(el,state){
  const i=instances.get(el);if(!i?.parts)return null;
  const patch=eyelidFrame(i.c,i.parts,state);if(!patch)return {pixels:0,outside:0};
  const cv=patch.cv,ctx=cv.getContext('2d'),pixels=ctx.getImageData(0,0,cv.width,cv.height).data;
  const f=i.parts.head.cv.width/768,paths=eyePaths(i.c),probe=document.createElement('canvas').getContext('2d');
  let count=0,outside=0;
  for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
   if(pixels[(y*cv.width+x)*4+3]<16)continue;
   count++;
   const px=patch.x*768/480+(x+.5)/f,py=patch.y*768/480+(y+.5)/f;
   const allowed=paths.some((path,index)=>(state!=='wink-left'||index===0)&&(state!=='wink-right'||index===1)&&[-1,0,1].some(dx=>[-1,0,1].some(dy=>probe.isPointInPath(path,px+dx,py+dy))));
   if(!allowed)outside++;
  }
  return {pixels:count,outside};
 }
 function spritePieces(c,tex){
  if(spriteParts.has(tex))return spriteParts.get(tex);
  const cut=spriteCut(c),size=tex.width,scale=size/480;
  const top=Math.min(...cut.map(p=>p[1]))-9,bottom=Math.max(...cut.map(p=>p[1]))+2;
  const piece=(head)=>{
   const cv=document.createElement('canvas'),origin=head?0:top;
   cv.width=size;cv.height=Math.ceil((head?bottom:480-top)*scale);
   const ctx=cv.getContext('2d');ctx.setTransform(scale,0,0,scale,0,-origin*scale);
   ctx.beginPath();
   if(head){ctx.moveTo(0,0);ctx.lineTo(480,0);for(const [x,y] of cut)ctx.lineTo(x,y);}
   else{ctx.moveTo(0,480);ctx.lineTo(480,480);for(const [x,y] of cut)ctx.lineTo(x,y-8);}
   ctx.closePath();ctx.clip();ctx.drawImage(tex,0,0,480,480);
   return {cv,origin,height:cv.height/scale};
  };
  const parts={body:piece(false),head:piece(true),frames:new Map()};
  spriteParts.set(tex,parts);if(spriteParts.size>5)spriteParts.delete(spriteParts.keys().next().value);
  return parts;
 }
 function applySpriteHead(ctx,m,a){ctx.translate(...m.neck);ctx.rotate(rad(spriteAngle(a)));ctx.translate(-m.neck[0],-m.neck[1]);}
 function eyeState(c,t,action,elapsed,subtle=false){
  if(subtle)return 'open';
  if((action==='greet'||action==='wardrobe-wave')&&elapsed>=.54&&elapsed<.76)return Math.floor(Math.max(0,t-elapsed))%2===0?'wink-left':'wink-right';
  const phase=((t+({ruby:1.1,neko:2.4,guizz:3.7,zomby:4.5}[c]||0))%5.6+5.6)%5.6;
  if(phase<.065||phase>=.16&&phase<.225)return 'half';
  if(phase<.16)return 'closed';
  return 'open';
 }
 function drawSpriteActor(ctx,i,a,t){
  const {c,tex,parts}=i,m=data[c];
  ctx.save();spriteRoot(ctx,c,a);
  if(!parts){ctx.drawImage(tex,0,0,480,480);i.cv.dataset.eyeFrame='original';}
  else{
   ctx.drawImage(parts.body.cv,0,parts.body.origin,480,parts.body.height);
   ctx.save();applySpriteHead(ctx,m,a);
   const state=eyeState(c,t,i.action,Math.max(0,t-i.start),i.subtle);
   drawEyeFrame(ctx,c,parts,state);i.cv.dataset.eyeFrame=state;ctx.restore();
  }
  ctx.restore();
 }
 function spritePoint(c,a,x,y){const p=y<=spriteBoundary(c,x)?rot(x,y,data[c].neck,spriteAngle(a)):[x,y];return spriteRootPoint(c,a,p[0],p[1]);}
 function spritePose(a){
  a.x=clamp(a.x,-78,78);a.y=clamp(a.y,-32,25);a.body=clamp(a.body,-5,5);
  a.head=clamp(a.head,-7,7);a.blink=0;a.hair=0;
  for(const k of ['la','ra','le','re','legs'])a[k]=0;
  return a;
 }
 // Label the active gesture for the stage controls and browser audit.
 function gestureFrame(action,age,combo=false,subtle=false){
  if(subtle)return -1;
  if(combo)return 1;
  if(/^(miss|recovery|defeat|fail-)/.test(action))return age<.48?2:-1;
  if(/^(perfect|victory|cheer-|reward-|idle-excited)/.test(action))return age<.95?1:-1;
  if(action.startsWith('sustain-'))return 0;
  if(action.startsWith('strike-')||action==='release')return age<.26?0:-1;
  if(/^(entry|greet|wardrobe-)/.test(action))return age<.85?3:-1;
  return -1;
 }
 function authoredRoot(ctx,i,a){
  const reduced=i.subtle?.32:1;
  const pixels=i.cv.width/480;
  if(i.compositeStage){ctx.setTransform(pixels,0,0,pixels,0,0);return;}
  const x=Math.round(clamp(a.x*.38,-10,10)*reduced*pixels);
  const y=Math.round(clamp(a.y*.38,-11,8)*reduced*pixels);
  ctx.setTransform(pixels,0,0,pixels,x,y);
 }
 function updateStageTransform(i,a){
  // Move the complete canvas so the pose and equipped accessories move together.
  // Transforming the canvas also leaves room beyond its drawing bounds.
  let {stageX=0,stageY=0,stageTurn=0}=a;
  if(i.compositeStage){
   // A canvas-space offset rotates with the sprite. CSS translate precedes rotate.
   const dx=Math.round(clamp(a.x*.38,-10,10)*i.cv.width/480)*100/i.cv.width;
   const dy=Math.round(clamp(a.y*.38,-11,8)*i.cv.width/480)*100/i.cv.width;
   const rad=stageTurn*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
   stageX+=dx*cos-dy*sin;stageY+=dx*sin+dy*cos;
  }
  if(!i.subtle&&(stageX||stageY||stageTurn)){
   if(!i.cv.style.transformOrigin)i.cv.style.transformOrigin='50% 85%';
   const translate=stageX.toFixed(2)+'% '+stageY.toFixed(2)+'%';
   const rotate=stageTurn.toFixed(2)+'deg';
   if(i.lastTranslate!==translate)i.cv.style.translate=i.lastTranslate=translate;
   if(i.lastRotate!==rotate)i.cv.style.rotate=i.lastRotate=rotate;
  }else if(i.cv.style.translate){
   i.lastTranslate=i.lastRotate=null;
   i.cv.style.translate='';
   i.cv.style.rotate='';
   i.cv.style.transformOrigin='';
  }
  if(i.cv.dataset.eyeFrame!=='original')i.cv.dataset.eyeFrame='original';
  const gesture=['idle','hit','celebration','miss','greeting'][i.stageFrame+1];
  if(i.cv.dataset.poseImage!==gesture)i.cv.dataset.poseImage=gesture;
 }
 // Five authored keyframes per direction. Interpolate position/rotation, never scale or opacity.
 const strikeFrames={
  left:[[0,0,0,0,0],[.06,2,2,1,1],[.15,-10,-3,-5,-6],[.27,-6,-1,-3,-3],[.44,0,0,0,0]],
  right:[[0,0,0,0,0],[.06,-2,2,-1,-1],[.15,10,-3,5,6],[.27,6,-1,3,3],[.44,0,0,0,0]],
  up:[[0,0,0,0,0],[.06,0,4,0,2],[.15,0,-24,-1,-6],[.29,0,-9,1,-2],[.46,0,0,0,0]],
  down:[[0,0,0,0,0],[.06,0,-3,-1,-2],[.15,0,9,4,6],[.28,0,4,2,3],[.44,0,0,0,0]]
 };
 function strikePose(action,t){const frames=strikeFrames[action.replace(/^strike-/,'')];if(!frames)return null;const b=frames.findIndex(f=>f[0]>t);if(b<0)return neutral();const l=frames[Math.max(0,b-1)],r=frames[b],q=smooth(clamp((t-l[0])/(r[0]-l[0]||1)));const a=neutral();['x','y','body','head'].forEach((key,j)=>a[key]=l[j+1]+(r[j+1]-l[j+1])*q);return a;}
 function wizzPoint(a,x,y){return spritePoint('ruby',a,x,y);}
 const wizzPose=spritePose,wizzAngle=spriteAngle,wizzBoundary=x=>spriteBoundary('ruby',x);
 function render(i,a,t){
  if(!i.tex)return;
  const meshRequested=!i.authored&&!i.fixedSkin&&!spriteMode()&&pixiMesh.wanted();
  const job={i,a,t,tex:i.tex,meshRequested};
  if(meshRequested&&pixiMesh.enqueue(job))return;
  commit(job);
 }
 // Reuse a 1:1 copy only on repeat paints of a downscaled costume.
 // The source is immutable per mount. Cap each copy at 4 MiB of RGBA pixels.
 function actorBitmap(i,tex){
  const size=i.cv.width;
  if(size>=tex.width||size>1024)return tex;
  if(i.bitmap?.width===size)return i.bitmap;
  if(i.bitmapSize!==size){i.bitmapSize=size;return tex;}
  const copy=canvas(size),ctx=copy.getContext('2d');
  if(!ctx)return tex;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(tex,0,0,size,size);
  i.bitmap=copy;
  return copy;
 }
 function commit({i,a,t,tex,meshRequested,sx,sy},atlas,cell){
  const opacity=clamp(a.alpha),scale=i.cv.width/480,m=data[i.c];
  if(i.authored){
   updateStageTransform(i,a);
   // Texture and sticker are immutable for this mount. CSS still updates
   // on every gesture, even if the pixel-aligned canvas can be reused.
   const k=i.compositeStage?0:(i.subtle?.32:1)*scale;
   const x=Math.round(clamp(a.x*.38,-10,10)*k),y=Math.round(clamp(a.y*.38,-11,8)*k);
   const staticArt=opacity>=.999&&!(i.glint&&a.fx>.15);
   if(staticArt&&i.paintSize===i.cv.width&&i.paintX===x&&i.paintY===y)return;
   i.paintSize=staticArt?i.cv.width:0;i.paintX=x;i.paintY=y;
  }
  let ctx=i.ctx;
  if(opacity<.999){
   if(!i.fadeSurface)i.fadeSurface=canvas(i.cv.width);
   if(i.fadeSurface.width!==i.cv.width)i.fadeSurface.width=i.fadeSurface.height=i.cv.width;
   ctx=i.fadeSurface.getContext('2d');
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,480,480);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=1;
  const rigidSprites=spriteMode()||i.fixedSkin;
  const renderer=i.authored?'stage-poses':i.fixedSkin?'winter-rigid':rigidSprites?(i.c==='ruby'?'wizz-sprites':'cast-sprites'):atlas?'pixi':meshRequested?'rigid-fallback':'rigid';
  if(i.cv.dataset.motionRenderer!==renderer)i.cv.dataset.motionRenderer=renderer;
  if(atlas)ctx.drawImage(atlas,sx,sy,cell,cell,0,0,480,480);
  else if(i.authored){
   const bitmap=actorBitmap(i,tex);
   ctx.save();authoredRoot(ctx,i,a);
   // The cached bitmap is already at native size with integral translation.
   if(bitmap!==tex)ctx.imageSmoothingEnabled=false;
   ctx.drawImage(bitmap,0,0,480,480);ctx.restore();
  }
  else if(rigidSprites)drawSpriteActor(ctx,i,a,t);
  else drawCanvasActor(ctx,tex,a,i.c);
  ctx.save();
  if(i.authored)authoredRoot(ctx,i,a);
  else if(rigidSprites){spriteRoot(ctx,i.c,a);if(i.parts)applySpriteHead(ctx,m,a);}else{applyRoot(ctx,a);applyHead(ctx,m,a);}
  const expression=(i.authored||i.fixedSkin)?null:a.face>0?i.happy:i.sad;
  // Mouth-only artwork, never blend two faces or overwrite equipped eye colors.
  if(expression&&Math.abs(a.face)>(rigidSprites&&!i.authored?.58:.18)){
   ctx.globalAlpha=rigidSprites&&!i.authored?1:smooth((Math.abs(a.face)-.18)/.64);
   ctx.drawImage(expression,0,0,480,480);
  }
  if(!rigidSprites&&i.blink&&a.blink>.28){
   ctx.globalAlpha=smooth((a.blink-.28)/.62);
   ctx.drawImage(i.blink,0,0,480,480);
  }
  if(i.iconImage){
   ctx.globalAlpha=1;
   const crown=i.icon==='crown',sz=crown?42:32;
   if(rigidSprites){
    // Use exactly the same placement as the static wardrobe composite.
    const sticker=480*.11;
    ctx.drawImage(i.iconImage,(480-sticker)*(crown?.5:.77),(480-sticker)*(crown?.03:.25),sticker,sticker);
   }else ctx.drawImage(i.iconImage,crown?219:322,crown?26:85+4*Math.sin(t*2.8),sz,sz);
  }
  ctx.restore();
  if(i.c==='zomby'&&!i.fixedSkin&&!i.authored){
   ctx.save();ctx.globalAlpha*=.36+.28*Math.sin(t*3)**2;
   const [x,y]=(rigidSprites?spriteRootPoint(i.c,a,183,218):rootPoint(a,...headPoint(m,a,183,218))),g=ctx.createRadialGradient(x,y,0,x,y,11);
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

 // Defer size reads until a real layout change. Reading every cast member
 // after writing the preceding canvas forces layout during dense sections.
 const actorSizes=new WeakMap();
 const resizeActors=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
  for(const {target} of entries)actorSizes.delete(target);
 }):null;
 function mount(el,c,l={}){
  c=data[c]?c:'ruby';
  const hd=hdFor(el),key=c+hd+spriteMode()+JSON.stringify(l),old=instances.get(el);
  const dpr=devicePixelRatio||1,preview=el.matches(heroSelector),mobile=onMobile();
  const scale=Math.min(Math.max(dpr,hd?1.65:1),mobile?1.5:2);
  let side=actorSizes.get(el);
  if(side===undefined){
   side=Math.min(el.clientWidth,el.clientHeight);
   if(resizeActors){actorSizes.set(el,side);resizeActors.observe(el);}
  }
  const size=Math.min(hd?1536:768,Math.max(144,Math.round(side*scale)));
  if(old?.key===key&&el.classList.contains('motion-mounted')&&(old.pending||el.contains(old.cv))){
   if(Math.abs(old.cv.width-size)>(preview?20:65)){old.cv.width=old.cv.height=size;old.ctx.imageSmoothingQuality=preview?'high':'medium';old.renderAt=undefined;old.paintSize=0;old.bitmap=null;old.bitmapSize=0;}
   return old;
  }
  const cv=canvas(size);
  cv.className='motion-canvas';
  cv.dataset.motionLook=JSON.stringify(l);
  cv.dataset.character=c;
  const i={el,key,c,cv,ctx:cv.getContext('2d'),last:neutral(),start:0,lastTime:0,pending:true,fixedSkin:fixedWinter(c,l),authored:stagePoses&&spriteMode(),stageFrame:-1};
  i.ctx.imageSmoothingQuality=preview?'high':'medium';
  instances.set(el,i);
  cv.dataset.textureTier=hd?'hd':'standard';
  const look=staticLayers(c,l,'idle',true,hd);
  if(!el.classList.contains('motion-ready')&&!el.querySelector('.costume-canvas:not([hidden])')){
   const base=assets(c,fixedWinter(c,l)?{}:l,hd)[0];
   styleCostume(el,look,[base],['contain'],['center']);
  }
  el.classList.add('motion-mounted');
  const fx=document.createElement('div');
  fx.className='motion-fx';
  el.dataset.costumeArtist=c;
  if(look.fx)fx.style.backgroundImage=`url(${look.fx})`;
  const hasAura=!!look.fx||i.fixedSkin||l.cloth==='shark'||/^(exotic-|legend-|zomby-)/.test(look.outfit);
  fx.hidden=!hasAura;
  if(hasAura){
   fx.classList.add('artist-aura');
   const constellation=document.createElement('span');
   constellation.className='costume-constellation';
   constellation.setAttribute('aria-hidden','true');
   const count=mobile?4:6;
   for(let j=0;j<count;j++){
    const mote=document.createElement('i');
    mote.style.setProperty('--angle',j*360/count+'deg');
    mote.style.setProperty('--delay',-j*.47+'s');
    constellation.append(mote);
   }
   fx.append(constellation);i.costumeEffects=fx;
  }
  i.icon=look.icon;
  i.outfit=look.outfit;
  const faces=(c==='meli'||i.authored||i.fixedSkin?[]:spriteMode()?['happy','sad']:['happy','sad','blink']).map(face=>faceImage(c,face).then(img=>i[face]=img));
  // Animated CSS motes leave the authored canvas reusable on idle frames.
  if(!(i.authored&&hasAura)&&(!mobile||preview))image('assets/ui/motion/beat-glint.webp').then(img=>i.glint=img);
  Promise.all([texture(c,l,hd),look.icon?image(accessoryImage(look.icon)):null,...((spriteMode()||i.fixedSkin)?faces:[])]).then(([tex,icon])=>{
   if(instances.get(el)!==i||!el.classList.contains('motion-mounted')||!tex)return;
   i.iconImage=icon;
   i.tex=tex;
   if(i.authored)i.cv.dataset.posePixels=String(tex.width);
   try{
    if(i.fixedSkin)i.cv.dataset.skinRenderer='tailored';
    else if(spriteMode()&&!i.authored){try{i.parts=spritePieces(c,tex);for(const state of ['half','closed','wink-left','wink-right'])eyelidFrame(c,i.parts,state);}catch(e){i.parts=null;console.warn('Intact sprite fallback',e);}}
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
  // Skip pose sampling on stage frames the renderer would discard.
  const previous=instances.get(el);
  if(cue.stage&&!cue.final&&previous?.renderAt!==undefined&&previous.action===action&&
     previous.stamp===stamp&&previous.c===c&&t>=previous.lastTime&&el.contains(previous.cv)){
   const hz=onMobile()?(cue.secondary?20:30):(cue.secondary?30:60);
   if(t-previous.renderAt<1/hz-.001)return;
  }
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
  const directionalStrike=(spriteMode()||i.fixedSkin)?strikePose(action,elapsed):null;
  const base=directionalStrike||(sustained?choreography?.hold(action.slice(8),elapsed):choreography?.sample(action,elapsed))||sample(action,elapsed,side);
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
  const style={ruby:1,neko:1.05,guizz:.88,meli:.84,zomby:.86}[i.c];
  for(const joint of ['head','body','la','ra','le','re'])a[joint]*=style;
  if(cue.gentle)for(const joint of ['x','y','head','body','la','ra','le','re','legs','hair'])if(Number.isFinite(a[joint]))a[joint]*=.65;
  if(cue.subtle){
   for(const joint of ['x','y','head','body','la','ra','le','re','legs','hair'])if(Number.isFinite(a[joint]))a[joint]*=.30;
   a.blink=0;
  }
  if(cue.subtle||cue.quiet)a.fx=0;
  if(i.fixedSkin){
   a.x=clamp(a.x,-25,25);a.y=clamp(a.y,-25,20);
   a.body=clamp(a.body+a.head*.35,-6,6);
   for(const joint of ['x','y','body'])a[joint]*=.42;
  }
  i.subtle=!!cue.subtle;
  const composite=!!(i.authored&&cue.stage&&!cue.subtle&&'translate' in i.cv.style);
  if(i.compositeStage!==composite){i.compositeStage=composite;i.paintSize=0;}
  const costumeEffects=i.costumeEffects;
  if(costumeEffects){
   const tier=cue.stage?window.RPBAdaptiveMotion?.tier()||0:0;
   const quiet=!!(cue.quiet||cue.subtle||document.documentElement.dataset.pulseDensity==='off');
   if(costumeEffects.hidden!==quiet)costumeEffects.hidden=quiet;
   if(i.auraTier!==tier){i.auraTier=tier;costumeEffects.dataset.tier=tier;}
  }
  if(i.authored){
   if(cue.stage){
    const strike=cue.subtle?null:(sustained?strikePose('strike-'+action.slice(8),elapsed):directionalStrike);
    const strength=cue.secondary?.75:1;
    // Match the tutorial's full-body steps, hop and duck on the intact sprite.
    a.stageX=(strike?.x??0)*.5*strength;
    a.stageY=(strike?.y??0)*(strike?.y<0?.375:.44)*strength;
    a.stageTurn=(strike?.body??0)*1.2*strength;
    if(strike&&!sustained)a.x=a.y=0;
   }
   const combo=t>=cue.combo&&t-cue.combo<.55;
   i.stageFrame=gestureFrame(action,elapsed,combo,i.subtle);
  }
  const soft=action.startsWith('idle-')||action.startsWith('wardrobe-');
  const blend=smooth((t-i.transition)/(soft?.23:.055));
  for(const axis of Object.keys(a))a[axis]=(i.from?.[axis]??a[axis])*(1-blend)+a[axis]*blend;
  if(spriteMode()||i.fixedSkin)spritePose(a);
  i.last=a;i.lastTime=t;
  const mobile=document.documentElement.dataset.device==='mobile';
  const interval=1/(mobile?(cue.secondary?20:30):cue.secondary?30:60)-.001;
  if(cue.final||i.renderAt===undefined||rewind||t-i.renderAt>=interval){
   i.renderAt=t;
   if(i.tex)try{render(i,a,t);if(!el.classList.contains('motion-ready'))el.classList.add('motion-ready');}
   catch(e){el.classList.remove('motion-ready');if(!i.reported){i.reported=true;console.warn('Rig fallback',e);}}
  }
  return a;
 }
 return {update,mount,assets,appearance,staticLayers,applyStatic,actions,durations,sample,warm:(c,l)=>Promise.all([texture(c,l,!onMobile()), ...(c==='meli'||stagePoses||fixedWinter(c,l)?[]:(spriteMode()?['happy','sad']:['happy','sad','blink']).map(face=>faceImage(c,face)))]),vertices,wizzPoint,wizzBoundary,wizzAngle,wizzPose,spritePoint,spritePose,spriteAngle,eyeState,auditEyeFrame,strikeFrames,strikePose,setLegacyDiagnostics:enabled=>{legacyDiagnostics=enabled===true;},engine:'continuous-avatar',surfaceVertices,surfaceTopology:()=>({uv:surfaceUV,indices:surfaceIndex}),backend:()=>spriteMode()?'Canvas 2D sprites':pixiMesh.status().state==='ready'?'PixiJS continuo':'Canvas 2D continuo',warmRenderer:()=>spriteMode()?Promise.resolve(false):pixiMesh.warm(),pixiStatus:pixiMesh.status,pixiCanvas:pixiMesh.canvas};
})();
