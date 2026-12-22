/* Prepare the Versus catalog update from a Firebase rules export. Local file operations only. */
"use strict";
const {readFileSync,writeFileSync}=require("node:fs");
const {createHash}=require("node:crypto");
const {resolve}=require("node:path");
const {onlineTracks,queuePattern}=require("../expert-routes.js");

const tracks=Object.entries(onlineTracks);
const child=(base,key)=>base+".child('"+key+"').val()";
const eq=(left,right)=>left+" === "+right;
const quote=s=>"'"+s+"'";
const any=items=>"("+items.join(" || ")+")";
function expertMatches(node,id,track){
 return "("+eq(child(node,"song"),quote(id))+" && "+eq(child(node,"hash"),quote(track.expertHash))+")";
}
const metaRule="newData.hasChildren(['host','size','song','difficulty','hash','durationMs','revision','createdAt']) && "+any(tracks.map(([id,track])=>{
 const expert=eq(child("newData","difficulty"),"'hard'")+" && "+eq(child("newData","hash"),quote(track.expertHash));
 const baseHash=eq(child("newData","hash"),quote(track.hash));
 const base=track.legacy?baseHash:"("+baseHash+" && "+child("newData","difficulty")+" !== 'hard')";
 return "("+eq(child("newData","song"),quote(id))+" && ("+base+" || ("+expert+")) && "+eq(child("newData","durationMs"),track.durationMs)+")";
}));
const room="root.child('rpbSparkV1/'+newData.val()).child('meta')";
const isExpert=any(tracks.map(([id,track])=>expertMatches(room,id,track)));
const publicMatch=eq(child(room,"publicMatch"),"true");
const bucketMatches=(expanded,isPublic)=>any([1,2,3,4,5].map(size=>{
 const suffix=expanded?" + '_expert036'":"";
 const key=isPublic?quote(size+"_public_hard"):quote(size+"_")+" + "+child(room,"song")+" + '_' + "+child(room,"difficulty");
 return "("+eq(child(room,"size"),size)+" && "+eq("$bucket",key+suffix)+")";
}));
const queueFor=expanded=>"(("+publicMatch+" && "+eq(child(room,"difficulty"),"'hard'")+" && "+bucketMatches(expanded,true)+") || (!("+publicMatch+") && "+bucketMatches(expanded,false)+"))";
const queueRule="(!"+isExpert+" && "+queueFor(false)+") || ("+isExpert+" && "+queueFor(true)+")";

const signature=value=>typeof value==="string"?createHash("sha256").update(value).digest("hex"):"";
// Known variants of these exact validators. A custom installation needs a review of its own predicates.
const previousMeta=new Set([
 "afa0c8dfa8c02c4b664f163a260f926cb89cdc14f6b11b13b73a405abeb9f7e5",
 "8e1fe4d0047ffdf1746ccc39fd54f753ad91c750e4de9bc0a4406710e08f5c36",
 "e3d6e743ee89f76d29c599cc919af96233abba7cf46c6a4ee5838a3fc9592e3d",
 "b53f05750047c7190eb07856eb6f07591fefb9554e1ae672d9ae71b4bb7e436c",
 "c1f5270ae6ebec08c24f06e96ece06e7d8560c58f841ab9d734f9f376efcdbf6"
]);
const previousQueue=new Set([
 "10cad6510d80f4b3bc0f3f64e2babc1b0e16cdd7861616cc028cbea411480f93",
 "b185922334df48924df15e350329167d6dfeb663cffb1c3b20ec0c0dd01fad56",
 "4112c58ca1d8dcd19fd8808ceef52544ed79f12d2d3b3b4664765cebb70d8287",
 "35ab2dd41ec2de57f9c8834a83f960f6a669caeb7d3a4ff82883b038ce9ddcec",
 "9837d6ce2c0a01ba4835b3db5796e730c5a5778c26b7768778e518b702b843e7"
]);
const legacyPatterns=[
 "^[1-5]_((aiscream|nakano|yokai-watch-ed-1|asphyxia-co-shu-nie|yokai-gera-gera-po)_(easy|normal|hard)|public_hard|(aiscream|nakano|yokai-watch-ed-1|asphyxia-co-shu-nie|yokai-gera-gera-po|public)_hard_expert036)$",
 "^[1-5]_((aiscream|nakano)_(easy|normal|hard)|public_hard)$",
 "^[1-5]_((aiscream|nakano)_(easy|normal|hard)|public_hard|(aiscream|nakano|public)_hard_expert036)$"
];
function updatePermissions(rule){
 const next="$bucket.matches(/"+queuePattern.source+"/)";
 if(typeof rule!=="string")throw Error("Permiso de cola no reconocido");
 if(rule.includes(next))return rule;
 const before=legacyPatterns.map(pattern=>"$bucket.matches(/"+pattern+"/)").find(pattern=>rule.includes(pattern));
 if(!before||rule.indexOf(before)!==rule.lastIndexOf(before))throw Error("El filtro de la cola difiere del estándar. Revisa la exportación.");
 return rule.replace(before,next);
}
function updateRules(source){
 const copy=structuredClone(source);
 const meta=copy?.rules?.rpbSparkV1?.$code?.meta;
 const queue=copy?.rules?.rpbSparkQueueV1?.$bucket;
 if(!meta||!queue)throw Error("Se requieren las reglas vigentes de Versus (rpbSparkV1 y rpbSparkQueueV1).");
 if(meta[".validate"]!==metaRule&&!previousMeta.has(signature(meta[".validate"])))throw Error("La validación de salas difiere del estándar. Revisa la exportación.");
 if(queue[".validate"]!==queueRule&&!previousQueue.has(signature(queue[".validate"])))throw Error("La validación de la cola difiere del estándar. Revisa la exportación.");
 for(const key of [".read",".write"])queue[key]=updatePermissions(queue[key]);
 meta[".validate"]=metaRule;
 queue[".validate"]=queueRule;
 return copy;
}
function main(args){
 if(args.length!==2)throw Error("Uso: node prepare-beta-versus.cjs reglas-actuales.json reglas-beta.json");
 const [input,output]=args.map(file=>resolve(file));
 if(input===output)throw Error("Usa un nombre distinto para conservar las reglas actuales.");
 const candidate=updateRules(JSON.parse(readFileSync(input,"utf8")));
 writeFileSync(output,JSON.stringify(candidate,null,2)+"\n",{flag:"wx"});
 console.log("Candidato Beta creado para revisar y publicar: "+output);
}
if(require.main===module){try{main(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={updateRules};
