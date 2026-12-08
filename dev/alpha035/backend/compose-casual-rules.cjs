/* Offline rule composition only; never deploys or reads Firebase. */
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const NAMES=Object.freeze(["rpbSparkV1","rpbSparkQueueV1"]);
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const clone=x=>JSON.parse(JSON.stringify(x));
function sparkNamespaces(spark){
 const rules=spark.rules;
 return {rules:Object.fromEntries([".read",".write",...NAMES].map(k=>[k,rules[k]]))};
}
function compose(legacy,spark){
 if(!object(legacy)||!object(legacy.rules)||!object(spark)||!object(spark.rules))throw Error("Expected complete Firebase rules JSON");
 const l=legacy.rules,s=spark.rules;
 // Realtime Database permissions cascade. Root grants cannot be revoked below.
 for(const [label,r] of [["legacy",l],["spark",s]]){
  for(const key of [".read",".write"])if(Object.hasOwn(r,key)&&r[key]!==false&&r[key]!=="false")throw Error(label+": unsafe root "+key);
  if(Object.keys(r).some(k=>k.startsWith("$")))throw Error(label+": root wildcard requires manual review");
  if(Object.hasOwn(r,".validate"))throw Error(label+": root validation requires manual review");
 }
 if(Object.keys(s).some(k=>![".read",".write",...NAMES].includes(k)))throw Error("Unexpected staging namespace");
 const out=clone(legacy);
 for(const name of NAMES){
  if(!object(s[name])||Object.keys(s[name]).length===0)throw Error("Missing approved namespace: "+name);
  if(Object.hasOwn(l,name)){
   if(JSON.stringify(l[name])!==JSON.stringify(s[name]))throw Error("Existing namespace conflicts: "+name);
  }else out.rules[name]=clone(s[name]);
 }
 return out;
}
function main(args){
 if(args.length!==2)throw Error("Usage: node compose-casual-rules.cjs <exported-current-rules.json> <candidate-new-file.json>");
 const [input,output]=args.map(x=>path.resolve(x));
 if(input===output||fs.existsSync(output))throw Error("Output must be a new file; original rules are never overwritten");
 const raw=fs.readFileSync(input,"utf8"),legacy=JSON.parse(raw);
 const spark=sparkNamespaces(JSON.parse(fs.readFileSync(path.join(__dirname,"database.casual-candidate.json"),"utf8")));
 const result=compose(legacy,spark);
 fs.writeFileSync(output,JSON.stringify(result,null,2)+"\n",{flag:"wx"});
 console.log("Input SHA256: "+crypto.createHash("sha256").update(raw).digest("hex"));
 console.log("Candidate created: "+output);
 console.log("No Firebase deployment. Review and test against current rules before publishing.");
}
module.exports={compose,NAMES,sparkNamespaces};
if(require.main===module){try{main(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}}
