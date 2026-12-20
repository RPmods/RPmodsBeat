/* WebGL note layer driven by the same chart clock as the compatibility renderer. */
(function(root){"use strict";
const dirs=["left","up","down","right"],angles={left:-Math.PI/2,up:0,down:Math.PI,right:Math.PI/2},colors={left:"#e96ab0",down:"#79d1c4",up:"#87a9ef",right:"#ff996b"};
function project(n,t,hit,speed,width,size,held,order=dirs,distance=null){
 const x=(order.indexOf(n.d)+.5)*width/4;
 const y=held?hit:hit-(distance?distance(n.t):(n.t-t)*speed)*(n.rush||1);
 const end=n.t+(n.hold||0),tailY=hit-(distance?distance(end):(end-t)*speed);
 return {x,y,tailY,tailW:size*.45,tailH:Math.max(0,y-tailY)};
}
let app=null,loading=null,layer=null,tailLayer=null,noteLayer=null,noteArt=null,trail=null;
const cache=new Map(),active=new Map(),free=[];
let resizeObserver=null,measure=true;
function watchSize(target){
 if(!root.ResizeObserver)return;
 resizeObserver=new root.ResizeObserver(()=>{measure=true});
 resizeObserver.observe(target);
}
let failed=false,lastW=0,lastH=0,frame=0;
function enabled(){return root.RPBRenderPreferences?root.RPBRenderPreferences.enabled("notes"):new URLSearchParams(location.search).get("rpb-pixi")==="1"}
function fallback(e){failed=true;resizeObserver?.disconnect();reset();app?.canvas.remove();cache.clear();root.RPBRenderPreferences?.reportNotes("fallback");console.warn("RPB Pixi fallback",e?.message||e);return false}
function loadNoteArt(){
 // A file:// image can be drawn in 2D, but its canvas cannot be uploaded to WebGL.
 if(location.protocol==="file:")return Promise.resolve(null);
 return new Promise(resolve=>{
  const image=new Image();
  const timeout=setTimeout(()=>resolve(null),1500);
  image.onload=()=>{clearTimeout(timeout);resolve(image)};
  image.onerror=()=>{clearTimeout(timeout);resolve(null)};
  image.src="assets/ui/illustrated/rhythm-key.png";
 });
}
function warm(target){
 if(!enabled()||failed)return Promise.resolve(false);if(app)return Promise.resolve(true);if(loading)return loading;
 layer=target;root.RPBRenderPreferences?.reportNotes("loading");loading=(async()=>{try{const [P,art]=await Promise.all([root.RPBRenderPreferences.loadPixi(),loadNoteArt()]);noteArt=art;const instance=new P.Application();await instance.init({width:1,height:1,backgroundAlpha:0,preference:["webgl"],antialias:false,resolution:Math.min(root.devicePixelRatio||1,2),autoDensity:true,autoStart:false,sharedTicker:false});app=instance;app.stop();tailLayer=new P.Container();noteLayer=new P.Container();app.stage.addChild(tailLayer,noteLayer);app.canvas.className="rpb-note-canvas";app.canvas.hidden=true;app.canvas.setAttribute("aria-hidden","true");app.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();fallback(Error("WebGL context lost"))});target.append(app.canvas);watchSize(target);root.RPBRenderPreferences?.reportNotes("ready");return true}catch(e){return fallback(e)}})();return loading;
}
function texture(dir,label,hold,sync,held){
 const key=[dir,label,hold,sync,held].join("|");if(cache.has(key))return cache.get(key);
 const cv=document.createElement("canvas");cv.width=cv.height=128;
 const c=cv.getContext("2d"),grad=c.createLinearGradient(0,0,128,128);
 grad.addColorStop(0,colors[dir]);grad.addColorStop(1,"#29324f");
 c.beginPath();
 if(c.roundRect)c.roundRect(3,3,122,122,18);else c.rect(3,3,122,122);
 if(noteArt){
  c.drawImage(noteArt,0,0,128,128);
  c.save();c.globalCompositeOperation="source-atop";c.globalAlpha=.71;c.fillStyle=grad;c.fill();c.restore();
 }else{c.fillStyle=grad;c.fill();}
 c.strokeStyle=held?"#fff6c1":hold?"#ffdd96":sync?"#f4c9ff":colors[dir];c.lineWidth=hold||held?5:2;c.stroke();
 // Draw the bevel and twin edge lights once per texture, never per frame.
 c.save();c.clip();
 const gloss=c.createLinearGradient(0,0,0,128);
 gloss.addColorStop(0,"#ffffff50");gloss.addColorStop(.46,"#ffffff06");gloss.addColorStop(1,"#060e2c85");
 c.fillStyle=gloss;c.fillRect(0,0,128,128);
 c.fillStyle="#ffffffc9";c.fillRect(39,9,50,3);
 c.fillStyle=colors[dir];c.fillRect(28,117,72,4);
 c.restore();
 c.shadowColor="#090e2d";c.shadowBlur=5;c.shadowOffsetY=3;
 // A fixed vector arrow keeps stroke weight independent of installed fonts.
 c.save();c.translate(64,label?52:64);c.rotate(angles[dir]);
 if(label)c.scale(.82,.82);
 c.beginPath();c.moveTo(0,-31);c.lineTo(29,-2);c.lineTo(21,6);
 c.lineTo(6,-9);c.lineTo(6,30);c.lineTo(-6,30);
 c.lineTo(-6,-9);c.lineTo(-21,6);c.lineTo(-29,-2);c.closePath();
 c.fillStyle="#fff";c.fill();c.restore();
 c.textAlign="center";c.textBaseline="middle";c.fillStyle="#fff";
 if(label){c.font="bold 22px sans-serif";c.fillText(String(label).slice(0,8),64,100,112)}
 const tex=root.PIXI.Texture.from(cv);cache.set(key,tex);return tex;
}
function holdTrail(){
 if(trail)return trail;
 const art=document.createElement("canvas");art.width=32;art.height=64;
 const ctx=art.getContext("2d"),gradient=ctx.createLinearGradient(0,0,32,0);
 gradient.addColorStop(0,"#ffffff12");gradient.addColorStop(.23,"#ffffff8c");
 gradient.addColorStop(.5,"#fff");gradient.addColorStop(.77,"#ffffff8c");gradient.addColorStop(1,"#ffffff12");
 ctx.fillStyle=gradient;ctx.fillRect(0,0,32,64);trail=root.PIXI.Texture.from(art);
 return trail;
}
function acquire(id){
 let entry=active.get(id);
 if(entry)return entry;
 entry=free.pop();
 if(!entry){
  const P=root.PIXI,tail=new P.Sprite(holdTrail()),note=new P.Sprite(P.Texture.EMPTY);
  tail.anchor.set(.5,0);note.anchor.set(.5);tailLayer.addChild(tail);noteLayer.addChild(note);entry={tail,note,frame:0};
 }
 entry.note.visible=true;active.set(id,entry);return entry;
}
function release(id,entry){entry.note.visible=entry.tail.visible=false;active.delete(id);free.push(entry)}
function reset(){measure=true;for(const [id,entry] of active)release(id,entry);layer?.classList.remove("rpb-pixi-active");if(app?.canvas)app.canvas.hidden=true}
function draw(notes,from,to,t,hit,speed,size,hold,order,keyLabel,distance=null){
 if(!enabled()){if(layer?.classList.contains('rpb-pixi-active'))reset();return false}if(!app||failed||!layer)return false;
 try{
 // Avoid synchronous layout reads after the HUD changes. Re-measure on
 // resize, on re-entry into a match and when recovering from a hidden layer.
 if(!app.canvas.isConnected){layer.append(app.canvas);measure=true}
 if(from>=to&&!active.size&&app.canvas.hidden)return true;
 if(measure||!resizeObserver){
  const w=layer.clientWidth,h=layer.clientHeight;
  if(!w||!h){reset();return false}
  if(w!==lastW||h!==lastH){app.renderer.resize(w,h);lastW=w;lastH=h}
  measure=false;
 }
 const width=lastW;
 frame++;
 for(let i=from;i<to;i++){
  const n=notes[i];if(!n||n.done)continue;
  const entry=acquire(n.id),held=n.holding||hold?.n===n,p=project(n,t,hit,speed,width,size,held,order,distance);
  entry.frame=frame;
  const tex=texture(n.d,keyLabel(n.d),!!n.hold,n.teamWidth>1,held);
  if(entry.note.texture!==tex||entry.size!==size){
   entry.note.texture=tex;entry.note.width=entry.note.height=entry.size=size;
  }
  entry.note.position.set(p.x,p.y);entry.note.tint=n.rush?0xffda84:0xffffff;
  entry.tail.visible=!!n.hold&&p.tailH>0;
  if(!entry.tail.visible)continue;
  entry.tail.tint=held?0xffe7a6:colors[n.d];entry.tail.alpha=held?.95:.62;
  entry.tail.position.set(p.x,p.tailY);entry.tail.width=p.tailW;entry.tail.height=p.tailH;
 }
 for(const [id,entry] of active)if(entry.frame!==frame)release(id,entry);
 // Hide the last frame once during breaks. Empty tracks need no GPU submission.
 if(!active.size){if(!app.canvas.hidden)app.canvas.hidden=true;return true}
 if(app.canvas.hidden)app.canvas.hidden=false;
 if(!layer.classList.contains("rpb-pixi-active"))layer.classList.add("rpb-pixi-active");
 app.render();return true
 }catch(e){return fallback(e)}
}
const api={project,warm,draw,reset,status:()=>!enabled()?"dom":failed?"fallback":app?"pixi-webgl":loading?"loading":"dom",
 snapshot:()=>({frames:frame,notes:active.size,holds:[...active.values()].filter(entry=>entry.tail.visible).length,pooled:free.length})};
if(typeof module!=="undefined")module.exports=api;else root.RPBPixiNotes=api;
})(typeof window!=="undefined"?window:globalThis);
