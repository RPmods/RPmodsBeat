/* Checks the origin of gameplay input before it can affect held keys or scores. */
(function(root){
 "use strict";
 const title="Partida interrumpida";
 const message="Se detectaron entradas automatizadas. Desactiva cualquier script o macro y vuelve a intentarlo.";
 function createGuard(onExit,now=()=>performance.now()){
  const attempts=[];
  let interrupted=false,syntheticTotal=0;
  return {
   reset(){attempts.length=0;interrupted=false;syntheticTotal=0;},
   accept(event,active){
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
  };
 }
 root.RPBFairPlay=Object.freeze({createGuard,title,message});
})(globalThis);
