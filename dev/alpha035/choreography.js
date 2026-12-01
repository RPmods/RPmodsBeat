/* Key poses in rig pixels and joint degrees. Timing is in seconds on the caller's clock. */
(function(root, factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.RPBChoreography=api;
})(typeof globalThis!=="undefined"?globalThis:this,()=>{
 "use strict";
 const neutral=()=>({x:0,y:0,body:0,head:0,la:0,ra:0,le:0,re:0,legs:0,blink:0,alpha:1,fx:0,look:0,face:0});
 const clips={
  "strike-left":[
   [0,{x:2,head:1,ra:-4}],
   [.045,{x:5,y:3,body:2,head:2,la:-7,le:7}],
   [.13,{x:-23,y:-5,body:-10,head:-6,la:36,le:-12,ra:-12,look:-.7,fx:.85}],
   [.22,{x:-11,y:-2,body:-5,head:-2,la:25,le:-16,ra:-6,look:-.4,fx:.26}],
   [.36,{x:3,y:2,body:1,head:1,la:-3,ra:5}],
   [.48,{}]
  ],
  "strike-up":[
   [0,{y:1}],
   [.055,{y:8,body:4,head:5,la:-13,ra:13,legs:8}],
   [.15,{y:-31,body:-2,head:-7,la:32,ra:-34,le:-12,re:12,legs:4,fx:.85}],
   [.26,{y:-13,head:-3,la:15,ra:-16,legs:6,fx:.22}],
   [.40,{y:5,body:3,head:4,legs:9}],
   [.53,{}]
  ],
  "strike-down":[
   [0,{}],
   [.06,{y:-5,head:-3,la:6,ra:-6}],
   [.14,{y:21,body:9,head:8,la:-23,ra:23,le:10,re:-10,legs:10,fx:.7}],
   [.27,{y:7,body:3,head:3,la:-6,ra:6,legs:6}],
   [.41,{y:-2,head:-1}],
   [.5,{}]
  ],
  "ready-beat":[
   [0,{}],
   [.18,{y:4,head:4,body:2,la:-5,ra:5}],
   [.43,{y:-4,head:-3,body:-1,la:4,ra:-4,face:.26}],
   [.72,{}],[1,{}]
  ],
  recovery:[
   [0,{}],
   [.10,{x:-6,y:6,body:-5,head:-4,la:10,ra:-3,face:-1}],
   [.25,{x:-3,y:9,body:4,head:7,la:-5,ra:5,face:-.85}],
   [.46,{y:2,head:4,look:.35,face:-.28}],
   [.66,{y:-2,head:-2,face:.35,fx:.20}],
   [.83,{}]
  ],
  release:[
   [0,{y:3,head:1}],
   [.12,{y:-11,head:-6,la:17,ra:-17,le:-12,re:12,face:.75,fx:.72}],
   [.28,{y:-6,head:-2,la:10,ra:-10,face:.60,fx:.38}],
   [.42,{y:2,body:1,head:1}],
   [.58,{}]
  ],
  combo:[
   [0,{}],
   [.12,{y:-5,head:-4,face:.75,fx:.55}],
   [.32,{y:-7,head:-6,face:1,fx:.95}],
   [.52,{y:2,head:2,face:.75,fx:.32}],
   [.74,{}]
  ],
  greet:[
   [0,{}],
   [.20,{x:3,y:2,body:2,head:4,ra:-13,re:9}],
   [.49,{x:-3,y:-5,body:-3,head:-5,ra:-29,re:-16,face:.85}],
   [.68,{x:-4,y:-3,body:-3,head:1,ra:-31,re:12,face:1}],
   [.88,{x:-4,y:-4,body:-3,head:-4,ra:-29,re:-17,face:1}],
   [1.08,{y:-3,head:1,ra:-28,re:9,face:.75}],
   [1.35,{y:2,body:2,head:4,ra:-9,re:-5,face:.42}],
   [1.72,{}]
  ],
  "wardrobe-bow":[
   [0,{}],[.37,{y:-3,body:-2,head:-3,la:5,ra:-5,face:.42}],
   [.86,{y:15,body:7,head:8,la:-8,ra:8,legs:4}],
   [1.30,{y:12,body:6,head:7,la:-8,ra:8}],
   [1.82,{y:-4,body:-2,head:-3,la:6,ra:-6,face:.75}],[2.18,{}],[4.7,{}]
  ],
  "wardrobe-spin":[
   [0,{}],[.36,{x:-7,y:4,body:-5,head:-3,la:-9,ra:9}],
   [.74,{x:14,y:-10,body:7,head:6,la:25,ra:18,look:1,fx:.66}],
   [1.02,{x:2,y:-6,body:3,head:-4,la:12,ra:-17,look:-1,fx:.54}],
   [1.34,{x:-7,y:4,body:-5,head:3,la:-12,ra:9}],
   [1.72,{y:-4,head:-3,ra:-20,re:-12,face:.8,fx:.35}],[2.45,{}],[4.7,{}]
  ],
  "reward-rare":[
   [0,{y:10,head:4,alpha:.50}],
   [.26,{y:-8,head:-4,ra:-10,face:.86,fx:.4}],
   [.58,{y:2,head:2,ra:-5,face:.63}],
   [.94,{face:.45}]
  ],
  "reward-elite":[
   [0,{y:12,head:5,alpha:.35}],
   [.24,{y:6,head:2,la:-10,ra:9,alpha:.9}],
   [.51,{y:-19,head:-6,body:-3,la:24,ra:-24,le:-13,re:13,face:1,fx:1}],
   [.78,{y:5,head:1,body:3,la:9,ra:-13,face:.9,fx:.55}],
   [1.05,{x:5,y:-3,head:-5,ra:-24,re:8,face:.9,fx:.44}],
   [1.44,{head:1,ra:-12,face:.72,fx:.15}],
   [1.82,{face:.52}]
  ],
  victory:[
   [0,{}],
   [.25,{y:7,head:4,body:3,la:-9,ra:11}],
   [.58,{y:-22,head:-5,body:-3,la:24,ra:-28,le:-18,re:18,face:1,fx:1}],
   [.86,{y:5,head:2,body:2,la:16,ra:-17,face:1,fx:.66}],
   [1.18,{x:6,y:-5,body:5,head:-4,la:12,ra:-29,le:-8,re:-15,face:.95,fx:.66}],
   [1.55,{x:4,y:-2,body:4,head:3,la:7,ra:-24,re:8,face:.9,fx:.35}],
   [2.14,{x:2,y:-1,head:-3,la:5,ra:-12,face:.75,fx:.2}],
   [3.6,{face:.55}]
  ],
  defeat:[
   [0,{}],[.35,{y:9,body:4,head:8,la:-6,ra:6,face:-1}],
   [.98,{y:6,body:3,head:5,face:-.72}],
   [1.65,{y:2,body:1,head:2,ra:-6,look:.45,face:-.33}],
   [2.45,{y:-2,head:-2,ra:-8,look:.32,face:.46}],
   [3.1,{face:.25}]
  ],
  "victory-idle":[
   [0,{face:.65}],[.6,{y:-8,body:-3,head:4,ra:-20,face:1,fx:.65}],
   [1.2,{y:1,head:-3,ra:-13,face:.8}],[1.9,{x:4,y:-5,body:3,la:16,face:.95,fx:.45}],[2.8,{face:.65}]
  ],
  "defeat-idle":[
   [0,{face:-.35,head:3}],[.8,{y:4,body:2,head:6,la:-5,ra:5,face:-.65}],
   [1.8,{y:-2,head:-2,look:.4,ra:-9,face:.2}],[3.4,{face:-.35,head:3}]
  ]
 };
 // Five independent loops. Each begins and ends in the same stance.
 // These values are joint angles, not scale changes to the character art.
 const artists={
  ruby:{period:3.8,blink:1.6,settle:1.12,idle:[
   [0,{}],[.55,{x:-5,y:2,head:4,ra:8}],[1,{x:-7,y:-6,body:-4,head:-4,la:12,ra:10}],
   [1.62,{x:-1,y:1,head:3}],[2.18,{x:7,y:2,body:4,head:-3,la:-7}],
   [2.8,{x:4,y:-5,body:2,head:4,ra:-12}],[3.8,{}]],
   greet:[[0,{}],[.18,{x:-4,y:3,head:4,ra:6}],[.43,{y:-10,head:-5,ra:-31,re:-14,face:1,fx:.7}],
    [.68,{x:3,y:-2,head:3,ra:-26,re:20,face:1}],[.92,{ra:-31,re:-18,face:.85}],
    [1.16,{ra:-28,re:13,face:.84}],[1.44,{y:2,head:3,ra:-8,face:.65}],[1.86,{}]]},
  neko:{period:3.25,blink:.7,settle:1.22,idle:[
   [0,{}],[.31,{y:3,body:3,head:-4,la:-6}],[.65,{x:7,y:-11,body:3,head:5,la:14,ra:-13}],
   [1.11,{x:5,y:1,head:1}],[1.55,{x:-3,y:3,body:-3,head:-4}],
   [1.96,{x:-7,y:-10,body:-3,head:6,la:10,ra:-14}],[2.52,{x:-4,y:-2,head:-2}],[3.25,{}]],
   greet:[[0,{}],[.15,{x:3,y:7,head:5,la:6,ra:-6}],[.38,{x:-4,y:-21,head:-6,la:25,ra:-24,le:-14,face:1,fx:.85}],
    [.63,{y:5,head:5,la:23,le:14,face:.95}],[.86,{y:-8,head:1,la:30,le:-19,face:1}],
    [1.13,{x:3,head:-5,la:26,le:17,face:.9}],[1.45,{head:2,la:8,face:.6}],[1.87,{}]]},
  guizz:{period:4.5,blink:2.35,settle:.95,idle:[
   [0,{}],[.7,{x:4,y:2,body:2,head:-2}],[1.52,{x:9,y:-3,body:6,head:-6,ra:-15,re:11,look:.65}],
   [2.24,{x:8,y:-2,body:4,head:-3,ra:-10}],[3.16,{x:-3,y:2,body:-2,head:4,look:-.3}],[4.5,{}]],
   greet:[[0,{}],[.24,{x:4,y:3,body:4,head:4}],[.53,{x:-5,y:-5,body:-5,head:-6,ra:-29,re:16,face:.75,fx:.55}],
    [.85,{x:-4,y:-2,head:-3,ra:-24,re:8,look:.6,face:.92}],[1.19,{y:2,head:5,ra:-19,re:13,face:.75}],
    [1.6,{x:2,ra:4,head:-2,face:.34}],[1.91,{}]]},
  meli:{period:5.05,blink:1.25,settle:.68,idle:[
   [0,{}],[.8,{x:-2,y:-2,head:4,la:4}],[1.56,{x:-4,y:-4,body:-3,head:6,look:-.5,la:7}],
   [2.46,{x:-1,head:1}],[3.34,{x:3,y:-3,body:3,head:-6,ra:-6,look:.5}],
   [4.36,{x:1,y:-1,head:-2}],[5.05,{}]],
   greet:[[0,{}],[.24,{x:2,y:-4,head:-3,la:8,ra:-9,face:.59}],[.58,{y:13,body:7,head:8,la:-12,ra:12,blink:1}],
    [.88,{y:10,body:5,head:7,la:-8,ra:8,blink:.8}],[1.23,{y:-5,head:-5,la:18,le:-16,face:1,fx:.46}],
    [1.52,{head:1,la:15,le:10,face:.8}],[1.94,{}]]},
  zomby:{period:5.4,blink:3.05,settle:.83,idle:[
   [0,{}],[.85,{x:4,y:-2,body:3,head:-3}],[1.67,{x:6,y:-4,body:5,head:-6,ra:-11,look:.85}],
   [2.48,{x:5,y:-2,body:3,head:-3}],[3.41,{x:-4,y:1,body:-3,head:6,look:-.6}],
   [4.32,{x:-2,head:3}],[5.4,{}]],
   greet:[[0,{}],[.24,{x:-3,y:2,body:-3,head:3,look:-.9}],[.52,{x:5,y:-4,body:4,head:-5,ra:-14,re:-14,face:.83,fx:.64}],
    [.82,{x:6,body:4,head:-3,ra:-22,re:10,face:1,fx:.62}],[1.11,{head:6,y:6,ra:-14,blink:.9,face:.63}],
    [1.46,{y:-3,head:-3,ra:-8,face:.75}],[1.94,{}]]}
 };
 const durations=Object.fromEntries(Object.entries(clips).map(([key,frames])=>[key,frames.at(-1)[0]]));
 const aliases={"strike-right":"strike-left","wardrobe-wave":"greet",perfect:"combo",miss:"recovery"};
 const clipTime=time=>Number.isFinite(time)?Math.max(0,time):0;
 function interpolate(frames,t){
  const index=frames.findIndex(frame=>frame[0]>t);
  if(index<0)return {...neutral(),...frames.at(-1)[1]};
  const [start,from]=frames[index-1], [end,to]=frames[index];
  const fraction=(t-start)/(end-start),ease=fraction*fraction*(3-2*fraction);
  const pose=neutral();
  for(const axis of Object.keys(pose)){
   const a=from[axis]??pose[axis],b=to[axis]??pose[axis];
   pose[axis]=a+(b-a)*ease;
  }
  return pose;
 }
 function sample(action,time){
  const frames=clips[aliases[action]||action];
  if(!Array.isArray(frames))return null;
  const pose=interpolate(frames,action.endsWith('-idle')?clipTime(time)%frames.at(-1)[0]:clipTime(time));
  if(action==="strike-right"){
   for(const axis of ["x","body","head","look"])pose[axis]=-pose[axis]||0;
   [pose.la,pose.ra]=[-pose.ra||0,-pose.la||0];
   [pose.le,pose.re]=[-pose.re||0,-pose.le||0];
  }
  return pose;
 }
 function artist(action,character,time,clock,base){
  const style=artists[character]||artists.ruby,t=clipTime(time);
  const loop=action==="idle-lobby"||action==="idle-breathe";
  const greet=action==="greet"||action==="wardrobe-wave";
  const pace=loop? t%style.period : t;
  let pose=base;
  if(loop){
   pose=interpolate(style.idle,pace);
   if(action==="idle-breathe")for(const axis of ["x","y","head","body","la","ra","le","re"])pose[axis]*=.45;
  }else if(greet)pose=interpolate(style.greet,pace);
  const blinkClock=(clipTime(clock)+style.blink)%5.3;
  const blink=Math.max(0,1-Math.abs(blinkClock-4.7)/.105);
  const second=character==="neko"?Math.max(0,1-Math.abs(blinkClock-4.96)/.09):0;
  pose.blink=Math.max(pose.blink,blink,second);
  // Lag the hair a beat behind the head. Keep the displacement clear of the face.
  const lag=loop?interpolate(style.idle,(pace+style.period-.19)%style.period).head:
   greet?interpolate(style.greet,Math.max(0,t-.15)).head:pose.head*Math.cos(t*12);
  pose.hair=Math.max(-4,Math.min(4,(lag-pose.head)*.44*style.settle));
  return pose;
 }
 function hold(direction,time){
  const t=clipTime(time),breath=Math.sin(t*5.5),intro=Math.min(1,t/.14);
  const lateral=direction==="left"?-1:direction==="right"?1:0;
  const lift=direction==="up"?-5:direction==="down"?5:1;
  return {...neutral(),x:lateral*6*intro,y:(lift+breath*1.6)*intro,head:(lateral*4+breath*2)*intro,
   body:lateral*4*intro,la:(11-lateral*8)*intro,ra:(-11-lateral*8)*intro,le:-8*intro,re:8*intro,
   look:lateral*.5,face:.42*intro,fx:(.25+.2*breath)*intro};
 }
 function mixCombo(pose,t){
  const accent=sample("combo",t);
  pose.y+=accent.y;pose.head+=accent.head;
  pose.face=Math.max(pose.face,accent.face);pose.fx=Math.max(pose.fx,accent.fx);
 }
 return {sample,hold,mixCombo,artist,idlePeriod:character=>(artists[character]||artists.ruby).period,duration:name=>Number(durations[aliases[name]||name])||0};
});
