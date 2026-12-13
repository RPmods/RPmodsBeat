"use strict";

const fs = require("node:fs");
const {prepare} = require("./prepare-party-social-rules.cjs");

const roomMeta = "data.parent().parent().child('meta')";
const groupPath = "root.child('rpbSparkPartyV1')";
const roomPath = "root.child('rpbSparkV1')";
const slots = [0, 1, 2, 3, 4];
const all = parts => "(" + parts.join(" && ") + ")";
const any = parts => "(" + parts.join(" || ") + ")";
const uid = (node, i) => node + ".child('seats/" + i + "').val()";

function extend(source) {
 const output = structuredClone(source);
 const room = output.rules.rpbSparkV1.$code;
 const party = output.rules.rpbSparkPartyV1.$party;
 const meta = room.meta;
 const oldMatch = "!newData.child('groupMatch').exists() && !newData.child('format').exists() && !newData.child('seats').exists()";
 const reservedMatch = "newData.hasChildren(['groupMatch','format','seats'])";
 if (!meta[".validate"].includes(reservedMatch)) meta[".validate"] = all([meta[".validate"], any([all([oldMatch]), reservedMatch])]);
 const parent = "newData.parent()";
 const group = groupPath + ".child(" + parent + ".child('groupMatch').val())";
 meta.groupMatch = {".validate": all([
  "newData.isString()", "newData.val().matches(/^[A-F0-9]{12}$/)",
  "!"+parent+".child('publicMatch').exists()", "!"+parent+".child('duelParty').exists()",
  group+".child('meta/host').val() === auth.uid", "!"+group+".child('launch').exists()"
 ])};
 meta.format = {".validate": "(newData.val() === 'pairs' || newData.val() === 'free') && newData.parent().child('difficulty').val() === 'hard'"};
 const shape = (node, n) => all(slots.map(i => (i<n?"":"!")+node+".child('seats/"+i+"').exists()"));
 const format = (node, size, type) => all([node+".child('size').val() === "+size,node+".child('format').val() === '"+type+"'"]);
 meta.seats = {".validate": any([
  all([format(parent,2,"pairs"),shape(parent,4)]),
  ...[3,4,5].map(n=>all([format(parent,Math.ceil(n/2),"free"),shape(parent,n)]))
 ]), "$other":{".validate":false}};
 for(const i of slots){
  const account = "newData.val()";
  meta.seats[i] = {".validate": all(["newData.isString()",
   i===0?account+" === auth.uid":any([1,2,3,4].map(j=>groupPath+".child(newData.parent().parent().child('groupMatch').val()).child('members/"+j+"/uid').val() === "+account)),
   ...slots.filter(j=>j!==i).map(j=>"newData.parent().child('"+j+"').val() !== "+account)
  ])};
 }
 const seat = room.slots.$slot;
 const allowed = "(!"+roomMeta+".child('groupMatch').exists() || "+roomMeta+".child('seats').child($slot).val() === auth.uid)";
 if(!seat[".write"].includes(allowed))seat[".write"]=all([seat[".write"],allowed]);

 // Reuse the existing host, time and public-room requirements. Replace only
 // the full-room clause for the two padded capacities used by free-for-all.
 for(const [key,ready] of [["prepareAt",false],["start",true]]){
  const r="data.parent()", m=r+".child('meta')";
  let rule=room[key][".write"];
  for(const [size,count] of [[2,3],[3,5]]){
   const full=n=>Array.from({length:n},(_,i)=>r+".child('slots/"+i+(ready?"/ready').val() === true":"').exists()")).join(" && ");
   const previous=r+".child('meta/size').val() === "+size+" && "+full(size*2);
   const replacement=r+".child('meta/size').val() === "+size+" && "+any([all([full(size*2)]),all([
    m+".child('format').val() === 'free'", "!"+m+".child('seats/"+count+"').exists()",full(count)
   ])]);
   if(rule.includes(replacement))continue;
   if(!rule.includes(previous))throw Error("No se reconocen las reglas vigentes de "+key+".");
   rule=rule.replace(previous,replacement);
  }
  const published="(!data.parent().child('meta/groupMatch').exists() || "+groupPath+".child(data.parent().child('meta/groupMatch').val()).child('launch/room').val() === $code)";
  if(!rule.includes(published))rule=all([rule,published]);
  room[key][".write"]=rule;
 }
 const launch=party.launch, remote=roomPath+".child(newData.child('room').val()).child('meta')";
 const reservation=any([all(["!newData.child('format').exists()","!newData.child('seats').exists()","!"+remote+".child('groupMatch').exists()"]),all([
  "newData.hasChildren(['format','seats'])","newData.child('mode').val() === 'private'","!newData.child('opponent').exists()",
  remote+".child('groupMatch').val() === $party","newData.child('format').val() === "+remote+".child('format').val()",
  ...slots.map(i=>uid("newData",i)+" === "+uid(remote,i))
 ])]);
 if(!launch[".validate"].includes(reservation))launch[".validate"]=all([launch[".validate"],reservation]);
 launch.format={".validate":"newData.val() === 'pairs' || newData.val() === 'free'"};
 launch.seats={"$other":{".validate":false}};
 for(const i of slots)launch.seats[i]={".validate":"newData.isString()"};
 const done=party.done.$uid, launchData="data.parent().parent().child('launch')";
 const eligible=any(["!"+launchData+".child('seats').exists()",...slots.map(i=>uid(launchData,i)+" === auth.uid")]);
 if(!done[".write"].includes(eligible))done[".write"]=all([done[".write"],eligible]);
 return output;
}
if(require.main===module){
 try{
  const [input,output]=process.argv.slice(2);
  if(!input||!output)throw Error("Uso: node prepare-party-formats.cjs reglas-actuales.json reglas-versus.json");
  fs.writeFileSync(output,JSON.stringify(extend(prepare(JSON.parse(fs.readFileSync(input,"utf8")))),null,2)+"\n",{flag:"wx"});
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={extend};
