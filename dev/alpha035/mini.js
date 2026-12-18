/* Orthographic character study. Draw only on changes, without reserving a GPU context. */
(function(root){
'use strict';
const cast={
 ruby:['#831333','#bf1239','#bd163a'],
 neko:['#ad2151','#8e431f','#343768'],
 guizz:['#39304d','#8347af','#6b3b95'],
 zomby:['#332b48','#4e71ad','#244477']
};
function model(id,[hair,eyes,cloth]){
 const parts=[],ink='#24192e',skin='#ffdccb',white='#fffafa',gold='#ffc968';
 const ball=(color,x,y,z,a,b,c,roll=0)=>parts.push({color,x,y,z,a,b,c,roll});
 const key=id==='neko',wizz=id==='ruby',gizz=id==='guizz',zom=id==='zomby';
 const accent=key?white:zom?'#97caff':gizz?gold:'#ff6490';
 const dark='#21192f';
 // Coordinates in head radii. The crown extends well beyond the shoulders.
 ball(hair,0,.57,-.25,1.03,1.02,.83);
 ball(skin,0,.49,0,.86,.81,.8);
 ball(cloth,0,-.52,0,.437,.45,.325);
 ball(dark,0,-.85,0,.5,.21,.375);
 ball(accent,0,-.83,0,.49,.065,.37);
 ball(ink,0,-.355,.275,.27,.085,.055);
 ball(gold,0,-.365,.34,.052,.058,.035);
 for(const s of [-1,1]){
  ball(zom?cloth:dark,s*.224,-1.19,0,.126,.352,.14);
  ball(ink,s*.23,-1.48,.057,.172,.173,.233);
  ball(accent,s*.23,-1.41,.199,.125,.027,.037);
  ball(cloth,s*.47,-.54,.01,.143,.29,.157,s*.5);
  ball(accent,s*.563,-.713,.04,.139,.052,.153,s*.5);
  ball(skin,s*.607,-.796,.063,.111,.124,.102);
  ball(skin,s*.53,-.779,.136,.053,.065,.05);
  ball(cloth,s*.11,-.368,.343,.119,.075,.049,-s*.35);
  // Cheeks, lashes and highlights.
  ball('#ffabac',s*.49,.186,.605,.119,.046,.03);
  ball(white,s*.327,.435,.704,.204,.227,.071);
  ball(ink,s*.316,.46,.76,.158,.222,.057);
  ball(eyes,s*.316,.443,.783,.139,.195,.056);
  ball(ink,s*.316,.493,.819,.079,.136,.038);
  ball(white,s*.316-.045,.552,.853,.048,.056,.021);
  ball(white,s*.316+.059,.339,.842,.024,.022,.016);
  ball(ink,s*.351,.632,.76,.219,.042,.071,s*.05);
  ball(ink,s*.344,.78,.703,.137,.019,.028,-s*.12);
  ball(hair,s*.825,.636,.133,.219,.676,.41,s*.21);
  ball(hair,s*.831,.244,.056,.156,.38,.254,s*.66);
  ball(hair,s*.672,1.057,.352,.24,.535,.314,s*.5);
  ball(hair,s*.434,1.21,.512,.294,.445,.233,s*.42);
  ball(hair,s*.17,1.207,.676,.254,.436,.212,s*.45);
  ball(zom&&s===1?white:accent,s*.48,1.279,.726,.123,.028,.029,s*-.38);
  if(key){
   ball(white,s*.883,.55,.12,.215,.315,.29);
   ball('#ffe3f2',s*.633,1.401,-.04,.216,.32,.157,-s*.52);
   ball('#e487a3',s*.633,1.421,.062,.146,.213,.12,-s*.52);
  }
  if(gizz||zom)for(let i=0;i<4;i++){
   ball(hair,s*(.904+.054*Math.sin(i*2)),.1+i*.24,-.09,.228,.289,.32,s*(i%2?-.61:.61));
  }
  if(zom){
   for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    ball('#393449',s*.323+.253*Math.cos(a),.448+.18*Math.sin(a),.894,.023,.023,.023);
   }
   ball(cloth,s*.36,-.897,-.245,.22,.56,.12,s*.29);
  }
 }
 if(zom)ball(ink,0,.477,.897,.104,.02,.018);
 ball(hair,0,1.277,.318,.59,.355,.423);
 ball(hair,.04,1.047,.771,.146,.337,.12,.42);
 if(zom){
  for(let i=0;i<12;i++)ball('#e0d4e8',.20+.15*Math.sin(i*.31),1.5-i*.05,.56+i*.026,.053,.088,.069);
  ball('#111326',-.565,-.195,.286,.16,.2,.154,-.2);
  ball('#21223a',-.61,-.052,.335,.145,.131,.154);
  ball('#b7a3e5',-.716,-.048,.42,.086,.033,.046);
  ball('#60caff',-.65,-.024,.485,.024,.023,.018);
 }
 if(gizz){
  for(const side of [-1,1]){
   ball(gold,side*.46,-.796,.144,.059,.047,.042);
   ball(ink,side*.223,-1.385,.045,.164,.19,.174);
   ball(gold,side*.223,-1.29,.207,.048,.047,.028);
  }
 }
 if(wizz){
  for(let i=-2;i<=2;i++)ball('#77495d',i*.151,-.923,.305-.024*i*i,.015,.083,.02,i*.124);
  ball(ink,0,-.54,.303,.086,.081,.032);
  ball('#ed5d74',0,-.54,.329,.046,.043,.018);
 }
 if(key){
  ball(white,0,-.585,.29,.21,.185,.056);
  for(const side of [-1,1])ball(white,side*.947,.547,.36,.113,.233,.09);
 }
 for(let i=-5;i<=5;i++)ball('#943950',i*.019,.113+i*i*.0013,.728,.017,.014,.02);
 return parts;
}
// Intersect each camera ray with a rotated ellipsoid. The nearest surface
// determines both depth and the gradient used for toon lighting.
function render(parts,angle,n,pixels){
 const depth=new Float32Array(n*n).fill(-10),scale=n/3.65;
 const co=Math.cos(angle),si=Math.sin(angle);
 for(const {x,y,z,a,b,c,color,roll} of parts){
  const cx=x*co+z*si,cz=z*co-x*si,r=Math.max(a,b,c);
  const u=Math.cos(roll),v=Math.sin(roll);
  const X=[co*u/a,-co*v/b,si/c],Y=[v/a,u/b,0],Z=[-si*u/a,si*v/b,co/c];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const xx=dot(X,X),xy=dot(X,Y),xz=dot(X,Z),yy=dot(Y,Y),yz=dot(Y,Z),zz=dot(Z,Z);
  const rgb=parseInt(color.slice(1),16);
  const left=Math.max(0,Math.floor(n/2+(cx-r)*scale)),right=Math.min(n,n/2+(cx+r)*scale);
  for(let j=Math.max(0,Math.floor(n/2-(y+r)*scale));j<Math.min(n,n/2-(y-r)*scale);j++){
   const dy=(n/2-j)/scale-y;
   for(let i=left;i<right;i++){
    const dx=(i-n/2)/scale-cx,k=j*n+i;
    const q=xz*dx+yz*dy,d=q*q-zz*(xx*dx*dx+2*xy*dx*dy+yy*dy*dy-1);
    if(d<0)continue;
    const dz=(Math.sqrt(d)-q)/zz;
    if(cz+dz<=depth[k])continue;
    depth[k]=cz+dz;
    const nx=xx*dx+xy*dy+xz*dz,ny=xy*dx+yy*dy+yz*dz,nz=Math.sqrt(d);
    const light=(-.36*nx+.65*ny+.66*nz)/Math.sqrt(nx*nx+ny*ny+nz*nz);
    const shade=light<-.15?.64:light<.25?.81:1,glint=light>.91?19:0;
    for(let h=0;h<3;h++)pixels[k*4+h]=((rgb>>(16-8*h))&255)*shade+glint;
    pixels[k*4+3]=255;
   }
  }
 }
 for(let k=n;k<depth.length-n;k++){
  if(depth[k]===-10)continue;
  if(depth[k]-Math.min(depth[k-1],depth[k+1],depth[k-n],depth[k+n])>.22)
   pixels.set([37,22,46,255],4*k);
 }
}
if(typeof module!=='undefined'){module.exports={cast,model,render};return;}
const by=id=>document.getElementById(id),room=by('miniRoom'),canvas=room.querySelector('canvas');
const fields=['miniHair','miniEyes','miniCloth'].map(by),turn=by('miniTurn');
let artist,frame;
function draw(){
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>{
  if(!room.open)return;
  const ctx=canvas.getContext('2d'),n=canvas.width;
  const image=ctx.createImageData(n,n);
  render(model(artist,fields.map(el=>el.value)),turn.value*Math.PI/180,n,image.data);
  ctx.putImageData(image,0,0);
 });
}
function reset(){
 fields.forEach((el,i)=>el.value=cast[artist][i]);
 turn.value=0;draw();
}
by('miniOpen').onclick=()=>{
 artist=by('closetCast').querySelector('.selected .closet-art')?.dataset.paintChar||'ruby';
 by('miniTitle').textContent=by('wardrobeName').textContent+' · Chibi 3D';
 room.showModal();reset();
};
by('miniReset').onclick=reset;
room.oninput=draw;
room.addEventListener('close',()=>cancelAnimationFrame(frame));
})(globalThis);
