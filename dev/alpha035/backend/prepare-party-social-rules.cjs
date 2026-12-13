/* Merge the arena social routes into a current RTDB rules export. No deployment. */
"use strict";
const {readFileSync,writeFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {isDeepStrictEqual}=require("node:util");
const {updateRules}=require("./prepare-encore-rules.cjs");
const fragment=require("./social-rules-fragment.json").rules;
function prepare(source){
 const next=updateRules(source);
 if(!next.rules.friendLinks||!next.rules.publicProfiles||!next.rules.rpbPartyInvitesV1)
  throw Error("Se necesita la exportación actual con amigos, perfiles públicos e invitaciones de grupo.");
 // Keep existing directory permissions. This migration needs only the duel
 // rules from Encore and the new social paths.
 next.rules.publicProfiles=structuredClone(source.rules.publicProfiles);
 for(const [key,rules] of Object.entries(fragment)){
  if(Object.hasOwn(next.rules,key)&&!isDeepStrictEqual(next.rules[key],rules))
   throw Error("La ruta "+key+" ya contiene reglas distintas. Revisa la diferencia antes de continuar.");
  next.rules[key]=rules;
 }
 return next;
}
if(require.main===module){
 try{
  if(process.argv.length!==4)throw Error("Uso: node prepare-party-social-rules.cjs reglas-actuales.json reglas-versus.json");
  const [input,output]=process.argv.slice(2).map(file=>resolve(file));
  if(input===output)throw Error("Usa un archivo de salida distinto.");
  const candidate=prepare(JSON.parse(readFileSync(input,"utf8")));
  writeFileSync(output,JSON.stringify(candidate,null,2)+"\n",{flag:"wx"});
  console.log("Reglas candidatas generadas para revisión.");
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={prepare};
