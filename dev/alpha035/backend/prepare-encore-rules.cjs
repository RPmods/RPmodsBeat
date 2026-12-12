/* Extend the current Firebase export with group duels. This file never deploys. */
"use strict";
const {readFileSync,writeFileSync}=require("node:fs");
const {resolve}=require("node:path");

const partyRoot="root.child('rpbSparkPartyV1')";
const roomRoot="root.child('rpbSparkV1')";
const roomMeta="data.parent().parent().child('meta')";
const rivalRule=(party,rival)=>"("+[1,2,3,4].map(i=>party+".child('members/"+i+"/uid').val() === "+rival).join(" || ")+")";

function updateLaunch(launch,done){
 const meta=roomRoot+".child(newData.parent().child('room').val()).child('meta')";
 const candidate="newData.parent().parent()";
 launch.size[".validate"]=`newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 1 && newData.val() <= 5 && newData.val() === ${meta}.child('size').val() && (newData.val() !== 1 || (newData.parent().child('mode').val() === 'private' && newData.parent().child('opponent').exists())) && (newData.val() === 1 || !newData.parent().child('opponent').exists())`;
 launch.opponent={".validate":`newData.isString() && newData.val() !== auth.uid && newData.parent().child('size').val() === 1 && ${meta}.child('duelParty').val() === $party && ${meta}.child('duelOpponent').val() === newData.val() && ${rivalRule(candidate,"newData.val()")}`};
 const group="data.parent().parent()";
 const eligible=`(!${group}.child('launch/opponent').exists() || auth.uid === ${group}.child('meta/host').val() || auth.uid === ${group}.child('launch/opponent').val())`;
 const doneWrite=done.$uid[".write"];
 if(!doneWrite.includes(eligible))done.$uid[".write"]=`(${doneWrite}) && ${eligible}`;
}
function updateRules(source){
 const output=structuredClone(source),rules=output?.rules;
 const match=rules?.rpbSparkV1?.$code,party=rules?.rpbSparkPartyV1?.$party;
 const seat=match?.slots?.$slot,meta=match?.meta;
 if(typeof seat?.[".write"]!=="string"||!meta||!party?.launch?.size||typeof party?.done?.$uid?.[".write"]!=="string"){
  throw Error("Se necesita la exportación vigente con las reglas de salas y grupos.");
 }
 const group=partyRoot+".child(newData.val())";
 meta.duelParty={".validate":`newData.isString() && newData.val().matches(/^[A-F0-9]{12}$/) && newData.parent().child('size').val() === 1 && !newData.parent().child('publicMatch').exists() && newData.parent().child('duelOpponent').exists() && ${group}.child('meta/host').val() === auth.uid && !${group}.child('launch').exists()`};
 const byCode=partyRoot+".child(newData.parent().child('duelParty').val())";
 meta.duelOpponent={".validate":`newData.isString() && newData.val() !== auth.uid && newData.parent().child('duelParty').exists() && ${rivalRule(byCode,"newData.val()")}`};
 const allowedRival=`($slot !== '1' || !${roomMeta}.child('duelOpponent').exists() || auth.uid === ${roomMeta}.child('duelOpponent').val())`;
 if(!seat[".write"].includes(allowedRival))seat[".write"]=`(${seat[".write"]}) && ${allowedRival}`;
 const directory=rules.publicProfiles?.$uid;
 if(directory){
  const equipped=require("./party-rules-fragment.json").rules.rpbSparkPartyV1.$party.members.$slot.look;
  directory.look=structuredClone(equipped);
 }
 updateLaunch(party.launch,party.done);
 return output;
}
function main(args){
 if(args.length!==2)throw Error("Uso: node prepare-encore-rules.cjs reglas-actuales.json reglas-encore.json");
 const [input,output]=args.map(file=>resolve(file));
 if(input===output)throw Error("Usa un archivo de salida distinto.");
 const candidate=updateRules(JSON.parse(readFileSync(input,"utf8")));
 writeFileSync(output,JSON.stringify(candidate,null,2)+"\n",{flag:"wx"});
 console.log("Reglas candidatas generadas para revisión.");
}
if(require.main===module)try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={updateRules,updateLaunch};
