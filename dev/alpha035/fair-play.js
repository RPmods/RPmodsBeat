/* Checks the origin of gameplay input before it can affect held keys or scores. */
(function(root){
 "use strict";
 const title="Partida interrumpida";
 const message="Se detectaron entradas automatizadas. Desactiva cualquier script o macro y vuelve a intentarlo.";
 function createGuard(onExit,now=()=>performance.now()){
  const attempts=[];
  // Retain only weak references. A browser dispatch can affect gameplay once.
  const seen=new WeakSet();
  function acceptLive(event,active){
   if(interrupted)return false;
   if(!event || typeof event!=='object')return false;
   if(!event.isTrusted)return accept(event,active);
   if(seen.has(event))return false;
   seen.add(event);
   if(!(event instanceof root.Event)||event.eventPhase===0)return false;
   const keyboard=event.type==='keydown'||event.type==='keyup';
   if(keyboard)return event instanceof root.KeyboardEvent;
   return ['pointerdown','pointerup','pointercancel','lostpointercapture'].includes(event.type)
     && event instanceof root.PointerEvent;
  }
  let interrupted=false,syntheticTotal=0;
  function accept(event,active){
    if(event.isTrusted===true)return !interrupted;
    if(active&&!interrupted){
     const t=now();
     while(attempts.length&&attempts[0]<t-5000)attempts.shift();
     attempts.push(t);
     syntheticTotal++;
     // Both policies require explicit evidence of synthetic events.
     if(attempts.length>=4||syntheticTotal>=12){
      interrupted=true;
      onExit();
     }
    }
    return false;
   }
  return {accept,acceptLive,reset(){attempts.length=0;interrupted=false;syntheticTotal=0;}};
 }
 root.RPBFairPlay=Object.freeze({createGuard,title,message});
})(globalThis);
